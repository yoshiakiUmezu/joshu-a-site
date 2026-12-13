import { sceneNames } from '../scenes.mjs';

export const journeyOptions = {
  format:{ immersive:'没入型', folio:'雑誌風', poster:'ポスター風' },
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
};

export const journeyColors = {
  deep:['#031c38','#85f5ef'], indigo:['#231947','#ffb2ec'], forest:['#0d362e','#e2ef91'],
  ember:['#4c1c29','#ffc371'], paper:['#ede7d4','#805732'],
};
const marine = { octopus:'メンダコ', nautilus:'オウムガイ', angler:'チョウチンアンコウ' };
const common = { glyph:'独自のシンボルの組み絵', photo:'選んだ素材' };
export const journeyScenes = { ...common, ...marine, ...sceneNames };
export const marineBrief = brief => /水族館|海洋生物|深海魚|aquarium/i.test(brief.purpose + ' ' + brief.name);
export function scenesFor(brief, previous) {
  const scenes = { ...common, ...marineBrief(brief) ? marine : sceneNames };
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
  if (typeof path!=='string' || path.length>350 || !/^M[MLQCZ\d.,\s]+$/.test(path)) return path;
  const joined = path.trim().split(/(?=M)/).map(part => part.trim().replace(/Z?$/, 'Z')).join(' ');
  return joined.length<=350 && validGlyph(joined) ? joined : path;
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
  const format = value.format ?? 'immersive';
  if (typeof format !== 'string' || !Object.hasOwn(journeyOptions.format, format)) fail();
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
