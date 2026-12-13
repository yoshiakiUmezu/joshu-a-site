import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { MAX_HTML_BYTES } from '../engine.mjs';

const read = path => readFileSync(new URL(path, import.meta.url));
const script = read('page.js').toString().replaceAll('\r\n', '\n').trim();
const css = read('page.css').toString();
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
function artwork(items) {
  let remaining = 178 * 1024;
  return [...new Set(items.map(item => item.art))].map(id => {
    if (id === 'graphic') return '';
    const bytes = read((id.startsWith('film-') ? '' : '../art/') + id + '.webp');
    if (bytes.length > remaining) return '';
    remaining -= bytes.length;
    return `--art-${id}:url(data:image/webp;base64,${bytes.toString('base64')});`;
  }).join('');
}

export function renderPreset({ brief, content:c, style }, theme) {
  const { variants:v, motion:m, mainColor, subColor } = style;
  const name = escape(brief.name);
  const attrs = key => `id="${key}" data-effect="${style.effects[key]}" class="${key} ${v[key] ? 'b' : 'a'} ${m[key] ? 'move' : 'still'}"`;
  const art = i => `style="--picture:var(--art-${c.items[i].art},var(--abstract));--i:${i}"`;
  const all = fn => c.items.map(fn).join('');
  const total = number(c.items.length - 1);
  const label = { film:'PROGRAM', food:'MENU', salon:'STYLE', studio:'INDEX' }[theme];
  const detail = (i, text = '詳しく見る') => `<button class="detail" data-show="${i}">${text}<span aria-hidden="true">↗</span></button>`;
  const brand = `<a class="brand" href="#hero"><i aria-hidden="true"></i>${name}</a>`;
  const nav = `<nav aria-label="ページ内"><a href="#collection">${escape(c.collection)}</a><a href="#story">読みもの</a><a href="#contact">ご案内</a></nav>`;
  const header = `<header ${attrs('header')}>${brand}${nav}<button class="menu" aria-expanded="false">メニュー<span></span></button></header>`;
  const kicker = `<p class="kicker">${escape(c.kicker)}</p>`;
  // Keep two short phrases together on narrow screens, without forcing long or hand-broken lines.
  const phrases = c.headline.match(/^([^、\n]{2,8}、)([^、\n]{2,9})$/u);
  const headline = phrases
    ? `<h1><span>${escape(phrases[1])}</span><span>${escape(phrases[2])}</span></h1>`
    : `<h1>${escape(c.headline)}</h1>`;
  const lead = `<p class="lead">${escape(c.lead)}</p>`;
  const stamp = `<svg class="seal" viewBox="0 0 120 120" aria-hidden="true"><defs><path id="rim" d="M60 60m-43 0a43 43 0 1 1 86 0a43 43 0 1 1 -86 0"/></defs>
    <circle cx="60" cy="60" r="59"/><text><textPath href="#rim" textLength="265">${label}　✳　${total}　／　${label}　✳　${total}　／　</textPath></text>
    <path d="M37 60H82M60 37V83M44 44L76 76M44 76L76 44"/></svg>`;
  const first = c.items[0];
  const hero = v.hero === 0 ? `<section ${attrs('hero')}>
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

  const collection = `<section ${attrs('collection')}>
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
  const html = `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${policy}"><title>${name} | ${escape(c.kicker)}</title>
<style>:root{--main:${mainColor};--sub:${subColor};--on-main:${foreground(mainColor)};--on-sub:${foreground(subColor)};--ink:${foreground(mainColor) === '#fff' ? 'color-mix(in srgb,var(--main) 65%,#0c151a)' : '#1a2326'};${artwork(c.items)}}
${css}</style></head><body class="${theme}">${header}<main>${hero}${collection}${story}${contact}</main>${footer}${dialogs}<script>${script}</script></body></html>`;
  if (Buffer.byteLength(html) > MAX_HTML_BYTES) throw Object.assign(new Error('画像込みのHTMLが300 KiBを超えました。'), { status:413 });
  return html;
}
