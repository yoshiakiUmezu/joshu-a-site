import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { recentNews, countrySearch, newsSearch, dataLinks } from '../learning/hologram-globe/model.mjs';
import { screenPoint, geographic, RAD } from '../learning/hologram-globe/renderer.mjs';

const load = (name) =>
  JSON.parse(
    readFileSync(new URL('../learning/hologram-globe/' + name + '.json', import.meta.url), 'utf8')
  );
const countries = load('countries');
const locations = load('coordinates');
const flags = load('flags');
const references = load('references');

test('all map ids, flags, data and source links agree', () => {
  const codes = Object.keys(countries).sort();
  assert.equal(codes.length, 250);
  assert.deepEqual(Object.keys(locations).sort(), codes);
  assert.deepEqual(Object.keys(flags).sort(), codes);
  const ids = new Set();
  for (const code of codes) {
    const c = countries[code];
    const [id, lon, lat] = locations[code];
    assert.ok(!ids.has(id) && id > 0 && id <= 250 && Math.abs(lon) <= 180 && Math.abs(lat) <= 90, code);
    ids.add(id);
    for (const field of ['name', 'official', 'en', 'capital', 'language', 'currency', 'region', 'iso3'])
      assert.ok(c[field], code + ' ' + field);
    assert.ok(Number.isInteger(c.population) && c.population >= 0, code);
    assert.ok((c.area > 0 && Number.isFinite(c.area)) || c.area === null, code);
    assert.match(flags[code], /^data:image\/svg\+xml;base64,/);
    const svg = Buffer.from(flags[code].split(',')[1], 'base64').toString();
    assert.doesNotMatch(svg, /<script|<foreignObject|href=|\son\w+=/i);
    for (const id of c.sourceIds) assert.ok(references[id]?.title, code + ' ' + id);
    for (const item of dataLinks(c, references, code)) {
      const url = new URL(item.url);
      assert.equal(url.protocol, 'https:');
      if (url.hostname === 'data.worldbank.org') assert.equal(url.searchParams.get('locations'), code);
    }
    assert.equal(Boolean(c.sourceIds.length), Boolean(c.product));
    assert.equal(new URL(newsSearch(c.name)).searchParams.get('q'), c.name + ' when:30d');
  }
  assert.match(countries.IT.product, /パルマ|オリーブ|チーズ|バルサミコ/);
  assert.ok(countries.JP.product);
  assert.equal(countries.IT.capital, 'ローマ');
  assert.equal(countries.JP.capital, '東京');
});

test('country lookup understands Japanese, kana, English, capitals and short codes', () => {
  const find = countrySearch(countries);
  assert.equal(find('').length, 250);
  for (const [term, code] of [
    ['東京', 'JP'],
    ['にっぽん', 'JP'],
    ['イタリア', 'IT'],
    ['ろーま', 'IT'],
    ['italy', 'IT'],
    ['ＪＰＮ', 'JP'],
    ['US', 'US'],
    ['英国', 'GB'],
  ]) {
    assert.equal(find(term)[0], code, term);
  }
  assert.deepEqual(find('never-never-land'), []);
});

test('globe projection and hit testing round trip around poles and the date line', () => {
  for (const [lon, lat] of [
    [11, 34.8],
    [179, -75],
    [-178, 81],
    [100, 0],
    [0, -89.95],
  ]) {
    const view = { cx: 193, cy: 247, radius: 181, lon: lon * RAD, lat: lat * RAD };
    for (const [x, y] of [
      [0, 0],
      [120, 101],
      [35, -140],
      [-180, 0],
    ]) {
      const geo = geographic(view.cx + x, view.cy + y, view);
      const pixel = screenPoint(geo.lon, geo.lat, view);
      assert.ok(pixel.visible);
      assert.ok(Math.hypot(pixel.x - view.cx - x, pixel.y - view.cy - y) < 1e-6);
    }
    assert.equal(geographic(view.cx + 182, view.cy, view), undefined);
    assert.equal(screenPoint(view.lon + Math.PI, -view.lat, view).visible, false);
  }
});

test('news cutoff is midnight Japan time, with no future, malformed or non-MOFA links', () => {
  const item = { url: 'https://www.mofa.go.jp/mofaj/press/release/a.html' };
  const news = {
    countries: {
      IT: ['2026-11-13', '2026-11-14', '2026-12-13', '2026-12-14', 'bad'].map((date) => ({
        ...item,
        date,
      })),
    },
  };
  news.countries.IT.push({ date: '2026-12-13', url: 'https://www.mofa.go.jp.invalid/' });
  const at = (iso) => recentNews(news, 'IT', Date.parse(iso)).map((a) => a.date);
  assert.deepEqual(at('2026-12-13T14:59:59Z'), ['2026-12-13', '2026-11-14']);
  assert.deepEqual(at('2026-12-13T15:00:00Z'), ['2026-12-14', '2026-12-13']);
  assert.deepEqual(at('2027-03-31T00:00:00Z'), []);
  assert.deepEqual(recentNews(news, 'JP'), []);
});
