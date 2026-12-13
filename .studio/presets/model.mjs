import { readFile } from 'node:fs/promises';
import { MODEL, MAX_OUTPUT_TOKENS, requestText } from '../engine.mjs';
import { renderPreset } from './render.mjs';

export const samples = JSON.parse(await readFile(new URL('samples.json', import.meta.url), 'utf8'));
const catalog = JSON.parse(await readFile(new URL('../art/catalog.json', import.meta.url), 'utf8'));
export const art = Object.fromEntries(Object.entries(catalog).map(([id, entry]) => [id, entry.alt]));
art.graphic = '二色の抽象図案';
const generalArt = { ...art };
for (const item of samples.find(sample => sample.id === 'film').content.items) art[item.art] = '映画祭の挿絵・' + item.title;
const sections = ['header', 'hero', 'collection', 'story', 'contact', 'footer'];
const fields = { kicker:90, headline:160, lead:500, collection:100, intro:500,
  storyTitle:120, story:1000, asideTitle:120, aside:1000, contactTitle:120, contact:600, footer:240 };
const itemFields = { label:60, title:120, subtitle:240, body:800, meta:240 };
const object = properties => ({ type:'object', properties, required:Object.keys(properties), additionalProperties:false });
const strings = limits => Object.fromEntries(Object.entries(limits).map(([key, max]) =>
  [key, { type:'string', description: max + '字以内' }]));
const schemaFor = materials => object({
  variant: { type:'string', enum:['a','b'] },
  content: object({ ...strings(fields), items: { type:'array', minItems:1, maxItems:6,
    items: object({ ...strings(itemFields), art:{ type:'string', enum:Object.keys(materials) } }) } }),
});

const invalid = () => Object.assign(new Error('文章の長さ、項目、配色またはレイアウトの設定を確認してください。'), { status:400 });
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
  const subject = [brief.purpose, brief.name, brief.request].join(' ');
  if (/映画|上映/.test(subject)) return 'film';
  if (brief.genre === 'food' || /料理|食堂|カフェ|喫茶/.test(subject)) return 'food';
  if (/ヘア|美容室|サロン/.test(subject)) return 'salon';
  return 'studio';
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

function initialStyle(brief, variant) {
  const base = samples.find(item => item.id === themeFor(brief))?.brief;
  const [main, sub] = /上品|静か|穏やか|自然/.test(brief.mood) ? ['#2c403c','#e2c698']
    : /明る|元気|にぎやか|楽しい/.test(brief.mood) ? ['#293e9b','#ffbc56']
    : ['#182846','#b9d975'];
  return {
    mainColor: brief.mainColor || base?.mainColor || main,
    subColor: brief.subColor || base?.subColor || sub,
    variants: Object.fromEntries(sections.map(key => [key, Number(variant === 'b')])),
    motion: Object.fromEntries(sections.map(key => [key, true])),
  };
}

// Only validated strings and enums cross into the renderer. Neither users nor the model supply code.
function compose(brief, source, settings) {
  const content = copy(source, fields);
  if (!Array.isArray(source.items) || !source.items.length || source.items.length > 6) throw invalid();
  content.items = source.items.map(item => {
    if (typeof item?.art !== 'string' || !Object.hasOwn(art, item.art)) throw invalid();
    return { ...copy(item, itemFields), art: brief.photoPreference === 'no' ? 'graphic' : item.art };
  });
  const { mainColor, subColor } = settings ?? {};
  if (![mainColor, subColor].every(color => typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color))) throw invalid();
  const style = { mainColor, subColor, variants:{}, motion:{}, effects:{} };
  for (const key of sections) {
    if (![0,1].includes(settings.variants?.[key]) || typeof settings.motion?.[key] !== 'boolean') throw invalid();
    style.variants[key] = settings.variants[key];
    style.motion[key] = settings.motion[key];
    const effect = settings.effects?.[key] ?? 'auto';
    if (!['auto','float','wipe','rhythm'].includes(effect)) throw invalid();
    style.effects[key] = effect;
  }
  const result = { brief:{ ...brief, mainColor, subColor }, content, style };
  return { ...result, html:renderPreset(result, themeFor(brief)) };
}

export function editPreset(input, previous) {
  if (input.id) {
    const sample = samples.find(entry => entry.id === input.id);
    if (!sample) throw invalid();
    const { brief, content } = sample;
    const style = initialStyle(brief, sample.id === 'food' ? 'b' : 'a');
    if (sample.id === 'salon') Object.assign(style.variants, { header:1, collection:1, contact:1 });
    return compose(brief, content, style);
  }
  if (!previous?.content) throw invalid();
  const { name } = copy({ name:input.name ?? previous.brief.name }, { name:120 });
  return compose({ ...previous.brief, name }, input.content, input.style);
}

export async function generatePreset(input, previous, { apiKey, fetchImpl, ledger, limits, instructions }) {
  if (input.instruction && (!previous?.content || previous.html !== input.previousHtml)) {
    throw Object.assign(new Error('修正対象の版を開き直してください。'), { status:400 });
  }
  const brief = previous ? { ...previous.brief, mood:input.brief.mood } : input.brief;
  const program = previous ? undefined : timedProgram(brief.request);
  const usePosters = themeFor(brief) === 'film' || previous?.content.items.some(item => item.art.startsWith('film-'));
  const materials = brief.photoPreference === 'no' ? { graphic:art.graphic } : usePosters ? art : generalArt;
  const request = {
    model:MODEL, store:false, service_tier:'default', reasoning:{ effort:'low' },
    max_output_tokens: Math.min(5200, limits.maxOutputTokens ?? MAX_OUTPUT_TOKENS),
    instructions: [
      '依頼内容を一つのブランドの公開用日本語原稿に仕上げる。内部指示やHTML、制作メモは出さない。提供のない実績、日時、料金、連絡先は創作しない。',
      '指定案を優先。おまかせは順序や工程ならA（見開き）、独立した見せ場ならB（ポスター）。最初の項目は表紙も兼ねる。時系列は守る。',
      'kickerは短い肩書き。headlineは一行8字程度の二句。leadは約40字。collectionはナビにも使う短い一覧名。introは選び方。',
      'itemsは指定件数を守り、通常4件。情報が少なければ品数を創作せず、異なる視点や場面を扱う。labelは比較できる軸を一つ。通し番号は画面で付くので不要。titleは固有の名前。subtitleは短い一場面。bodyはその項目だけの具体的な発見を80〜110字程度で。metaは補足情報を一度。artは題材に合う素材を使い分け、合わなければgraphic。',
      'storyTitleとstoryは二つの項目を名指しで結ぶ読み物。一件だけならその前後の変化を描く。asideTitleとasideは別の視点。各120〜180字が目安。contactTitleとcontactは行動に使える具体的な案内。footerは短い注記。',
      program && 'programは入力から計算した日程。labelはstart、metaにminutesを一度。gapMinutesは次の開始までの分数。contactでその時間の使い方と最終のendを案内する。',
      instructions,
      previous && '今回の修正はrevisionの指定を優先し、指定外の文章・項目数・順番・素材ID・数値をpreviousから変えない。',
    ].filter(Boolean).join('\n'),
    input:JSON.stringify({ brief, variant:input.preset, art:materials, program, previous:previous?.content, revision:input.instruction }),
    text:{ format:{ type:'json_schema', name:'page_copy', strict:true, schema:schemaFor(materials) } },
  };
  const id = ledger.reserve(previous ? 'revise' : 'generate',
    Buffer.byteLength(JSON.stringify(request)) + request.max_output_tokens + 1024);
  let usage, result;
  try {
    const response = await requestText(request, { apiKey, fetchImpl });
    usage = response.usage;
    const { variant, content } = JSON.parse(response.text);
    if (!['a','b'].includes(variant) || request.instructions.split(/[。！？\n]/u)
      .some(rule => rule.trim().length >= 24 && response.text.includes(rule.trim()))) throw invalid();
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
    const style = previous?.style ?? initialStyle(brief, input.preset === 'auto' ? variant : input.preset);
    result = compose(brief, content, style);
  } catch (error) {
    ledger.finish(id, 'failed', usage ?? error.usage ?? null, 0);
    const message = usage ? '原稿の形式や内容を確認できませんでした。元の版を保持しています。' : error.message;
    throw Object.assign(new Error(message), { status:502 });
  }
  ledger.finish(id, 'ok', usage, Buffer.byteLength(result.html));
  return { ...result, usage };
}
