import assert from 'node:assert/strict';
import { test, before, after } from 'node:test';
import { readFileSync } from 'node:fs';
import { serveGlobe, launchGlobeBrowser } from './globe-browser.mjs';
import { screenPoint, RAD } from '../learning/hologram-globe/renderer.mjs';

let browser, server, base;
const lesson = '/learning/hologram-globe/';
const news = JSON.parse(readFileSync(new URL('../learning/hologram-globe/news.json', import.meta.url)));

before(async () => {
  ({ server, base } = await serveGlobe());
  browser = await launchGlobeBrowser();
});
after(async () => {
  await browser?.close();
  server?.close();
});

async function open(
  t,
  {
    instance = browser,
    width = 390,
    height = 844,
    touch = true,
    js = true,
    reduce = false,
    beforeLoad,
  } = {}
) {
  const page = await instance.newPage({
    viewport: { width, height },
    deviceScaleFactor: touch ? 2 : 1,
    isMobile: touch,
    hasTouch: touch,
    javaScriptEnabled: js,
    reducedMotion: reduce ? 'reduce' : 'no-preference',
  });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('request', (req) => {
    if (/^https?:/.test(req.url()) && !req.url().startsWith(base + '/')) errors.push(req.url());
  });
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  if (beforeLoad) await beforeLoad(page);
  await page.goto(base + lesson);
  if (js) await page.waitForSelector('#app.ready');
  return page;
}

test('one-screen phone and tablet layout, enlarged text, and all 250 selectable atlas coordinates', async (t) => {
  const p = await open(t);
  assert.equal(await p.locator('#world').getAttribute('data-renderer'), 'webgl2');
  const mismatches = await p.evaluate(async () => {
    const { makeAtlas, RAD } = await import('./renderer.mjs');
    const image = new Image();
    image.src = './earth.png';
    await image.decode();
    const map = makeAtlas(image);
    const coordinates = await (await fetch('./coordinates.json')).json();
    const check = () =>
      Object.entries(coordinates)
        .filter(([, [id, x, y]]) => map.at(x * RAD, y * RAD) !== id)
        .map(([k]) => k);
    const first = check();
    map.compact();
    return first.concat(check());
  });
  assert.deepEqual(mismatches, []);
  for (const [width, height] of [
    [320, 568],
    [360, 640],
    [390, 844],
    [394, 712],
    [480, 320],
    [844, 390],
    [768, 1024],
    [1440, 900],
  ]) {
    await p.setViewportSize({ width, height });
    for (const scale of [1, 1.25]) {
      const result = await p.evaluate(async (scale) => {
        const selectors = '#home,#name,#english,#facts dt,#facts dd,.hint,#more';
        document.querySelectorAll(selectors).forEach((el) => {
          if (el.dataset.originalStyle != null) el.style.cssText = el.dataset.originalStyle;
          el.dataset.originalStyle = el.style.cssText;
          if (scale > 1)
            el.style.setProperty(
              'font-size',
              parseFloat(getComputedStyle(el).fontSize) * scale + 'px',
              'important'
            );
        });
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        const bounds = (el) => el.getBoundingClientRect();
        const bad = [
          ...document.querySelectorAll(
            'header .icon,#home,#dismiss,#more,#zoomIn,#zoomOut,#name,#facts dd,#tag'
          ),
        ]
          .filter((el) => {
            const rect = bounds(el);
            return (
              !rect.width ||
              rect.x < -0.5 ||
              rect.right > innerWidth + 0.5 ||
              rect.y < -0.5 ||
              rect.bottom > innerHeight + 1 ||
              (el.id !== 'tag' && el.matches('a,button') && rect.height < 43.9)
            );
          })
          .map((el) => el.id || el.tagName);
        const earth = bounds(document.querySelector('#world'));
        return {
          bad,
          w: document.documentElement.scrollWidth,
          h: document.documentElement.scrollHeight,
          earth: Math.min(earth.width, earth.height),
        };
      }, scale);
      const label = JSON.stringify({ width, height, scale, result });
      assert.ok(!result.bad.length && result.w <= width + 1 && result.h <= height + 1, label);
      assert.ok(result.earth >= Math.min(width, height) * 0.57, label);
    }
  }
});

test('real screen tap, country details and references, news expiry, search and interrupted flight', async (t) => {
  const p = await open(t, {
    beforeLoad: async (p) => p.clock.setFixedTime(new Date(news.checkedAt + 'T00:00:00Z')),
  });
  assert.equal(await p.textContent('#name'), 'イタリア共和国');
  await p.tap('#more');
  assert.match(await p.textContent('#product'), /パルマ|チーズ|バルサミコ/);
  assert.ok(await p.locator('#population').innerText());
  assert.equal(await p.locator('#headlines a').count(), news.countries.IT?.length ?? 0);
  assert.match(decodeURIComponent(await p.getAttribute('#news', 'href')), /イタリア\+when:30d/);
  await p.tap('#sources summary:first-child >> nth=0');
  assert.ok((await p.locator('#sourceLinks a').count()) >= 3);
  await p.tap('#details .back');
  const box = await p.locator('#world').boundingBox();
  const point = screenPoint(29 * RAD, 27 * RAD, {
    cx: box.x + box.width / 2,
    cy: box.y + box.height / 2,
    lon: 11 * RAD,
    lat: 34.8 * RAD,
    radius: Math.min(box.width * 0.482, box.height * 0.493),
  });
  await p.touchscreen.tap(point.x, point.y);
  assert.equal(await p.textContent('#tag'), 'エジプト');
  await p.tap('#find');
  assert.equal(await p.locator('#results button').count(), 250);
  await p.fill('#query', '東京');
  await p.keyboard.press('Enter');
  assert.equal(await p.isVisible('#finder'), false);
  await p.tap('#help');
  await p.tap('#guide .back');
  await p.waitForFunction(
    () =>
      document.querySelector('#tag').textContent === '日本' && !document.querySelector('#pointer').hidden
  );
  assert.equal(await p.textContent('#capital'), '東京');
  await p.clock.setFixedTime(new Date(Date.parse(news.checkedAt) + 35 * 86400000));
  await p.tap('#more');
  assert.equal(await p.locator('#headlines a').count(), 0);
  assert.ok(await p.isVisible('#news'));
  await p.tap('#details .back');
  await p.tap('#home');
  assert.equal(await p.textContent('#capital'), 'ローマ');
  await p.tap('#dismiss');
  await p.tap('#spin');
  assert.equal(await p.getAttribute('#spin', 'aria-label'), '自転を開始');
  await p.tap('#browse');
  await p.fill('#query', 'not a real place');
  assert.equal(await p.locator('#results button').count(), 0);
  await p.fill('#query', 'Singapore');
  await p.tap('#results button:first-child');
  assert.equal(await p.textContent('#tag'), 'シンガポール');
});

test('touch drag changes rendered pixels, two-finger gestures zoom, and animation can be paused', async (t) => {
  const p = await open(t);
  const cdp = await p.context().newCDPSession(p);
  const send = (type, points) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y], i) => ({ x, y, id: i + 1 })),
    });
  const surface = p.locator('#world');
  const before = await surface.screenshot();
  // Move Italy beyond the horizon even if the pointer is released with zero inertia.
  await send('touchStart', [[365, 300]]);
  for (let i = 1; i <= 10; i++) await send('touchMove', [[365 - 34 * i, 300]]);
  await send('touchEnd', []);
  await p.waitForFunction(() => document.querySelector('#pointer').hidden);
  assert.ok(!before.equals(await surface.screenshot()));
  await send('touchStart', [
    [165, 300],
    [225, 300],
  ]);
  for (let i = 1; i <= 6; i++)
    await send('touchMove', [
      [165 - 7 * i, 300],
      [225 + 7 * i, 300],
    ]);
  await send('touchEnd', []);
  await p.waitForSelector('#zoomOut:enabled');
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.tap('#home');
  await p.tap('#dismiss');
  assert.equal(await p.getAttribute('#spin', 'aria-label'), '自転を開始');
  await p.tap('#spin');
  const spinning = await surface.screenshot();
  await p.waitForTimeout(320);
  assert.ok(!spinning.equals(await surface.screenshot()), 'spin advances rendered pixels');
  await p.tap('#spin');
  await p.waitForTimeout(250);
  const still = await surface.screenshot();
  await p.waitForTimeout(250);
  assert.ok(still.equals(await surface.screenshot()), 'pause stops on one frame');
});

test('WebGL-disabled software fallback, mouse, keyboard and missing news', async (t) => {
  const cpu = await launchGlobeBrowser(true);
  const p = await open(t, {
    instance: cpu,
    width: 1280,
    height: 820,
    touch: false,
    reduce: true,
    beforeLoad: (p) => p.route('**/news.json', (route) => route.abort()),
  });
  t.after(() => cpu.close());
  assert.equal(await p.getAttribute('#world', 'data-renderer'), 'canvas2d');
  await p.mouse.move(480, 360);
  await p.mouse.down();
  await p.mouse.move(250, 340, { steps: 5 });
  await p.mouse.up();
  await p.mouse.wheel(0, -250);
  await p.waitForSelector('#zoomOut:enabled');
  await p.locator('#world').press('Home');
  await p.waitForSelector('#zoomOut:disabled');
  await p.keyboard.press('/');
  await p.fill('#query', 'JP');
  await p.keyboard.press('Enter');
  await p.click('#more');
  assert.equal(await p.textContent('#detailName'), '日本国');
  assert.equal(await p.locator('#headlines a').count(), 0);
  assert.ok(await p.isVisible('#news'));
  await p.keyboard.press('Escape');
  await p.click('nav[aria-label="教材の出口"] a');
  await p.waitForURL(base + '/learning/');
});

test('non-script file preview explains how to open the lesson instead of indefinite loading', async (t) => {
  const p = await open(t, { js: false });
  assert.ok(await p.isVisible('.noScript'));
  assert.ok(await p.isVisible('#poster'));
  assert.ok(!(await p.isVisible('#loading')));
  assert.equal(await p.textContent('#name'), 'イタリア共和国');
});
