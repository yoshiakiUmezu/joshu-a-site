// News dates are calendar days in Japan, including today.
const day = 86400000;
export function recentNews(news, code, now = Date.now()) {
  const dayIndex = Math.floor((now + 9 * 3600000) / day);
  return (news.countries[code] ?? [])
    .filter((item) => {
      const age = dayIndex - Date.parse(item.date + 'T00:00:00Z') / day;
      return age >= 0 && age < 30 && /^https:\/\/www\.mofa\.go\.jp\/mofaj\//.test(item.url);
    })
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3);
}

export function newsSearch(name) {
  const url = new URL('https://news.google.com/search');
  url.searchParams.set('q', name + ' when:30d');
  url.searchParams.set('hl', 'ja');
  url.searchParams.set('gl', 'JP');
  url.searchParams.set('ceid', 'JP:ja');
  return url.href;
}

const aliases = {
  US: '米国 USA アメリカ合衆国 わしんとん',
  GB: '英国 UK ロンドン',
  JP: 'にほん にっぽん とうきょう',
  CN: 'ちゅうごく ぺきん',
  KR: 'かんこく 韓国',
  DE: '独逸',
  FR: '仏国',
  TW: 'たいわん たいぺい',
  IN: '印度',
  AE: 'UAE',
  NZ: 'ニュージーランド',
  IT: '伊太利亜',
  KP: '北朝鮮',
};
const normalize = (s) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 96))
    .replace(/[\s・.ー-]/g, '');

export function countrySearch(countries) {
  const entries = Object.keys(countries)
    .sort((a, b) => countries[a].name.localeCompare(countries[b].name, 'ja'))
    .map((code) => {
      const c = countries[code];
      const keys = [code, c.iso3, c.name, c.official, c.en, c.capital, aliases[code] || ''];
      return { code, keys: keys.map(normalize) };
    });
  return (input) => {
    const q = normalize(input);
    const hits = [[], [], []];
    for (const { code, keys } of entries) {
      if (!q || keys.includes(q)) hits[0].push(code);
      else if (keys.some((k) => k.startsWith(q))) hits[1].push(code);
      else if (keys.some((k) => k.includes(q))) hits[2].push(code);
    }
    return hits.flat();
  };
}

export function dataLinks(country, references, code) {
  const sources = [];
  for (const [source, label, indicator] of [
    [country.popSource, '人口', 'SP.POP.TOTL'],
    [country.areaSource, '面積', 'AG.SRF.TOTL.K2'],
  ]) {
    if (!source) continue;
    const url =
      source === '世界銀行'
        ? 'https://data.worldbank.org/indicator/' + indicator + '?locations=' + code
        : source === 'Natural Earth'
          ? 'https://www.naturalearthdata.com/downloads/50m-cultural-vectors/'
          : 'https://www.geonames.org/countries/';
    sources.push({ title: label + '　' + source, url });
  }
  if (code === 'GQ')
    sources.push({ title: '首都　外務省', url: 'https://www.mofa.go.jp/mofaj/area/eq_guinea/data.html' });
  for (const key of country.sourceIds) {
    const ref = references[key];
    if (ref) sources.push({ title: '名産品　' + ref.title, url: ref.url });
  }
  return sources;
}
