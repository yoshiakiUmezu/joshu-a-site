// 手動更新: node scripts/refresh-globe-news.mjs
// 出典: 外務省「報道発表」「国・地域」 https://www.mofa.go.jp/mofaj/annai/legalmatters/index.html
import { readFile, rename, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const ORIGIN = 'https://www.mofa.go.jp';
const AREA = ORIGIN + '/mofaj/area/index.html';
const PRESS = ORIGIN + '/mofaj/press/release/index.html';
const LESSON = new URL('../learning/hologram-globe/', import.meta.url);
const day = 86400000;
const jstToday = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);

function areaCodes(html, countries) {
  const names = new Map([
    ['アフガニスタン・イスラム共和国', 'AF'],
    ['英国（グレートブリテン及び北アイルランド連合王国）', 'GB'],
  ]);
  for (const [code, place] of Object.entries(countries)) {
    names.set(place.official, code);
    names.set(place.name, code);
  }
  const map = new Map();
  const links = /<a href="(?:\/mofaj\/area\/)?([\w-]+)\/index\.html">([^<]+)<\/a>/g;
  for (const [, slug, name] of html.matchAll(links)) {
    const code = names.get(name.trim());
    if (countries[code]) map.set(slug, code);
  }
  if (!map.size) throw Error('外務省の国・地域一覧を確認できません。');
  return { slugs: map, names };
}

function articleUrls(html) {
  const urls = new Set();
  const links = /<a href="(\/mofaj\/press\/release\/press[a-z]*_[\d_]+\.html)">([^<]+)<\/a>/g;
  for (const [, path, title] of html.matchAll(links)) {
    if (!title.startsWith('人事異動')) urls.add(ORIGIN + path);
  }
  if (!urls.size || urls.size > 300) throw Error('外務省の報道発表一覧を確認してください。');
  return urls;
}

// 発表一覧の日付には年がない。年をまたいでも正しい記事日付を使うため、本文から取得する。
function readArticle(html, url, checkedAt) {
  const title = html.match(/<title>([^<>]{1,200})｜外務省<\/title>/)?.[1]
    .replaceAll('&amp;', '&').replace(/\s+/g, ' ').trim();
  const dateParts = html.match(/<div class="rightalign">令和(\d+)年(\d+)月(\d+)日<\/div>/);
  if (!title || !dateParts) throw Error('本文から外務省の見出し・発表日を確認できません。' + url);
  const [, year, month, date] = dateParts;
  const iso = [2018 + Number(year), month.padStart(2, '0'), date.padStart(2, '0')].join('-');
  const timestamp = Date.parse(iso);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== iso) {
    throw Error('不正な発表日です。' + url);
  }
  const age = Date.parse(checkedAt) - timestamp;
  if (age < 0 || age >= 30 * day) return null;
  return { date: iso, title, url };
}

// 通信は更新時に直列で実行する。教材を閲覧する端末から外務省へ自動接続しない。
async function loadPage(url) {
  await delay(500);
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw Error('外務省ページの取得に失敗しました。' + response.status + ' ' + url);
  return response.text();
}

export async function buildNews(countries, load = loadPage, checkedAt = jstToday()) {
  const fetchHtml = async url => (await load(url)).replace(/<!--[\s\S]*?-->/g, '');
  const codes = areaCodes(await fetchHtml(AREA), countries);
  const urls = articleUrls(await fetchHtml(PRESS));
  const grouped = {};
  for (const url of urls) {
    const html = await fetchHtml(url);
    const article = readArticle(html, url, checkedAt);
    if (!article) continue;

    // 国名の部分一致は使わず、「関連リンク」か資金協力記事の「基礎データ」を採用。
    const related = html.match(/<div class="relatedlink-section">([\s\S]*?)<\/div>/)?.[1] ?? '';
    const places = new Set();
    for (const [, slug] of related.matchAll(/href="\/mofaj\/area\/([\w-]+)\/index\.html"/g)) {
      if (codes.slugs.has(slug)) places.add(codes.slugs.get(slug));
    }
    for (const [, name] of html.matchAll(/[（［]参考\d*[）］]([^<]+?)基礎データ</g)) {
      const code = codes.names.get(name.trim());
      if (countries[code]) places.add(code);
    }
    // 発表元の日本には国別ページがないため、日本の取り組み・訪日を明示した発表を選ぶ。
    const lead = html.match(/<div class="read-text">[\s\S]*?<p>([\s\S]*?)<\/p>/)?.[1] ?? '';
    if (countries.JP && (/日本|訪日/.test(article.title) || /日本の|我が国の/.test(lead))) places.add('JP');
    for (const code of places) (grouped[code] ??= []).push(article);
  }
  const result = {};
  for (const code of Object.keys(grouped).sort()) {
    result[code] = grouped[code].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  }
  if (!Object.keys(result).some(code => code !== 'JP')) {
    throw Error('直近30日分の関連国リンクを確認できません。既存データを保持します。');
  }
  return { checkedAt, countries: result };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const countries = JSON.parse(await readFile(new URL('countries.json', LESSON), 'utf8'));
  const snapshot = await buildNews(countries);
  const tmp = new URL('news.json.tmp', LESSON);
  await writeFile(tmp, JSON.stringify(snapshot, null, 2) + '\n');
  await rename(tmp, new URL('news.json', LESSON));
  console.log(snapshot.checkedAt, Object.keys(snapshot.countries).length + 'の国・地域を更新しました。');
}
