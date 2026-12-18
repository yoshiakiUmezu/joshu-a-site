import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { MAX_HTML_BYTES } from '../engine.mjs';
import { scene, sceneCSS } from './scenes.mjs';

const read = path => readFileSync(new URL(path, import.meta.url));
const script = ['surface.js','page.js'].map(file => read(file).toString().replaceAll('\r\n', '\n').trim()).join('\n');
const css = read('page.css').toString();
const motionCss = read('motion.css').toString();
export const scriptHash = 'sha256-' + createHash('sha256').update(script).digest('base64');
const policy = `default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src '${scriptHash}'; base-uri 'none'; form-action 'none'`;

const escape = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const number = i => String(i + 1).padStart(2,'0');
function foreground(hex) {
  const [r,g,b] = hex.slice(1).match(/../g).map(pair => {
    const c = parseInt(pair,16) / 255;
    return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
  });
  return .2126*r + .7152*g + .0722*b > .18 ? '#080908' : '#fff';
}

// Each local image is embedded once even when reused in the index and modal.
export function artwork(items, limit) {
  const remaining = Math.min(178 * 1024 * 4/3, limit);
  const embed = (id, bytes) => '--art-' + id + ':url(data:image/webp;base64,' + bytes.toString('base64') + ');';
  const pictures = new Map();
  for (const {art:id} of items) {
    if (id === 'graphic' || pictures.has(id)) continue;
    const folder = id.startsWith('film-') || id === 'whale' ? '' : '../art/';
    pictures.set(id, embed(id, read(folder + id + '.webp')));
  }
  // First shrink the largest stock image. Preserve the cover-first order and
  // free room for the user's own photos before asking them to downsize.
  let total = [...pictures.values()].reduce((n, rule) => n + rule.length, 0);
  for (const [id, rule] of [...pictures].sort((a,b) => b[1].length - a[1].length)) {
    if (total <= remaining) break;
    const compact = new URL('compact/' + id + '.webp', import.meta.url);
    if (!existsSync(compact)) continue;
    const smaller = embed(id, readFileSync(compact));
    total += smaller.length - rule.length;
    pictures.set(id, smaller);
  }
  return [...pictures.values()].join('');
}

export function renderPreset({ brief, content:c, style }, theme) {
  const { variants:v, motion:m, mainColor, subColor } = style;
  const name = escape(brief.name);
  const hasScenes = v.hero === 2 || v.collection === 2;
  const attrs = key => `id="${key}" data-effect="${style.effects[key]}" class="${key} ${'abc'[v[key]]} ${m[key] ? 'move' : 'still'}"`;
  const art = i => `style="--picture:var(--art-${c.items[i].art},var(--abstract));--i:${i}"`;
  const all = fn => c.items.map(fn).join('');
  const total = number(c.items.length - 1);
  const label = { film:'PROGRAM', food:'MENU', salon:'STYLE', studio:'INDEX' }[theme];
  const detail = (i, text = '詳しく見る') => `<button class="detail" data-show="${i}">${text}<span aria-hidden="true">↗</span></button>`;
  const emblems = {
    rain:'M25 1C20 11 12 17 12 25a13 13 0 0 0 26 0C38 17 30 11 25 1ZM25 37q6-7 0-15t0-19M9 32C-5 36 0 43 25 43s30-7 16-11M8 46q17 7 34 0',
    bloom:'M25 49Q-10 38 5 14Q25 21 25 49Q25 21 45 14Q60 38 25 49ZM25 49Q5 20 25 3Q45 20 25 49Z',
    beat:'M3 22V32M9 14V40M15 18V36M21 5V49M27 11V43M33 19V35M39 14V40M45 23V31',
    prism:'M3 15L25 3L47 15V40L25 51L3 40ZM3 15L25 27L47 15M25 27V51M14 9L36 21V45',
    stars:'M25 2Q25 26 48 27Q25 28 25 52Q25 28 2 27Q25 26 25 2ZM33 11H45M39 5V17M6 42H16M11 37V47',
    breeze:'M2 14Q13 5 25 14T48 14M2 26Q13 17 25 26T48 26M2 38Q13 29 25 38T48 38',
  };
  const mark = hasScenes
    ? `<svg aria-hidden="true" viewBox="0 0 50 54" fill="none" stroke="currentColor" stroke-width="2.3"><path d="${emblems[style.motif]}"/></svg>`
    : '<i aria-hidden="true"></i>';
  const brand = `<a class="brand" href="#hero">${mark}${name}</a>`;
  const nav = `<nav aria-label="ページ内"><a href="#collection">${escape(c.collection)}</a><a href="#story">読みもの</a><a href="#contact">ご案内</a></nav>`;
  const freeze = hasScenes ? '<button class="freeze" aria-label="動きを止める" aria-pressed="false">Ⅱ</button>' : '';
  const header = `<header ${attrs('header')}>${brand}${nav}${freeze}<button class="menu" aria-expanded="false">メニュー<span></span></button></header>`;
  const kicker = `<p class="kicker">${escape(c.kicker)}</p>`;
  // Keep two short phrases together on narrow screens, without forcing long or hand-broken lines.
  const phrases = c.headline.match(/^([^、。\n]{2,8}[、。])([^、\n]{2,9})$/u);
  const headline = phrases
    ? `<h1><span>${escape(phrases[1])}</span><span>${escape(phrases[2])}</span></h1>`
    : `<h1>${escape(c.headline)}</h1>`;
  const lead = `<p class="lead">${escape(c.lead)}</p>`;
  const stamp = `<svg class="seal" viewBox="0 0 120 120" aria-hidden="true"><defs><path id="rim" d="M60 60m-43 0a43 43 0 1 1 86 0a43 43 0 1 1 -86 0"/></defs>
    <circle cx="60" cy="60" r="59"/><text><textPath href="#rim" textLength="265">${label}　✳　${total}　／　${label}　✳　${total}　／　</textPath></text>
    <path d="M37 60H82M60 37V83M44 44L76 76M44 76L76 44"/></svg>`;
  const first = c.items[0];
  const cues = {rain:'波紋を広げる',bloom:'花をひらく',beat:'リズムを刻む',prism:'光を切り替える',stars:'星を巡る',breeze:'風を送る'};
  const hero = v.hero === 2 ? `<section ${attrs('hero')} data-art="${[...new Set(c.items.map(item=>item.art))].join(' ')}" ${art(0)}>
    <canvas aria-hidden="true"></canvas>
    <div class="cover">${kicker}${headline}<a class="down" href="#collection">SCROLL <span>↓</span></a></div>
    <button class="discover"><i></i>${cues[style.motif]}</button>
    <div class="meter" aria-hidden="true"><b>01</b><i></i><small></small></div>
  </section>` : v.hero === 0 ? `<section ${attrs('hero')}>
    <div class="cover">${kicker}${headline}${lead}<a class="down" href="#collection">${escape(c.collection)}<span>↓</span></a></div>
    <div class="prints"><div class="print" ${art(0)}><div class="image"></div>
      <div class="caption"><span>01 / ${total}</span>${escape(first.title)}<span>${escape(first.label)}</span></div></div>${stamp}</div>
    <div class="stops">${all((item,i) => `<a href="#item-${i}" ${art(i)}><small>${number(i)}</small><b>${escape(item.label)}</b>${escape(item.title)}</a>`)}</div>
    </section>` : `<section ${attrs('hero')} aria-label="${escape(c.collection)}">
    <div class="stage">${all((item,i) => `<article class="slide${i === 0 ? ' is-active' : ''}" ${art(i)} ${i ? 'inert' : ''}>
      <div class="image"></div><div class="bill"><p class="kicker">${label}　${number(i)} / ${total}　 ·　${escape(item.label)}</p>
      <h2>${escape(item.title)}</h2><p>${escape(item.subtitle)}</p>${detail(i)}</div></article>`)}
      ${c.items.length > 1 ? `<div class="controls">
        <div class="dots">${all((item,i) => `<button data-index="${i}" aria-label="${escape(item.title)}" aria-pressed="${!i}">${number(i)}</button>`)}</div>
        <button data-step="-1" aria-label="前へ">←</button><button class="pause" aria-label="自動切替を停止">Ⅱ</button><button data-step="1" aria-label="次へ">→</button>
      </div>` : ''}</div>
    <div class="statement">${kicker}${headline}${lead}</div></section>`;

  const collection = v.collection === 2 ? `<section ${attrs('collection')}>
    <div class="section-head"><div><p class="kicker">01　/　${label}</p><h2>${escape(c.collection)}</h2></div><p>${escape(c.intro)}</p></div>
    <div class="sequence">
      <div class="exhibit"><div class="plates">${all((item,i) => `<div class="scene${i?'':' is-current'}" data-scene="${item.scene}">${scene(item.scene,i)}</div>`)}</div>
      <div class="jump">${all((item,i) => `<a href="#item-${i}" aria-label="${escape(item.title)}"${i?'':' aria-current="true"'}>${number(i)}</a>`)}</div></div>
      <div class="chapters">${all((item,i) => `<article id="item-${i}" class="chapter">
        <p class="index"><span>${number(i)} / ${total}</span>${escape(item.label)}</p>
        <h3>${escape(item.title)}</h3><p>${escape(item.body)}</p><p class="note">${escape(item.subtitle)}</p>
        <p class="meta">${escape(item.meta)}</p></article>`)}</div>
    </div>
    <div class="ribbon" aria-hidden="true">${`<span>${name}　✳　${escape(c.collection)}　✳　</span>`.repeat(4)}</div>
  </section>` : `<section ${attrs('collection')}>
    <div class="section-head"><div><p class="kicker">01　/　${label}</p><h2>${escape(c.collection)}</h2></div><p>${escape(c.intro)}</p></div>
    <div class="list">${all((item,i) => `<article class="entry" id="item-${i}" ${art(i)}>
      <div class="image"></div><div class="entry-copy"><p class="index"><span>${number(i)} / ${total}</span>${escape(item.label)}</p>
      <h3>${escape(item.title)}</h3><p>${escape(item.subtitle)}</p><p class="meta">${escape(item.meta)}</p>
      ${detail(i)}</div></article>`)}</div>
    </section>`;
  const story = `<section ${attrs('story')}><p class="kicker">02　/　JOURNAL</p>
    ${[c.storyTitle,c.asideTitle].map((title,i) => `<article ${art((i+1)%c.items.length)}>
      <div class="image"></div><div class="prose"><span>№ ${number(i)}</span><h2>${escape(title)}</h2><p>${escape(i ? c.aside : c.story)}</p></div></article>`).join('')}</section>`;
  const contact = `<section ${attrs('contact')}><div><p class="kicker">03　/　INFORMATION</p>
    <h2>${escape(c.contactTitle)}</h2></div><div><p>${escape(c.contact)}</p><a href="#collection" class="down">${escape(c.collection)}へ<span>↑</span></a></div></section>`;
  const footer = `<footer ${attrs('footer')}>${brand}${nav}<p>${escape(c.footer)}</p><a href="#hero" class="top">TOP　↑</a></footer>`;
  const dialogs = all((item,i) => `<dialog aria-labelledby="detail-${i}" ${art(i)}><button class="close" aria-label="閉じる">×</button>
    <div class="image"></div><div class="prose"><p class="index">${escape(item.label)}</p>
    <h2 id="detail-${i}">${escape(item.title)}</h2><p>${escape(item.body)}</p><p class="meta">${escape(item.meta)}</p>
    <button class="back">←　元の場所に戻る</button></div></dialog>`);
  const head = `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${policy}"><title>${name} | ${escape(c.kicker)}</title>
<style>:root{--main:${mainColor};--sub:${subColor};--on-main:${foreground(mainColor)};--on-sub:${foreground(subColor)};--ink:${foreground(mainColor) === '#fff' ? 'color-mix(in srgb,var(--main) 65%,#0c151a)' : '#1a2326'};`;
  const after = `}
${css}${hasScenes ? motionCss : ''}${v.collection===2 ? sceneCSS : ''}</style></head>
<body class="${theme}"${hasScenes ? ` data-motif="${style.motif}"` : ''}>${header}<main>${hero}${v.hero===2 ? `<p class="opening">${escape(c.lead)}</p>` : ''}${collection}${story}${contact}</main>${footer}${v.collection===2 && v.hero!==1 ? '' : dialogs}<script>${script}</script></body></html>`;
  const html = head + artwork(c.items, MAX_HTML_BYTES - Buffer.byteLength(head + after)) + after;
  if (Buffer.byteLength(html) > MAX_HTML_BYTES) throw Object.assign(new Error('画像込みのHTMLが300 KiBを超えました。'), { status:413 });
  return html;
}
