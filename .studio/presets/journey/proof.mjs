import { randomInt } from 'node:crypto';
import { MODEL, requestText } from '../../engine.mjs';
import { inspectDraft } from '../../delivery.mjs';
import { art, editPreset, leaksNotes, parsePresetReply } from '../model.mjs';
import { artworkSchema, journeyOptions } from './plan.mjs';

const parts = ['hero','story','aside'];
const object = properties => ({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
const string = description => ({type:'string',description});

// On automatic drafts only, give repeated beats a choice of unused responses.
// The opening stays intact even if all three scenes originally had the same action.
function alternates(draft, drawings) {
  const properties = {};
  if (draft.brief.request) return properties;
  const j = draft.style.journey;
  for (const field of ['gesture','effect']) {
    const used = drawings.map(id=>j[id].artwork[field]);
    const repeated = drawings.filter((id,i)=>used[i] && used.indexOf(used[i])!==i);
    const free = Object.keys(journeyOptions[field]).filter(k=>!used.includes(k));
    repeated.forEach((id,i)=>{
      const values = free.filter((_,n)=>n%repeated.length===i);
      const scene = properties[id] ??= {};
      scene[field] = {type:'string',enum:values,description:values.map(k=>k+' '+journeyOptions[field][k]).join('、')};
      if (field==='gesture') scene.action = string('新しい動きに合わせて、絵の主役を名指しした操作名。12字以内。');
    });
  }
  return Object.fromEntries(Object.entries(properties).map(([id,fields])=>[id,object(fields)]));
}

function proofRequest(draft, images, issues, instructions) {
  const {brief,content,style} = draft, j = style.journey;
  const drawings = parts.filter(id=>j[id].artwork);
  const drawn = drawings.length>0;
  const scenes = {};
  for (const id of parts) {
    const {subject,action,artwork} = j[id];
    const photo = id==='hero' && j.cover!=='graphic' && art[j.cover];
    scenes[id] = { subject:photo || artwork?.alt || journeyOptions.subject[subject], action, gesture:artwork?.gesture,
      effect:artwork?.effect, touch:j[id].touch,
      title:id==='hero' ? content.headline : content[id+'Title'], text:id==='hero' ? content.lead : content[id] };
  }
  const description = string('画像に実際に見えるもの。想定と違う点があれば具体的に。40字以内。');
  const alternatives = alternates(draft,drawings);
  const schema = object({
    view:object({hero:description,story:description,aside:description}),
    headline:string('表紙の見出し。改行のみ調整可。変更不要なら空文字。'),
    ...Object.keys(alternatives).length ? {motion:object(alternatives)} : {},
    ...drawn ? {repairs:{type:'array',minItems:0,maxItems:3,items:object({
      id:{type:'string',enum:drawings}, alt:artworkSchema.properties.alt, layers:artworkSchema.properties.layers,
    })}} : {},
  });
  const text = JSON.stringify({name:brief.name,purpose:brief.purpose,format:j.format,drawn,drawings,scenes,issues});
  return {
    model:MODEL,store:false,service_tier:'default',reasoning:{effort:'low'},
    max_output_tokens:drawn ? 4200 : 600, instructions,
    input:[{role:'user',content:[{type:'input_text',text},...images.map(image_url=>({type:'input_image',detail:'high',image_url}))]}],
    text:{format:{type:'json_schema',name:'page_review',strict:true,schema}},
  };
}

function revise(draft, output, schema) {
  const content = {...draft.content}, style = structuredClone(draft.style);
  const changes = [];
  const {headline,repairs=[]} = output;
  if (headline && headline!==content.headline && headline.replaceAll('\n','')===content.headline.replaceAll('\n','') &&
      /^[^\n]{2,9}\n[^\n]{2,9}$/u.test(headline)) {
    content.headline = headline;
    changes.push('headline');
  }
  for (const [id,rule] of Object.entries(schema.properties.motion?.properties ?? {})) {
    const scene = style.journey[id], option = output.motion?.[id];
    for (const field of ['gesture','effect']) {
      if (!rule.properties[field]?.enum.includes(option?.[field])) continue;
      if (field==='gesture') scene.action = option.action;
      scene.artwork[field]=option[field];
      if (!changes.includes('motion')) changes.push('motion');
    }
  }
  if (!Array.isArray(repairs) || repairs.length>3) throw new Error();
  for (const {id,layers,alt} of repairs) {
    if (!parts.includes(id) || changes.includes(id)) throw new Error();
    const art = style.journey[id].artwork;
    if (!art || typeof alt!=='string' || !alt.trim()) throw new Error();
    if (layers.length<(id==='hero'?8:5)) continue;
    Object.assign(art,{layers,alt});
    changes.push(id);
  }
  // Reuse the editor's full schema, path, size and rendering checks.
  if (changes.length) return {candidate:editPreset({content,style},draft),changes};
}

// Hide which version came last and let each scene win on its own merits.
function comparison(draft, ids, before, after, instructions) {
  const answer = {}, properties = {}, content = [];
  for (const id of ids) {
    const index = parts.indexOf(id)+2;
    const scene = draft.style.journey[id];
    const choice = randomInt(2) ? 'A' : 'B';
    const pair = choice==='A' ? [after[index],before[index]] : [before[index],after[index]];
    content.push({type:'input_text',text:JSON.stringify({id,purpose:draft.brief.purpose,
      subject:scene.artwork.alt,action:scene.action,order:['A','B']})},
      ...pair.map(image_url=>({type:'input_image',detail:'high',image_url})));
    properties[id] = object({difference:string('形の違い。50字以内'),choice:{type:'string',enum:['A','B','tie']}});
    answer[id] = choice;
  }
  const request = {model:MODEL,store:false,service_tier:'default',reasoning:{effort:'low'},max_output_tokens:800,
    instructions,input:[{role:'user',content}],text:{format:{type:'json_schema',name:'art_choice',strict:true,schema:object(properties)}}};
  return {request,answer};
}

// Optional. Only the server's first rendering may be photographed, never an edited draft.
export async function inspectPreset(draft, {apiKey,fetchImpl,ledger,limits,instructions}) {
  const [reviewNotes,choiceNotes] = (instructions || '').split(/^## compare\s*$/m);
  const images = reviewNotes && draft.style.journey.enabled && !draft.style.image &&
    !draft.style.itemImages && !draft.style.email ? [] : undefined;
  const check = (html,shots) => inspectDraft(html,shots,false,false,draft.style.journey.enabled);
  const layout = await check(draft.html,images);
  const original = {...draft,layout};
  if (!images) return original;
  if (!layout.checked || images.length!==5) return {...original,review:'画面を取得できず、初稿をそのまま表示しています。'};

  original.reviewTokens = 0;
  async function review(request,action,validate) {
    request.max_output_tokens = Math.min(request.max_output_tokens,limits.maxOutputTokens ?? 5200);
    // Server-sized JPEGs are metered in image tokens, not Base64 characters.
    const count = request.input[0].content.filter(part=>part.type==='input_image').length;
    const budget = Buffer.byteLength(JSON.stringify(request,(k,v)=>k==='image_url'?'':v))
      + 4096*count + request.max_output_tokens + 1024;
    const id = ledger.reserve(action,budget);
    original.callCount++;
    let usage;
    try {
      const response = await requestText(request,{apiKey,fetchImpl});
      usage = response.usage;
      if (leaksNotes(request,response.text)) throw new Error();
      const output = validate(parsePresetReply(response.text));
      ledger.finish(id,'ok',usage,output?.candidate ? Buffer.byteLength(output.candidate.html) : 0);
      return output;
    } catch (error) {
      usage ??= error.usage;
      ledger.finish(id,'failed',usage ?? null,0);
      throw error;
    } finally {
      original.reviewTokens += usage?.totalTokens ?? 0;
    }
  }

  const keep = () => ({...original,review:'PCとスマホの画面を確認し、初稿を維持しました。'});
  try {
    const request = proofRequest(draft,images,layout.issues,reviewNotes);
    const update = await review(request,'page-review',output=>revise(draft,output,request.text.format.schema));
    if (!update) return keep();
    let {candidate,changes} = update;
    const ids = changes.filter(id=>parts.includes(id));
    const after = ids.length ? [] : undefined;
    let checked = await check(candidate.html,after);
    if (!checked.checked || checked.issues.length || (after && after.length!==5))
      return {...original,review:'調整後の表示を確認できず、初稿を維持しました。'};
    if (after) {
      if (!choiceNotes) return keep();
      const pair = comparison(draft,ids,images,after,choiceNotes);
      const chosen = await review(pair.request,'art-choice',output=>ids.filter(id=>output[id]?.choice===pair.answer[id]));
      if (chosen.length<ids.length) {
        changes = changes.filter(id=>!parts.includes(id)||chosen.includes(id));
        if (!changes.length) return keep();
        // Art selection and motion direction are independent.
        for (const id of ids) if (!chosen.includes(id)) {
          const {alt,layers}=draft.style.journey[id].artwork;
          Object.assign(candidate.style.journey[id].artwork,{alt,layers});
        }
        candidate = editPreset({content:candidate.content,style:candidate.style},draft);
        checked = await check(candidate.html);
        if (!checked.checked || checked.issues.length) return keep();
      }
    }
    const labels = {hero:'表紙',story:'本文',aside:'補足',headline:'見出しの改行',motion:'動きの重複'};
    return {...original,...candidate,layout:checked,
      review:'画面を見て'+changes.map(k=>labels[k]).join('・')+'を調整し、表示を再確認しました。'};
  } catch (error) {
    return {...original,review:error.status===429?'残り枠のため仕上げを省き、初稿を維持しました。':'画面のAI確認を完了できず、初稿を維持しました。'};
  }
}
