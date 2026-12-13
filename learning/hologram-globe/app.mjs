import {
  RAD,
  TAU,
  clamp,
  mod,
  screenPoint,
  geographic,
  makeAtlas,
  createWebGL,
  createCPU,
  drawSpace,
} from './renderer.mjs';
import { countrySearch, dataLinks, recentNews, newsSearch } from './model.mjs';

const $ = (id) => document.getElementById(id);
async function read(name) {
  const response = await fetch('./' + name);
  if (!response.ok) throw new Error(name + ' ' + response.status);
  return name.endsWith('.json') ? response.json() : response.text();
}
async function start() {
  const planet = new Image();
  planet.src = './earth.png';
  const [countries, locations, flags, references, credits, news] = await Promise.all([
    read('countries.json'),
    read('coordinates.json'),
    read('flags.json'),
    read('references.json'),
    read('credits.txt'),
    read('news.json').catch(() => ({ countries: {} })),
    planet.decode(),
  ]);
  setup({ countries, locations, flags, references, credits, news, planet });
}

function setup({ countries, locations, flags, references, credits, news, planet }) {
  const ids = Object.fromEntries(Object.entries(locations).map(([k, v]) => [v[0], k]));
  const prefersQuiet = matchMedia('(prefers-reduced-motion: reduce)');
  const touch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  const view = { lon: 11 * RAD, lat: 34.8 * RAD, zoom: 1, id: locations.IT[0] };
  const pointers = new Map();
  const fmt = new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 2 });
  const sky = $('sky'),
    finder = $('finder'),
    details = $('details');
  let canvas = $('world'),
    draw,
    atlas,
    selected = 'IT',
    flight,
    gesture,
    frame = 0,
    lastFrame = 0,
    restTimer = 0;
  let speedX = 0,
    speedY = 0,
    freeSpin = false,
    settleTimer;
  let zoomPending = false,
    spinPaused = prefersQuiet.matches;
  const findCountries = countrySearch(countries);
  const guide = $('guide');
  const normLon = (l) => mod(l + Math.PI, TAU) - Math.PI;
  const limitLat = (l) => clamp(l, -89.95 * RAD, 89.95 * RAD);
  const text = (id, t) => ($(id).textContent = t);
  const hint = () => text('hintText', touch ? 'スワイプで回転' : 'ドラッグで回転');
  hint();
  text('zoomHint', touch ? 'ピンチで拡大' : 'ホイールで拡大');
  text('credits', credits);
  const fitting = (id, val, base, budget, minimum) => {
    text(id, val);
    const len = [...val].reduce((n, ch) => n + (/[\x00-\x7F]/.test(ch) ? 0.61 : 1), 0);
    $(id).style.fontSize = clamp((base * budget) / len, minimum, base) + 'cqw';
  };
  function showSummary(code) {
    const c = countries[code];
    document.querySelector('.card').hidden = !c;
    document.querySelector('.explore').hidden = !!c;
    if (!c) {
      $('pointer').hidden = true;
      return;
    }
    $('flag').src = flags[code];
    $('flag').alt = c.name + 'の旗';
    const primary = c.official.length > 17 ? c.name : c.official;
    fitting('name', primary, 5.83, 10.1, 3.75);
    fitting('english', c.en, 3.46, 7.2, 2.26);
    $('english').style.letterSpacing = c.en.length > 12 ? '.12em' : '.33em';
    const first = (s) => s.split('、')[0];
    fitting('capital', first(c.capital), 4.25, 6.25, 3.12);
    fitting('language', first(c.language), 4.25, 5.85, 3.12);
    fitting('currency', first(c.currency), 4.25, 6, 3.12);
    text('tag', c.name);
    $('tag').setAttribute('aria-label', c.name + 'の詳細を開く');
  }
  function externalLink({ title, url }) {
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = title;
    return link;
  }
  function showNews(c) {
    const items = recentNews(news, selected);
    const rows = items.map((item) => {
      const link = externalLink(item);
      const time = document.createElement('time');
      time.dateTime = item.date;
      time.textContent = item.date.replaceAll('-', '.') + '　外務省';
      link.prepend(time);
      return link;
    });
    $('headlines').replaceChildren(...rows);
    $('newsSource').hidden = !rows.length;
    text(
      'newsSource',
      rows.length
        ? '外務省の発表をもとに助手Aが編集（' + news.checkedAt.replaceAll('-', '.') + ' 確認）'
        : ''
    );
    $('news').href = newsSearch(c.name);
    text('newsNote', '「' + c.name + '」の関連記事を Google ニュースで検索します。');
  }
  function showDetails() {
    if (!selected) return;
    const c = countries[selected];
    $('detailFlag').src = flags[selected];
    text('region', c.region);
    text('detailName', c.official);
    text('fullCapital', c.capital);
    text('fullLanguage', c.language);
    text('fullCurrency', c.currency);
    $('local').hidden = !c.product;
    const items = (c.product || '').split('、');
    $('product').replaceChildren(
      ...items.map((item, i) => {
        const span = document.createElement('span');
        span.textContent = item + (i === items.length - 1 ? '' : '、');
        return span;
      })
    );
    text('population', c.population == null ? '—' : fmt.format(c.population) + ' 人');
    text('area', c.area == null ? '—' : fmt.format(c.area) + ' km²');
    text('popYear', c.year ? c.year + '年' : c.popSource || '');
    text('areaYear', c.areaYear ? c.areaYear + '年' : c.areaSource || '');
    showNews(c);
    $('sourceLinks').replaceChildren(...dataLinks(c, references, selected).map(externalLink));
    details.querySelectorAll('details').forEach((node) => (node.open = false));
    details.showModal();
    $('detailScroll').scrollTop = 0;
  }
  function placeMarker() {
    if (!selected) {
      $('pointer').hidden = true;
      return;
    }
    const [, lng, lat] = locations[selected];
    const pt = screenPoint(lng * RAD, lat * RAD, view),
      p = $('pointer'),
      tag = $('tag');
    if (!pt.visible || pt.x < 4 || pt.x > view.w - 4 || pt.y < 12 || pt.y > view.h - 10) {
      p.hidden = true;
      return;
    }
    p.hidden = false;
    const size = clamp(view.base * 0.067, 12, 19);
    p.style.setProperty('--size', size + 'px');
    const len = countries[selected].name.length;
    const leader = clamp(view.base * 0.24, 24, 68);
    const limit = view.w * 0.5 - leader * 0.86 - 6;
    const labelSize = clamp(limit / (len * 1.04 + 1), Math.min(size, 12), size);
    const labelWidth = Math.min(limit, (len * 1.04 + 1) * labelSize + 2);
    tag.style.fontSize = labelSize + 'px';
    tag.style.maxWidth = limit + 'px';
    const dir = pt.x + labelWidth + leader * 0.86 < view.w - 4 ? 1 : -1;
    const up = pt.y > leader * 0.53 + size * 1.8;
    p.style.setProperty('--leader', leader + 'px');
    p.style.setProperty('--dir', dir);
    p.style.left = pt.x + 'px';
    p.style.top = pt.y + 'px';
    p.querySelector('b').style.transform = 'scaleX(' + dir + ') rotate(' + (up ? -32 : 32) + 'deg)';
    tag.style[dir === 1 ? 'right' : 'left'] = 'auto';
    tag.style[dir === 1 ? 'left' : 'right'] = leader * 0.85 + 'px';
    tag.style.top = (up ? -1 : 1) * leader * 0.53 + 'px';
  }
  function render(fast = false) {
    if (!draw || !view.w) return;
    view.radius = view.base * view.zoom;
    $('zoomIn').disabled = view.zoom >= 6.5;
    $('zoomOut').disabled = view.zoom <= 1;
    $('spin').hidden = !!selected || view.zoom > 1.1;
    draw(view, fast);
    placeMarker();
  }
  function resize() {
    const { width: w, height: h } = sky.getBoundingClientRect();
    if (!w || !h) return;
    const base = Math.min(w * 0.482, h * 0.493);
    const dpr = Math.min(2.9, Math.max(devicePixelRatio, 2.0), 1760 / Math.max(w, h));
    Object.assign(view, { w, h, cx: w / 2, cy: h / 2, base, dpr });
    drawSpace($('space'), view);
    render();
  }
  function schedule() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(step);
  }
  function step(now) {
    frame = 0;
    const dt = clamp((now - lastFrame) / 1000, 0.001, 0.05);
    lastFrame = now;
    let moving = false;
    if (flight) {
      const k = clamp((now - flight.start) / flight.duration, 0, 1);
      const t = k * k * (3 - 2 * k);
      view.lon = flight.x + flight.dx * t;
      view.lat = flight.y + flight.dy * t;
      view.zoom = flight.zoom + flight.dz * t;
      if (k >= 1) {
        flight = null;
        view.lon = normLon(view.lon);
      } else moving = true;
    } else if (!pointers.size) {
      if (Math.abs(speedX) + Math.abs(speedY) > 0.02) {
        view.lon = normLon(view.lon + speedX * dt);
        view.lat = limitLat(view.lat + speedY * dt);
        speedX *= Math.exp(-5.7 * dt);
        speedY *= Math.exp(-5.7 * dt);
        moving = true;
      } else if (freeSpin && !spinPaused && !finder.open && !details.open && !guide.open) {
        view.lon = normLon(view.lon + 0.038 * dt);
        moving = true;
      }
    }
    render(moving || pointers.size > 0 || zoomPending);
    if (moving) schedule();
  }
  function stopSpin() {
    clearTimeout(restTimer);
    freeSpin = false;
    speedX = speedY = 0;
  }
  function pause() {
    stopSpin();
    flight = null;
  }
  function idle() {
    clearTimeout(restTimer);
    if (!selected && !spinPaused && !pointers.size && view.zoom <= 1.1) {
      restTimer = setTimeout(() => {
        freeSpin = true;
        schedule();
      }, 2800);
    }
  }
  function flyTo(x, y, zoom = 1) {
    pause();
    const dx = normLon(x - view.lon),
      dy = y - view.lat;
    if (prefersQuiet.matches) {
      Object.assign(view, { lon: x, lat: y, zoom });
      render();
      return;
    }
    flight = {
      x: view.lon,
      y: view.lat,
      dx,
      dy,
      start: performance.now(),
      duration: 380 + Math.min(520, Math.hypot(dx, dy) * 220),
      zoom: view.zoom,
      dz: zoom - view.zoom,
    };
    schedule();
  }
  function choose(code, source = 'tap') {
    if (!locations[code]) return;
    selected = code;
    const [id, lng, lat] = locations[code];
    view.id = id;
    showSummary(code);
    const z =
      source === 'home'
        ? 1
        : source === 'search'
          ? clamp(140 / Math.sqrt(countries[code].area || 1e6), 1, 3.7)
          : clamp(view.zoom, 1, 5);
    flyTo((lng - 1.42 / z) * RAD, limitLat((lat - 7.4 / z) * RAD), z);
  }
  function deselect() {
    pause();
    selected = null;
    view.id = 0;
    showSummary(null);
    idle();
    schedule();
  }
  function pick(x, y) {
    if (!atlas) return;
    const find = (x, y) => {
      const geo = geographic(x, y, view);
      return geo && ids[atlas.at(geo.lon, geo.lat)];
    };
    let code = find(x, y);
    if (!code && geographic(x, y, view)) {
      // Snap just-offshore taps to the closest coast, never over a direct land hit.
      for (let dist = 1; dist <= (touch ? 7 : 3) && !code; dist += 1.5) {
        for (let j = 0; j < 12 && !code; j++) {
          code = find(x + dist * Math.cos((j * TAU) / 12), y + dist * Math.sin((j * TAU) / 12));
        }
      }
    }
    if (code) choose(code);
    else if (selected) deselect();
    else idle();
  }
  function pair() {
    const [a, b] = Array.from(pointers.values());
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
  }
  function pan(dx, dy) {
    const a = view.lon,
      b = view.lat;
    view.lon = normLon(a - (dx / (view.radius * Math.max(0.36, Math.cos(b)))) * 0.96);
    view.lat = limitLat(b + (dy / view.radius) * 0.96);
    return [normLon(view.lon - a), view.lat - b];
  }
  function zoomBy(factor, x, y) {
    const pre = geographic(x, y, view);
    view.zoom = clamp(view.zoom * factor, 1, 6.5);
    view.radius = view.base * view.zoom;
    const post = geographic(x, y, view);
    if (pre && post) {
      view.lat = limitLat(view.lat + pre.lat - post.lat);
      view.lon = normLon(view.lon + pre.lon - post.lon);
    }
  }
  function bindCanvas() {
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || pointers.size >= 2) return;
      pause();
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) {
        gesture = { x: e.clientX, y: e.clientY, time: e.timeStamp, moved: false };
      } else {
        gesture.moved = true;
        gesture.pair = pair();
      }
    });
    canvas.addEventListener('pointermove', (e) => {
      const prev = pointers.get(e.pointerId);
      if (!prev || !gesture) return;
      if (!gesture.moved && Math.hypot(gesture.x - e.clientX, gesture.y - e.clientY) < 4) return;
      gesture.moved = true;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const p = pair(),
          q = gesture.pair,
          box = sky.getBoundingClientRect();
        zoomBy(p.d / q.d, p.x - box.left, p.y - box.top);
        pan(p.x - q.x, p.y - q.y);
        gesture.pair = p;
      } else {
        const dt = Math.max(0.008, (e.timeStamp - gesture.time) / 1000);
        const [dx, dy] = pan(e.clientX - prev.x, e.clientY - prev.y);
        if (!prefersQuiet.matches) {
          speedX = clamp(speedX * 0.35 + (dx / dt) * 0.65, -4, 4);
          speedY = clamp(speedY * 0.35 + (dy / dt) * 0.65, -2, 2);
        }
      }
      gesture.time = e.timeStamp;
      schedule();
    });
    function end(e) {
      if (!pointers.delete(e.pointerId) || !gesture) return;
      if (pointers.size > 0) {
        gesture.time = e.timeStamp;
        speedX = speedY = 0;
        return;
      }
      const g = gesture;
      gesture = null;
      if (!g.moved && e.type === 'pointerup') {
        const b = sky.getBoundingClientRect();
        pick(e.clientX - b.left, e.clientY - b.top);
      } else {
        if (e.type !== 'pointerup' || e.timeStamp - g.time > 85) speedX = speedY = 0;
        idle();
        schedule();
      }
    }
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
      canvas.addEventListener(type, end);
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        pause();
        const box = sky.getBoundingClientRect();
        zoomBy(
          Math.exp(-clamp(e.deltaY * (e.deltaMode ? 20 : 1) * 0.0016, -0.35, 0.35)),
          e.clientX - box.left,
          e.clientY - box.top
        );
        zoomPending = true;
        clearTimeout(settleTimer);
        settleTimer = setTimeout(() => {
          zoomPending = false;
          idle();
          schedule();
        }, 130);
        schedule();
      },
      { passive: false }
    );
    canvas.addEventListener('keydown', (e) => {
      const step = (6 * RAD) / view.zoom;
      if (
        !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '=', '-', 'Enter', 'Home', '0'].includes(
          e.key
        )
      )
        return;
      e.preventDefault();
      pause();
      if (e.key === 'ArrowRight') view.lon = normLon(view.lon + step);
      if (e.key === 'ArrowLeft') view.lon = normLon(view.lon - step);
      if (e.key === 'ArrowUp') view.lat = limitLat(view.lat + step);
      if (e.key === 'ArrowDown') view.lat = limitLat(view.lat - step);
      if (e.key === '+' || e.key === '=') zoomBy(1.3, view.cx, view.cy);
      if (e.key === '-') zoomBy(1 / 1.3, view.cx, view.cy);
      if (e.key === 'Home' || e.key === '0') choose('IT', 'home');
      if (e.key === 'Enter') pick(view.cx, view.cy);
      idle();
      schedule();
    });
  }
  function list() {
    const found = findCountries($('query').value);
    const area = $('results'),
      root = document.createDocumentFragment();
    if (!found.length) {
      const p = document.createElement('p');
      p.textContent = '該当する国・地域がありません。';
      root.append(p);
    }
    for (const key of found) {
      const b = document.createElement('button'),
        img = document.createElement('img'),
        label = document.createElement('span'),
        sub = document.createElement('small');
      img.src = flags[key];
      img.alt = '';
      img.loading = 'lazy';
      label.textContent = countries[key].name;
      sub.textContent = countries[key].en;
      label.append(sub);
      b.append(img, label);
      b.addEventListener('click', () => {
        finder.close();
        choose(key, 'search');
      });
      root.append(b);
    }
    area.replaceChildren(root);
    area.scrollTop = 0;
  }
  function search() {
    stopSpin();
    $('query').value = '';
    finder.showModal();
    $('query').focus();
    list();
  }
  $('query').addEventListener('input', list);
  $('query').addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      $('results').querySelector('button')?.click();
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      $('results').querySelector('button')?.focus();
    }
  });
  function syncSpin() {
    const label = spinPaused ? '自転を開始' : '自転を一時停止';
    $('spin').setAttribute('aria-label', label);
    $('spin').title = label;
    $('spin')
      .querySelector('path')
      .setAttribute('d', spinPaused ? 'M8 5l11 7-11 7z' : 'M9 6v12M15 6v12');
  }
  syncSpin();
  $('spin').onclick = () => {
    pause();
    spinPaused = !spinPaused;
    syncSpin();
    if (!spinPaused) {
      freeSpin = true;
      schedule();
    }
  };
  function changeZoom(amount) {
    pause();
    zoomBy(amount, view.cx, view.cy);
    render();
    idle();
  }
  $('zoomIn').onclick = () => changeZoom(1.4);
  $('zoomOut').onclick = () => changeZoom(1 / 1.4);
  $('help').onclick = () => {
    stopSpin();
    guide.showModal();
    guide.querySelector('.guideBody').scrollTop = 0;
  };
  $('visitJapan').onclick = () => {
    guide.close();
    choose('JP', 'search');
  };
  $('home').onclick = () => choose('IT', 'home');
  $('dismiss').onclick = deselect;
  $('more').onclick = $('tag').onclick = showDetails;
  $('find').onclick = $('browse').onclick = search;
  for (const box of [finder, details, guide]) {
    box.querySelector('.back').onclick = () => box.close();
    box.addEventListener('click', (e) => {
      if (e.target === box) box.close();
    });
    box.addEventListener('close', idle);
  }
  document.addEventListener('keydown', (e) => {
    if (finder.open || details.open || guide.open) return;
    if (e.key === 'Escape' && selected) deselect();
    if (e.key === '/' && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      search();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else schedule();
  });
  prefersQuiet.addEventListener('change', () => {
    stopSpin();
    if (flight) {
      view.lon = normLon(flight.x + flight.dx);
      view.lat = flight.y + flight.dy;
      view.zoom = flight.zoom + flight.dz;
      flight = null;
    }
    spinPaused = prefersQuiet.matches;
    syncSpin();
    idle();
    render();
  });
  function switchToCPU() {
    const replacement = canvas.cloneNode(false);
    canvas.replaceWith(replacement);
    canvas = replacement;
    if (!atlas.pixels) atlas = makeAtlas(planet);
    draw = createCPU(canvas, atlas);
    canvas.dataset.renderer = 'canvas2d';
    pointers.clear();
    gesture = null;
    bindCanvas();
    resize();
  }
  showSummary('IT');
  atlas = makeAtlas(planet);
  try {
    draw = createWebGL(canvas, atlas);
  } catch (error) {
    console.warn(error);
  }
  if (!draw) switchToCPU();
  else {
    atlas.compact();
    canvas.dataset.renderer = 'webgl2';
    canvas.addEventListener('webglcontextlost', switchToCPU, { once: true });
    bindCanvas();
  }
  new ResizeObserver(resize).observe(sky);
  resize();
  $('poster').hidden = true;
  $('loading').hidden = true;
  $('app').classList.add('ready');
}
export { start };
