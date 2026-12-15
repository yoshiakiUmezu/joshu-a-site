import { createHash, randomBytes } from 'node:crypto';
import { access, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { COVER_IDS, MAX_HTML_BYTES } from './engine.mjs';
import { chromiumOptions } from './chromium.mjs';
import { journeySources } from './presets/journey/render.mjs';

const idPattern = /^[a-f0-9]{48}$/;
const fail = (status, message) => Object.assign(new Error(message), { status });
const notFound = () => fail(404, '確認対象が見つかりません。');
const privateFile = { mode: 0o600 };

async function launchBrowser() {
  const { chromium } = await import('playwright');
  return chromium.launch(await chromiumOptions());
}

async function compose(browser, html, choice) {
  if (choice === 'auto') return html;
  // Run the same editor code against three in-memory resources. The draft is
  // an argument to DOMParser inside composeArtwork, never an active document.
  const origin = 'http://studio.invalid';
  const modulePath = '/studio/artwork.js';
  const artPath = '/studio/art/' + choice + '.webp';
  const resources = new Map([
    [origin + '/', { contentType: 'text/html', body: '<!doctype html><title>Studio</title>' }],
    [origin + modulePath, { contentType: 'text/javascript', body: await readFile(new URL('./ui/artwork.js', import.meta.url)) }],
    [origin + artPath, { contentType: 'image/webp', body: await readFile(new URL('./art/' + choice + '.webp', import.meta.url)) }],
  ]);
  const context = await browser.newContext({ serviceWorkers: 'block' });
  try {
    await context.route('**/*', route => {
      const resource = resources.get(route.request().url());
      return resource ? route.fulfill(resource) : route.abort();
    });
    const page = await context.newPage();
    await page.goto(origin);
    return await page.evaluate(async ({ html, choice, modulePath }) => {
      const { composeArtwork } = await import(modulePath);
      return composeArtwork(html, choice);
    }, { html, choice, modulePath });
  } finally {
    await context.close();
  }
}

async function withRenderedPage(browser, html, viewport, inspect, scale = 1, journey = false) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: scale, reducedMotion: 'reduce', javaScriptEnabled: journey, offline: true, serviceWorkers: 'block' });
  try {
    await context.route('**/*', route => route.abort());
    const page = await context.newPage();
    if (journey) {
      // The local renderer alone can opt in. Enforce the shipped runtime hash independently of the HTML.
      const url = 'https://studio.invalid/';
      await page.route(url, route => route.fulfill({ contentType:'text/html; charset=utf-8', body:html,
        headers:{'Content-Security-Policy':`default-src 'none'; script-src ${journeySources}; img-src data:; font-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'`} }));
      await page.goto(url);
    } else await page.setContent(html, { waitUntil: 'load' });
    return await inspect(page);
  } finally {
    await context.close();
  }
}

// A single full-page capture would paint the sticky canvas only once, leaving the other scenes empty.
async function freezeScenes(page) {
  await page.evaluate(async () => {
    const stage = document.querySelector('.stage');
    const tick = () => new Promise(resolve => requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    await document.fonts.ready;
    for (const section of document.querySelectorAll('.water')) {
      section.scrollIntoView({behavior:'instant',block:'center'});
      await tick();
      const layer = stage.cloneNode(true);
      Object.assign(layer.style,{position:'absolute',inset:'0',height:'100%',margin:'0'});
      const source = stage.querySelector('canvas');
      layer.querySelector('canvas').getContext('2d').drawImage(source,0,0);
      section.prepend(layer);
    }
    stage.hidden = true;
    document.querySelector('.gauge').style.display = 'none';
    scrollTo({top:0,behavior:'instant'});
    await tick();
  });
}

// Use the unscaled mobile context after both first views. Keep the sticky
// canvas and its background intact, hiding the copy without changing layout.
async function captureSubjects(page, previews) {
  const { plan, photo } = await page.evaluate(() => ({
    plan: JSON.parse(document.body.dataset.plan), photo: !document.body.classList.contains('abstract'),
  }));
  // Chapters without a dedicated frame use the desktop anchors in stage.js.
  const { format, layout } = plan;
  const right = layout === 'right';
  const centers = format === 'folio' ? { hero:[right ? .28 : .72,.52], story:[.30,.50], aside:[.70,.50] }
    : format === 'poster' ? { hero:[right ? .31 : .69,.50], story:[.50,.35], aside:[.33,.53] }
    : { hero:[right ? .29 : layout === 'center' ? .82 : .71,.46], story:[.81,.52], aside:[.70,.48] };
  if (photo && layout === 'center' && format !== 'folio') centers.hero = [.5,.5];
  await page.addStyleTag({ content: 'header,.gauge,.ocean>section{visibility:hidden!important}' });
  for (const id of ['hero', 'story', 'aside']) {
    // A school of fish or a trail of leaves can span the whole stage.
    const scattered = id !== 'hero' && ['fish','leaf','petal','spark','note','facet','grain'].includes(plan[id].subject);
    await page.setViewportSize(scattered ? { width: 512, height: 512 } : { width: 1440, height: 844 });
    const clip = await page.evaluate(async ({ id, center: [cx, cy] }) => {
      const section = document.querySelector('#' + id + '.water');
      const canvas = document.querySelector('.stage canvas');
      if (!section?.offsetHeight || !canvas || !document.body.classList.contains('js')) return;
      section.scrollIntoView({ behavior: 'instant', block: id === 'hero' ? 'start' : 'center' });
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      if (!canvas.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return;

      const frame = section.querySelector('.art-space,.front-plate')?.getBoundingClientRect();
      const size = frame ? Math.ceil(frame.width * 1.06) : 512;
      const x = Math.round((frame ? frame.left + frame.width / 2 : innerWidth * cx) - size / 2);
      const y = Math.round((frame ? frame.top + frame.height / 2 : innerHeight * cy) - size / 2);
      if (x < 0 || y < 0 || x + size > innerWidth || y + size > innerHeight) return;
      const pixels = canvas.getContext('2d').getImageData(x, y, size, size).data;
      if (!pixels.some((v, i) => i % 4 === 3 && v > 50)) return;
      return { x, y, width: size, height: size };
    }, { id, center: scattered ? [.5,.5] : centers[id] });
    if (!clip) return;
    const snap = async () => 'data:image/jpeg;base64,' + (await page.screenshot({
      type:'jpeg',quality:75,clip,animations:'disabled',
    })).toString('base64');
    const rest = await snap();
    if (!plan[id].artwork || !plan[id].enabled) {
      previews.push(rest);
      continue;
    }
    // Hold the real keyboard control at the same point in both candidates. An
    // ordinary timed screenshot could catch a different phase on a slower PC.
    await page.evaluate(async id => {
      const button = document.querySelector('#'+id+' button');
      document.querySelector('.pause').click();
      for (let n=0;n<3;n++) button.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight'}));
      if (!button.closest('.scrub')) throw new Error('Motion control missing');
      for (let i=0;i<4;i++) await new Promise(requestAnimationFrame);
    },id);
    const action = await snap();
    previews.push(await page.evaluate(async ({id,rest,action}) => {
      document.querySelector('#'+id+' button').dispatchEvent(new KeyboardEvent('keyup',{key:'ArrowRight'}));
      document.querySelector('.pause').click();
      const pair = document.createElement('canvas');
      pair.width=768;pair.height=384;
      const ctx = pair.getContext('2d');
      for (const [i,src] of [rest,action].entries()) {
        const image = new Image();
        image.src=src;await image.decode();
        ctx.drawImage(image,i*384,0,384,384);
      }
      return pair.toDataURL('image/jpeg',.8);
    },{id,rest,action}));
  }
}

async function screenshot(browser, html, viewport, journey) {
  return withRenderedPage(browser, html, viewport, async page => {
    if (journey) await freezeScenes(page);
    const size = await page.evaluate(async () => {
      await Promise.all([document.fonts.ready, ...Array.from(document.images, image => image.decode())]);
      return {
        width: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
        height: Math.max(document.documentElement.scrollHeight, document.body.scrollHeight, window.innerHeight),
      };
    });
    if (size.width > viewport.width || size.height > 16_000) {
      throw fail(422, 'プレビューが表示幅または保存可能なページ高（16,000px）を超えています。');
    }
    return await page.screenshot({ type: 'jpeg', quality: 85, fullPage: true, animations: 'disabled', timeout: 10_000 });
  },1,journey);
}

// Sample visible CSS animations during a no-click scroll. Progress alone does
// not rate design quality; give the reviewer the observed names and locations.
async function inspectMotion(page) {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  try {
    const distance = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    const steps = Math.min(60, Math.max(12, Math.ceil(distance / 90)));
    const bands = [new Set(), new Set(), new Set()];
    const previous = await page.evaluateHandle(() => new Map());
    for (let i = 0; i <= steps; i++) {
      await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), distance * i / steps);
      await page.waitForTimeout(45);
      const changing = await page.evaluate(last => {
        const names = [];
        for (const animation of document.getAnimations()) {
          const target = animation.effect?.target;
          if (!(target instanceof Element) || !animation.animationName) continue;
          const rect = target.getBoundingClientRect();
          if (!rect.width || !rect.height || rect.bottom <= 0 || rect.top >= innerHeight ||
              rect.right <= 0 || rect.left >= innerWidth) continue;
          const progress = animation.effect.getComputedTiming().progress;
          if (progress !== null && last.has(animation) && last.get(animation) !== progress) names.push(animation.animationName);
          last.set(animation, progress);
        }
        return names;
      }, previous);
      const band = bands[Math.min(2, Math.floor(i * 3 / (steps + 1)))];
      for (const name of changing) band.add(name);
    }
    await previous.dispose();
    return bands.map(band => [...band].slice(0, 10));
  } finally {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  }
}

// Diagnostic only: an unavailable browser must not discard a paid draft.
export async function inspectDraft(html, previews, captureEnding = false, measure = Boolean(previews), journey = false) {
  let browser;
  try {
    browser = await launchBrowser();
    const issues = [];
    const proofs = journey && previews && !captureEnding && !measure ? [] : null;
    let motion;
    let visibleChars;
    const disclosuresTested = [];
    for (const width of [1440, 768, 390]) {
      const findings = await withRenderedPage(browser, html, { width, height: 844 }, async page => {
        const notes = await page.evaluate(() => {
          const notes = [];
          const overflow = Math.max(document.body.scrollWidth, document.documentElement.scrollWidth) - innerWidth;
          if (overflow > 1) notes.push('ページが横に' + overflow + 'pxはみ出します');
          if ([...document.images].some(image => !image.complete || !image.naturalWidth)) notes.push('読み込めない画像があります');
          if ([...document.querySelectorAll('.studio-mast a')].some(link => {
            const box = link.closest('.studio-first-link') || link;
            return box.getBoundingClientRect().width > 0 && box.scrollWidth > box.clientWidth + 1;
          })) notes.push('ヘッダーのリンク名が途中で切れています');
          if ([...document.querySelectorAll('a[href^="#"]')].some(link => !document.getElementById(link.hash.slice(1)))) notes.push('移動先のないリンクがあります');
          return notes;
        });
        if (journey) {
          const problems = await page.evaluate(async () => {
            const notes = [];
            await document.fonts.ready;
            if (!document.body.classList.contains('js')) notes.push('演出を起動できませんでした');
            if ([...document.querySelectorAll('header a, .brand span')].some(el => el.clientWidth && el.scrollWidth>el.clientWidth+2))
              notes.push('ナビゲーションの文字が途中で切れています');
            const slides = document.querySelectorAll('.captions article');
            if (slides.length>1) {
              document.querySelector('.next').click();
              if (slides[1].hidden) notes.push('図版を切り替えられません');
              document.querySelector('.prev').click();
            }
            return notes;
          });
          notes.push(...problems);
        }
        if (width === 390) {
          if (measure) {
            motion = await inspectMotion(page);
            visibleChars = await page.locator('main').evaluate(main => {
              const hidden = [...main.querySelectorAll('footer,nav')].map(node => [node, node.style.display]);
              for (const [node] of hidden) node.style.display = 'none';
              const count = Array.from(main.innerText.replace(/\s/g, '')).length;
              for (const [node, display] of hidden) node.style.display = display;
              return count;
            });
          }
          const disclosures = await page.locator('details > summary:first-child').all();
          for (const summary of disclosures.slice(0, 6)) {
            if (!await summary.isVisible()) continue;
            const details = summary.locator('..');
            const initial = await details.evaluate(node => node.open);
            try {
              const chars = node => Array.from(node.innerText.replace(/\s/g, '')).length;
              const before = measure && await details.evaluate(chars);
              await summary.click({ timeout: 1200 });
              if (await details.evaluate(node => node.open) === initial) throw new Error();
              const after = measure && await details.evaluate(chars);
              await summary.click({ timeout: 1200 });
              if (await details.evaluate(node => node.open) !== initial) throw new Error();
              if (measure) disclosuresTested.push({ label: (await summary.innerText()).trim().slice(0, 80),
                extraCharsWhenOpen: initial ? before - after : after - before });
            } catch {
              notes.push('開閉できない案内があります');
              break;
            }
          }
          await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
        }
        if (previews && width !== 768) {
          if (proofs) {
            const ready = await page.evaluate(async () => {
              await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
              return document.body.classList.contains('js') &&
                document.querySelector('.stage canvas')?.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
            });
            if (!ready) return notes;
          }
          const shot = await page.screenshot({ type: 'jpeg', quality: 65, animations: 'disabled',
            fullPage: !proofs && width === 1440 && await page.evaluate(() => document.documentElement.scrollHeight <= 6000) });
          (proofs ?? previews).push('data:image/jpeg;base64,' + shot.toString('base64'));
          if (proofs && width === 390) await captureSubjects(page, proofs);
          if (captureEnding && width === 390) {
            await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
            const ending = await page.screenshot({ type: 'jpeg', quality: 52, animations: 'disabled' });
            previews.push('data:image/jpeg;base64,' + ending.toString('base64'));
          }
        }
        return notes;
      }, previews && width === 1440 ? 0.5 : 1, journey);
      issues.push(...findings.map(note => width + 'px幅：' + note));
    }
    if (proofs?.length === 5) previews.push(...proofs);
    return motion ? { checked: true, issues, motion, visibleChars, disclosuresTested } : { checked: true, issues };
  } catch {
    return { checked: false, issues: [] };
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
}

async function hasMarker(path) {
  try { await access(path); return true; }
  catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

async function mark(path) {
  try { await writeFile(path, '', { ...privateFile, flag: 'wx' }); }
  catch (error) { if (error.code !== 'EEXIST') throw error; }
}

export function createDeliveryStore(root) {
  let rendering = false;

  async function get(id) {
    if (!idPattern.test(id)) throw notFound();
    const dir = join(root, id);
    let info;
    try { info = JSON.parse(await readFile(join(dir, 'offer.json'), 'utf8')); }
    catch (error) {
      if (error.code === 'ENOENT') throw notFound();
      throw error;
    }
    const status = await hasMarker(join(dir, 'released')) ? 'released'
      : await hasMarker(join(dir, 'confirmed')) ? 'confirmed' : 'review';
    return { ...info, status };
  }

  return {
    async create({ name, html, choice = 'auto', style }, expectedHash) {
      if (typeof name !== 'string' || !name.trim() || name.length > 120 ||
          typeof html !== 'string' || !html || Buffer.byteLength(html) > MAX_HTML_BYTES ||
          (choice !== 'auto' && !COVER_IDS.includes(choice))) throw fail(400, '制作内容または素材を確認してください。');
      if (rendering) throw fail(409, '別のプレビューを作成しています。少し待ってから再実行してください。');
      rendering = true;
      let browser;
      let timer;
      let staging;
      try {
        try { browser = await launchBrowser(); }
        catch { throw fail(503, 'プレビュー用のChromiumを起動できません。ブラウザーの設定を確認してください。'); }
        timer = setTimeout(() => { browser.close().catch(() => {}); }, 30_000);
        const finalHtml = await compose(browser, html, choice);
        if (Buffer.byteLength(finalHtml) > MAX_HTML_BYTES) throw fail(413, '納品用HTMLがサイズ上限を超えています。');
        if (expectedHash !== undefined && createHash('sha256').update(finalHtml).digest('hex') !== expectedHash) {
          throw fail(409, '表示内容が更新されています。制作画面で確認し直してください。');
        }
        const journey = style?.journey?.enabled === true;
        const desktop = await screenshot(browser, finalHtml, { width: 1280, height: 768 },journey);
        const mobile = await screenshot(browser, finalHtml, { width: 390, height: 844 },journey);
        clearTimeout(timer);
        const info = { id: randomBytes(24).toString('hex'), name: name.trim(), createdAt: new Date().toISOString() };
        await mkdir(root, { recursive: true, mode: 0o700 });
        staging = await mkdtemp(join(root, '.snapshot-'));
        await writeFile(join(staging, 'index.html'), finalHtml, privateFile);
        await writeFile(join(staging, 'desktop.jpg'), desktop, privateFile);
        await writeFile(join(staging, 'mobile.jpg'), mobile, privateFile);
        await writeFile(join(staging, 'offer.json'), JSON.stringify(info), privateFile);
        await rename(staging, join(root, info.id));
        staging = undefined;
        return { ...info, status: 'review' };
      } catch (error) {
        if (error.status) throw error;
        throw fail(500, '確認用の画像またはHTMLを保存できませんでした。ページの内容と保存先を確認してください。');
      } finally {
        clearTimeout(timer);
        try {
          await browser?.close();
          if (staging) await rm(staging, { recursive: true, force: true });
        } finally {
          rendering = false;
        }
      }
    },
    async list() {
      let entries;
      try { entries = await readdir(root, { withFileTypes: true }); }
      catch (error) { if (error.code === 'ENOENT') return []; throw error; }
      const items = await Promise.all(entries.filter(e => e.isDirectory() && idPattern.test(e.name)).map(e => get(e.name)));
      return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));
    },
    get,
    async confirm(id) {
      const offer = await get(id);
      if (offer.status === 'review') await mark(join(root, id, 'confirmed'));
      return get(id);
    },
    async release(id) {
      const offer = await get(id);
      if (offer.status === 'review') throw fail(409, '購入前確認を完了してください。');
      if (offer.status === 'confirmed') await mark(join(root, id, 'released'));
      return get(id);
    },
    async asset(id, kind) {
      const offer = await get(id);
      if (kind === 'download' && offer.status !== 'released') throw fail(403, 'このHTMLはまだダウンロードできません。');
      if (kind !== 'desktop' && kind !== 'mobile' && kind !== 'download') throw notFound();
      return readFile(join(root, id, kind === 'download' ? 'index.html' : kind + '.jpg'));
    },
  };
}
