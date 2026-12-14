import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { MAX_HTML_BYTES } from '../../engine.mjs';
import { artwork } from '../render.mjs';
import { scene, sceneNames, sceneCSS } from '../scenes.mjs';
import { chapterOrder } from './plan.mjs';

const read = file => readFileSync(new URL(file, import.meta.url));
const source = file => read(file).toString().replaceAll('\r\n','\n');
const script = "(()=>{\n'use strict';\n" +
  ['motion.js','medusa.js','specimens.js','objects.js','kinetic.js','stage.js','ui.js'].map(source).join('\n') + '\n})();';
export const journeyHash = 'sha256-' + createHash('sha256').update(script).digest('base64');
const policy = `default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; script-src '${journeyHash}'; base-uri 'none'; form-action 'none'`;
const css = ['page.css','specimens.css','themes.css'].map(source).join('\n')
  .replace('@SPACE@',read('space.woff2').toString('base64'));
const editions = { immersive:'', folio:source('folio.css'), poster:source('poster.css') };
const spreads = { folio:source('paper.css'), poster:source('show.css') };
const galleryCSS = source('gallery.css');
const license = source('FONT-LICENSE.txt').replace(/-{2,}/g,'—');
const icons = source('icons.svg');
const esc = value => value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const text = value => esc(value).replaceAll('\n','<br>');
const num = n => String(n).padStart(2,'0');
const arrow = '<svg class="arrow" aria-hidden="true"><use href="#arrow"/></svg>';
const touch = '<svg aria-hidden="true"><use href="#touch"/></svg>';
const label = (n, value) => `<div class="kicker latin"><i></i>${n} &nbsp; / &nbsp; ${esc(value)}</div>`;

function heading(value) {
  const lines = value.replaceAll('\\n','\n').split(/\n|／/).filter(Boolean);
  if (lines.length===1 && value.length>8) {
    const cut = value.search(/[、。]/);
    if (cut>1 && cut<value.length-2) lines.splice(0,1,value.slice(0,cut+1),value.slice(cut+1));
  }
  const width = Math.max(6,...lines.map(line => Array.from(line).length));
  return `<h1 style="--line:${Math.min(10,width)}">${lines.map(line => `<span>${esc(line)}</span>`).join('')}</h1>`;
}

function picture({scene:id,art}, index, journey) {
  const {glyph} = journey;
  const drawing = ({plate1:journey.hero,plate2:journey.story,plate3:journey.aside})[id]?.artwork;
  if (drawing) {
    const layers = drawing.layers.map(({d,color,paint},i)=>{
      const line = paint==='line' || paint==='light';
      return `<path d="${d}" pathLength="1" fill="${line?'none':color}" fill-opacity="${paint==='glass'?'.6':1}"
        stroke="${line?color:'currentColor'}" stroke-width="${line?1.1:.23}" style="--step:${i*45}ms"/>`;
    });
    return `<svg class="etching" viewBox="-9 -9 118 118" stroke-linejoin="round" stroke-linecap="round" fill-rule="evenodd">${layers.join('')}</svg>`;
  }
  if (Object.hasOwn(sceneNames,id)) return scene(id,index);
  if (id==='photo' && art!=='graphic') return `<div class="photograph" style="--image:var(--art-${art},none)"><svg viewBox="0 0 100 100"><path fill="currentColor" fill-rule="evenodd" d="${glyph}"/></svg></div>`;
  if (['octopus','nautilus','angler'].includes(id)) return `<div data-specimen="${id}"></div>`;
  const count = 10 + index * 2;
  const petals = Array.from({length:count},(_,i) =>
    `<use href="#mark-${index}" transform="rotate(${360*i/count} 120 120) translate(95,5) scale(.5 1)" opacity="${(.29+.69*i/count).toFixed(2)}"/>`);
  return `<svg viewBox="0 0 240 240" class="rosette" fill="currentColor" fill-rule="evenodd">
    <defs><path id="mark-${index}" d="${glyph}"/></defs>
    <g fill="none" stroke="currentColor" stroke-width=".6" opacity=".55"><circle cx="120" cy="120" r="111" stroke-dasharray="1 3"/><circle cx="120" cy="120" r="100"/></g>
    ${petals.join('')}<use href="#mark-${index}" transform="translate(100,100) scale(.4)"/></svg>`;
}

export function renderJourney({ brief, content:c, style }) {
  const { journey:j, mainColor, subColor, motion } = style;
  const { layout, palette, meter, glyph, format='immersive' } = j;
  const cover = style.image ? 'custom' : j.cover;
  const plan = { format, layout, palette, meter, glyph, mainColor, subColor, collectionMotion:motion.collection,
    emblem:cover==='graphic' && !['fish','jelly','glyph','coffee','planet','flower','vinyl','book','bread'].includes(j.hero.subject) };
  for (const key of ['hero','story','aside']) {
    const {subject,path,touch,pace,density,artwork,action} = j[key];
    const gesture = /ひらく|開く|広げ/.test(action) ? 'open' : /たたむ|畳む|閉じ/.test(action) ? 'close'
      : /浮か|浮く|昇る|上げ/.test(action) ? 'lift' : /照ら|灯|ともす|きらめ/.test(action) ? 'shine' : undefined;
    plan[key] = { subject,path,touch,pace,density,
      artwork:artwork && {gesture:artwork.gesture??gesture,effect:artwork.effect,layers:artwork.layers},
      enabled:motion[key==='aside'?'story':key] };
  }
  const items = c.items, title = esc(brief.name);
  const parts = brief.name.split(/\s+/);
  const tag = parts.length>1 && /[^\x00-\x7f]/.test(parts[0]) ? parts.shift() : brief.purpose;
  const logo = cover==='whale' ? '<svg aria-hidden="true"><use href="#crest"/></svg>' :
    `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="58" fill="none" stroke="currentColor" stroke-width="2"/><path transform="translate(20,20) scale(.8)" fill="currentColor" fill-rule="evenodd" d="${glyph}"/></svg>`;
  const brand = `<a class="brand" href="#hero" aria-label="${title} トップへ">${logo}<span><small>${esc(tag||c.kicker)}</small>${esc(parts.join(' '))}</span></a>`;
  const folio = format==='folio', poster = format==='poster';
  const drawn = cover==='graphic' && ['hero','story','aside'].every(key=>j[key].artwork);
  const spread = drawn && (folio || poster);
  const order = chapterOrder(drawn && format);
  const number = id => num(order.indexOf(id)+1);
  const space = id => {
    const {subject,artwork} = j[id];
    const alt = subject==='glyph' && artwork?.alt;
    if (!spread&&!alt) return '';
    return `<div class="${spread?'art-space':'art-description'}" ${alt?`role="img" aria-label="${esc(alt)}"`:'aria-hidden="true"'}></div>`;
  };
  const links = { story:'見どころ', collection:esc(c.collection) };
  const gallery = j.gallery && j.gallery!=='auto' ? j.gallery : {folio:'leaf',poster:'fan',immersive:'orbit'}[format];
  const browsable = j.hero.artwork && items.length>1;
  const ribbon = value => `<div class="ribbon" aria-hidden="true">${`<span>${esc(value)}<i>✳</i></span>`.repeat(6)}</div>`;
  const headingLabel = folio ? 'Index' : poster ? 'Line up' : 'Field notes';
  const chapter = (id, title, paragraph, action) => `<section id="${id}" class="water">
    <div class="scene-text reveal">${label(number(id),j[id].caption)}
      <h2>${text(title)}</h2><p>${text(paragraph)}</p>
      ${motion.story ? `<button class="${action}">${touch}${esc(j[id].action)}</button>` : ''}
    </div>${space(id)}</section>`;
  const collection = `  <section id="collection" aria-labelledby="index-title">
    ${poster ? ribbon(c.collection) : ''}
    <div class="atlas reveal">
      <div class="atlas-head">${label(number('collection'),headingLabel)}<h2 id="index-title">${esc(c.collection)}</h2><p>${text(c.intro)}</p></div>
      <div class="plates" ${browsable?`data-turn="${gallery}"`:'aria-hidden="true"'}><div class="scope"></div><div class="drawings" aria-hidden="true">
        ${items.map((item,i)=>`<div class="scene"${i?' hidden':''}>${picture(item,i,j)}</div>`).join('')}
      </div>${browsable ? `<div class="index-tabs" role="group" aria-label="図版を選ぶ">${items.map((item,i)=>
        `<button aria-label="${num(i+1)}　${esc(item.title)}">${num(i+1)}</button>`).join('')}</div>` : ''}</div>
      <div class="captions" aria-live="polite" aria-atomic="true">
        ${items.map((item,i)=>`<article${i?' hidden':''}><small>${esc(item.label)}</small><h3>${esc(item.title)}</h3>
          <em>${esc(item.subtitle)}</em><p>${text(item.body)}</p><small>${text(item.meta)}</small></article>`).join('')}
      </div>
      <div class="pager" ${items.length===1?'hidden':''}>
        <button class="round prev" aria-label="前の項目">${arrow}</button>
        <span class="latin"><b>01</b><span><i style="width:${100/items.length}%"></i></span>${num(items.length)}</span>
        <button class="round next" aria-label="次の項目">${arrow}</button>
      </div>
    </div>
  </section>`;
  const frozen = Object.entries(motion).filter(([,enabled])=>!enabled)
    .map(([key]) => `#${key}`+(key==='story'?',#aside':'')).join(',');
  const head = `<!doctype html>
<html lang="ja"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="description" content="${esc(c.lead)}">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<title>${title} ｜ ${esc(c.headline.replaceAll('\n',''))}</title>
<style>${css}
${editions[format]}
${spread ? spreads[format] : ''}
${browsable ? galleryCSS : ''}
${items.some(item=>Object.hasOwn(sceneNames,item.scene)) ? sceneCSS : ''}
${frozen ? `:is(${frozen}),:is(${frozen}) *{animation:none!important;transition:none!important;opacity:1}` : ''}
:root{--main:${mainColor};--cyan:${subColor};--photo:${style.image ? `url("${style.image}")` : `var(--art-${cover},none)`};`;
  const tail = `}</style></head>
<body class="${format} tone-${palette} align-${layout} ${cover==='graphic'?'abstract':style.image?'custom':''} ${motion.collection?'move':''}${drawn?' drawn':''}" data-plan="${esc(JSON.stringify(plan))}">
${icons}
<a href="#story" class="skip">本文へ</a>
<header id="header">${brand}
  <nav id="links" aria-label="メインメニュー">
    ${order.filter(id=>id!=='aside').map(id=>`<a href="#${id}">${links[id]}</a>`).join('')}
    <a href="#faq">よくあるご質問</a><a href="#contact" class="guide">${esc(c.contactTitle)} ${arrow}</a>
  </nav>
  <button class="pause" aria-label="動きを止める" aria-pressed="false"><span></span></button>
  <button class="menu" aria-controls="links" aria-expanded="false" aria-label="メニューを開く"><span></span></button>
</header>
<main>
<div class="ocean">
  <div class="stage" aria-hidden="true"><div class="blue"></div><div class="surface-photo"></div><div class="shade"></div><canvas></canvas></div>
  <div class="gauge" aria-hidden="true"><span class="depth"><b>0</b> ${meter==='depth'?'m':'%'}</span><span class="ruler"><i></i></span></div>
  <section id="hero" class="water">
    ${folio ? `<div class="imprint" aria-hidden="true"><i></i>00 — ${esc(j.hero.caption)}</div>` : ''}
    ${poster ? ribbon(c.kicker) : ''}
    <div class="intro${spread && c.kicker===brief.name?' duplicate':''}"><p class="latin"><svg aria-hidden="true"><use href="#wave"/></svg> ${esc(c.kicker)}</p>
      ${heading(c.headline)}<p class="sub">${text(c.lead)}</p></div>
    <a class="dive" href="#${order[0]}"><i class="round">${arrow}</i><span class="latin">${meter==='depth'?'SCROLL TO DIVE':'EXPLORE'}</span></a>
    ${motion.hero ? `<button class="animal"><span>${esc(j.hero.action)}<em>${esc(j.hero.caption)}</em></span><span class="round">${touch}</span></button>` : ''}
    ${space('hero')}
  </section>
  ${order.map(id=>id==='collection'?collection:id==='story'?
    chapter(id,c.storyTitle,c.story,'summon'):chapter(id,c.asideTitle,c.aside,'shine')).join('\n  ')}

</div>
<section id="contact">
  <svg class="surf" preserveAspectRatio="none" viewBox="0 0 1200 90" aria-hidden="true"><path d="M0 42C350 145 794 -44 1200 30V90H0Z"/></svg>
  <div class="paper">
    <div class="title reveal">${label('04','Information')}<h2>${esc(c.contactTitle)}</h2></div>
    <div class="guide-text reveal"><p>${text(c.contact)}</p></div>
    <div id="faq" class="reveal"><h3>よくあるご質問</h3>
      <div>${j.faq.map(({q,a})=>`<details><summary>${esc(q)}</summary><p>${text(a)}</p></details>`).join('')}</div>
    </div>
  </div>
</section>
</main>
<footer id="footer">${brand}<small class="latin">${text(c.footer)}</small>
<a class="rise" href="#hero">トップへ<i class="round">${arrow}</i></a></footer>
<script>${script}</script></body></html>
<!--
${license}
-->`;
  const images = items.filter(item=>item.scene==='photo');
  if (!style.image) images.unshift({art:cover});
  const available = MAX_HTML_BYTES - Buffer.byteLength(head + tail);
  if (available < 0) throw Object.assign(new Error('HTMLが300 KiBを超えました。'), {status:413});
  return head + artwork(images,available) + tail;
}
