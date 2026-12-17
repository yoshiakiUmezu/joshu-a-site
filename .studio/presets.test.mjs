import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { chromium } from 'playwright';
import { chromiumOptions } from './chromium.mjs';
import { editorialNotes, startStudio } from './server.mjs';
import { generatePreset, parsePresetReply, samples } from './presets/model.mjs';
import { directionFor } from './presets/journey/direction.mjs';
import { fixturePlan } from './test-plan.mjs';

test('a specific purpose leads the cover, and a slightly oversized model drawing keeps its shared axis', () => {
  assert.equal(directionFor({purpose:'書店',name:'星空'}).focus,'book');
  assert.equal(directionFor({purpose:'喫茶店',name:'星空書房'}).focus,'coffee');
  assert.equal(directionFor({purpose:'犬のトリミングサロン',name:'しっぽ'}).focus,undefined);
  const openings=Array.from({length:6},(_,i)=>directionFor({purpose:'工房',name:'森'},i));
  assert.equal(new Set(openings.map(d=>d.format)).size,6);
  assert.equal(new Set(openings.map(d=>d.instrument)).size,3);
  const next=directionFor({purpose:'工房',name:'森'},0,openings[0]);
  assert.notEqual(next.instrument,openings[0].instrument);
  assert.notEqual(next.format,openings[0].format);
  const combinations=new Set();
  let last;
  for (let i=0;i<18;i++) {
    last=directionFor({purpose:'工房',name:'森'},i,last);
    combinations.add(last.format+'/'+last.instrument);
  }
  assert.equal(combinations.size,18);
  assert.equal(directionFor({purpose:'工房',name:'森',request:'針を回す'},1).instrument,'dial');
  assert.equal(openings[0].format,'stack');
  assert.equal(directionFor({purpose:'映画祭',name:'切符座'}).format,'program');
  assert.equal(directionFor({purpose:'温泉旅館',name:'やま'}).format,'cinema');
  assert.equal(directionFor({purpose:'工房',name:'森',request:'雑誌風'},4).format,'folio');
  const part={d:'M53 53 C106 53 90 96 53 53Z',pivot:[53,53]};
  const reply=parsePresetReply(JSON.stringify({layers:[part,{d:'M53 53L0 0Z',pivot:'start'}]}));
  assert.deepEqual(reply.layers,[{d:'M50 50 C100 50 85 91 50 50Z',pivot:[50,50]},{d:'M50 50L0 0Z',pivot:'start'}]);
});

async function setup(t, fetchImpl, screenNotes) {
  const dir = await mkdtemp(join(tmpdir(), 'studio-presets-'));
  const password = 'only-for-local-tests';
  const authorization = 'Basic ' + Buffer.from('developer:' + password).toString('base64');
  const app = await startStudio({
    password, ledgerPath: join(dir, 'usage.json'), examplesOnly: !fetchImpl,
    apiKey: fetchImpl ? 'local-fixture' : undefined, designInstructions: () => ({ ...fixturePlan(), screenNotes }),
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

test('private editorial notes use only shared and matching guidance, with a general fallback', () => {
  const genres = ['food','shop','event','service','portfolio','other'];
  const policy = ['shared', ...genres.map(key => '## ' + key + '\r\nprivate-' + key)].join('\r\n');
  for (const genre of genres) assert.equal(editorialNotes(policy, genre), 'shared\nprivate-' + genre);
  assert.equal(editorialNotes(policy, ''), 'shared\nprivate-other');
  assert.equal(editorialNotes('plain notes', 'food'), 'plain notes');
});

test('explicit timed sessions supply gaps and a final time without another model call', async () => {
  const sample = samples.find(s => s.id === 'film');
  const responses = [];
  const content = structuredClone(sample.content);
  content.contact = '気になる一本を選んでください。';
  const input = { preset:'c', brief:{ ...sample.brief, request:'11:00『返却口の灯』14分、12:10『水曜日の鯨』18分、14:00『透明な郵便』12分、16:20『土星までのレシート』21分' } };
  const options = {
    apiKey:'local-fixture', limits:{}, ledger:{ reserve() {}, finish() {} },
    fetchImpl: async (_url, options) => {
      responses.push(JSON.parse(JSON.parse(options.body).input));
      const text = JSON.stringify({ variant:'a', content });
      return Response.json({ status:'completed', usage:{input_tokens:10,output_tokens:20,total_tokens:30},
        output:[{type:'message',role:'assistant',content:[{type:'output_text',text}]}] });
    },
  };
  const result = await generatePreset(input, undefined, options);
  assert.equal(responses.length, 1);
  assert.deepEqual(responses[0].program.slice(0,3).map(slot => slot.gapMinutes), [56,92,128]);
  assert.match(result.content.contact, /16:41/);
  for (const request of ['10:15開場。','11:00「午前」30分、11:15「午後」20分','11:00「午前」10分前集合、14:00「午後」10分前集合']) {
    const draft = await generatePreset({ ...input, brief:{ ...input.brief, request } }, undefined, options);
    assert.equal(responses.at(-1).program, undefined);
    assert.equal(draft.content.contact, content.contact);
  }
});

test('offline presets allow section edits without changing other sections or spending credits', async t => {
  const request = await setup(t);
  const { presets } = await request('status');
  for (const { id } of samples) {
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
  await request('presets', { draftId, content, style:{ ...style, motif:'<script>' } }, 400);
  content.items[0].scene = 'constructor';
  await request('presets', { draftId, content, style }, 400);
  content.items[0].scene = 'film';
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
    const text = JSON.stringify({ variant: requests.length === 1 ? 'b' : 'a', motif:requests.length===1?'rain':'beat', content });
    return Response.json({ status: 'completed', usage: { input_tokens: 80, output_tokens: 200, total_tokens: 280 },
      output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text }] }] });
  });
  const sample = await request('presets', { id: 'rain' });
  content = sample.content;
  content.storyTitle = '一皿を囲んで';
  const input = { brief: sample.brief, preset: 'c' };
  const draft = await request('generate', input);
  assert.equal(requests.length, 1);
  assert.equal(draft.style.variants.hero, 2);
  assert.equal(draft.style.variants.collection, 2);
  assert.equal(draft.style.variants.story, 1);
  assert.equal(draft.style.motif, 'rain');
  const payload = JSON.parse(requests[0].input);
  assert.equal(payload.suggestion,'rain');
  assert.equal(Object.keys(payload.motifs).length,6);
  assert.equal(Object.keys(payload.scenes).length,14);
  assert.ok(!('salonroom' in payload.art));
  assert.ok(!requests[0].input.includes('film-0'));
  assert.ok(!JSON.stringify(requests[0].text.format.schema).includes('film-0'));
  assert.ok(draft.html.includes(content.storyTitle));
  const revision = '朝食の楽しさを伝えてください';
  content.items[0].scene='orbit';
  content.storyTitle = '朝食の楽しみ';
  const edited = await request('generate', { ...input, revision, draftId: draft.draftId, previousHtml: draft.html });
  assert.equal(requests.length, 2);
  assert.ok(requests[1].input.includes(revision));
  assert.ok(requests[1].input.includes(draft.content.storyTitle));
  assert.ok(!requests[1].input.includes('data:image'));
  assert.deepEqual(edited.style, draft.style);
  assert.equal(edited.content.items[0].scene,'rain');
  assert.ok(edited.html.includes(content.storyTitle));
  assert.equal(edited.ledger.calls, 2);
  assert.equal(edited.ledger.totalTokens, 560);
});

test('auto uses a validated three-part direction, offline edits and one metered call', async t => {
  const { journey:{ enabled, ...journey }, content } = samples.find(item => item.id === 'tea');
  journey.cover = 'graphic';
  journey.glyph = 'M 50 8 C 65 23 91 50 50 92 L 8 50 Z M 25 50 Q 38 38 50 50 L 34 65 Z';
  let calls = 0;
  const request = await setup(t, async (url, options) => {
    calls++;
    const body = JSON.parse(options.body);
    const input = JSON.parse(body.input);
    assert.ok(input.choices.subject.glyph);
    assert.ok(!input.art.whale && !input.scenes.angler);
    assert.equal(input.previousPlan, undefined);
    assert.ok(body.text.format.schema.properties.journey);
    return Response.json({ status:'completed', usage:{input_tokens:40,output_tokens:70,total_tokens:110},
      output:[{type:'message', role:'assistant', content:[{type:'output_text',text:JSON.stringify({journey,content})}]}] });
  });
  const draft = await request('generate', { preset:'auto', brief:{genre:'other',purpose:'日本茶',name:'朝露茶寮'} });
  assert.deepEqual(draft.style.journey, {enabled, format:'folio', ...journey});
  assert.ok(draft.html.includes('data-plan='));
  const {draftId,style} = draft;
  style.journey.aside.touch = 'scatter';
  style.mainColor = '#fffaf4';
  style.subColor = '#f8df63';
  const edited = await request('presets',{draftId,content,style});
  assert.deepEqual(edited.style, style);
  assert.match(edited.html,/tone-paper /);
  assert.match(edited.html,/--cyan:color-mix\(in srgb,#f8df63 /);
  style.journey.glyph = 'M1 2 L300 30 Z';
  await request('presets',{draftId,content,style},400);
  style.journey.glyph = 'M0 0 Z"><script>';
  await request('presets',{draftId,content,style},400);
  assert.equal(calls,1);
  assert.equal((await request('status')).ledger.totalTokens,110);
});

test('a scoped edit sends no local photo and cannot change the rest of the draft', async t => {
  let calls=0;
  const request = await setup(t, async (_, {body}) => {
    calls++;
    assert.ok(!body.includes('data:image'));
    assert.ok(!body.includes('mail@example.org'));
    assert.ok(!JSON.parse(body).input.includes('"layers"'));
    assert.deepEqual(JSON.parse(body).text.format.schema.properties.content.required,['footer']);
    const text = JSON.stringify({content:{footer:'新しい注記',headline:'指定外'},journey:{palette:'paper'}});
    return Response.json({status:'completed',usage:{input_tokens:10,output_tokens:10,total_tokens:20},
      output:[{type:'message',role:'assistant',content:[{type:'output_text',text}]}]});
  });
  const original = await request('presets',{id:'umbrella'});
  const {style,content} = original;
  style.email='mail@example.org';
  style.image = 'data:image/webp;base64,'+await readFile(new URL('art/coffeecup.webp',import.meta.url),'base64');
  const page = await request('presets',{draftId:original.draftId,style,content});
  assert.ok(page.html.includes('href="mailto:mail@example.org"'));
  const project={version:1,brief:page.brief,style,content,html:'ignored'};
  assert.equal((await request('presets',{project})).html,page.html);
  await request('presets',{project:{...project,style:{...style,email:'mail@example.org?bcc=extra@example.org'}}},400);
  const data = {preset:'d',revision:'注記を短く',brief:page.brief,previousHtml:page.html,draftId:page.draftId};
  await request('generate',{...data,scope:'other'},400);
  const changed = await request('generate',{...data,scope:'footer'});
  assert.equal(calls,1);
  assert.deepEqual(changed.style,style);
  assert.deepEqual(changed.content,{...content,footer:'新しい注記'});
});

test('visual review compares rendered scenes separately and keeps a metered draft on failure', async t => {
  const {journey,content} = structuredClone(samples.find(entry=>entry.id==='balloon'));
  journey.hero.artwork.gesture=journey.story.artwork.gesture='lift';
  const phases = [];
  let originals;
  const request = await setup(t, async (_, {body}) => {
    const {input,text,store} = JSON.parse(body);
    assert.equal(store,false);
    phases.push(text.format.name);
    let output = {journey,content};
    if (text.format.name==='page_review') {
      originals = input[0].content.slice(1).map(p=>p.image_url);
      assert.equal(originals.length,5);
      assert.ok(originals.every(url=>url.startsWith('data:image/jpeg;base64,')));
      const repairs = ['hero','story'].map(id=>({id,alt:'新しい絵',
        layers:journey[id].artwork.layers.map(layer=>({...layer,color:'#ff0022'}))}));
      if (phases.length>3) repairs[0].layers[0].d='M1 2 L500 30 Z';
      const rules=text.format.schema.properties.motion.properties;
      assert.deepEqual(Object.keys(rules),['story']);
      assert.ok(!rules.story.properties.gesture.enum.includes('lift'));
      output = {headline:'別の見出し',repairs,motion:{story:{gesture:'wind',action:'風を送る'}}};
    } else if (text.format.name==='art_choice') {
      const [a,b,c,d]=input[0].content.filter(p=>p.type==='input_image').map(p=>p.image_url);
      assert.ok([a,b].includes(originals[2]) && [c,d].includes(originals[3]));
      output = {hero:{choice:a===originals[2]?'B':'A'},story:{choice:'tie'}};
    }
    return Response.json({status:'completed',usage:{input_tokens:30,output_tokens:10,total_tokens:40},
      output:[{type:'message',role:'assistant',content:[{type:'output_text',text:JSON.stringify(output)}]}]});
  },'inspect\n## compare\nchoose');
  const input = {preset:'auto',brief:{purpose:'気球の体験ツアー',name:'空の港',genre:'other'}};
  const draft = await request('generate',input);
  assert.deepEqual(phases,['page_copy','page_review','art_choice']);
  assert.equal(draft.callCount,3);
  assert.equal(draft.reviewTokens,80);
  assert.equal(draft.style.journey.hero.artwork.alt,'新しい絵');
  assert.deepEqual(draft.style.journey.story,{...journey.story,action:'風を送る',artwork:{...journey.story.artwork,gesture:'wind'}});
  assert.equal(draft.content.headline,content.headline);
  const failed = await request('generate',input);
  assert.equal(failed.callCount,2);
  assert.equal(failed.reviewTokens,40);
  assert.deepEqual(failed.style.journey.hero,journey.hero);
  const last = await request('generate',input);
  assert.equal(last.ledger.calls,6);
  assert.equal(last.ledger.totalTokens,240);
  assert.equal(last.callCount,1);
  assert.match(last.review,/残り枠/);
});

test('a new topic gets three editable drawings and only safe geometry reaches the offline page', async t => {
  const sample = structuredClone(samples.find(entry=>entry.id==='balloon'));
  sample.journey.hero.artwork.gesture = 'lift';
  const openings = [];
  const request = await setup(t, async (_, {body}) => {
    const plan = JSON.parse(body).text.format.schema.properties.journey.properties;
    for (const key of ['hero','story','aside']) assert.ok(plan[key].properties.artwork);
    openings.push(plan.hero.properties.artwork.properties);
    const text = JSON.stringify({journey:sample.journey,content:sample.content});
    return Response.json({status:'completed',usage:{input_tokens:6,output_tokens:4,total_tokens:10},
      output:[{type:'message',role:'assistant',content:[{type:'output_text',text}]}]});
  });
  const brief = {purpose:'気球の体験ツアー',name:'空の港',genre:'other'};
  const page = await request('generate',{preset:'auto',brief});
  assert.equal(page.html.match(/class="etching"/g).length,3);
  const {style,content,draftId} = page;
  style.journey.aside.artwork.effect = 'prism';
  style.journey.gallery = 'fan';
  style.journey.format = 'poster';
  const edited = await request('presets',{style,content,draftId});
  assert.deepEqual(edited.style,style);
  assert.match(edited.html,/class="plates" data-turn="fan"/);
  assert.ok(edited.html.indexOf('<section id="collection"')<edited.html.indexOf('<section id="story"'));
  style.journey.hero.artwork.gesture='not-a-motion';
  await request('presets',{style,content,draftId},400);
  style.journey.hero.artwork.gesture='lift';
  const layer = style.journey.hero.artwork.layers[0];
  layer.pivot=[33,66];
  const pinned = await request('presets',{style,content,draftId});
  assert.deepEqual(pinned.style.journey.hero.artwork.layers[0].pivot,[33,66]);
  const saved = {...layer};
  for (const values of [{d:'M0 0L10 9Z"/><script>'},{d:'M0 0L10 101Z'},{color:'url(x)'},{press:'unknown'},{motion:'unknown'},
    {pivot:[100,101]},{pivot:[0,'0']},{pivot:[50,50,50]}]) {
    Object.assign(layer,saved,values);
    await request('presets',{style,content,draftId},400);
  }
  assert.equal((await request('status')).ledger.calls,1);
  sample.journey.hero.artwork.gesture='wind';
  sample.journey.hero.artwork.effect='thread';
  const second = await request('generate',{preset:'auto',brief});
  assert.ok(openings[0].gesture.enum.includes('lift'));
  assert.ok(!openings[1].gesture.enum.includes('lift'));
  assert.ok(!openings[1].effect.enum.includes(page.style.journey.hero.artwork.effect));
  assert.notEqual(second.style.journey.format,page.style.journey.format);
});

test('D proofreads only a mismatched scene once and accounts for both calls', async t => {
  const {brief,journey,content} = structuredClone(samples.find(item=>item.id==='ocean-luna'));
  const fixed = {asideTitle:content.asideTitle,aside:content.aside};
  content.aside = 'チョウチンアンコウの光を目で追います。';
  journey.glyph = 'M10 10 L70 40 L20 80 Z Q40 50 30 20';
  const calls=[];
  const request = await setup(t, async (_, {body}) => {
    const {name,schema} = JSON.parse(body).text.format;
    calls.push(name);
    if (name==='scene_copy') assert.deepEqual(schema.required.sort(),['aside','asideTitle']);
    const text = JSON.stringify(name==='scene_copy' ? fixed : {journey,content});
    return Response.json({status:'completed',usage:{input_tokens:7,output_tokens:3,total_tokens:10},
      output:[{type:'message',role:'assistant',content:[{type:'output_text',text}]}]});
  });
  const result = await request('generate',{preset:'auto',brief});
  assert.deepEqual(calls,['page_copy','scene_copy']);
  assert.deepEqual(result.content,{...content,...fixed});
  assert.equal(result.style.journey.glyph,'M10 10 L70 40 L20 80 Z M10 10 Q40 50 30 20Z');
  assert.equal((await request('status')).ledger.totalTokens,20);
});

test('a scoped question can add a chapter to a saved D project without regenerating the page', async t => {
  const experience={title:'どこまで潜る？',steps:['水面','中層','深海'].map(label=>({label,title:label,body:label+'の光を見る'}))};
  const request = await setup(t, async (_, {body}) => {
    const schema=JSON.parse(body).text.format.schema;
    assert.deepEqual(schema.properties.content.required,['experience']);
    assert.deepEqual(schema.properties.content.properties.experience.properties.steps.required,['low','middle','high']);
    const [low,middle,high]=experience.steps;
    const text=JSON.stringify({content:{experience:{title:experience.title,steps:{high,low,middle}},headline:'指定外'}});
    return Response.json({status:'completed',usage:{input_tokens:10,output_tokens:10,total_tokens:20},
      output:[{type:'message',role:'assistant',content:[{type:'output_text',text}]}]});
  });
  const {brief,content,html,draftId}=await request('presets',{id:'reef'});
  assert.ok(!html.includes('id="experience"'));
  const added=await request('generate',{preset:'d',brief,previousHtml:html,draftId,scope:'experience',revision:'深さを選ぶ体験を追加'});
  assert.deepEqual(added.content,{...content,experience});
  assert.ok(added.html.includes('id="experience"'));
  const edit={draftId:added.draftId,content:added.content,style:added.style};
  edit.style.journey.instrument='none';
  const hidden=await request('presets',edit);
  assert.doesNotMatch(hidden.html,/(?:href="#|id=")experience"/);
  assert.deepEqual(hidden.content,added.content);
  edit.content.experience.steps.pop();
  await request('presets',edit,400);
  assert.equal((await request('status')).ledger.calls,1);
});

test('the same answers work offline as a dial, folding screen and reel, even with motion off', async t => {
  const request=await setup(t);
  const {draftId,content,style}=await request('presets',{id:'pottery-fold'});
  const browser=await chromium.launch(await chromiumOptions());
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true,reducedMotion:'reduce',viewport:{width:390,height:844}});
  page.setDefaultTimeout(5000);
  for(const kind of ['dial','fold','reel']){
    style.journey.instrument=kind;
    const {html}=await request('presets',{draftId,content,style});
    await page.goto('data:text/html;charset=utf-8,'+encodeURIComponent(html)+'#experience');
    const keys=page.locator('.ex-'+kind+' .ex-key');
    await keys.nth(1).click();
    await keys.nth(1).press('ArrowRight');
    assert.equal(await keys.nth(2).getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('.ex-copy:visible h3').innerText(),content.experience.steps[2].title);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
  }
  assert.equal((await request('status')).ledger.calls,0);
});

test('D renders locally, advances the illustrated index and respects reduced motion', async t => {
  const request = await setup(t);
  const { html,content,style,draftId } = await request('presets',{id:'reef'});
  assert.ok(Buffer.byteLength(html) <= 300*1024 && html.includes('--art-whale:url('));
  const browser = await chromium.launch(await chromiumOptions());
  t.after(()=>browser.close());
  const page = await browser.newPage({offline:true, reducedMotion:'reduce', viewport:{width:390,height:844}});
  const errors = [];
  page.on('pageerror',error=>errors.push(error.message));
  await page.setContent(html);
  assert.equal(await page.locator('.pause').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('.sp-plate').count(),3);
  await page.locator('.next').click({timeout:4500});
  assert.equal(await page.locator('article:visible h3').innerText(),'オウムガイ');
  await page.locator('.routes a').first().click();
  assert.equal(await page.locator('article:visible h3').innerText(),'メンダコ');
  style.journey.format='program';
  style.effects.hero='rhythm';
  const edited=await request('presets',{draftId,content,style});
  assert.deepEqual(edited.content,content);
  await page.goto('data:text/html;charset=utf-8,'+encodeURIComponent(edited.html));
  await page.locator('.bill a').nth(1).click();
  assert.equal(await page.locator('article:visible h3').innerText(),'オウムガイ');
  assert.equal(await page.locator('.named button').nth(1).getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('.passage').count(),0);
  assert.equal(await page.locator('#hero').getAttribute('data-effect'),'rhythm');
  style.journey.format='cinema';
  style.effects.story='wipe';
  const film=await request('presets',{draftId:edited.draftId,content,style});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('data:text/html;charset=utf-8,'+encodeURIComponent(film.html)+'#story');
  const title=page.locator('#story .scene-text.in h2 b').first();
  assert.equal(await title.evaluate(el=>getComputedStyle(el).animationName,undefined,{timeout:4500}),'unmask-type');
  assert.deepEqual(errors,[]);
});

test('a single matching cover is independent from the index and honours no-photo briefs', async () => {
  const {journey,content} = structuredClone(samples.find(item=>item.id==='reef'));
  journey.cover = content.items[0].art = 'graphic';
  const options = {
    apiKey:'local-fixture', limits:{}, ledger:{ reserve() {}, finish() {} },
    fetchImpl: async () => Response.json({ status:'completed',usage:{input_tokens:5,output_tokens:10,total_tokens:15},
      output:[{type:'message',role:'assistant',content:[{type:'output_text',text:JSON.stringify({journey,content})}]}] }),
  };
  for (const photoPreference of ['', 'no']) {
    const brief = {genre:'other',purpose:'水族館',name:'潮',photoPreference};
    const draft = await generatePreset({brief,preset:'d'},undefined,{...options,edition:2});
    assert.equal(draft.style.journey.cover,photoPreference?'graphic':'whale');
    assert.equal(draft.html.includes('--art-whale:url('),!photoPreference);
    assert.equal(draft.style.journey.format,'poster');
    assert.ok(draft.html.includes('class="dive" href="#collection"'));
    assert.ok(draft.html.indexOf('<section id="collection"')<draft.html.indexOf('<section id="story"'));
    assert.equal(draft.content.items[0].scene,'octopus');
    assert.equal(draft.content.items[0].art,'graphic');
  }
});

test('offline C cover responds to taps and chapters work in both directions with reduced motion', async t => {
  const request = await setup(t);
  const { html } = await request('presets', { id:'music' });
  const browser = await chromium.launch(await chromiumOptions());
  t.after(() => browser.close());
  const page = await browser.newPage({ offline:true, reducedMotion:'reduce', viewport:{width:390,height:576} });
  page.setDefaultTimeout(3500);
  await page.setContent(html);
  assert.equal(await page.locator('.freeze').getAttribute('aria-pressed'),'true');
  assert.equal(await page.evaluate(()=>document.getAnimations().length),0);
  await page.locator('.discover').click();
  assert.equal(await page.locator('.meter b').textContent(),'02');
  await page.locator('.jump a').nth(3).click();
  await page.waitForSelector('.scene.is-current[data-scene=orbit]');
  await page.locator('.jump a').first().click();
  await page.waitForSelector('.scene.is-current[data-scene=sound]');
  assert.ok(await page.locator('.plates').evaluate(node=>node.getBoundingClientRect().bottom < innerHeight));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
});
