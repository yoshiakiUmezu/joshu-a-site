import { readFile } from 'node:fs/promises';
import { MODEL, MAX_OUTPUT_TOKENS, requestText } from '../engine.mjs';
import { renderPreset } from './render.mjs';
import { sceneNames } from './scenes.mjs';
import { artworkSchema, chapterOrder, closeContours, journeyOptions, journeySchema, legacyJourney, validateJourney, scenesFor, journeyColors, journeyScenes, marineBrief, salonBrief, topic } from './journey/plan.mjs';
import { directionFor, sceneChoices, chapterSchema, copyIssues, correctionRequest } from './journey/direction.mjs';
import { renderJourney } from './journey/render.mjs';

export const motifs = {
  rain:'雨粒と波紋', bloom:'花びらと開花', beat:'音の波とリズム',
  prism:'光のプリズム', stars:'星座と星の流れ', breeze:'風と波のうねり',
};
const palettes = {
  rain:['#123537','#ffc880'], bloom:['#502e44','#ffbea4'], beat:['#231639','#ff795a'],
  prism:['#152c49','#eabe75'], stars:['#141b46','#ffcb70'], breeze:['#163d38','#d0e699'],
};

export const samples = JSON.parse(await readFile(new URL('samples.json', import.meta.url), 'utf8'));
samples.push(...JSON.parse(await readFile(new URL('journey/examples.json', import.meta.url), 'utf8')));
const catalog = JSON.parse(await readFile(new URL('../art/catalog.json', import.meta.url), 'utf8'));
export const art = Object.fromEntries(Object.entries(catalog).map(([id, entry]) => [id, entry.alt]));
Object.assign(art, { coffee:'窓辺の珈琲とトースト', architecture:'中庭を囲む住宅模型', graphic:'抽象図案' });
const generalArt = { ...art };
art.whale = '水面の光を浴びて泳ぐジンベエザメ（右側が主役）';
for (const item of samples.find(sample => sample.id === 'film').content.items) art[item.art] = '映画祭の挿絵・' + item.title;
const sections = ['header', 'hero', 'collection', 'story', 'contact', 'footer'];
const fields = { kicker:90, headline:160, lead:500, collection:100, intro:500,
  storyTitle:120, story:1000, asideTitle:120, aside:1000, contactTitle:120, contact:600, footer:240 };
const itemFields = { label:60, title:120, subtitle:240, body:800, meta:240 };
const stepFields = { label:8, title:18, body:80 };
const object = properties => ({ type:'object', properties, required:Object.keys(properties), additionalProperties:false });
const strings = limits => Object.fromEntries(Object.entries(limits).map(([key, max]) =>
  [key, { type:'string', description: max + '字以内' }]));

// Backmost colour for the page, most saturated pigment for the accent.
function drawingColors(plan) {
  let base,accent,range=0;
  for (const {color,paint} of plan.hero.artwork?.layers ?? []) {
    if (paint==='light'||!/^#[\da-f]{6}$/i.test(color)) continue;
    const rgb=color.slice(1).match(/../g).map(hex=>parseInt(hex,16));
    const lo=Math.min(...rgb),span=Math.max(...rgb)-lo;
    if (span<30) continue;
    const hue=rgb.map(c=>(c-lo)/span);
    base ??= hue;
    if (span>range) { accent=hue; range=span; }
  }
  if (!base) return journeyColors[plan.palette];
  const tone=(hue,from,to)=>'#'+hue.map(c=>Math.round(from+(to-from)*c).toString(16).padStart(2,'0')).join('');
  return plan.palette==='paper' ? [tone(base,226,248),tone(accent,35,124)] : [tone(base,19,67),tone(accent,145,249)];
}
// A wheel near the edge can project slightly past the model's 100-unit frame.
// Fit the entire drawing and its pins together. Imports still use strict bounds.
export function parsePresetReply(text) {
  const number = /\d+(?:\.\d+)?/g;
  function fit(layers) {
    if (!Array.isArray(layers) || layers.length>12 || layers.some(l=>typeof l?.d!=='string'||l.d.length>900)) return;
    const extent = Math.max(100,...layers.flatMap(l=>l.d.match(number)??[]).map(Number));
    if (extent===100 || extent>110) return;
    const scale=n=>Math.round(n*100/extent);
    for (const layer of layers) {
      layer.d=layer.d.replace(number,scale);
      if (Array.isArray(layer.pivot)&&layer.pivot.every(Number.isInteger)) layer.pivot=layer.pivot.map(scale);
    }
  }
  return JSON.parse(text,(key,value)=>{
    if (key==='layers') fit(value);
    if (key!=='glyph') return value;
    const mark={d:value};
    fit([mark]);
    return mark.d;
  });
}

const line = (max,description) => ({type:'string',pattern:'^[^\\r\\n]{1,'+max+'}$',description});

// A short, interactive chapter with its own copy, independent of the illustrated index.
function experienceSchema(ordered) {
  const step = object({
    label:line(stepFields.label,'単独でも意味が通る2〜6字の答え。3つを同じ切り口で揃える。語の途中で切らず、形容詞も語尾まで書く。番号不要。'),
    title:line(stepFields.title,'選ぶとわかる具体的な変化や発見。'),
    body:line(stepFields.body,'この選択でだけ得られる小さな体験。何をどうすればどうなるか。35〜55字。'),
  });
  return object({
    title:line(20,ordered ? '好みの強さや時間帯など、具体的な尺度を一つ尋ねる短い問い。3つの答えはその尺度の小・中・大の順。操作は説明しない。'
      : '来訪者が自分で試したくなる、題材固有の問いかけ。'),
    steps:ordered ? object({
      low:{...step,description:'始点。いちばん早い、弱い、浅い、近いなど。'},
      middle:{...step,description:'同じ尺度で、始点と終点のちょうど中間。'},
      high:{...step,description:'終点。いちばん遅い、強い、深い、遠いなど。'},
    }) : {type:'array',minItems:3,maxItems:3,items:step},
  });
}

function schemaFor(materials, scenes, design, keepExperience) {
  const copyFields = strings(fields);
  const itemCopy = strings(itemFields);
  if (design) {
    itemCopy.label.description = 'ボタン用の略称。各項目の違いがわかる短い名詞。番号不要。';
    itemCopy.title.description = '商品の名前、異なる仕立てや見どころなどを一言で示す具体的な題。説明文や文末の句点は不要。';
    itemCopy.subtitle.description = 'タイトルに添える短い一場面。';
    itemCopy.body.description = 'この項目の紹介文。実物の手触りや音、場面、使い方の違いなど他の項目にはない発見を60〜90字で。';
    itemCopy.meta.description = '比較に役立つ一言。タイトルや紹介文と重ねない。';
    copyFields.contactTitle.description = '最後に読者がitemsの中から一つ選ぶ、このサイト固有の問いかけ。ナビ兼用、12字以内。リンク先は各項目の説明のみ。予約・購入・地図・問い合わせ等の別機能を示す文言は禁止。';
    copyFields.contact.description = '読者の具体的な場面とitemsの違いを結び、どれを選ぶか判断できる短文。直下は各項目の見出しに戻るリンク。入力、検索、別画面での操作を求めない。明示された連絡先は保持し、未提供の情報は作らない。';
  }
  if (design && design.edition!=null) {
    // Only constrain a new, open-ended brief. Keep the exact names in a
    // supplied programme and don't shorten a user's text during a revision.
    if (design.covers) {
      for (const [key, max] of Object.entries({label:12,title:16,subtitle:38,meta:24})) {
        itemCopy[key] = line(max,itemCopy[key].description+max+'字以内。');
      }
      copyFields.collection = line(12,'一覧を表す具体的な短いナビ名。全項目に共通する言葉を入れる。');
      copyFields.contactTitle = line(12,copyFields.contactTitle.description);
    }
    copyFields.headline.description = (design.format==='poster' ? '縦書き' : '横書き')+'。各行4〜8字の二行を改行で区切る。';
    copyFields.kicker.description = '分野や体験を伝える短い英語。24字以内。読みが未指定の固有名を推測でローマ字にしない';
  }
  const angle = [
    '一目で業種がわかる代表物と動作', '作り手の手元や道具の動き', '比べて選ぶ二つの物の違い',
    '主役を支える素材が形を変える瞬間', 'その場所への入口や目印', '体験を終えた人が持ち帰るもの',
  ][(design?.edition ?? 0)%6];
  if (design?.covers?.length) {
    copyFields.headline.description += '今回は'+angle+'から始める。avoidHeadlines各案の冒頭2字と同じ書き出しは禁止。';
    const initials = design.covers.map(c=>c.headline?.trim().at(0)).filter(c=>c&&/^[\p{L}\p{N}]$/u.test(c));
    if (initials.length) copyFields.headline.pattern = '^[^'+initials.join('')+'\\s][\\s\\S]+$';
  }
  if (design) for (const key of ['storyTitle','story','asideTitle','aside']) delete copyFields[key];
  const choices = design ? { journey:chapterSchema(design,materials) } : {
    variant:{type:'string',enum:['a','b']}, motif:{type:'string',enum:Object.keys(motifs)},
  };
  if (design?.instrument && !keepExperience) copyFields.experience = experienceSchema(design.ordered);
  const photosOnly = Object.keys(scenes).length===1 && scenes.photo;
  // Outline the three distinct subjects before drawing any of them. Only the final art is saved.
  const shots = design?.panels?.length>1 ? object({
    hero:{type:'string',description:(design.covers?.length ? angle+'。過去案previousSubjectsと異なる物と動作。' : '一目で業種がわかる代表物と動作。')+'類似物との違いを形・比率と色で指定する。40字以内'},
    story:{type:'string',description:'使う時の道具・仕組みの拡大図。表紙とは違う物と動作。同じ額縁や容器で中身だけ替えない。25字以内'},
    aside:{type:'string',description:'選び方や体験後の変化がわかる第三の物と動作。前二つと異なる輪郭。20字以内'},
    silhouette:{type:'string',description:'各章で一番見間違えやすい別の物と、誤読を避ける輪郭や重なりの条件。円の入れ子や四角の積み重ねに頼らない。計80字以内'},
  }) : null;
  return object({ ...shots ? {shots} : {}, ...choices,
    content:object({ ...copyFields, items:{ type:'array', minItems:1, maxItems:6,
      items:object({ ...itemCopy, art:{type:'string',enum:Object.keys(materials).filter(id=>!photosOnly || id!=='graphic')},
        scene:{type:'string',enum:Object.keys(scenes)} }) } }),
  });
}

// A scoped revision cannot rewrite another chapter, the shared symbol, colors or a local photo.
const editable = {
  hero:[['kicker','headline','lead'],['hero','cover','layout']],
  story:[['storyTitle','story'],['story']], aside:[['asideTitle','aside'],['aside']],
  collection:[['collection','intro','items'],[]], contact:[['contactTitle','contact'],['faq']],
  experience:[['experience'],[]],
  footer:[['footer'],[]],
};
const select = (source,keys) => Object.fromEntries(keys.map(k=>[k,source[k]]));
function sectionSchema(schema, [copyKeys,planKeys]) {
  const {content,journey} = schema.properties;
  const text = { ...strings(fields), ...content.properties };
  const plan = { ...journey.properties, ...journeySchema.properties };
  return object({ content:object(select(text,copyKeys)), ...planKeys.length ? {journey:object(select(plan,planKeys))} : {} });
}

const invalid = () => Object.assign(new Error('文章の長さ、項目、配色またはレイアウトの設定を確認してください。'), { status:400 });
export const leaksNotes = (request,text) => request.instructions.split(/[。！？\n]/u)
  .some(rule => rule.trim().length >= 24 && text.includes(rule.trim()));
function copy(source, limits) {
  const result = {};
  for (const [key, max] of Object.entries(limits)) {
    const value = source?.[key];
    if (typeof value !== 'string' || !value.trim() || value.length > max) throw invalid();
    result[key] = value.trim();
  }
  return result;
}

function themeFor(brief) {
  const subject = topic(brief);
  if (/映画|上映/.test(subject)) return 'film';
  if (brief.genre === 'food' || /料理|食堂|カフェ|喫茶/.test(subject)) return 'food';
  if (salonBrief(brief)) return 'salon';
  return 'studio';
}

// Hints double as defaults for saved copy made before the motion fields existed.
function direction(brief) {
  const subject = [brief.name, brief.purpose].join(' ');
  if (/雨|水滴|しずく|雫/.test(subject)) return 'rain';
  if (/花|華道|植物|庭園|桜/.test(subject)) return 'bloom';
  if (/星|宇宙|夜空|天文/.test(subject)) return 'stars';
  if (/音楽|音響|楽器|ライブ|レコード|ダンス|フェス/.test(subject)) return 'beat';
  if (/海|風|山|旅|自然|髪|美容/.test(subject)) return 'breeze';
  if (/建築|設計|映画|写真|展示/.test(subject)) return 'prism';
  return { food:'breeze', event:'beat', portfolio:'prism', service:'bloom', shop:'prism' }[brief.genre] ?? 'stars';
}

function materialChoices(brief, previous) {
  if (brief.photoPreference === 'no') return { graphic:art.graphic };
  const theme = themeFor(brief);
  const subject = topic(brief);
  let ids = {
    food:['coffee','coffeecup','latte','salad','plates','dining'],
    salon:['salonlight','haircut','hairwave','salonroom'],
    film:['film-0','film-1','film-2','film-3','audience'],
  }[theme];
  if (theme === 'studio') {
    if (/建築|設計|住宅|工務店/.test(subject)) ids = ['architecture','facade','interior'];
    else if (/音楽|ライブ|レコード|コンサート|楽団/.test(subject)) ids = ['amberwave','audience','sounddesk'];
    else if (/服飾|洋服|デニム|リネン|アパレル/.test(subject)) ids = ['rack','denim','outfit','coast'];
    else if (/華道|花屋|天文|星空/.test(subject)) ids = [];
  }
  if (marineBrief(brief)) ids = ['whale'];
  else if (/珈琲|コーヒー|カフェ|喫茶/.test(subject)) ids = ['coffee','coffeecup','latte'];
  else if (/レコード|アナログ盤|いけばな|生け花|フラワー|茶寮|茶房|日本茶|プラネタリウム|惑星|宇宙/.test(subject)) ids = [];
  else if (/パン屋|ベーカリー|製パン|古書|書店|図書館|絵本|出版|温泉|旅館|陶芸|ガラス工芸/.test(subject)) ids = [];
  if (!ids && !previous) return generalArt;
  if (previous) ids = [...(ids ?? Object.keys(generalArt)), previous.style.journey.cover];
  return Object.fromEntries([...ids, 'graphic', ...(previous?.content.items.map(item => item.art) ?? [])].map(id => [id, art[id]]));
}

// Only derive times from explicit, sequential slots in the brief. Never guess
// from an opening time, unlabelled numbers, or a model-generated duration.
function timedProgram(text = '') {
  const clock = minutes => String(Math.floor(minutes / 60)).padStart(2,'0') + ':' + String(minutes % 60).padStart(2,'0');
  const slots = [];
  let end = 0;
  const pattern = /(?<!\d)([01]?\d|2[0-3]):([0-5]\d)\s*(?:『([^』\n]+)』|「([^」\n]+)」)\s*\(?(\d{1,3})分(?!前|後|間隔|おき|ごと)/gu;
  for (const [,h,m,a,b,length] of text.normalize('NFKC').matchAll(pattern)) {
    const start = Number(h)*60 + Number(m);
    if (start < end || !Number(length) || start + Number(length) >= 1440) return;
    if (slots.length) slots.at(-1).gapMinutes = start - end;
    end = start + Number(length);
    slots.push({ title:a ?? b, start:clock(start), minutes:Number(length), end:clock(end) });
  }
  if (slots.length >= 2 && slots.length <= 6) return slots;
}

function initialStyle(brief, variant, motif = direction(brief), immersive = false) {
  const base = samples.find(item => item.id === themeFor(brief))?.brief;
  const [main, sub] = /上品|静か|穏やか|自然/.test(brief.mood) ? ['#2c403c','#e2c698']
    : /明る|元気|にぎやか|楽しい/.test(brief.mood) ? ['#293e9b','#ffbc56']
    : ['#182846','#b9d975'];
  return {
    motif,
    mainColor: brief.mainColor || (immersive ? palettes[motif][0] : base?.mainColor || main),
    subColor: brief.subColor || (immersive ? palettes[motif][1] : base?.subColor || sub),
    variants: Object.fromEntries(sections.map(key => [key, immersive && ['hero','collection'].includes(key) ? 2 : Number(variant === 'b')])),
    motion: Object.fromEntries(sections.map(key => [key, true])),
  };
}

// Cover and item photos share one local allowance, measured before Base64 encoding.
function photoBytes(image) {
  const prefix = 'data:image/webp;base64,';
  const badPhoto = () => Object.assign(new Error('表紙か一覧の写真を読み込めません。写真を選び直してください。'), {status:400});
  if (typeof image !== 'string' || !/^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/.test(image)) throw badPhoto();
  const bytes = Buffer.from(image.slice(prefix.length),'base64');
  if (bytes.length < 30 || bytes.readUInt32LE(4)+8 !== bytes.length || bytes.toString('latin1',0,4)!=='RIFF' ||
      bytes.toString('latin1',8,15)!=='WEBPVP8') throw badPhoto();
  return bytes.length;
}

// Only validated strings and enums cross into the renderer. Neither users nor the model supply code.
function compose(brief, source, settings) {
  const content = copy(source, fields);
  if (!Array.isArray(source.items) || !source.items.length || source.items.length > 6) throw invalid();
  const defaults = {
    rain:['rain','cup','clock','window','tide','light'], bloom:['petals','window','weave','light','tide','rain'],
    beat:['sound','light','orbit','clock','film','weave'], prism:['build','film','light','weave','window','clock'],
    stars:['orbit','light','tide','film','sound','clock'], breeze:['tide','weave','petals','window','rain','cup'],
  };
  const motif = settings?.motif ?? direction(brief);
  if (typeof motif !== 'string' || !Object.hasOwn(motifs, motif)) throw invalid();
  content.items = source.items.map((item,i) => {
    if (typeof item?.art !== 'string' || !Object.hasOwn(art, item.art)) throw invalid();
    const scene = item.scene ?? defaults[motif][i];
    if (typeof scene !== 'string' || !Object.hasOwn(journeyScenes,scene)) throw invalid();
    return { ...copy(item, itemFields), scene, art: brief.photoPreference === 'no' ? 'graphic' : item.art };
  });
  const { mainColor, subColor } = settings ?? {};
  if (![mainColor, subColor].every(color => typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color))) throw invalid();
  const journey = settings.journey == null ? legacyJourney(motif) : validateJourney(settings.journey);
  if (source.experience!==undefined) {
    const { steps } = source.experience ?? {};
    if (!Array.isArray(steps) || steps.length!==3) throw invalid();
    content.experience = { ...copy(source.experience,{title:20}), steps:steps.map(step=>copy(step,stepFields)) };
    journey.instrument ??= 'fold';
  }
  const cover = settings.journey?.cover ?? content.items[0].art;
  if (typeof cover !== 'string' || !Object.hasOwn(art,cover)) throw invalid();
  journey.cover = brief.photoPreference === 'no' ? 'graphic' : cover;
  const style = { mainColor, subColor, journey, motif, variants:{}, motion:{}, effects:{} };
  // Only the label can change. Link destinations and the menu structure stay local.
  const menu = {};
  for (const key of ['story','aside','collection','experience','faq','contact']) {
    const label = settings.menu?.[key];
    if (label == null || label === '') continue;
    if (typeof label !== 'string' || label.length > 10 || /[\r\n]/.test(label)) throw invalid();
    if (label.trim()) menu[key] = label.trim();
  }
  if (Object.keys(menu).length) style.menu = menu;
  // A local editor may supply a public contact. It is never a field of the model request.
  if (settings.email) {
    if (typeof settings.email!=='string' || settings.email.length>120 ||
        !/^[a-z0-9_+.-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(settings.email)) throw invalid();
    style.email = settings.email;
  }
  if (brief.photoPreference !== 'no') {
    const {image,itemImages} = settings;
    let bytes = image ? photoBytes(image) : 0;
    if (image) style.image = image;
    if (itemImages !== undefined) {
      if (!Array.isArray(itemImages) || itemImages.length !== content.items.length) {
        throw Object.assign(new Error('写真と一覧の項目が対応していません。項目数を確認してください。'), {status:400});
      }
      for (const photo of itemImages) if (photo !== '') bytes += photoBytes(photo);
      if (itemImages.some(Boolean)) style.itemImages = itemImages.slice();
    }
    if (bytes > 108*1024) {
      throw Object.assign(new Error('表紙と一覧に選んだ写真の合計が108 KiBを超えました。写真を小さくしてください。'), {status:413});
    }
  }
  for (const key of content.experience ? [...sections,'experience'] : sections) {
    if (key!=='experience') {
      const variants = ['hero','collection'].includes(key) ? [0,1,2] : [0,1];
      if (!variants.includes(settings.variants?.[key])) throw invalid();
      style.variants[key] = settings.variants[key];
    }
    const on = settings.motion?.[key] ?? (key==='experience' ? true : undefined);
    if (typeof on!=='boolean') throw invalid();
    style.motion[key] = on;
    const effect = settings.effects?.[key] ?? 'auto';
    if (!['auto','float','wipe','rhythm'].includes(effect)) throw invalid();
    style.effects[key] = effect;
  }
  const result = { brief:{ ...brief, mainColor, subColor }, content, style };
  if (journey.enabled) return { ...result, html:renderJourney(result) };
  const items = content.items.map((item,i) => Object.hasOwn(sceneNames,item.scene) ? item : {...item, scene:defaults[motif][i]});
  return { ...result, html:renderPreset({ ...result, content:{...content,items} }, themeFor(brief)) };
}

export function editPreset(input, previous) {
  if (input.id) {
    const sample = samples.find(entry => entry.id === input.id);
    if (!sample) throw invalid();
    const { brief, content } = sample;
    const style = initialStyle(brief, sample.id === 'food' ? 'b' : 'a', sample.motif, Boolean(sample.motif));
    if (sample.journey) style.journey = sample.journey;
    if (sample.id === 'salon') Object.assign(style.variants, { header:1, collection:1, contact:1 });
    return compose(brief, content, style);
  }
  if (!previous?.content) throw invalid();
  const { name } = copy({ name:input.name ?? previous.brief.name }, { name:120 });
  return compose({ ...previous.brief, name }, input.content, input.style);
}

function drawingRequest({brief,style,content}, id, revision, notes, limits) {
  const scene = style.journey[id];
  if (!scene.artwork || scene.subject!=='glyph' ||
      (id==='hero' && (style.image || style.journey.cover!=='graphic'))) throw invalid();
  const {alt,layers} = artworkSchema.properties;
  return {
    model:MODEL, store:false, service_tier:'default', reasoning:{effort:'low'},
    max_output_tokens:Math.min(2200,limits.maxOutputTokens ?? MAX_OUTPUT_TOKENS),
    instructions:[notes,'選んだ絵だけを描き直す。revisionを優先し、依頼にない部分は元の輪郭と色を保つ。altは公開する絵の説明だけ。'].filter(Boolean).join('\n'),
    input:JSON.stringify({purpose:brief.purpose,name:brief.name,chapter:id,scene,
      title:id==='hero'?content.headline:content[id+'Title'],revision}),
    text:{format:{type:'json_schema',name:'redraw',strict:true,
      schema:object({alt,layers:{...layers,minItems:id==='hero'?8:5}})}},
  };
}

export async function generatePreset(input, previous, { apiKey, fetchImpl, ledger, limits, instructions, journeyNotes, edition = 0, covers = [], lastOpening }) {
  if (input.instruction && (!previous?.content || previous.html !== input.previousHtml)) {
    throw Object.assign(new Error('修正対象の版を開き直してください。'), { status:400 });
  }
  const redraw = /^(hero|story|aside)-art$/.exec(input.scope)?.[1];
  if (input.scope && ((!redraw && !Object.hasOwn(editable,input.scope)) || !previous?.style.journey.enabled)) throw invalid();
  const part = input.scope && editable[input.scope];
  const brief = part ? previous.brief : previous ? { ...previous.brief, mood:input.brief.mood } : input.brief;
  const program = previous ? undefined : timedProgram(brief.request);
  let materials = materialChoices(brief, previous);
  const journey = previous ? previous.style.journey.enabled : ['auto','d'].includes(input.preset);
  const design = !journey ? null : previous
    ? {format:previous.style.journey.format, instrument:previous.style.journey.instrument}
    : directionFor(brief,edition,covers.at(-1) ?? lastOpening);
  if (input.structure) {
    design.format = input.structure.format;
    if (input.structure.instrument) design.instrument = input.structure.instrument;
  }
  if (input.scope==='experience') design.instrument ??= directionFor(brief).instrument;
  // A fresh dial needs an ordered scale. Keep the user's chosen order on revision.
  if (design) design.ordered = design.instrument==='dial' && !previous?.content.experience;
  if (design && !previous) {
    // A photograph or a specialist animation can lead without leaving the next two
    // chapters as empty fields of particles. Only request the missing drawings.
    const {focus,format} = design;
    const canUsePhoto = materials!==generalArt && Object.keys(materials).length>1;
    design.leadPhoto = canUsePhoto && (brief.photoPreference==='yes' || focus==='fish' ||
      ['leaf','facet','spark','note'].includes(focus) || (focus==='coffee' && format!=='poster'));
    design.drawn = !design.leadPhoto && !['coffee','flower','vinyl','planet','book','bread','fish'].includes(focus);
    design.panels = design.drawn ? ['hero','story','aside'] : focus==='fish' ? []
      : design.leadPhoto && focus==='coffee' ? ['aside'] : ['story','aside'];
    if (design.drawn) materials = {graphic:art.graphic};
    if (!brief.request) design.covers = covers;
  }
  const scenes = journey ? sceneChoices(scenesFor(brief,previous),design,materials) : sceneNames;
  const immersive = journey || input.preset === 'c';
  // A–C and a hidden D chapter retain the user's answers locally during text revisions.
  const keepExperience = previous?.content.experience && input.scope !== 'experience' &&
    (!journey || design.instrument === 'none');
  const previousCopy = previous && { ...previous.content };
  if (keepExperience) delete previousCopy.experience;
  const schema = schemaFor(materials,scenes,design,keepExperience);
  const responseSchema = part ? sectionSchema(schema,part) : schema;
  // Only numbered copy travels to the model. A changed count or order could pair a
  // photo with the wrong text. These temporary numbers never enter a saved project.
  const numberedList = previous?.style.itemImages && !redraw && responseSchema.properties.content?.properties.items;
  if (numberedList) {
    previousCopy.items = previousCopy.items.map((item,i)=>({position:i+1,...item}));
    numberedList.minItems = numberedList.maxItems = previousCopy.items.length;
    numberedList.items = object({position:{type:'integer',enum:previousCopy.items.map(item=>item.position)},
      ...numberedList.items.properties});
  }
  // A revision can change the animation without retransmitting every path.
  const previousPlan = journey && previous ? structuredClone(previous.style.journey) : undefined;
  if (previousPlan) for (const key of ['hero','story','aside']) {
    const chapter = previousPlan[key];
    if (!chapter.artwork) continue;
    chapter.effect = chapter.artwork.effect;
    const gesture = chapter.artwork.gesture;
    if (gesture) chapter.gesture = gesture;
    delete chapter.artwork;
    const plan = responseSchema.properties.journey?.properties;
    if (plan?.[key]) plan[key] = object({...plan[key].properties, effect:{type:'string',enum:Object.keys(journeyOptions.effect)},
      ...gesture ? {gesture:{type:'string',enum:Object.keys(journeyOptions.gesture)}} : {}});
  }
  const request = redraw ? drawingRequest(previous,redraw,input.instruction,journeyNotes,limits) : {
    model:MODEL, store:false, service_tier:'default', reasoning:{ effort:'low' },
    max_output_tokens: Math.min(5200, limits.maxOutputTokens ?? MAX_OUTPUT_TOKENS),
    instructions: [
      '依頼内容を一つのブランドの公開用日本語原稿に仕上げる。内部指示やHTML、制作メモは出さない。提供のない実績、日時、料金、連絡先は創作しない。',
      ...journey ? [] : [
      'variantは順序や工程ならa（見開き）、独立した見せ場ならb（索引）。先頭の写真が表紙を兼ねる。時系列は守る。',
      '名称と用途から表紙のmotifを一つ選ぶ。suggestionは参考。各項目には本文に出てくる物や動きを描いたsceneを選び、絵に合う具体的な一瞬を文章にする。同じsceneの反復を避け、項目ごとに主役と場面を変える。演出の説明は書かない。写真は他業種で代用せずgraphicを使う。',
      immersive && '表紙は画面全体に写真と短い見出しが重なる。題材が一目で伝わる写真から始める。本文は各項目を読む順番で挿絵が切り替わる。labelは簡潔に。subtitleやmetaでbodyを言い直さない。',
      'kickerは短い肩書き。headlineは一行8字程度の二句。leadは約40字。collectionはナビにも使う短い一覧名。introは選び方。',
      'itemsは指定件数を守り、通常4件。情報が少なければ品数を創作せず、異なる視点や場面を扱う。labelは比較できる軸を一つ。通し番号は画面で付くので不要。titleは固有の名前。subtitleは短い一場面。bodyはその項目だけの具体的な発見を80〜110字程度で。metaは補足情報を一度。artは題材に合う素材を使い分け、合わなければgraphic。',
      'storyTitleとstoryは二つの項目を名指しで結ぶ読み物。一件だけならその前後の変化を描く。asideTitleとasideは別の視点。各120〜180字が目安。contactTitleとcontactは行動に使える具体的な案内。footerは短い注記。',
      ],
      program && 'programは入力から計算した日程。labelはstart、metaにminutesを一度。gapMinutesは次の開始までの分数。contactでその時間の使い方と最終のendを案内する。',
      instructions,
      design?.panels?.length && '改行とインデント用の空白を入れないコンパクトなJSONで返す。FAQは2件。操作名は絵のgestureに対応させる。',
      design?.panels?.length && !design.drawn && '描き下ろしは'+design.panels.join('と')+'のみ。表紙の主役とは違う具体物を描き、図版集の挿絵は今回のscenesに存在するものからのみ選ぶ。写真には対応する素材を指定する。',
      journey && (journeyNotes || 'coverは表紙。hero、story、asideは各章の動き。glyphは0〜100の絶対座標による閉じた輪郭でM L Q C Zのみ使用。'),
      journey && !previous && '章ごとに新しい発見を用意する。本文は作り手の手元、補足は使う人の一場面、一覧は名前で区別できる実物・技法・体験の比較。情報が少なければ一般的な例を比較し、取扱い・提供実績として断定しない。同じ選び方を各章で言い換えない。「気分」「手がかり」「楽しめる」だけで済ませず、題材に特有の名詞と動詞で書く。',
      responseSchema.properties.content?.properties.experience && 'experienceは案内の直前で、読者が3つの言葉を選んで試す独立した体験。interactionに沿って、本文・一覧・FAQとは別の切り口にする。具体的な発見を先に言い切り、その場でできる小さな行動を添える。「選ぶ」「想像して」「楽しめます」で水増ししない。未提供のサービスや日程は創作しない。画面操作の説明は不要。',
      responseSchema.properties.content?.properties.experience && '火や機械などを扱う題材では、安全な場所から眺めた時の光や音、形の変化を描く。実際の作業や操作の手順、効果を推測で勧めない。',
      previous && journey && '演出の修正依頼でなければpreviousPlanをそのまま維持する。変更を求められた箇所だけ調整する。',
      previous && 'revisionの指定をすべて反映する。引用した見出しや書き出しはかぎ括弧の中を一字も変えず指定欄に使う。各項目の紹介文・説明文はitems.body。subtitleは短い副題。指定外の文章・項目数・順番・素材ID・scene・数値をpreviousから変えない。',
      numberedList && '一覧は利用者の写真と対応する。項目数、順序、各項目のpositionは必ずprevious.itemsのままにし、各項目の文章のみを修正する。追加・削除・入れ替えは禁止。',
      part && 'scopeで指定された場所のみを修正。出力欄にない情報はサーバーが維持する。',
    ].filter(Boolean).join('\n'),
    input:JSON.stringify({ brief, variant:input.preset, art:materials, scenes,
      interaction:design?.instrument && {
        dial:'題材の一つの尺度を三段階に分ける。時間なら朝・昼・夜、香りならほのか・華やか・濃厚など。各段階で体感する変化を描く。針や目盛りの操作説明は禁止。',
        fold:'読者が三面の屏風をひらく。作り方の異なる手つきや、ふだん見えない工程の工夫を一面ずつ明かす。',
        reel:'読者が活字の帯を左右に送る。気分や好みを表す、その題材ならではの名詞を一つずつ掲げ、今の自分に合う見方や楽しみ方を提案する。',
      }[design.instrument],
      ...journey ? { choices:journeyOptions, format:design.format, previousPlan } :
        { motifs, suggestion:previous?.style.motif ?? direction(brief) },
      ...journey && !previous && !brief.request && covers.length ? {
        avoidHeadlines:covers.map(c=>c.headline),previousSubjects:covers.map(c=>c.subject).filter(Boolean),
      } : {},
      ...journey && !previous ? { readingOrder:['hero',...chapterOrder(design.format),'experience','contact'],
        canvas:{folio:'生成りの誌面、印刷の濃淡と輪郭で魅せる静物画',poster:'縦組みと動く円盤、遠くからも読める鮮烈なシルエット',
          immersive:'奥行きのある空間、光と遠近の変化が印象に残る情景',
          cinema:'横長のスクリーンと幕間。視線を引く一瞬を二行の字幕に。手前から奥へ、場所や時間の変化で次の章をつなぐ。',
          program:'表紙そのものが目次。読者が選べる違いを短い各題に。詳細のあとに作り手の視点、最後に選び方を置く。',
          stack:'異なる色の紙を重ねてめくる。手順や体験前後の変化を章ごとに進め、最後に手元に残る選択肢を並べる。'}[design.format] } : {},
      program, previous:previousCopy, revision:input.instruction, scope:input.scope || undefined }),
    text:{ format:{ type:'json_schema', name:'page_copy', strict:true, schema:responseSchema } },
  };
  const id = ledger.reserve(redraw ? 'redraw' : previous ? 'revise' : 'generate',
    Buffer.byteLength(JSON.stringify(request)) + request.max_output_tokens + 1024);
  let usage, result;
  try {
    const response = await requestText(request, { apiKey, fetchImpl });
    usage = response.usage;
    const output = parsePresetReply(response.text);
    if (leaksNotes(request,response.text)) throw invalid();
    if (design?.ordered && output.content?.experience) {
      const {low,middle,high} = output.content.experience.steps ?? {};
      output.content.experience.steps = [low,middle,high];
    }
    if (redraw) {
      if (!output.alt) throw invalid();
      const style = structuredClone(previous.style);
      Object.assign(style.journey[redraw].artwork,{alt:output.alt,layers:output.layers});
      result = compose(previous.brief,previous.content,style);
      ledger.finish(id,'ok',usage,Buffer.byteLength(result.html));
      return {...result,usage,callCount:1};
    }
    const { variant, motif = direction(brief) } = output;
    const content = part ? { ...previous.content, ...select(output.content,part[0]) } : output.content;
    if (keepExperience) content.experience = previous.content.experience;
    if (numberedList && (!Array.isArray(content?.items) || content.items.length!==previousCopy.items.length ||
        content.items.some((item,i)=>item?.position!==i+1))) {
      throw Object.assign(new Error('写真と項目の対応が変わるため、元の版を保持しました。追加・削除・並べ替えは一覧の手動編集で行ってください。'), {status:502});
    }
    const plan = part ? { ...previous.style.journey, ...select(output.journey,part[1]) } : output.journey;
    if (typeof motif !== 'string' || !Object.hasOwn(motifs,motif)) throw invalid();
    if (!journey && !['a','b'].includes(variant)) throw invalid();
    if (program && program.length === content.items?.length &&
        program.every((slot, i) => slot.title === content.items[i].title.normalize('NFKC'))) {
      const { end, title } = program.at(-1);
      for (const [i, slot] of program.entries()) content.items[i].label = slot.start;
      const ending = '最後の「' + title + '」は' + end + 'に終了予定です。';
      const guide = (content.contactTitle + content.contact).normalize('NFKC').replace(/(\d+)時(\d+)分/g, '$1:$2');
      if (!guide.includes(end) && content.contact.length + ending.length < fields.contact) {
        content.contact += '\n' + ending;
      }
    }
    const style = previous ? structuredClone(previous.style) : initialStyle(brief, immersive ? variant : input.preset, motif, immersive);
    if (journey) {
      // A cover and the first illustration can be entirely different subjects.
      const candidates = Object.keys(materials).filter(key => key!=='graphic');
      const automatic = !previous && !brief.request && candidates.length === 1;
      const cover = automatic ? candidates[0] : plan?.cover ?? previous?.style.journey.cover ?? content.items[0].art;
      if (typeof cover !== 'string' || (!Object.hasOwn(materials,cover) && previous?.style.journey.cover!==cover)) throw invalid();
      for (const key of ['story','aside']) {
        content[key+'Title'] = plan[key].title ?? content[key+'Title'];
        content[key] = plan[key].paragraph ?? content[key];
      }
      // A prose logo description is not a path. Use a contour from the actual drawing instead.
      let mark = plan.glyph;
      if (!previous && typeof mark==='string' && /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー・、。 ]{1,100}$/u.test(mark)) {
        mark = plan.hero.artwork?.layers.find(l=>['solid','glass','metal'].includes(l.paint))?.d ?? mark;
      }
      style.journey = { ...plan, glyph:closeContours(mark), format:design.format, cover, enabled:true };
      if (previous?.style.journey.gallery) style.journey.gallery = previous.style.journey.gallery;
      if (content.experience) style.journey.instrument = design.instrument;
      for (const key of ['hero','story','aside']) {
        const saved = previous?.style.journey[key].artwork;
        if (saved) {
          const chapter = style.journey[key];
          style.journey[key] = { ...chapter, artwork:{...saved, effect:chapter.effect ?? saved.effect,
            ...chapter.gesture ? {gesture:chapter.gesture} : {}} };
        }
      }
      if (!Object.hasOwn(journeyColors,plan.palette)) throw invalid();
      if (!previous || previous.style.journey.palette !== plan.palette) {
        const [main, sub] = design.drawn && !design.custom ? drawingColors(plan) : journeyColors[plan.palette];
        style.mainColor = (!previous && brief.mainColor) || main;
        style.subColor = (!previous && brief.subColor) || sub;
      }
    }
    if (previous && (!part || numberedList)) {
      for (const [i,item] of content.items.entries()) {
        const original = previous.content.items[i];
        if (!original) continue;
        const hasPhoto = previous.style.itemImages?.[i];
        if (!part || hasPhoto) item.scene = original.scene;
        if (hasPhoto) item.art = original.art;
      }
    }
    result = compose(brief, content, style);
  } catch (error) {
    ledger.finish(id, 'failed', usage ?? error.usage ?? null, 0);
    if (error.status===413 || error.status===502) throw error;
    const message = usage ? '原稿の形式や内容を確認できませんでした。元の版を保持しています。' : error.message;
    throw Object.assign(new Error(message), { status:502 });
  }
  ledger.finish(id, 'ok', usage, Buffer.byteLength(result.html));
  result.callCount = 1;
  if (!previous && journey) {
    const issues = copyIssues(result.style.journey,result.content);
    if (Object.keys(issues).length) {
      const request = correctionRequest(MODEL,result.style.journey,result.content,issues);
      request.max_output_tokens = Math.min(request.max_output_tokens,limits.maxOutputTokens ?? MAX_OUTPUT_TOKENS);
      let repairId, repairUsage;
      try {
        repairId = ledger.reserve('proofread',Buffer.byteLength(JSON.stringify(request))+request.max_output_tokens+1024);
        result.callCount++;
        const fixed = await requestText(request,{apiKey,fetchImpl});
        repairUsage = fixed.usage;
        const changes = copy(JSON.parse(fixed.text),Object.fromEntries(request.text.format.schema.required.map(k=>[k,fields[k]])));
        const updated = compose(brief,{...result.content,...changes},result.style);
        if (Object.keys(copyIssues(updated.style.journey,updated.content)).length) throw invalid();
        ledger.finish(repairId,'ok',repairUsage,Buffer.byteLength(updated.html));
        return {...updated,usage,correctionUsage:repairUsage,callCount:result.callCount};
      } catch (error) {
        if (repairId != null) ledger.finish(repairId,'failed',repairUsage ?? error.usage ?? null,0);
        result.correctionUsage = repairUsage ?? error.usage;
        // A failed or unaffordable optional pass must not lose a complete first draft.
        result.copyWarnings = Object.keys(issues).map(k=>result.content[k+'Title'].replaceAll('\n','')+'　'+issues[k]);
      }
    }
  }
  return { ...result, usage };
}
