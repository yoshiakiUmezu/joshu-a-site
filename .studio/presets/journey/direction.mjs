import { artworkSchema, journeyOptions, journeySchema, journeyScenes, marineBrief, salonBrief, topic } from './plan.mjs';

// Fit the choices to the available illustrations. Unknown topics use Luna's own contour.
export function directionFor(brief, edition = 0, last = {}) {
  const subject = topic(brief);
  const formats = Object.keys(journeyOptions.format);
  const mood = [brief.mood,brief.request].join(' ');
  const requested = /シネマ|映画風|映画のよう/.test(mood) ? 'cinema' : /目次型|プログラム型|一覧から選/.test(mood) ? 'program'
    : /重ね紙|紙を重ね/.test(mood) ? 'stack' : /没入型|没入感/.test(mood) ? 'immersive'
    : /雑誌風|雑誌のよう|見開き/.test(mood) ? 'folio' : /ポスター風|ポスターのよう|縦書き/.test(mood) ? 'poster' : undefined;
  const compact = /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]{1,3}$/u.test(brief.name.trim());
  // Vary the opening independently of the chapter order. One cycle later
  // the same format returns with the alternative composition.
  let seed = 2166136261;
  for (const char of brief.purpose+' '+brief.name) seed = Math.imul(seed ^ char.codePointAt(0),16777619) >>> 0;
  const side = ((seed>>>6)+edition+Math.floor(edition/formats.length))%2 ? 'right' : 'left';
  const actions = ['dial','fold','reel'];
  const requestedAction = /目盛り|ダイヤル|針を回す/.test(mood) ? 'dial' : /屏風|紙をひらく/.test(mood) ? 'fold' : /言葉を流す|活字リール/.test(mood) ? 'reel' : undefined;
  const action = /時間|宿泊|旅館|観光|ホテル|キャンプ|天文|水族館|宇宙|星空|プラネタリウム|焙煎|温泉|時計/.test(subject) ? 'dial'
    : /手順|教室|工房|工芸|体験|製作|製造|陶芸|印刷|書店|美術|博物館/.test(subject) ? 'fold'
    : /音楽|髪|美容|画廊|ライブ|マルシェ|カフェ|レコード|雑貨|映画|ショップ/.test(subject) ? 'reel' : actions[(seed>>>9)%3];
  // An unrelated first brief mustn't restart the previous pair. For repeats,
  // continue from this site's own last edition, even across interleaved projects.
  function next(options,first,prior,earlier) {
    if (!edition) {
      const start = options.indexOf(first);
      return options.map((_,i)=>options[(start+i)%options.length]).find(id=>id!==prior && id!==earlier);
    }
    // Shift the actions once per full layout cycle to cover all 6 × 3 pairs.
    const cycles = options===actions ? Math.floor(edition/formats.length) : 0;
    if (edition && options.includes(prior)) {
      const advance = cycles && edition%formats.length===0 ? 2 : 1;
      return options[(options.indexOf(prior)+advance)%options.length];
    }
    return options[(options.indexOf(first)+cycles+edition)%options.length];
  }
  function design(start, focus, secondary, accents, illustrations) {
    // Open on a choice, a scene, or a sequence of steps when it suits the visit.
    if (/上映|映画祭|展覧会|音楽祭|コンサート|ライブ|フェス|見本市|講座|マルシェ/.test(subject)) start=formats.indexOf('program');
    else if (salonBrief(brief)||/旅館|温泉|ホテル|観光|建築|宿泊|リゾート|劇場|キャンプ/.test(subject)) start=formats.indexOf('cinema');
    else if (/印刷|製本|出版|編集部|文芸/.test(subject)) start=formats.indexOf('folio');
    else if (/パン屋|ベーカリー|製パン|菓子|ジェラート|工房|工芸|陶芸|雑貨/.test(subject)) start=formats.indexOf('stack');
    else if (compact && focus && focus!=='fish') start=formats.indexOf('poster');
    return { format:requested ?? next(formats,formats[start],last.format,last.priorFormat),
      instrument:requestedAction ?? next(actions,action,last.instrument,last.priorInstrument), side, edition, focus, secondary, accents, illustrations,
      custom: Boolean(brief.mood || brief.request || brief.mainColor || brief.subColor) };
  }
  if (marineBrief(brief)) return design(0, 'fish','jelly',['spark'],['octopus','nautilus','angler']);
  if (/天文|星空|宇宙|惑星|プラネタリウム/.test(subject)) return design(0,'planet','spark',['facet','glyph'],['orbit','light']);
  if (/珈琲|コーヒー|喫茶|カフェ|coffee/i.test(subject)) return design(1,'coffee','grain',['glyph','spark'],['cup','window','clock','rain']);
  if (/華道|生け花|いけばな|花屋|フラワー|植物園|園芸/.test(subject)) return design(1,'flower','petal',['leaf','glyph'],['petals','window','rain']);
  if (/レコード|アナログ盤|ジャズ|音盤|vinyl/i.test(subject)) return design(2,'vinyl','note',['spark','glyph'],['sound','light']);
  if (/お茶|茶寮|日本茶|茶園|茶房|紅茶/.test(subject)) return design(1,'leaf','petal',['grain','glyph'],['window','rain','petals']);
  if (/音楽|ライブ|楽団|楽器|ピアノ|コンサート/.test(subject)) return design(2,'note','spark',['glyph','facet'],['sound','light']);
  if (salonBrief(brief)) return design(0,'leaf','glyph',['spark','petal'],['photo']);
  if (/建築|設計|住宅/.test(subject)) return design(1,'facet','glyph',['spark','leaf'],['build','window','light']);
  if (/映画|上映/.test(subject)) return design(2,'spark','glyph',['facet'],['film','light']);
  if (/パン屋|ベーカリー|製パン/.test(subject)) return design(2,'bread','grain',['spark','glyph'],['window','light']);
  if (/陶芸/.test(subject)) return design(1,'glyph','grain',['spark','facet'],['window','light']);
  if (/古書|書店|図書館|絵本|出版/.test(subject)) return design(1,'book','spark',['glyph','facet'],['pages','window']);
  if (/温泉|旅館/.test(subject)) return design(0,'glyph','leaf',['spark','petal'],['window','rain','petals']);
  if (/ガラス工芸/.test(subject)) return design(2,'facet','spark',['glyph'],['light','window']);
  return design(seed%formats.length);
}

// Keep the paragraph and its moving subject together in the model's output.
// The editor still receives the same flat copy, separate from animation settings.
export function chapterSchema(direction, materials) {
  const fields = { cover:{type:'string',enum:Object.keys(materials)}, ...journeySchema.properties };
  const {focus, secondary, accents, edition, format, leadPhoto} = direction;
  const choice = values => ({type:'string',enum:values});
  // A custom drawing replaces the single emblem when no specialist scene is available.
  if (direction.drawn) {
    fields.cover = choice(['graphic']);
  }
  if (direction.panels?.length) fields.faq = { ...fields.faq, maxItems:2 };
  if (leadPhoto) fields.cover = choice(Object.keys(materials).filter(key=>key!=='graphic'));
  if (!direction.custom && edition!=null) {
    if (focus==='coffee' && !leadPhoto) fields.cover = choice(['graphic']);
    if (focus==='fish') fields.meter = choice(['depth']);
    if (format==='poster') fields.palette = choice(['ember','indigo','forest']);
    if (direction.drawn && format==='immersive') fields.palette = choice(['deep','forest','indigo','ember']);
    if (edition%3===1) fields.layout = choice(['right','center']);
    if (edition%3===2) fields.layout = choice(['center','left']);
    if (direction.drawn) fields.layout = choice([direction.side]);
  }
  for (const key of ['hero','story','aside']) {
    const spec = fields[key];
    const properties = { ...spec.properties };
    if (direction.panels?.includes(key)) {
      const layers = artworkSchema.properties.layers;
      const props = { ...artworkSchema.properties };
      // Reserve a different opening and response on repeated one-click drafts.
      if (key==='hero' && direction.covers?.length) {
        for (const field of ['gesture','effect']) {
          props[field] = { ...props[field], enum:props[field].enum.filter(id=>!direction.covers.some(c=>c[field]===id)) };
        }
      }
      properties.subject = choice(['glyph']);
      delete properties.action;
      properties.artwork = { ...artworkSchema, properties:{ ...props,
        layers:{...layers, minItems:key==='hero'?8:5, maxItems:key==='hero'?12:7} } };
      properties.action = {type:'string',description:'直前のgestureに正確に対応する日本語の操作名。主役を名指しした具体的な動詞で12字以内。'};
    } else if (focus) {
      // Vary the scale and the order. On a photographic cover let the primary illustration
      // appear in the next scene rather than drawing a second copy over the photograph.
      const groups = focus==='fish' ? [leadPhoto?accents:[focus],[focus],[secondary]]
        : leadPhoto ? [[secondary],[focus],accents]
        : [[focus], [secondary], accents];
      properties.subject = choice(groups[['hero','story','aside'].indexOf(key)]);
      if (focus==='fish' && key==='story') properties.path = choice(['wave','spiral','drift']);
      if (focus==='fish' && key==='hero') properties.touch = choice(['bubbles','ripple']);
    } else if (edition!=null) {
      properties.subject = choice({hero:['glyph'],story:['spark','petal','grain'],aside:['facet','leaf','note']}[key]);
    }
    const action = properties.subject.enum.length===1 && {
      flower:['花をひらく','枝に花を咲かせる'], vinyl:['針を落とす','盤を回す'],
      planet:['軌道を変える','衛星を巡らせる'], coffee:['珈琲を注ぐ','一杯を淹れる'],
      book:['ページをめくる','次の頁をひらく'], bread:['パンを割る','焼きたてを割る'],
    }[properties.subject.enum[0]];
    if (action) properties.action = choice(action);
    if (key!=='hero') {
      properties.title = { type:'string',description:'この場面の見出し。各行8字以内で2行' };
      properties.paragraph = { type:'string',description:'主役を名指しし、訪れる人が得る体験を具体的に45〜75字で。絵の解説は避ける。' };
    }
    fields[key] = { ...spec, properties, required:Object.keys(properties) };
  }
  return { ...journeySchema, properties:fields, required:Object.keys(fields) };
}

export function sceneChoices(all, direction, materials) {
  if (direction.drawn) return Object.fromEntries(['plate1','plate2','plate3'].map(id=>[id,journeyScenes[id]]));
  if (direction.focus==='fish') return Object.fromEntries(direction.illustrations.map(k=>[k,all[k]]));
  if (direction.illustrations?.includes('photo') && Object.keys(materials).length>1) return {photo:all.photo};
  if (direction.panels?.length) {
    const ids = direction.panels.map(key=>key==='story'?'plate2':'plate3');
    const detail = {coffee:'cup',flower:'petals',planet:'orbit',book:'pages',vinyl:'sound',spark:'film',facet:'build',bread:'loaf'}[direction.focus];
    if (detail) ids.unshift(detail);
    if (direction.leadPhoto) ids.unshift('photo');
    return Object.fromEntries(ids.map(id=>[id,journeyScenes[id]]));
  }
  const entries = Object.entries(all).filter(([key]) =>
    key==='glyph' || (key==='photo' ? Object.keys(materials).length>1 :
      !direction.illustrations || direction.illustrations.includes(key)));
  return Object.fromEntries(entries);
}

const matches = {
  jelly:/クラゲ|くらげ|海月|傘|触手/, fish:/魚|群れ|大群|鱗|イワシ|いわし/,
  planet:/惑星|衛星|軌道|土星|天体|公転|星の環/, vinyl:/レコード|溝|針|盤|ターンテーブル/,
  flower:/花|つぼみ|蕾|枝|咲/, petal:/花|桜|ひら|一片/, leaf:/葉|新芽|茶|緑/,
  coffee:/珈琲|コーヒー|カップ|湯気|ドリップ|抽出/, note:/音|旋律|リズム|メロディ|楽譜|響/,
  book:/本|頁|ページ|絵本|紙/, bread:/パン|生地|焼きたて/,
};
export function copyIssues(plan, content) {
  const issues = {};
  for (const key of ['story','aside']) {
    const id = plan[key].subject;
    const words = content[key+'Title'] + content[key];
    if (matches[id] && !matches[id].test(words)) issues[key] = '動いている主役と文章を合わせる';
    if (id==='jelly' && /アンコウ|オウムガイ|メンダコ/.test(words)) issues[key] = 'クラゲの場面に別の生き物の説明がある';
    if (/\b(?:subject|glyph|facet|grain|spark|vinyl|ripple|drift|trails|scatter|poster|hero|aside|story)\b/i.test(words)) issues[key] = '内部の識別子を自然な日本語に直す';
    if (content[key].length>100) issues[key] = '本文を75字以内に収める';
  }
  return issues;
}

export function correctionRequest(model, plan, content, issues) {
  const properties = {}, scenes = {};
  for (const key of Object.keys(issues)) {
    const {subject,action} = plan[key];
    scenes[key] = { subject:journeyOptions.subject[subject], action, title:content[key+'Title'], text:content[key], issue:issues[key] };
    properties[key] = {type:'string',description:'主役の名前を含む短い本文'};
    properties[key+'Title'] = {type:'string',description:'短い見出し'};
  }
  return {
    model, store:false, service_tier:'default', reasoning:{effort:'low'}, max_output_tokens:1200,
    instructions:'日本語の校正。各場面のsubjectと一致する見出しと本文を返す。見出しは各行8字以内で2行。本文は主役の名前を明記し45〜75字。登場しない対象、見出しの繰り返し、未提供の事実は加えない。',
    input:JSON.stringify(scenes),
    text:{format:{type:'json_schema', name:'scene_copy', strict:true,
      schema:{type:'object', properties, required:Object.keys(properties), additionalProperties:false}}},
  };
}
