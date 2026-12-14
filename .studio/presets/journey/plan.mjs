import { sceneNames } from '../scenes.mjs';

// Keep the model's reading order, the navigation and the section numbers in sync.
export function chapterOrder(format) {
  if (format==='poster') return ['collection','story','aside'];
  if (format==='folio') return ['story','collection','aside'];
  return ['story','aside','collection'];
}

export const journeyOptions = {
  format:{ immersive:'没入型', folio:'雑誌風', poster:'ポスター風' },
  gallery:{auto:'ページに合わせる',orbit:'軌道を回す',leaf:'ページをめくる',fan:'束から引き出す'},
  layout:{ left:'左に見出し', right:'右に見出し', center:'中央に見出し' },
  palette:{ deep:'深い青', indigo:'夜の紫', forest:'森の緑', ember:'熾火の赤', paper:'明るい紙' },
  meter:{ depth:'水深', progress:'進み具合' },
  subject:{ fish:'魚群', jelly:'クラゲ', leaf:'木の葉', petal:'花びら', spark:'光の粒', glyph:'固有のシンボル', note:'音符', facet:'結晶', grain:'一粒の種',
    coffee:'湯気の立つ珈琲カップと注ぐ流れ', flower:'枝の先で開く花', vinyl:'回転するレコードと音の波', planet:'環を持つ惑星と衛星',
    book:'ページがめくれる本', bread:'湯気の立つ焼きたてのパン' },
  path:{ wave:'波を描く', orbit:'巡る', rise:'昇る', fall:'降る', spiral:'渦を巻く', drift:'漂う' },
  touch:{ bubbles:'泡を放つ', glow:'灯す', ripple:'波紋を広げる', scatter:'散って戻る', trails:'軌跡を引く' },
  pace:{ slow:'ゆったり', flow:'なめらか', quick:'軽快' },
  density:{ sparse:'まばら', full:'豊か', dense:'密集' },
  effect:{mist:'霧がほどける',echo:'残像が重なる',prism:'光が分かれる',current:'波が流れる',burst:'光が弾ける',thread:'線がつながる'},
  gesture:{open:'ひらく',close:'閉じる',lift:'ふわりと浮かぶ',travel:'走り抜ける',spin:'くるりと回す',
    stamp:'押して刷る',assemble:'散らして組み立てる',wind:'風を送る',wash:'色を流し込む',shine:'光を走らせる'},
};

export const journeyColors = {
  deep:['#031c38','#85f5ef'], indigo:['#231947','#ffb2ec'], forest:['#0d362e','#e2ef91'],
  ember:['#4c1c29','#ffc371'], paper:['#ede7d4','#805732'],
};
const marine = { octopus:'メンダコ', nautilus:'オウムガイ', angler:'チョウチンアンコウ' };
const common = { glyph:'独自のシンボルの組み絵', photo:'選んだ素材',
  plate1:'表紙の絵', plate2:'本文の絵', plate3:'補足の絵' };
export const journeyScenes = { ...common, ...marine, ...sceneNames };
export const marineBrief = brief => /水族館|海洋生物|深海魚|aquarium/i.test(brief.purpose + ' ' + brief.name);
export function scenesFor(brief, previous) {
  const scenes = { ...common, ...marineBrief(brief) ? marine : sceneNames };
  for (const [i,key] of ['hero','story','aside'].entries()) {
    if (!previous?.style.journey[key]?.artwork) delete scenes['plate'+(i+1)];
  }
  for (const {scene} of previous?.content.items ?? []) scenes[scene] = journeyScenes[scene];
  return scenes;
}

// The same field list drives both structured output and the server-side editor boundary.
const chapter = { subject:0, path:0, touch:0, pace:0, density:0, action:24, caption:45 };
const fields = { layout:0, palette:0, meter:0, glyph:350, hero:chapter, story:chapter, aside:chapter, faq:[{ q:100, a:300 }] };
function schema(fields) {
  if (Array.isArray(fields)) return {type:'array', minItems:2, maxItems:3, items:schema(fields[0])};
  const properties = {};
  for (const [key,value] of Object.entries(fields)) {
    properties[key] = typeof value === 'object' ? schema(value)
      : value ? {type:'string',description:value+'字以内'} : {type:'string',enum:Object.keys(journeyOptions[key])};
  }
  return { type:'object', properties, required:Object.keys(fields), additionalProperties:false };
}
export const journeySchema = schema(fields);

// Each layer is geometry in the same 100-unit frame. No SVG markup, scripts or URLs.
const paints = ['solid','glass','metal','line','light'];
const movements = ['still','bob','turn','swing','rise','wave','trace','breathe'];
const pivots = ['center','start','top','bottom'];
export const artworkSchema = {
  type:'object', additionalProperties:false, required:['alt','gesture','effect','layers'], properties:{
    alt:{type:'string',description:'何の絵か識別できる短い日本語の代替文。特徴的な形・色・部品の位置関係を含めて40字以内。この通り描く。'},
    gesture:{type:'string',enum:Object.keys(journeyOptions.gesture),description:'絵を押すと実際に起きる動作。題材固有の体験を各章で変える。'},
    effect:{type:'string',enum:Object.keys(journeyOptions.effect),description:'素材・温度・状況に合う周辺効果。mistは足元を流れる淡い霧。'},
    layers:{type:'array',minItems:5,maxItems:12,description:'一枚の絵を奥から手前へ重ねる。主役に固有の部品と動きを描く。',
      items:{type:'object',additionalProperties:false,required:['d','color','paint','motion','pivot'],properties:{
        d:{type:'string',description:'共通座標0〜100、M L Q C Zのみ。絶対座標。450字以内。線以外は閉じる。'},
        color:{type:'string',description:'色 #rrggbb'},paint:{type:'string',enum:paints},motion:{type:'string',enum:movements},
        pivot:{type:'string',enum:pivots,description:'回転の軸。startは最初のM座標。'},
      }}},
  },
};

function artwork(value) {
  if (typeof value?.effect!=='string' || !Object.hasOwn(journeyOptions.effect,value.effect) ||
      !Array.isArray(value.layers) || value.layers.length<5 || value.layers.length>12) fail();
  const layers = value.layers.map(layer=>{
    const {d,color,paint,motion,pivot} = layer ?? {};
    if (!pivots.includes(pivot) || !paints.includes(paint) || !movements.includes(motion) || typeof color!=='string' || !/^#[a-f0-9]{6}$/i.test(color) ||
        typeof d!=='string' || d.length>450 || !/^M[MLQCZ\d.,\s]+$/.test(d)) fail();
    // Multiple open strokes are valid. Check the same operands and bounds as a closed brand mark.
    if (!d.split(/(?=M)/).every(part=>validGlyph(part.trim().replace(/Z?$/,'Z')))) fail();
    return {d,color,paint,motion,pivot};
  });
  const {gesture,alt}=value;
  if (alt!==undefined && (typeof alt!=='string'||!alt.trim()||alt.length>100)) fail();
  if (gesture!==undefined && (typeof gesture!=='string'||!Object.hasOwn(journeyOptions.gesture,gesture))) fail();
  return {effect:value.effect,layers,...gesture?{gesture}:{},...alt?{alt}:{}};
}

// Closed contours in a 100-unit square. A logo may include cutouts and separate marks.
function validGlyph(path) {
  if (!/^M[MLQCZ\d.,\s]+Z$/.test(path)) return false;
  return path.slice(0,-1).split('Z').every(contour => {
    const segments = contour.trim().match(/[A-Z][^A-Z]*/g);
    if (!contour.trim().startsWith('M') || segments.length<2) return false;
    return segments.every((part,i) => {
      const coords = part.slice(1).trim().split(/\s*,\s*|\s+/);
      const count = { M:i ? 0 : 2, L:2, Q:4, C:6 }[part[0]];
      return coords.length === count && coords.every(n => /^\d+(?:\.\d+)?$/.test(n) && Number(n)<=100);
    });
  });
}

// A second contour often describes an open seam (e.g. a coffee bean).
// Close only numeric model paths and recheck every command, operand and bound.
export function closeContours(path) {
  if (typeof path!=='string' || path.length>700 || !/^M[MLQCZ\d.,\s]+$/.test(path)) return path;
  const joined = path.trim().split(/(?=M)/).map(part => {
    // SVG resumes at the subpath's start when a segment directly follows Z.
    const start = part.match(/^M[\d.,\s]+/)?.[0].trim();
    const closed = part.trim().replace(/Z?$/, 'Z');
    return start ? closed.replace(/Z\s*(?=[LQC])/g, 'Z '+start+' ') : closed;
  }).join(' ');
  const compact = joined.length>350 ? joined.replace(/\s*([MLQCZ])\s*/g,'$1') : joined;
  return compact.length<=350 && validGlyph(compact) ? compact : path;
}

function fail() { throw Object.assign(new Error('演出の設定や文字数を確認してください。'), { status:400 }); }
function validate(value, spec) {
  if (Array.isArray(spec)) {
    if (!Array.isArray(value) || value.length<2 || value.length>3) fail();
    return value.map(item => validate(item,spec[0]));
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail();
  const result = {};
  for (const [key,limit] of Object.entries(spec)) {
    const v = value[key];
    if (typeof limit === 'object') result[key] = validate(v,limit);
    else {
      if (typeof v !== 'string' || !v.trim() || (limit ? v.length>limit : !Object.hasOwn(journeyOptions[key],v))) fail();
      result[key] = v.trim();
    }
  }
  return result;
}
export function validateJourney(value) {
  if (typeof value?.enabled !== 'boolean') fail();
  const plan = validate(value,fields);
  if (value.gallery!==undefined) {
    if (typeof value.gallery!=='string'||!Object.hasOwn(journeyOptions.gallery,value.gallery)) fail();
    plan.gallery=value.gallery;
  }
  const format = value.format ?? 'immersive';
  if (typeof format !== 'string' || !Object.hasOwn(journeyOptions.format, format)) fail();
  for (const key of ['hero','story','aside']) {
    if (value[key].artwork!==undefined) plan[key].artwork = artwork(value[key].artwork);
  }
  if (!validGlyph(plan.glyph)) fail();
  return { enabled:value.enabled, format, ...plan };
}

// Only for switching a pre-existing A/B/C page to D without another model request.
export function legacyJourney(motif) {
  const subject = {rain:'spark',bloom:'petal',beat:'note',prism:'facet',stars:'spark',breeze:'leaf'}[motif];
  const common = { subject, pace:'flow', density:'full' };
  return { enabled:false, format:'immersive', layout:'left', palette:'deep', meter:'progress',
    glyph:'M50 2 Q54 46 98 50 Q54 54 50 98 Q46 54 2 50 Q46 46 50 2 Z',
    hero:{ ...common, path:'drift', touch:'trails', action:'軌跡を描く', caption:'Opening' },
    story:{ ...common, path:'wave', touch:'scatter', action:'流れを変える', caption:'Story' },
    aside:{ ...common, subject:'glyph', path:'orbit', touch:'glow', action:'光を灯す', caption:'In focus' },
    faq:[{q:'どこから読めますか？',a:'上のメニューから、気になる章に直接移動できます。'},
      {q:'動きを止めて読めますか？',a:'画面上部の一時停止ボタンで動きを止められます。'}] };
}
