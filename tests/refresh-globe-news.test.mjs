import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { buildNews } from '../scripts/refresh-globe-news.mjs';

const places = {
  JP: { name: '日本', official: '日本国' },
  IT: { name: 'イタリア', official: 'イタリア共和国' },
  IN: { name: 'インド', official: 'インド共和国' },
  ID: { name: 'インドネシア', official: 'インドネシア共和国' },
};
const official = 'https://www.mofa.go.jp/mofaj/';
const areaIndex = '<a href="italy/index.html">イタリア共和国</a><a href="india/index.html">インド共和国</a>';
const pressPath = id => 'press/release/pressit_000001_' + id + '.html';
const link = id => '<a href="/mofaj/' + pressPath(id) + '">外務省発表</a>';
const italy = '<div class="relatedlink-section"><a href="/mofaj/area/italy/index.html">イタリア</a></div>';
const article = (when, title = '国際交流', links = italy) =>
  '<title>' + title + '｜外務省</title><div class="rightalign">令和' + when + '</div>' + links;

function fixture(articles, extra = '') {
  const pages = new Map([
    ['area/index.html', areaIndex],
    ['press/release/index.html', Object.keys(articles).map(link).join('') + extra],
    ...Object.entries(articles).map(([id, html]) => [pressPath(id), html]),
  ]);
  return async url => {
    assert.ok(url.startsWith(official));
    const path = url.slice(official.length);
    assert.ok(pages.has(path), path);
    return pages.get(path);
  };
}

test('発表日を本文の年から読み、日付順に並べて重複を除き、1地域3件までに絞る', async () => {
  const source = fixture({
    10: article('8年12月30日'),
    11: article('9年1月2日'),
    12: article('8年12月31日'),
    13: article('9年1月1日'),
    14: article('9年1月3日'),
  }, link(11) + '<a href="https://example.org/pressit_80.html">外部記事</a><!--' + link(15) + '-->');
  const result = await buildNews(places, source, '2027-01-02');
  assert.deepEqual(result.countries.IT.map(a => a.date), ['2027-01-02', '2027-01-01', '2026-12-31']);
  assert.equal(result.countries.IT[0].url, official + pressPath(11));
});

test('30日間の境界と同名部分を持つ国。国名の部分一致や欄外のリンクを採用しない', async () => {
  const source = fixture({
    21: article('8年11月13日'),
    22: article('8年11月14日', '日本とインドネシアの文化交流',
      '<p>［参考1］インドネシア共和国基礎データ<br /></p><a href="/mofaj/area/india/index.html">別の国</a>'),
    23: article('8年12月13日'),
  });
  const { countries } = await buildNews(places, source, '2026-12-13');
  assert.equal(countries.IT.length, 1);
  assert.equal(countries.IT[0].date, '2026-12-13');
  assert.equal(countries.ID[0].date, '2026-11-14');
  assert.deepEqual(countries.JP, countries.ID);
  assert.equal(countries.IN, undefined);
});

test('読めない発表や通信障害があるときは書き込み用の結果を返さない', async () => {
  for (const bad of ['', article('8年2月30日'), article('8年1月1日')]) {
    await assert.rejects(buildNews(places, fixture({ 1: bad }), '2026-03-02'));
  }
  const source = fixture({ 1: article('8年12月1日'), 2: article('8年12月2日') });
  await assert.rejects(buildNews(places, async url => {
    if (url.endsWith('_2.html')) throw Error('offline');
    return source(url);
  }, '2026-12-13'), /offline/);
});

test('掲載データは国コードに対応し、発表日と外務省の原文リンクを含む', async () => {
  const lesson = new URL('../learning/hologram-globe/', import.meta.url);
  const ids = JSON.parse(await readFile(new URL('coordinates.json', lesson), 'utf8'));
  const snapshot = JSON.parse(await readFile(new URL('news.json', lesson), 'utf8'));
  const checked = new Date(snapshot.checkedAt);
  assert.equal(checked.toISOString().slice(0, 10), snapshot.checkedAt);
  assert.ok(Object.keys(snapshot.countries).length > 0);
  for (const [code, list] of Object.entries(snapshot.countries)) {
    assert.ok(Object.hasOwn(ids, code), code);
    assert.ok(list.length > 0 && list.length <= 3, code);
    assert.equal(new Set(list.map(item => item.url)).size, list.length);
    let previous = snapshot.checkedAt;
    for (const item of list) {
      const date = new Date(item.date);
      assert.equal(date.toISOString().slice(0, 10), item.date);
      assert.ok(item.date <= previous && checked - date < 30 * 86400000);
      assert.ok(item.title.trim().length > 0 && !/[<>]/.test(item.title));
      assert.match(item.url, /^https:\/\/www\.mofa\.go\.jp\/mofaj\/press\/release\/press[a-z]*_[\d_]+\.html$/);
      previous = item.date;
    }
  }
});
