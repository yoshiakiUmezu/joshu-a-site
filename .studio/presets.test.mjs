import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { chromium } from 'playwright';
import { chromiumOptions } from './chromium.mjs';
import { startStudio } from './server.mjs';
import { fixturePlan } from './test-plan.mjs';

async function setup(t, fetchImpl) {
  const dir = await mkdtemp(join(tmpdir(), 'studio-presets-'));
  const password = 'only-for-local-tests';
  const authorization = 'Basic ' + Buffer.from('developer:' + password).toString('base64');
  const app = await startStudio({
    password, ledgerPath: join(dir, 'usage.json'), examplesOnly: !fetchImpl,
    apiKey: fetchImpl ? 'local-fixture' : undefined, designInstructions: () => fixturePlan(),
    fetchImpl: fetchImpl ?? (() => assert.fail('unexpected provider request')),
  });
  t.after(async () => { await app.close(); await rm(dir, { recursive: true, force: true }); });
  return async (route, body, status = 200) => {
    const res = await fetch(app.origin + '/api/' + route, {
      method: body ? 'POST' : 'GET', body: JSON.stringify(body),
      headers: { authorization, origin: app.origin, 'content-type': 'application/json' },
    });
    const value = await res.json();
    assert.equal(res.status, status, value.error);
    return value;
  };
}

test('offline presets allow section edits without changing other sections or spending credits', async t => {
  const request = await setup(t);
  const { presets } = await request('status');
  for (const id of ['film', 'food', 'salon']) {
    assert.ok(presets.some(entry => entry.id === id));
    const { draftId, content, style } = await request('presets', { id });
    content.contactTitle = 'お問い合わせの前に';
    style.variants.contact = 1 - style.variants.contact;
    style.motion.contact = false;
    style.effects.story = 'wipe';
    style.mainColor = '#723d33';
    const edited = await request('presets', { draftId, content, style });
    assert.notEqual(edited.draftId, draftId);
    assert.deepEqual(edited.content, content);
    assert.deepEqual(edited.style, style);
    assert.ok(edited.html.includes(content.contactTitle));
  }
  assert.equal((await request('status')).ledger.calls, 0);
});

test('invalid art and stale revisions are rejected before metering; failed model output is metered', async t => {
  const request = await setup(t, () => Response.json({
    status:'completed', usage:{ input_tokens:20, output_tokens:30, total_tokens:50 },
    output:[{ type:'message', role:'assistant', content:[{ type:'output_text', text:'{}' }] }],
  }));
  const { draftId, content, style, brief } = await request('presets', { id:'film' });
  content.items[0].art = '../other';
  await request('presets', { draftId, content, style }, 400);
  await request('generate', { preset:'auto', brief, draftId, revision:'変更', previousHtml:'stale' }, 400);
  assert.equal((await request('status')).ledger.calls, 0);
  const { ledger } = await request('generate', { preset:'a', brief }, 502);
  assert.equal(ledger.calls, 1);
  assert.equal(ledger.totalTokens, 50);
});

test('saved mobile HTML keeps edits inert, advances and pauses posters, and opens details offline', async t => {
  const request = await setup(t);
  const { draftId, content, style } = await request('presets', { id: 'film' });
  content.story = '<script id="injected">window.injected = true</script>';
  style.variants.hero = 1;
  const { html } = await request('presets', { draftId, content, style });
  const browser = await chromium.launch(await chromiumOptions());
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, reducedMotion: 'no-preference', viewport: { width: 390, height: 844 } });
  await page.clock.install();
  await page.setContent(html);
  assert.equal(await page.locator('#injected').count(), 0);
  assert.ok((await page.locator('body').innerText()).includes(content.story));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const poster = page.locator('.slide.is-active');
  const title = poster.locator('h2:visible');
  const first = await title.innerText({ timeout: 2000 });
  await page.clock.fastForward(8000);
  const next = await title.innerText();
  assert.notEqual(next, first);
  await page.locator('.pause').click({ timeout: 5000 });
  await page.clock.fastForward(8000);
  assert.equal(await title.innerText(), next);
  await poster.locator('[data-show]').click({ timeout: 5000 });
  assert.equal(await page.locator('dialog[open] h2').innerText({ timeout: 2000 }), next);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('dialog[open]').count(), 0);
});

test('preset generation and revision each request structured copy once and account for usage', async t => {
  let content;
  const requests = [];
  const request = await setup(t, async (_url, options) => {
    requests.push(JSON.parse(options.body));
    const text = JSON.stringify({ variant: requests.length === 1 ? 'b' : 'a', content });
    return Response.json({ status: 'completed', usage: { input_tokens: 80, output_tokens: 200, total_tokens: 280 },
      output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text }] }] });
  });
  const sample = await request('presets', { id: 'food' });
  content = sample.content;
  content.storyTitle = '一皿を囲んで';
  const input = { brief: sample.brief, preset: 'auto' };
  const draft = await request('generate', input);
  assert.equal(requests.length, 1);
  assert.equal(draft.style.variants.hero, 1);
  assert.ok(draft.html.includes(content.storyTitle));
  const revision = '朝食の楽しさを伝えてください';
  content.storyTitle = '朝食の楽しみ';
  const edited = await request('generate', { ...input, revision, draftId: draft.draftId, previousHtml: draft.html });
  assert.equal(requests.length, 2);
  assert.ok(requests[1].input.includes(revision));
  assert.ok(requests[1].input.includes(draft.content.storyTitle));
  assert.ok(!requests[1].input.includes('data:image'));
  assert.deepEqual(edited.style, draft.style);
  assert.ok(edited.html.includes(content.storyTitle));
  assert.equal(edited.ledger.calls, 2);
  assert.equal(edited.ledger.totalTokens, 560);
});
