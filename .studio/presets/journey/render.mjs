import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { transformSync } from 'esbuild';
import { MAX_HTML_BYTES } from '../../engine.mjs';
import { artwork } from '../render.mjs';
import { scene, sceneNames, sceneCSS } from '../scenes.mjs';
import { chapterOrder, topic } from './plan.mjs';

const read = file => readFileSync(new URL(file, import.meta.url));
function source(file) {
  const data = read(file).toString().replaceAll('\r\n','\n');
  if (!file.endsWith('.css')) return data;
  return transformSync(data,{loader:'css',minifyWhitespace:true,charset:'utf8'}).code;
}
// Keep room for the cover. Only trust hashes of these local script combinations.
function bundle(extra, interactive) {
  const files = ['motion.js',...extra,'objects.js','stage.js','ui.js'];
  if (interactive) files.push('experience.js');
  // Minify the fixed local scripts once at startup, before hashing. No project
  // data, uploaded files or model text pass through the build tool.
  const script = transformSync("(()=>{\n'use strict';\n"+files.map(source).join('\n')+'\n})();',
    {target:'es2022',minify:true,charset:'utf8'}).code;
  const hash = "'sha256-" + createHash('sha256').update(script).digest('base64') + "'";
  return {script,hash};
}
const sea = ['medusa.js','specimens.js'];
const scripts = [false,true].map(on=>[[],sea].map(files=>[bundle(files,on),bundle([...files,'kinetic.js'],on)]));
export const journeySources = scripts.flat(2).map(item=>item.hash).join(' ');
const css = ['page.css','specimens.css','themes.css','still.css'].map(source).join('\n')
  .replace('@SPACE@',read('space.woff2').toString('base64'));
const editions = { immersive:'', folio:source('folio.css'), poster:source('poster.css') };
const spreads = { folio:source('paper.css'), poster:source('show.css') };
const galleryCSS = source('gallery.css');
const rhythmCSS = source('rhythm.css');
const orbitCSS = source('orbit.css');
const typeCSS = source('type.css');
const endingCSS = source('ending.css');
const wordmarkCSS = source('wordmark.css');
const spotlightCSS = source('spotlight.css');
const endings = Object.fromEntries(Object.keys(editions).map(format=>[format,source(`ending-${format}.css`)]));
const layouts = { cinema:source('cinema.css'), program:source('program.css'), stack:source('stack.css') };
const experienceCSS = source('experience.css');
const instruments = { dial:source('experience-dial.css'), fold:source('experience-fold.css'), reel:source('experience-reel.css') };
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

function luminance(hex) {
  const [r,g,b] = hex.match(/[0-9a-f]{2}/gi).map(pair => {
    const v = parseInt(pair,16) / 255;
    return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  });
  return .2126*r + .7152*g + .0722*b;
}

function experienceChapter({ title, steps }, instrument, effect) {
  const [labelText,hint] = {
    dial:['On the dial','針を動かす、または言葉を選ぶ'],
    fold:['Folding screen','気になる一枚をひらく'],
    reel:['Type reel','横にスワイプ、または言葉を選ぶ'],
  }[instrument];
  const dial = instrument==='dial';
  // Use graphemes so a combining mark never flips separately from its letter.
  const glyphs = instrument==='reel' && new Intl.Segmenter('ja');
  const band = word => `<div class="ex-type" aria-hidden="true" style="--chars:${word.length}"><span>${
    [...glyphs.segment(word)].map(({segment},i)=>`<i style="--j:${i}">${esc(segment)}</i>`).join('')
  }</span></div>`;
  return `<section id="experience" class="ex-${instrument}" aria-labelledby="ex-title" data-no="04" data-current="0"${effect}>
  <div class="ex-head">${label('04',labelText)}<h2 id="ex-title">${esc(title)}</h2><p class="ex-hint">${hint}</p></div>
  <div class="ex-track">
    ${dial?'<div class="ex-wheel" aria-hidden="true"><div class="ex-arc"></div><i></i><b>01</b><span>01</span><span>02</span><span>03</span></div>':''}
    ${steps.map((step,i)=>`<div class="ex-part${i?'':' selected'}" style="--i:${i}">
      ${glyphs?band(step.label):''}
      <button class="ex-key" type="button" aria-pressed="${!i}" aria-controls="ex-${i}"><small class="latin">${num(i+1)}</small><span>${esc(step.label)}</span></button>
      <div class="ex-copy" id="ex-${i}"${i?' hidden':''}><h3>${esc(step.title)}</h3><p>${esc(step.body)}</p></div>
    </div>`).join('')}
  </div>
</section>`;
}

export function renderJourney({ brief, content:c, style }) {
  const { journey:j, mainColor, subColor, motion } = style;
  const { layout, meter, glyph, format='immersive' } = j;
  // Edits can invert the contrast of the original art direction. Preserve the
  // chosen swatches in the project and illustration, adapt the type on export.
  const light = luminance(mainColor) > .18;
  const palette = light ? 'paper' : j.palette==='paper' ? 'indigo' : j.palette;
  const cover = style.image ? 'custom' : j.cover;
  const plan = { format, layout, palette, meter, glyph, mainColor, subColor, collectionMotion:motion.collection, contactMotion:motion.contact,
    emblem:cover==='graphic' && !['fish','jelly','glyph','coffee','planet','flower','vinyl','book','bread'].includes(j.hero.subject) };
  for (const key of ['hero','story','aside']) {
    const {subject,path,touch,pace,density,artwork,action} = j[key];
    const gesture = /ひらく|開く|広げ/.test(action) ? 'open' : /たたむ|畳む|閉じ/.test(action) ? 'close'
      : /浮か|浮く|昇る|上げ/.test(action) ? 'lift' : /照ら|灯|ともす|きらめ/.test(action) ? 'shine' : undefined;
    plan[key] = { subject,path,touch,pace,density,
      artwork:artwork && {gesture:artwork.gesture??gesture,effect:artwork.effect,layers:artwork.layers},
      enabled:motion[key==='aside'?'story':key] };
  }
  // Replace only the rendered plate. Keeping the original art/scene in the
  // project lets the editor remove a photo and restores the right stills.
  const uploads = style.itemImages ?? [];
  const items = c.items.map((item,i)=>uploads[i] ? {...item,scene:'photo',art:'local-'+i} : item);
  const localPhotos = uploads.map((image,i)=>image ? `--art-local-${i}:url(${image});` : '').join('');
  const title = esc(brief.name);
  const chapters = [j.hero,j.story,j.aside];
  const underwater = chapters.some(ch=>ch.subject==='jelly') ||
    items.some(item=>['octopus','nautilus','angler'].includes(item.scene));
  const customDrawing = chapters.some(ch=>ch.subject==='glyph' && ch.artwork);
  const experience = Boolean(c.experience && j.instrument!=='none');
  const {script,hash} = scripts[Number(experience)][Number(underwater)][Number(customDrawing)];
  const policy = `default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; script-src ${hash}; base-uri 'none'; form-action 'none'`;
  const parts = brief.name.split(/\s+/);
  const tag = parts.length>1 && /[^\x00-\x7f]/.test(parts[0]) ? parts.shift() : brief.purpose;
  const longMark = parts.join(' ').replace(/[ -~]{2}/g,'x').length>6;
  const logo = cover==='whale' ? '<svg aria-hidden="true"><use href="#crest"/></svg>' :
    `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="58" fill="none" stroke="currentColor" stroke-width="2"/><path transform="translate(20,20) scale(.8)" fill="currentColor" fill-rule="evenodd" d="${glyph}"/></svg>`;
  const wordmark = longMark ? title : `<small>${esc(tag||c.kicker)}</small>${esc(parts.join(' '))}`;
  const brand = `<a class="brand" href="#hero" aria-label="${title} トップへ">${logo}<span>${wordmark}</span></a>`;
  const folio = format==='folio', poster = format==='poster';
  const illustratedCover = j.hero.artwork || ['coffee','flower','vinyl','planet','book','bread'].includes(j.hero.subject);
  const drawn = Boolean(cover==='graphic' && illustratedCover && j.story.artwork && j.aside.artwork);
  const onPaper = light || (drawn && folio);
  const accent = onPaper && luminance(subColor) > .15 ? `color-mix(in srgb,${subColor} 37%,#201510)`
    : !onPaper && luminance(subColor) < .4 ? `color-mix(in srgb,${subColor} 36%,white)` : subColor;
  const framed = Object.hasOwn(layouts, format);
  const spread = framed || drawn && (folio || poster);
  const band = poster || format==='stack';
  const effect = key => !motion[key] ? ' data-still' :
    style.effects?.[key] && style.effects[key]!=='auto' ? ` data-effect="${style.effects[key]}"` : '';
  const spotlight = drawn && format==='immersive' && layout!=='center' && j.hero.subject==='glyph';
  const order = chapterOrder(format);
  const endNumber = experience ? '05' : '04';
  const number = id => num(order.indexOf(id)+1);
  const navNumber = value => folio || format==='program' ? ` data-no="${value}"` : '';
  // Show the same drawing before the first frame, without a script, or after
  // a lost canvas. Reuse the index image when it contains this illustration.
  const spaces = {hero:'plate1',story:'plate2',aside:'plate3'};
  const plates = {flower:'petals',book:'pages',vinyl:'sound',bread:'loaf',planet:'orbit',coffee:'cup'};
  const space = id => {
    const {subject,artwork} = j[id];
    const alt = subject==='glyph' && artwork?.alt;
    const drawing = subject==='glyph' && artwork;
    const key = drawing ? spaces[id] : plates[subject];
    const index = key && items.findIndex(item=>item.scene===key);
    let still = '';
    if (id!=='hero' || cover==='graphic') {
      if (index>=0) still=`<svg ${drawing?'':'class="still-disc" '}viewBox="0 0 100 100"><use href="#plate-${index}" width="100" height="100"/></svg>`;
      else if (drawing) still=`<svg viewBox="-5 -5 110 110" fill-rule="evenodd">${drawing.layers.map(l=>
        `<path d="${l.d}" ${['line','light'].includes(l.paint)?`stroke="${l.color}" fill="none"`:`fill="${l.color}"`}/>`).join('')}</svg>`;
      else if (key) still=scene(key,100+Object.keys(spaces).indexOf(id));
    }
    if (!spread&&!alt&&!still) return '';
    const slot = spread?'art-space':spotlight&&id==='hero'?'art-description front-plate':'art-description';
    return `<div class="${slot}" ${alt?`role="img" aria-label="${esc(alt)}"`:'aria-hidden="true"'}>${still}</div>`;
  };
  // Each numbered chapter has a destination, including the second interactive scene.
  const action = (id, fallback) => motion.story && j[id].action.length <= 10 ? j[id].action : fallback;
  const links = { story:action('story','詳しい紹介'), aside:action('aside','もう一つの見どころ'),
    collection:c.collection, experience:'体験する', faq:'よくあるご質問',
    contact:style.email ? 'お問い合わせ' : c.contactTitle, ...style.menu };
  if (links.story===links.aside && !style.menu?.aside) links.aside = 'もう一つの見どころ';
  const gallery = j.gallery && j.gallery!=='auto' ? j.gallery : {folio:'leaf',poster:'fan',immersive:'orbit',cinema:'orbit',program:'leaf',stack:'fan'}[format];
  const browsable = items.length>1;
  const bill = format==='program' ? `<div class="bill" role="group" aria-label="${esc(c.collection)}から選ぶ">${items.map((item,i)=>
    `<a href="#item-${i}" data-page="${i}"><small class="latin">${num(i+1)}</small><span>${esc(item.title.replaceAll('\n',''))}</span>${arrow}</a>`).join('')}</div>` : '';
  const cuts = format==='cinema' ? `<div class="cuts" role="group" aria-label="場面を選ぶ">${order.map(id=>{
    const name = esc((id==='collection'?c.collection:c[id+'Title']).replaceAll('\n',''));
    return `<a href="#${id}" title="${name}"><small class="latin">${number(id)}</small><span>${name}</span>${arrow}</a>`;
  }).join('')}</div>` : '';
  const ribbon = value => `<div class="ribbon" aria-hidden="true">${`<span>${esc(value)}<i>✳</i></span>`.repeat(6)}</div>`;
  const headingLabel = folio ? 'Index' : poster ? 'Line up' : 'Field notes';
  const named = format==='program' || format==='cinema';
  const tabs = !browsable ? '' : `<div class="index-tabs${named?' named':''}" role="group" aria-label="${esc(c.collection)}から選ぶ">${items.map((item,i)=>
    `<button aria-label="${num(i+1)}　${esc(named?item.label:item.title)}">${named?`<small>${num(i+1)}</small>${esc(item.label)}`:num(i+1)}</button>`).join('')}</div>`;
  const chapter = (id, title, paragraph, action) => `<section id="${id}" class="water" data-no="${number(id)}"${effect('story')}>
    <div class="scene-text reveal">${label(number(id),j[id].caption)}
      <h2${format==='cinema'&&id==='aside'&&/^[^\n]{1,9}(\n[^\n]{1,9})?$/u.test(title)&&/[ぁ-龠]/.test(title)?' class="vertical"':''}>${title.split('\n').map(line=>`<b>${esc(line)}</b>`).join('')}</h2><p>${text(paragraph)}</p>
      ${motion.story ? `<button class="${action}"><span class="tap-mark">${touch}</span>${esc(j[id].action)}</button>` : ''}
    </div>${space(id)}</section>`;
  const collection = `  <section id="collection" aria-labelledby="index-title" data-no="${number('collection')}"${effect('collection')}>
    ${band ? ribbon(c.collection) : ''}
    <div class="atlas reveal">
      <div class="atlas-head">${label(number('collection'),headingLabel)}<h2 id="index-title">${esc(c.collection)}</h2><p>${text(c.intro)}</p></div>
      ${named ? tabs : ''}
      <div class="plates" ${browsable?`data-turn="${gallery}"`:'aria-hidden="true"'}><div class="scope"></div><div class="drawings" aria-hidden="true">
        ${items.map((item,i)=>`<div class="scene"${i?' hidden':''}>${picture(item,i,j).replace(/^<svg /,`<svg id="plate-${i}" `)}</div>`).join('')}
      </div>${named ? '' : tabs}</div>
      <div class="captions" aria-live="polite" aria-atomic="true">
        ${items.map((item,i)=>`<article id="item-${i}" tabindex="-1"${i?' hidden':''}><small>${esc(item.label)}</small><h3>${text(item.title)}</h3>
          <em>${esc(item.subtitle)}</em><p>${text(item.body)}</p><small>${text(item.meta)}</small></article>`).join('')}
      </div>
      <div class="pager" ${items.length===1?'hidden':''}>
        <button class="round prev" aria-label="前の項目">${arrow}</button>
        <span class="latin"><b>01</b><span><i style="width:${100/items.length}%"></i></span>${num(items.length)}</span>
        <button class="round next" aria-label="次の項目">${arrow}</button>
      </div>
    </div>
  </section>`;
  const head = `<!doctype html>
<html lang="ja"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="description" content="${esc(c.lead)}">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<title>${title} ｜ ${esc(c.headline.replaceAll('\n',''))}</title>
<style>${css}
${editions[format] ?? ''}
${spread && !framed ? spreads[format] : ''}
${spotlight ? spotlightCSS : ''}
${browsable ? galleryCSS : ''}
${endingCSS}
${layouts[format] ?? endings[format]}${longMark ? wordmarkCSS : ''}
${format!=='program' ? '' : /音楽|レコード|ジャズ|楽団|楽器|ピアノ|コンサート|music|jazz|vinyl/i.test(topic(brief)) ? rhythmCSS : j.hero.path==='orbit' ? orbitCSS : ''}
${items.some(item=>Object.hasOwn(sceneNames,item.scene)) ? sceneCSS : ''}
${Object.values(style.effects ?? {}).some(value=>value!=='auto') ? typeCSS : ''}
${experience ? experienceCSS + instruments[j.instrument] : ''}
:root{--main:${mainColor};--sub:${subColor};--cyan:${accent};--photo:${style.image ? `url("${style.image}")` : `var(--art-${cover},none)`};${localPhotos}`;
  const tail = `}</style></head>
<body class="${format} tone-${palette} align-${layout} ${cover==='graphic'?'abstract':style.image?'custom':cover==='amberwave'?'wave-cover':''} ${motion.collection?'move':''}${drawn?' drawn':''}" data-plan="${esc(JSON.stringify(plan))}">
${icons}
<a href="#${order[0]}" class="skip">本文へ</a>
<header id="header"${effect('header')}>${brand}
  <nav id="links"${style.menu ? ' class="edited"' : ''} aria-label="メインメニュー">
    ${order.map(id=>`<a href="#${id}"${navNumber(number(id))}>${esc(links[id])}</a>`).join('')}
    ${experience ? `<a href="#experience"${navNumber('04')}>${esc(links.experience)}</a>` : ''}
    <a href="#faq"${navNumber('Q.')}>${esc(links.faq)}</a><a href="#contact" class="guide"${navNumber(endNumber)}>${esc(links.contact)} ${arrow}</a>
  </nav>
  <button class="pause" aria-label="動きを止める" aria-pressed="false"><span></span></button>
  <button class="menu" aria-controls="links" aria-expanded="false" aria-label="メニューを開く"><span></span></button>
</header>
<main>
<div class="ocean">
  <div class="stage" aria-hidden="true"><div class="blue"></div><div class="surface-photo"></div><div class="shade"></div><canvas></canvas></div>
  <div class="gauge" aria-hidden="true"><span class="depth"><b>0</b> ${meter==='depth'?'m':'%'}</span><span class="ruler"><i></i></span></div>
  <section id="hero" class="water" data-no="00"${effect('hero')}>
    ${folio ? `<div class="imprint" aria-hidden="true"><i></i>00 — ${esc(j.hero.caption)}</div>` : ''}
    ${band ? ribbon(c.kicker) : ''}
    <div class="intro${spread && c.kicker===brief.name?' duplicate':''}"><p class="latin"><svg aria-hidden="true"><use href="#wave"/></svg> ${esc(c.kicker)}</p>
      ${heading(c.headline)}<p class="sub">${text(c.lead)}</p></div>
    <a class="dive" href="#${order[0]}"><i class="round">${arrow}</i><span class="latin">${meter==='depth'?'SCROLL TO DIVE':'EXPLORE'}</span></a>
    ${motion.hero ? `<button class="animal"><span>${esc(j.hero.action)}<em>${esc(j.hero.caption)}</em></span><span class="round">${touch}</span></button>` : ''}
    ${space('hero')}
    ${bill}${cuts}
  </section>
  ${order.map(id=>id==='collection'?collection:id==='story'?
    chapter(id,c.storyTitle,c.story,'summon'):chapter(id,c.asideTitle,c.aside,'shine')).join('\n  ')}

</div>
${experience ? experienceChapter(c.experience,j.instrument,effect('experience')) : ''}
<section id="contact" aria-labelledby="guide-title" data-no="${endNumber}"${effect('contact')}>
  ${format==='immersive' ? '<svg class="surf" preserveAspectRatio="none" viewBox="0 0 1200 90" aria-hidden="true"><path d="M0 42C350 145 794 -44 1200 30V90H0Z"/></svg>' : ''}
  <div class="paper">
    <div class="title reveal">${label(endNumber,'Information')}<h2 id="guide-title">${text(c.contactTitle)}</h2></div>
    <div class="guide-text reveal"><p>${text(c.contact)}</p>
      ${style.email ? `<div class="inquiry">メールでのお問い合わせ<a href="mailto:${esc(style.email)}">${esc(style.email)}</a></div>` : ''}
      <div class="routes">${items.map((item,i)=>`<a href="#item-${i}" data-page="${i}"><small class="latin">${num(i+1)}</small>${esc(item.label.replace(/^\d+[.．｜|、\s]+/, '')||item.title)}${arrow}</a>`).join('')}</div>
    </div>
    <div id="faq" class="reveal"><h3>よくあるご質問</h3>
      <div>${j.faq.map(({q,a},i)=>`<details><summary><span aria-hidden="true">${num(i+1)}</span>${esc(q)}</summary><p>${text(a)}</p></details>`).join('')}</div>
    </div>
  </div>
</section>
</main>
<footer id="footer"${effect('footer')}>
  ${band ? ribbon(c.kicker) : ''}
  <a class="rise" href="#hero" aria-label="表紙へ戻る">
    <span class="seal" aria-hidden="true"${drawn && j.hero.subject==='glyph' ? ` data-plate="${items.findIndex(item=>item.scene==='plate1')}"` : ''}>${logo}</span>
    <span class="signature${brief.name.length>18?' long':''}">${title}${poster||brief.name===c.kicker?'':`<small class="latin">${esc(c.kicker)}</small>`}</span>
    <span class="up">表紙へ<i class="round">${arrow}</i></span>
  </a>
  <small class="latin">${text(c.footer)}</small>
</footer>
<script>${script}</script></body></html>
<!--
${license}
-->`;
  const images = items.filter((item,i)=>item.scene==='photo' && !uploads[i]);
  if (!style.image) images.unshift({art:cover});
  const available = MAX_HTML_BYTES - Buffer.byteLength(head + tail);
  const photos = artwork(images,available);
  if (photos.length > available) {
    // The editor can shrink user photos locally and retry without dropping a
    // different image. Other callers keep the previous complete draft.
    const error = new Error('写真と本文が300 KiBに収まりません。写真を減らすか、文章を短くしてください。');
    throw Object.assign(error, {status:413, excess:photos.length - available});
  }
  return head + photos + tail;
}
