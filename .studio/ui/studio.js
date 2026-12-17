import { composeArtwork } from './artwork.js';

const byId = (id) => document.getElementById(id);
const briefForm = byId("brief-form");
const revisionForm = byId("revision-form");
const canvas = byId("canvas");
const viewport = byId("viewport");
const frame = byId("preview");
const revision = byId("revision");
const revisionScope = byId("revision-scope");
const artwork = byId("artwork");
const artStatus = byId("artwork-status");
const exampleList = byId("example-list");
const exampleStatus = byId("example-status");
const genre = byId("genre");
const purpose = byId("purpose");
const mood = byId("mood");
const design = byId("designId");
const editor = byId("preset-editor");
const section = byId("edit-section");
const effect = byId("section-effect");
const motif = byId("hero-motif");
const editStatus = byId("edit-status");
const sampleStatus = byId("sample-status");
const samples = byId("samples");
const allSamples = byId("all-samples");
const previewTitle = byId("preview-title");
const generateStatus = byId("generate-status");
const revisionStatus = byId("revision-status");
const undo = [];
let pending = false;
let hasPresets = false;
let presetArt = {};
let scenes = {};
let journeyScenes = {};
let journeyOptions = {};
let journeyColors = {};
const colorChoices = [
  ["", "おまかせ"], ["#FAF8F2", "白"], ["#22262A", "黒"], ["#275FA8", "青"],
  ["#305B47", "緑"], ["#AF483D", "赤"], ["#E09C52", "オレンジ"], ["#DEBF55", "黄"],
  ["#C9849E", "ピンク"], ["#716093", "紫"], ["#A68160", "ベージュ"],
];
for (const id of ["mainColor", "subColor"]) {
  const select = byId(id);
  for (const [value, label] of colorChoices) select.add(new Option(label, value));
  select.addEventListener("change", () => showColor(select));
}
const number = new Intl.NumberFormat("ja-JP");
const offerList = byId("offer-list");
const offerFeedback = byId("offer-feedback");
const offerStatuses = {
  review: "購入者の確認待ち",
  confirmed: "購入者が確認済み",
  released: "納品済み・HTML保存可",
};
const offerDate = new Intl.DateTimeFormat("ja-JP", { dateStyle: "short", timeStyle: "short" });

let currentSite = null;
let limits = null;
let remaining = false;
let liveEnabled = false;
let busy = false;
let previewWidth;
let offers = [];
let offersRequest = 0;

function showColor(select) {
  const swatch = select.previousElementSibling;
  swatch.style.background = select.value || "";
}

function showPurpose() {
  const custom = genre.value === "other";
  byId("custom-purpose").hidden = !custom;
  purpose.required = custom;
  purpose.disabled = !custom;
}
genre.addEventListener("change", () => {
  purpose.value = "";
  if (mood.value === currentSite?.brief.mood) mood.value = "";
  // Don't carry the last site's sample text, design and colours to another genre.
  if (currentSite?.content && genre.value !== currentSite.brief.genre) {
    for (const key of ["request", "mainColor", "subColor", "photoPreference"]) {
      const field = briefForm.elements.namedItem(key);
      if (field?.value && field.value === currentSite.brief[key]) {
        field.value = "";
        if (key.endsWith("Color")) showColor(field);
      }
    }
    if (design.value.startsWith("preset-")) design.value = "";
    showDesign();
  }
  showPurpose();
});

function showDesign() {
  const id = selectedDesign();
  const journey = !design.value || design.value === "preset-d";
  const editable = hasPresets && !id && design.value !== "legacy";
  byId("intro").textContent = editable
    ? "文章・色・動きは、あとから無料で編集。"
    : "完成後は、追加の指示でAIに修正を頼めます。";
  byId("generate-cost").textContent = "API " + (!editable ? "最大5回" : journey ? "最大4回" : "1回");
  const cost = !editable ? "自由設計は検索料金がかかる場合があります。"
    : journey ? "通常2回（初稿・画面調整）。校正と描き直し後の比較は必要時に各1回。残り枠があればPC・スマホの初稿画像をOpenAIに送信します。" : "";
  byId("live-mode").textContent = remaining ? cost + "AI修正は1回です。"
    : "APIの上限に達しました。作例と手動編集は引き続き無料で使えます。";
  byId("design-preview").hidden = !id;
  if (!id) return;
  byId("design-page").href = "/studio/designs/" + id + ".html";
  byId("design-shot").src = "/studio/designs/" + id + ".jpg";
}
function selectedDesign() {
  return ["preset-a", "preset-b", "preset-c", "preset-d", "legacy"].includes(design.value) ? "" : design.value;
}
design.addEventListener("change", showDesign);

function showBrief(brief) {
  for (const field of briefForm.querySelectorAll("[name]")) field.value = brief[field.name] ?? "";
  const specific = [...genre.options].find(option =>
    option.parentElement.dataset.genre === brief.genre && option.textContent === brief.purpose);
  if (specific) genre.value = specific.value;
  if (currentSite?.style) design.value = currentSite.style.journey?.enabled
    ? "preset-d" : ["preset-a", "preset-b", "preset-c"][currentSite.style.variants.hero];
  if (hasPresets && !design.value && !currentSite?.content) design.value = "legacy";
  showDesign();
  if (!genre.value && brief.purpose) genre.value = "other";
  showPurpose();
  for (const id of ["mainColor", "subColor"]) {
    const select = byId(id);
    const color = brief[id];
    if (color && !select.value && /^#[0-9a-f]{6}$/i.test(color)) {
      select.add(new Option(color, color));
      select.value = color;
    }
    showColor(select);
  }
}

function readBrief(isRevision) {
  const brief = Object.fromEntries(new FormData(briefForm));
  brief.designId = selectedDesign();
  const prior = isRevision && currentSite?.brief;
  const selected = genre.selectedOptions[0];
  brief.genre = selected?.parentElement.dataset.genre || genre.value;
  const sameGenre = prior && brief.genre === (prior.genre || "other");
  if (genre.value !== "other") {
    brief.purpose = !selected.parentElement.dataset.genre && sameGenre && prior.purpose ? prior.purpose : selected.textContent;
  }
  // Keep earlier examples' extra guidance only when revising the same subject.
  if (sameGenre && brief.purpose === prior.purpose) {
    for (const key of ["audience", "action", "highlight", "direction"]) {
      if (prior[key]) brief[key] = prior[key];
    }
    if (prior.color && !brief.mainColor && !brief.subColor) brief.color = prior.color;
  }
  return brief;
}

function updateControls() {
  byId("generate").disabled = busy || pending || !remaining || !liveEnabled;
  byId("brief-fields").disabled = busy;
  byId("preset-fields").disabled = busy;
  for (const button of samples.children) button.disabled = busy || pending;
  allSamples.disabled = busy;
  byId("try-example").disabled = busy;
  document.querySelector(".revision-panel").hidden = !liveEnabled || !currentSite;
  byId("apply-content").disabled = !pending;
  byId("undo-edit").disabled = !undo.length && !pending;
  byId("revise").disabled = busy || pending || !remaining || !liveEnabled || !currentSite;
  revision.disabled = busy || !remaining || !liveEnabled || !currentSite;
  revisionScope.disabled = revision.disabled || pending || !currentSite?.style?.journey?.enabled;
  byId("edit-draft").hidden = !currentSite || !liveEnabled || !remaining;
  byId("edit-draft").disabled = busy;
  exampleList.disabled = busy;
  byId("load-example").disabled = busy || pending || !exampleList.value;
  byId("download").hidden = !currentSite;
  byId("download").disabled = busy || pending || !currentSite;
  byId("open-project").disabled = busy || pending;
  byId("save-project").hidden = !currentSite?.content;
  byId("save-project").disabled = busy || pending;
  artwork.disabled = busy || !currentSite || Boolean(currentSite.content);
  byId("create-offer").disabled = busy || pending || !currentSite?.draftId || Boolean(currentSite.offerId);
  byId("create-offer").textContent = currentSite?.offerId ? "この版は作成済み" : "この版の確認画面を作成";
  byId("refresh-offers").disabled = busy;
  offerList.disabled = busy || !offers.length;
  byId("release-offer").disabled = busy;
}

let lastLedger;
// Standard gpt-6-luna token rates, USD per million (2026-12-15).
// https://developers.openai.com/api/docs/pricing
function estimateDraft(ledger, calls) {
  if (!lastLedger || !ledger || !calls || ledger.calls-lastLedger.calls !== calls ||
      ledger.unknownCacheWriteCalls !== lastLedger.unknownCacheWriteCalls ||
      ledger.reservedTokens || lastLedger.reservedTokens) return "";
  const delta = key => ledger[key]-lastLedger[key];
  const read = delta("cachedInputTokens"), short = delta("write30mTokens"), long = delta("write12hTokens");
  const regular = delta("inputTokens")-read-short-long;
  const usd = (regular*.10 + read*.01 + short*.125 + long*.25 + delta("outputTokens")*.50)/1e6;
  return Number.isFinite(usd) && usd>0 ? "・概算 US$" + usd.toFixed(5) : "";
}
function showLedger(ledger) {
  lastLedger = ledger;
  const reserved = ledger.reservedTokens;
  remaining = ledger.calls < limits.maxCalls && ledger.totalTokens + reserved < limits.maxTotalTokens;
  byId("calls").textContent = number.format(ledger.calls) + " / " + number.format(limits.maxCalls);
  byId("tokens").textContent = number.format(ledger.totalTokens) + " / " + number.format(limits.maxTotalTokens);
  const details = [
    "累計入力 " + number.format(ledger.inputTokens) + "・出力 " + number.format(ledger.outputTokens) + " トークン",
    "1回の出力上限 " + (hasPresets ? "編集できるデザイン " + number.format(Math.min(5200, limits.maxOutputTokens)) + "・従来の自由設計 " : "")
      + number.format(limits.maxOutputTokens) + " トークン",
    "HTML上限 " + number.format(limits.maxHtmlBytes) + " バイト",
  ];
  if (reserved) details.push("使用量確定前の予約枠 " + number.format(reserved) + " トークン");
  if (!remaining) details.push("生成・修正の上限に達しました。");
  showDesign();
  byId("limits").textContent = details.join("　/　");
  updateControls();
}

function fitPreview() {
  if (canvas.hidden || !canvas.clientWidth || !canvas.clientHeight) return;
  const scale = Math.min(1, canvas.clientWidth / previewWidth);
  viewport.style.width = previewWidth * scale + "px";
  viewport.style.height = canvas.clientHeight + "px";
  frame.style.width = previewWidth + "px";
  frame.style.height = Math.floor(canvas.clientHeight / scale) + "px";
  frame.style.transform = "scale(" + scale + ")";
}

const modes = document.querySelectorAll("[data-width]");
function selectWidth(width) {
  previewWidth = width;
  for (const mode of modes) {
    mode.setAttribute("aria-pressed", String(Number(mode.dataset.width) === width));
  }
  byId("dimension").textContent = "表示幅 " + number.format(width) + " px";
  fitPreview();
}
for (const mode of modes) {
  mode.addEventListener("click", () => selectWidth(Number(mode.dataset.width)));
}
selectWidth(matchMedia("(max-width: 42rem)").matches ? 390 : 1280);
new ResizeObserver(fitPreview).observe(canvas);

function showMessage(element, message, isError = false) {
  element.classList.toggle("error", isError);
  element.textContent = message;
}

function showRevisionTarget() {
  if (!currentSite) return;
  const savedName = currentSite.brief.name.trim();
  if (currentSite.content) {
    const action = !currentSite.style.journey?.enabled
      ? "の現在のデザインを保ち、AIが文章を修正します。"
      : revisionScope.value ? "の「" + revisionScope.selectedOptions[0].textContent + "」だけを修正します。"
      : "の文章や動きを修正します。";
    byId("revision-target").textContent = "「" + savedName + "」" + action + " APIを1回使用します。";
    byId("revise").textContent = byId("revision-title").textContent;
    return;
  }
  const nextName = byId("name").value.trim();
  const rename = nextName && nextName !== savedName;
  byId("revision-target").textContent = rename
    ? "「" + savedName + "」を「" + nextName + "」に改名し、上の入力内容と追加指示を反映します。"
    : "「" + savedName + "」に、上の入力内容と追加指示を反映します。";
  byId("revision-target").textContent += " APIを1回使用します。";
  byId("revise").textContent = rename ? "改名して修正を反映" : "修正を反映";
}
byId("name").addEventListener("input", showRevisionTarget);
revisionScope.addEventListener("change", () => {
  showRevisionTarget();
  revision.placeholder = revisionScope.value.endsWith("-art")
    ? "例）形は残して、藍色と金色の絵に描き直して" : "例）動きをゆったりさせて、説明を短く";
  frame.src = frame.src.split("#")[0] + "#" + (revisionScope.value.replace("-art","") || "hero");
});

function previewPage(html, scripted, anchor = "") {
  // Give the opaque sandbox its own document URL so #links scroll inside it.
  frame.setAttribute("sandbox", scripted ? "allow-scripts" : "");
  frame.src = "data:text/html;charset=utf-8," + encodeURIComponent(html) + anchor;
  canvas.hidden = false;
  byId("empty").hidden = true;
  fitPreview();
}

async function displayArtwork(choice, site = currentSite, anchor = "") {
  const html = await composeArtwork(site.modelHtml, choice);
  if (new Blob([html]).size > limits.maxHtmlBytes) throw new Error("表紙を含むHTMLが保存サイズの上限を超えます。");
  previewPage(html, site.content, anchor);
  currentSite = { ...site, html, choice, offerId: null };
  showMessage(offerFeedback, "");
  offerList.value = "";
  showSelectedOffer();
  artwork.value = choice;
}

async function displayDraft(data, brief, choice, editing = false, anchor = editing ? sectionHash() : "") {
  const { content, style } = data;
  const site = { brief, modelHtml: data.html, draftId: data.draftId, content, style };
  showMessage(artStatus, "");
  try {
    await displayArtwork(choice, site, anchor);
  } catch (error) {
    if (choice === "auto") throw error;
    await displayArtwork("auto", site);
    showMessage(artStatus, "選んだ表紙を読み込めなかったため、AIの構成で表示しました。", true);
  }
  byId("try-example").hidden = true;
  previewTitle.textContent = data.sample ? "作例　" + brief.name : "プレビュー";
  editor.hidden = !content;
  const revise = style?.journey?.enabled ? "AIで文章や動きを修正" : "AIで文章を修正";
  byId("scope-picker").hidden = !liveEnabled || !style?.journey?.enabled;
  revisionScope.querySelector('[value="experience"]').text = content?.experience ? "選んで体験" : "「選んで体験」を追加";
  if (!editing || !style?.journey?.enabled) revisionScope.value = "";
  for (const option of revisionScope.querySelectorAll('[value$="-art"]')) {
    const id = option.value.replace("-art","");
    const scene = style?.journey?.[id];
    option.hidden = !scene?.artwork || scene.subject !== "glyph" ||
      (id === "hero" && Boolean(style.image || style.journey.cover !== "graphic"));
    if (option.hidden && option.selected) revisionScope.value = "";
  }
  revision.placeholder = style?.journey?.enabled ? "例）動きをゆったりさせて、説明を短く" : "例）見出しを大きくして、背景を深い緑に";
  byId("edit-draft").textContent = content ? "AIで修正" : "この初稿を編集";
  byId("revision-title").textContent = content ? revise : "デザインの修正";
  artwork.closest("label").hidden = Boolean(content);
  document.querySelector(".workspace").classList.toggle("editing", Boolean(content));
  byId("brief-title").textContent = content ? "デザインを編集" : liveEnabled ? "ジャンルと名前だけで作れます" : "作例を試す";
  if (content && liveEnabled) {
    const cost = document.createElement("small");
    cost.textContent = "手動編集は無料";
    byId("brief-title").append(cost);
  }
  if (!editing) {
    byId("new-site").open = !content;
    undo.length = 0;
    section.value = "hero";
    revision.value = "";
    showMessage(editStatus, "");
    showMessage(sampleStatus, "");
    selectSample(data.sample);
  }
  if (content) showEditor(anchor);
  byId("generate-label").textContent = "新しいサイトを生成";
  showBrief(editing ? { ...brief, mood: mood.value } : brief);
  showRevisionTarget();
}

artwork.addEventListener("change", async () => {
  if (busy || !currentSite) return;
  busy = true;
  updateControls();
  try {
    await displayArtwork(artwork.value);
    showMessage(artStatus, "表紙素材を反映しました。API使用量の追加はありません。");
  } catch (error) {
    artwork.value = currentSite.choice;
    showMessage(artStatus, error.message || "表紙素材を反映できませんでした。", true);
  } finally {
    busy = false;
    updateControls();
  }
});

byId("edit-draft").addEventListener("click", () => {
  if (revisionScope.disabled) revision.focus();
  else revisionScope.focus();
});
byId("see-editor").addEventListener("click", () => byId("brief-title").scrollIntoView());
byId("see-preview").addEventListener("click", () => document.querySelector(".preview-panel").scrollIntoView());

function expandSamples(open) {
  samples.classList.toggle("expanded", open);
  allSamples.setAttribute("aria-expanded", String(open));
  allSamples.textContent = open ? "閉じる" : "全" + samples.childElementCount + "件";
  const selected = samples.querySelector('[aria-pressed="true"]');
  if (!open && selected) samples.scrollLeft = selected.offsetLeft - (samples.clientWidth - selected.offsetWidth) / 2;
}
allSamples.addEventListener("click", () => expandSamples(!samples.classList.contains("expanded")));

function selectSample(id) {
  for (const button of samples.children) button.setAttribute("aria-pressed", String(button.dataset.sample === id));
  expandSamples(false);
}

function seeResult() {
  previewTitle.focus({ preventScroll: true });
  const mobile = matchMedia("(max-width: 57rem)").matches;
  document.querySelector(".preview-panel").scrollIntoView({ block: mobile ? "start" : "nearest" });
}

async function openSample(id, welcome = false) {
  if (busy || pending) return;
  busy = true;
  updateControls();
  if (!welcome) showMessage(sampleStatus, "作例を開いています…");
  try {
    const sample = await studioRequest("/api/presets", { id });
    if (welcome && liveEnabled) {
      // A working example can be explored without replacing the visitor's blank brief.
      selectSample(id);
      previewTitle.textContent = "作例　" + sample.brief.name;
      previewPage(sample.html, true);
      byId("try-example").hidden = false;
      byId("try-example").onclick = () => openSample(id);
      return;
    }
    await displayDraft({ ...sample, sample: id }, sample.brief, "auto");
    for (const el of [exampleStatus, generateStatus, revisionStatus]) showMessage(el, "");
    if (!welcome) frame.addEventListener("load", seeResult, { once: true });
  } catch {
    showMessage(sampleStatus, "作例を開けませんでした。接続を確認し、作例を選び直してください。", true);
  } finally {
    busy = false;
    updateControls();
  }
}

const fields = {
  header: [],
  hero: [["kicker", "小見出し", 90], ["headline", "見出し", 160], ["lead", "紹介文", 500]],
  collection: [["collection", "見出し", 100], ["intro", "導入文", 500]],
  story: [["storyTitle", "見出し", 120], ["story", "本文", 1000], ["asideTitle", "補足の見出し", 120], ["aside", "補足", 1000]],
  contact: [["contactTitle", "見出し", 120], ["contact", "案内文", 600]],
  footer: [["footer", "フッターの文章", 240]],
};
const itemFields = [["label", "ラベル", 60], ["title", "タイトル", 120], ["subtitle", "サブタイトル", 240], ["body", "説明", 800], ["meta", "補足", 240]];
let edits;

function sectionHash() {
  if (section.value === "experience" && edits.style.journey.instrument === "none") return "#contact";
  const motion = byId("journey-scenes").querySelector("details[open]");
  if (motion) return "#" + motion.dataset.part;
  if (section.value === "collection") {
    const item = document.querySelector("#content-fields details[open]");
    if (item) return "#item-" + item.dataset.index;
  }
  return ["header", "hero"].includes(section.value) ? "" : "#" + section.value;
}

function textFields(container, target, specs, prefix = "") {
  for (const [key, title, max] of specs) {
    const label = document.createElement("label");
    const multiline = max > 120 || key === "body" || (edits.style.journey?.enabled && ["headline", "storyTitle", "asideTitle", "title"].includes(key));
    const field = document.createElement(multiline ? "textarea" : "input");
    field.id = "edit-" + prefix + key;
    label.htmlFor = field.id;
    label.textContent = title;
    field.maxLength = max;
    field.value = target[key] ?? "";
    field.required = key !== "email";
    if (key === "email") field.type = "email";
    field.addEventListener("input", () => { target[key] = field.value; });
    container.append(label, field);
  }
}

function choiceField(container, target, prefix, key, title, choices = journeyOptions[key]) {
  const label = document.createElement("label");
  const select = document.createElement("select");
  select.id = label.htmlFor = "edit-" + prefix + key;
  label.textContent = title;
  for (const [id, name] of Object.entries(choices)) select.add(new Option(name, id));
  select.value = target[key];
  select.addEventListener("input", () => { target[key] = select.value; });
  container.append(label, select);
  return select;
}

function editButton(title, className, click) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = title;
  button.className = className;
  button.addEventListener("click", click);
  return button;
}

function orderControls(items, index, focusItem) {
  const controls = document.createElement("div");
  controls.className = "item-tools";
  function move(to) {
    const [item] = items.splice(index, 1);
    items.splice(to, 0, item);
    focusItem(to);
  }
  const up = editButton("↑ 上へ", "secondary", () => move(index - 1));
  const down = editButton("↓ 下へ", "secondary", () => move(index + 1));
  up.disabled = index === 0;
  down.disabled = index === items.length - 1;
  controls.append(up, down);
  return controls;
}

// Only the resized WebP enters local draft storage. Re-encoding also drops image metadata.
async function coverImage(file) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error();
  const photo = await createImageBitmap(file);
  try {
    const surface = document.createElement("canvas");
    const context = surface.getContext("2d");
    const longest = Math.max(photo.width, photo.height);
    for (let edge = Math.min(longest, 1600); edge >= Math.min(longest, 256); edge *= .8) {
      surface.width = Math.max(1, Math.round(photo.width * edge / longest));
      surface.height = Math.max(1, Math.round(photo.height * edge / longest));
      context.drawImage(photo, 0, 0, surface.width, surface.height);
      for (const quality of [.85, .68, .5]) {
        const url = surface.toDataURL("image/webp", quality);
        if (!url.startsWith("data:image/webp;base64,")) throw new Error();
        if (url.length - "data:image/webp;base64,".length <= 108 * 1024 * 4 / 3) return url;
      }
    }
    throw new Error();
  } finally {
    photo.close();
  }
}

function showCoverImage() {
  const image = edits.style.image;
  const thumb = byId("cover-thumb");
  if (image) thumb.src = image;
  else thumb.removeAttribute("src");
  thumb.hidden = byId("clear-cover").hidden = !image;
  byId("choose-cover").textContent = image ? "写真を変更" : "自分の写真を使う";
  byId("edit-journey-cover").disabled = Boolean(image);
}

byId("choose-cover").addEventListener("click", () => byId("cover-file").click());
byId("cover-file").addEventListener("change", async event => {
  const file = event.target.files[0];
  if (!file || busy) return;
  event.target.value = "";
  busy = true;
  updateControls();
  const message = byId("cover-message");
  showMessage(message, "写真を準備しています…");
  try {
    edits.style.image = await coverImage(file);
    showCoverImage();
    markPending();
    showMessage(message, "「変更を反映」で表紙に表示します。");
  } catch {
    showMessage(message, "写真を読み込めませんでした。別のJPEG・PNG・WebP画像を選んでください。", true);
  } finally {
    busy = false;
    updateControls();
  }
});
byId("clear-cover").addEventListener("click", () => {
  edits.style.image = "";
  showCoverImage();
  showMessage(byId("cover-message"), "「変更を反映」で元の素材に戻ります。");
  markPending();
});

function anotherChoice(options, selected) {
  const choices = Object.keys(options).filter(option => option !== selected);
  return choices[Math.floor(Math.random() * choices.length)];
}

function showJourneyScenes(journey, key) {
  const container = byId("journey-scenes");
  container.replaceChildren();
  const allowImage = journey?.enabled && key === "hero" && currentSite.brief.photoPreference !== "no";
  byId("cover-upload").hidden = !allowImage;
  showMessage(byId("cover-message"), "");
  if (!journey?.enabled) return;
  if (allowImage) {
    choiceField(container, journey, "journey-", "cover", "表紙の素材", presetArt);
    showCoverImage();
  }
  const parts = key === "hero" ? ["hero"] : key === "story" ? ["story", "aside"] : [];
  for (const part of parts) {
    const scene = journey[part];
    const illustration = scene.artwork;
    const details = document.createElement("details");
    details.className = "journey";
    details.name = "chapter-motion";
    details.dataset.part = part;
    const summary = document.createElement("summary");
    summary.textContent = ({ hero: "表紙", story: "本文", aside: "補足" })[part] + "の演出";
    details.append(summary);
    const prefix = "journey-" + part + "-";
    const shuffle = editButton("別の動きを試す", "shuffle-motion secondary", () => saveEdits(style => {
      const next = style.journey[part];
      for (const key of ["path", "touch", "pace", "density"]) {
        next[key] = anotherChoice(journeyOptions[key], next[key]);
      }
      if (next.artwork && next.subject === "glyph") {
        next.artwork.effect = anotherChoice(journeyOptions.effect, next.artwork.effect);
        next.artwork.gesture = anotherChoice(journeyOptions.gesture, next.artwork.gesture);
        next.action = journeyOptions.gesture[next.artwork.gesture];
        return;
      }
      next.action = ({ glow: "光を灯す", scatter: "散らしてみる" })[next.touch] || journeyOptions.touch[next.touch];
    }));
    shuffle.id = "shuffle-" + part;
    shuffle.disabled = !edits.style.motion[key];
    details.append(shuffle);
    const choices = illustration ? { ...journeyOptions.subject, glyph: "このサイトの描き下ろし" } : journeyOptions.subject;
    const subject = choiceField(details, scene, prefix, "subject", "動かすもの", choices);
    const path = choiceField(details, scene, prefix, "path", "動き方");
    if (illustration) {
      const options = document.createElement("div");
      options.className = "illustration-effect";
      choiceField(options, illustration, prefix, "effect", "絵の演出");
      const gesture = choiceField(options, illustration, prefix, "gesture", "絵を押すと", { "":"操作名に合わせる", ...journeyOptions.gesture });
      gesture.value = illustration.gesture || "";
      gesture.addEventListener("input", () => {
        if (!gesture.value) { delete illustration.gesture; return; }
        const label = details.querySelector('input[id$="action"], textarea[id$="action"]');
        if (label) label.value = scene.action = journeyOptions.gesture[gesture.value];
      });
      const hint = document.createElement("p");
      hint.className = "feedback";
      hint.textContent = "絵の周りやタップ時の変化を選べます。" + (allowImage ? "自分の写真を使うと絵は小さくなります。" : "");
      options.append(hint);
      subject.after(options);
      const showEffect = () => {
        options.hidden = scene.subject !== "glyph";
        path.previousElementSibling.textContent = options.hidden ? "動き方" : "背景の動き方";
      };
      subject.addEventListener("input", showEffect);
      showEffect();
    }
    for (const [field, label] of Object.entries({
      touch: "触れたとき", pace: "速さ", density: "密度",
    })) choiceField(details, scene, prefix, field, label);
    textFields(details, scene, [["action", "操作ボタンの名前", 24], ["caption", "短い英字見出し", 45]], prefix);
    container.append(details);
  }
}

function showMotion() {
  const { motion, effects, variants, journey } = edits.style;
  byId("motif-row").hidden = journey?.enabled || section.value !== "hero" || variants.hero !== 2;
  effect.labels[0].textContent = journey?.enabled ? "文字の動き" : "動きの種類";
  motif.value = edits.style.motif;
  motif.disabled = !motion.hero;
  byId("section-motion").checked = motion[section.value];
  effect.disabled = !motion[section.value];
  effect.value = effects?.[section.value] || "auto";
}

function variantCount(key) {
  return key === "hero" || key === "collection" ? 3 : 2;
}

function showSection() {
  const key = section.value;
  const { content, style } = edits;
  const journey = style.journey?.enabled;
  document.querySelector(".variant-picks").hidden = Boolean(journey);
  for (const button of document.querySelectorAll("[data-variant]")) {
    button.hidden = Number(button.dataset.variant) >= variantCount(key);
    button.setAttribute("aria-pressed", String(style.variants[key] === Number(button.dataset.variant)));
  }
  showMotion();
  showJourneyScenes(style.journey, key);
  const container = byId("content-fields");
  container.dataset.section = key;
  container.replaceChildren();
  const editItem = index => {
    showSection();
    const details = container.querySelector('details[data-index="' + index + '"]');
    details.open = true;
    details.querySelector("summary").focus();
    markPending();
  };
  if (key === "experience") {
    const experience = content.experience;
    textFields(container, experience, [["title", "問いかけ", 20]], "experience-");
    experience.steps.forEach((step, index) => {
      const details = document.createElement("details");
      details.dataset.index = index;
      const summary = document.createElement("summary");
      const showLabel = () => { summary.textContent = (index + 1) + "　" + step.label; };
      showLabel();
      details.append(summary, orderControls(experience.steps, index, editItem));
      textFields(details, step, [["label", "選ぶ言葉", 8], ["title", "見出し", 18], ["body", "選んだときの説明", 80]], "step-" + index + "-");
      details.addEventListener("input", showLabel);
      container.append(details);
    });
    return;
  }
  textFields(container, content, fields[key]);
  if (key === "contact" && journey) {
    textFields(container, style, [["email", "公開用メールアドレス（任意・HTMLに掲載、AIには渡しません）", 120]]);
    style.journey.faq.forEach((entry, index) => {
      const details = document.createElement("details");
      const summary = document.createElement("summary");
      summary.textContent = "よくある質問 " + (index + 1);
      details.append(summary);
      textFields(details, entry, [["q", "質問", 100], ["a", "回答", 300]], "faq-" + index + "-");
      container.append(details);
    });
  }
  if (key !== "collection") return;
  if (journey) {
    const gallery = choiceField(container, style.journey, "journey-", "gallery", "図版の切り替え方");
    gallery.value = style.journey.gallery || "auto";
  }
  const allowArt = currentSite.brief.photoPreference !== "no";
  const choices = journey ? { ...journeyScenes } : scenes;
  if (journey) {
    if (!allowArt) delete choices.photo;
    for (const [plate, chapter] of Object.entries({ plate1: "hero", plate2: "story", plate3: "aside" })) {
      if (!style.journey[chapter].artwork) delete choices[plate];
    }
  }
  const items = content.items;
  items.forEach((item, index) => {
    const details = document.createElement("details");
    details.dataset.index = index;
    details.name = "lineup";
    const summary = document.createElement("summary");
    const showTitle = () => { summary.textContent = (index + 1) + "　" + item.title; };
    showTitle();
    details.append(summary);
    const controls = orderControls(items, index, editItem);
    const remove = editButton("削除", "quiet", () => {
      items.splice(index, 1);
      editItem(Math.min(index, items.length - 1));
    });
    remove.disabled = items.length === 1;
    controls.append(remove);
    details.append(controls);
    const prefix = "item-" + index + "-";
    const scene = (journey || style.variants.collection === 2) &&
      choiceField(details, item, prefix, "scene", journey ? "挿絵" : "情景のイラスト", choices);
    if (scene && !scene.value) scene.add(new Option("おまかせ", item.scene, false, true), 0);
    if (allowArt) {
      const title = journey ? "挿絵の素材" : index ? "素材" : "素材（表紙にも使用）";
      const art = choiceField(details, item, prefix, "art", title, presetArt);
      if (journey) {
        const updateArt = () => {
          art.previousElementSibling.hidden = art.hidden = item.scene !== "photo";
        };
        scene.addEventListener("input", updateArt);
        updateArt();
      }
    }
    textFields(details, item, itemFields, prefix);
    details.querySelector("#edit-" + prefix + "title").addEventListener("input", showTitle);
    container.append(details);
  });
  const add = editButton("＋ 項目を追加（" + items.length + " / 6）", "secondary", () => {
    items.push({ label:"ご紹介", title:"新しい項目", subtitle:"特徴", body:"ここに説明を入れます。", meta:"補足",
      art:"graphic", scene:journey ? "glyph" : items.at(-1).scene });
    editItem(items.length - 1);
    byId("edit-item-" + (items.length - 1) + "-title").select();
  });
  add.id = "add-item";
  add.disabled = items.length >= 6;
  container.append(add);
}

function snapshot() {
  const { brief, content, style } = currentSite;
  return { name: brief.name, content, style };
}

function rememberEdit(previous) {
  undo.push(previous);
  if (undo.length > 20) undo.shift();
}

function showTints(mainColor, subColor) {
  for (const [key, value] of Object.entries({ mainColor, subColor })) {
    const hex = byId("edit-" + key);
    hex.value = hex.previousElementSibling.value = value;
  }
}

function showEditor(anchor = "") {
  pending = false;
  edits = structuredClone(snapshot());
  byId("edit-name").value = edits.name;
  showTints(edits.style.mainColor, edits.style.subColor);
  const { variants, journey } = edits.style;
  byId("journey-format").hidden = !journey?.enabled;
  byId("shuffle-layout").textContent = journey?.enabled ? "別の見せ方を試す" : "別の組み合わせを試す";
  const settings = byId("journey-settings");
  settings.replaceChildren();
  byId("journey-design").hidden = !journey?.enabled;
  if (journey?.enabled) {
    const formats = byId("formats");
    if (!formats.childElementCount) {
      const hints = { immersive:"場面を巡る", folio:"絵と文章を読む", poster:"見出しが主役",
        cinema:"幕が開く", program:"目次から選ぶ", stack:"色紙を重ねる" };
      for (const [id, name] of Object.entries(journeyOptions.format)) {
        const button = editButton(name, "secondary", () => {
          if (id !== edits.style.journey.format) saveEdits(style => { style.journey.format = id; }, false, "hero");
        });
        button.dataset.format = id;
        const small = document.createElement("small");
        small.textContent = hints[id];
        button.append(small);
        formats.append(button);
      }
    }
    for (const button of formats.children) button.setAttribute("aria-pressed", String(button.dataset.format === journey.format));
    choiceField(settings, journey, "journey-", "layout", "構図");
    const palette = choiceField(settings, journey, "journey-", "palette", "配色を選び直す");
    const manual = new Option("自分で指定した色", "");
    manual.disabled = true;
    palette.add(manual, 0);
    const [main, sub] = journeyColors[journey.palette];
    if (main.toLowerCase() !== edits.style.mainColor.toLowerCase() ||
        sub.toLowerCase() !== edits.style.subColor.toLowerCase()) palette.value = "";
    palette.addEventListener("input", () => showTints(...journeyColors[palette.value]));
    choiceField(settings, journey, "journey-", "meter", "進み具合の表示");
  }
  const story = section.querySelector('[value="story"]');
  const collection = section.querySelector('[value="collection"]');
  const lineUpFirst = journey?.format === "program" || journey?.format === "poster";
  const storyFirst = journey?.enabled && !lineUpFirst;
  if (storyFirst) section.insertBefore(story, collection);
  else section.insertBefore(collection, story);
  story.text = (storyFirst ? "03" : "04") + "　詳しい紹介";
  collection.text = (storyFirst ? "04" : "03") + "　ラインナップ";
  const hasExperience = journey?.enabled && edits.content.experience;
  byId("experience-picks").hidden = !hasExperience;
  byId("experience-picks").querySelector("strong").textContent = journey?.instrument === "none" ? "選んで体験（非表示中）" : "選んで体験";
  for (const button of document.querySelectorAll("[data-instrument]")) {
    const selected = button.dataset.instrument === journey?.instrument;
    button.setAttribute("aria-pressed", String(selected));
    if (button.dataset.instrument === "none") button.hidden = selected;
  }
  section.querySelector('[value="experience"]').hidden = !hasExperience;
  if (!hasExperience && section.value === "experience") section.value = "contact";
  section.querySelector('[value="contact"]').text = (hasExperience ? "06" : "05") + (journey?.enabled ? "　お問い合わせ・よくある質問" : "　お問い合わせ");
  section.querySelector('[value="footer"]').text = (hasExperience ? "07" : "06") + "　フッター";
  for (const button of document.querySelectorAll("[data-layout]")) {
    const layout = Number(button.dataset.layout);
    const active = journey?.enabled ? layout === 3
      : layout === 2 ? variants.hero === 2 && variants.collection === 2
      : Object.values(variants).every(value => value === layout);
    button.setAttribute("aria-pressed", String(active));
  }
  showSection();
  if (anchor) {
    for (const item of editor.querySelectorAll("details[data-part],details[data-index]")) {
      item.open = anchor === "#" + (item.dataset.part || "item-" + item.dataset.index);
    }
  }
}

section.addEventListener("change", () => {
  if (!editor.reportValidity()) {
    section.value = byId("content-fields").dataset.section;
    return;
  }
  showSection();
  frame.src = frame.src.split("#")[0] + (sectionHash() || "#hero");
});

editor.addEventListener("input", event => {
  const field = event.target;
  if (field === section || field === effect || field === motif || field.type === "checkbox" || field.type === "file") return;
  if (field.type === "color") field.nextElementSibling.value = field.value.toUpperCase();
  if (field.closest(".tint") && field.type !== "color" && field.validity.valid) field.previousElementSibling.value = field.value;
  if (field.closest(".tint") && edits.style.journey?.enabled) byId("edit-journey-palette").value = "";
  markPending();
});

function markPending() {
  pending = true;
  showMessage(editStatus, "変更を反映すると保存できます。");
  updateControls();
}

async function saveEdits(change, restore = false, jump = "") {
  if (busy || !currentSite?.content) return;
  if (!editor.reportValidity()) {
    showMotion();
    return;
  }
  edits.name = byId("edit-name").value;
  for (const key of ["mainColor", "subColor"]) edits.style[key] = byId("edit-" + key).value;
  const next = restore ? undo.at(-1) : structuredClone(edits);
  if (change) change(next.style);
  const previous = snapshot();
  busy = true;
  updateControls();
  try {
    const data = await studioRequest("/api/presets", { draftId: currentSite.draftId, ...next });
    if (jump) section.value = jump;
    const anchor = section.value === "experience"
      ? data.content.experience && data.style.journey.instrument !== "none" ? "#experience" : "#contact"
      : sectionHash();
    await displayDraft(data, data.brief, "auto", true, anchor);
    if (restore) undo.pop();
    else rememberEdit(previous);
    showMessage(editStatus, restore ? "1つ前の状態に戻しました。" : "プレビューに反映しました。");
  } catch (error) {
    showMotion();
    showMessage(editStatus, error.message || "変更を反映できませんでした。", true);
  } finally {
    busy = false;
    updateControls();
  }
}

editor.addEventListener("submit", event => {
  event.preventDefault();
  saveEdits();
});
byId("undo-edit").addEventListener("click", () => {
  if (!pending) return saveEdits(null, true);
  showEditor();
  showMessage(editStatus, "未反映の変更を取り消しました。");
  updateControls();
});
for (const button of document.querySelectorAll("[data-layout], #shuffle-layout")) {
  button.addEventListener("click", () => {
    saveEdits(({ variants, journey }) => {
      if (button.id === "shuffle-layout" && journey?.enabled) {
        journey.format = anotherChoice(journeyOptions.format, journey.format);
        return;
      }
      if (journey) journey.enabled = button.dataset.layout === "3";
      if (journey?.enabled) return;
      for (const key of Object.keys(variants)) {
        const count = variantCount(key);
        const layout = button.dataset.layout === undefined ? Math.floor(Math.random() * count) : Number(button.dataset.layout);
        if (layout < count) variants[key] = layout;
      }
      if (button.id === "shuffle-layout" && Object.keys(variants).every(key => variants[key] === currentSite.style.variants[key])) {
        variants.hero = (variants.hero + 1) % variantCount("hero");
      }
    }, false, "hero");
  });
}
for (const button of document.querySelectorAll("[data-instrument]")) {
  button.addEventListener("click", async () => {
    const kind = button.dataset.instrument;
    if (!pending && kind === edits.style.journey.instrument) {
      section.value = "experience";
      section.dispatchEvent(new Event("change"));
    } else {
      await saveEdits(style => { style.journey.instrument = kind; }, false, "experience");
    }
    if (!pending) seeResult();
  });
}
for (const button of document.querySelectorAll("[data-variant], #shuffle-section")) {
  button.addEventListener("click", () => saveEdits(({ variants }) => {
    const key = section.value;
    variants[key] = button.dataset.variant === undefined ? (variants[key] + 1) % variantCount(key) : Number(button.dataset.variant);
  }));
}
byId("section-motion").addEventListener("change", event => saveEdits(({ motion }) => {
  motion[section.value] = event.target.checked;
}));
motif.addEventListener("change", () => saveEdits(style => {
  style.motif = motif.value;
}));
effect.addEventListener("change", () => saveEdits(style => {
  style.effects ??= {};
  style.effects[section.value] = effect.value;
}));

async function generate(isRevision) {
  if (busy || pending || !remaining || !liveEnabled || (isRevision && !currentSite)) return;
  const presetRevision = isRevision && currentSite.content;
  const journeyRevision = Boolean(presetRevision && currentSite.style.journey?.enabled);
  if (!presetRevision && !briefForm.reportValidity()) return;
  const status = isRevision ? revisionStatus : generateStatus;
  const brief = presetRevision ? { ...currentSite.brief, mood: mood.value } : readBrief(isRevision);
  const body = { brief };
  if (isRevision) {
    if (presetRevision) {
      body.preset = currentSite.style.journey?.enabled ? "d" : "auto";
      body.draftId = currentSite.draftId;
      if (journeyRevision && revisionScope.value) body.scope = revisionScope.value;
      brief.designId = "";
    }
    body.previousHtml = currentSite.modelHtml;
    body.revision = revision.value.trim();
    if (!body.revision) return;
  } else if (hasPresets && !brief.designId && design.value !== "legacy") {
    body.preset = design.value.split("-")[1] || "auto";
  }
  busy = true;
  updateControls();
  const previousTitle = previewTitle.textContent;
  previewTitle.textContent = isRevision ? "AIで修正中" : "サイトを制作中";
  const waitMessage = isRevision ? "修正を反映しています" : "初稿を制作しています";
  byId("stage").setAttribute("aria-busy", "true");
  canvas.inert = true;
  byId("wait-name").textContent = brief.name;
  byId("wait-label").textContent = waitMessage;
  byId("wait-tip").textContent = body.preset
    ? "完成後は文章・色・動きも無料で編集できます。"
    : "完成したら、PCとスマホの表示を見比べられます。";
  byId("elapsed").textContent = "0秒";
  const started = performance.now();
  const timer = setInterval(() => {
    byId("elapsed").textContent = Math.floor((performance.now() - started) / 1000) + "秒";
  }, 1000);
  byId("production-wait").hidden = false;
  showMessage(isRevision ? generateStatus : revisionStatus, "");
  status.classList.add("working");
  showMessage(status, waitMessage);
  seeResult();
  try {
    const response = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    const estimate = estimateDraft(data.ledger, data.callCount);
    if (data.ledger) showLedger(data.ledger);
    if (!response.ok) throw new Error(data.error || "生成に失敗しました。");
    if (typeof data.html !== "string" || !data.html) throw new Error("HTMLを受信できませんでした。");
    const choice = isRevision && brief.photoPreference !== "no" ? currentSite.choice : "auto";
    if (journeyRevision) {
      const previous = snapshot();
      const part = body.scope?.replace("-art","") || "hero";
      section.value = part === "aside" ? "story" : part;
      await displayDraft(data, data.brief || brief, choice, true, "#" + part);
      rememberEdit(previous);
      revision.value = "";
      showMessage(editStatus, "AIの修正を反映しました。「元に戻す」で修正前に戻せます。");
    } else {
      await displayDraft(data, data.brief || brief, choice);
    }
    showMessage(exampleStatus, "");
    const result = isRevision ? "修正しました。" : "サイトができました。";
    const layout = data.layout;
    const inspection = !layout?.checked ? "ブラウザ確認は未実施です。" : layout.issues.length
      ? layout.issues.join("。") + "。" : "PC・タブレット・スマホ幅の画像・リンク・横幅を確認しました。";
    const steps = (data.stages || []).map(step => ({ research: "実例調査", "design-plan": "設計書作成", "visual-critique": "実画面の講評" })[step]);
    const prepared = steps.length ? steps.join("・") + "を完了。" : "";
    const proofread = data.copyWarnings?.length ? "絵と説明をご確認ください。" + data.copyWarnings.join("。") + "。"
      : data.correctionUsage ? "本文を自動校正しました。" : "";
    const tokens = data.usage.totalTokens + (data.preparationTokens || 0) + (data.reviewTokens || 0) + (data.correctionUsage?.totalTokens || 0);
    const calls = Number.isInteger(data.callCount) ? "API " + data.callCount + "回・" : "";
    showMessage(status, result + "　今回 " + calls + number.format(tokens) + " トークン" + estimate + "\n"
      + proofread + (data.review || "") + prepared + inspection);
  } catch (error) {
    previewTitle.textContent = previousTitle;
    const reason = error instanceof SyntaxError || error instanceof TypeError
      ? "結果を受け取れませんでした。" : error.message;
    const kept = currentSite ? "現在の版はそのままです。" : "入力内容は残っています。";
    let usage;
    try {
      await refreshLedger();
      usage = "API累計 " + byId("calls").textContent + " 回。"
        + (remaining ? "再送すると別の利用になります。" : "上限に達しました。");
    } catch {
      remaining = false;
      usage = "利用状況を取得できません。接続を確認してください。";
      showMessage(byId("limits"), usage, true);
    }
    showMessage(status, reason + " " + kept + "\n" + usage, true);
  } finally {
    clearInterval(timer);
    byId("production-wait").hidden = true;
    byId("stage").setAttribute("aria-busy", "false");
    canvas.inert = false;
    status.classList.remove("working");
    busy = false;
    updateControls();
    seeResult();
  }
}

briefForm.addEventListener("submit", (event) => {
  event.preventDefault();
  generate(false);
});
revisionForm.addEventListener("submit", (event) => {
  event.preventDefault();
  generate(true);
});

function downloadFile(data, type, extension) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = (currentSite.brief.name.replace(/[^\p{L}\p{N}_-]+/gu, "-").slice(0, 60) || "site") + extension;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
byId("download").addEventListener("click", () => {
  if (currentSite) downloadFile(currentSite.html, "text/html;charset=utf-8", ".html");
});

const projectFile = byId("project-file");
const projectStatus = byId("project-status");
byId("save-project").addEventListener("click", () => {
  const { content, style, brief } = currentSite;
  const { name, purpose, genre, photoPreference } = brief;
  const project = { version: 1, brief: { name, purpose, genre, photoPreference }, content, style };
  downloadFile(JSON.stringify(project), "application/json", ".studio.json");
  showMessage(projectStatus, "次回はこの .studio.json を開いてください。");
});
byId("open-project").addEventListener("click", () => projectFile.click());
projectFile.addEventListener("change", async () => {
  const file = projectFile.files[0];
  projectFile.value = "";
  if (!file || busy || pending) return;
  busy = true;
  updateControls();
  try {
    if (file.size > limits.maxHtmlBytes) throw new Error();
    const project = JSON.parse(await file.text());
    if (project?.version !== 1) throw new Error();
    const data = await studioRequest("/api/presets", { project });
    await displayDraft(data, data.brief, "auto");
    for (const el of [exampleStatus, generateStatus, revisionStatus]) showMessage(el, "");
    showMessage(projectStatus, "「" + data.brief.name + "」を開きました。APIは使っていません。");
  } catch {
    showMessage(projectStatus, "開けませんでした。制作室で保存した .studio.json を選んでください。", true);
  } finally {
    busy = false;
    updateControls();
  }
});

function showSelectedOffer() {
  const offer = offers.find((entry) => entry.id === offerList.value);
  const link = byId("open-review");
  link.hidden = !offer;
  if (offer) link.href = "/review/" + encodeURIComponent(offer.id) + "/";
  else link.removeAttribute("href");
  byId("release-offer").hidden = offer?.status !== "confirmed";
  byId("offer-state").textContent = offer ? "版 " + offer.id.slice(0, 8) + " · " + offerStatuses[offer.status] : "";
}

function showOffers(list, selection) {
  offers = list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const options = offers.map((offer) => {
    const label = offer.name + " · 版 " + offer.id.slice(0, 8) + " · " + offerDate.format(new Date(offer.createdAt));
    return new Option(label, offer.id);
  });
  offerList.replaceChildren(new Option(options.length ? "保存した版を選択" : "保存した版はありません", ""), ...options);
  offerList.value = selection ?? options[0]?.value ?? "";
  showSelectedOffer();
  updateControls();
}

async function studioRequest(url, body) {
  const response = await fetch(url, body === undefined ? { cache: "no-store" } : {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "制作室から情報を取得できませんでした。");
  return data;
}

async function refreshOffers() {
  if (busy) return;
  const request = ++offersRequest;
  try {
    const { offers: list } = await studioRequest("/api/offers");
    if (request === offersRequest) showOffers(list, offers.length || currentSite ? offerList.value : undefined);
  } catch {
    if (request === offersRequest) showMessage(offerFeedback, "保存した版を読み込めませんでした。「状態を更新」で再読み込みしてください。", true);
  }
}

offerList.addEventListener("change", () => {
  showMessage(offerFeedback, "");
  showSelectedOffer();
});
byId("refresh-offers").addEventListener("click", () => {
  showMessage(offerFeedback, "");
  refreshOffers();
});
window.addEventListener("focus", refreshOffers);

async function saveOffer(release) {
  if (busy) return;
  const selected = offers.find((entry) => entry.id === offerList.value);
  if (release ? selected?.status !== "confirmed" : !currentSite?.draftId || currentSite.offerId) return;
  ++offersRequest;
  busy = true;
  updateControls();
  showMessage(offerFeedback, release ? "納品を準備しています…" : "PC・スマホの確認用画像を作成しています…");
  try {
    let result;
    if (release) {
      result = await studioRequest("/api/offers/" + encodeURIComponent(selected.id) + "/release", {});
    } else {
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(currentSite.html));
      const sha256 = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
      result = await studioRequest("/api/offers", { draftId: currentSite.draftId, choice: currentSite.choice, sha256 });
      currentSite.offerId = result.offer.id;
    }
    showOffers([result.offer, ...offers.filter((offer) => offer.id !== result.offer.id)], result.offer.id);
    showMessage(offerFeedback, release ? "納品しました。購入者は確認画面を更新するとHTMLを保存できます。" : "この版を固定しました。購入者の確認画面を開けます。");
  } catch (error) {
    showMessage(offerFeedback, error instanceof SyntaxError || error instanceof TypeError
      ? "接続できませんでした。「状態を更新」で保存状況を確認してください。"
      : error.message, true);
  } finally {
    busy = false;
    updateControls();
  }
}
byId("create-offer").addEventListener("click", () => saveOffer(false));
byId("release-offer").addEventListener("click", () => saveOffer(true));
refreshOffers();

byId("load-example").addEventListener("click", async () => {
  if (busy || !exampleList.value) return;
  busy = true;
  updateControls();
  showMessage(exampleStatus, "作例を読み込んでいます…");
  try {
    const data = await studioRequest("/api/examples", { id: exampleList.value });
    await displayDraft(data, data.brief, data.choice);
    showMessage(generateStatus, "");
    showMessage(revisionStatus, "");
    showMessage(exampleStatus, "「" + data.brief.name + "」を開きました。");
    seeResult();
  } catch (error) {
    showMessage(exampleStatus, error instanceof SyntaxError || error instanceof TypeError
      ? "作例を読み込めませんでした。接続を確認してください。" : error.message, true);
  } finally {
    busy = false;
    updateControls();
  }
});

async function refreshLedger() {
  const response = await fetch("/api/status", { cache: "no-store" });
  if (!response.ok) throw new Error();
  const status = await response.json();
  limits = status.limits;
  liveEnabled = status.liveEnabled;
  hasPresets = Boolean(status.presets?.length);
  presetArt = status.presetArt || {};
  scenes = status.scenes || {};
  journeyScenes = status.journeyScenes || scenes;
  journeyOptions = status.journeyOptions || {};
  journeyColors = status.journeyColors || {};
  byId("presets").hidden = !hasPresets;
  byId("project-tools").hidden = !hasPresets;
  byId("new-site").hidden = !liveEnabled;
  document.querySelector(".meter").hidden = !liveEnabled;
  if (design.options.length === 1) {
    if (hasPresets) {
      design.options[0].text = "おまかせ（おすすめ）";
      design.add(new Option("動く物語　章ごとに変化", "preset-d"));
      design.add(new Option("動く挿絵　読み物向き", "preset-c"));
      design.add(new Option("見開き　一覧から選ぶ", "preset-a"));
      design.add(new Option("自動スライド　写真で紹介", "preset-b"));
      design.add(new Option("従来の自由設計", "legacy"));
      for (const [id, name] of Object.entries(status.motifs || {})) motif.add(new Option(name, id));
      const featured = ["reef", "pottery-fold", "camp-dial", "records-reel", "atelier", "moon-books", "branch"];
      const rank = id => featured.includes(id) ? featured.indexOf(id) : featured.length;
      for (const { id, name, brief } of [...status.presets].sort((a, b) => rank(a.id) - rank(b.id))) {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.sample = id;
        const genreLabel = document.createElement("span");
        genreLabel.textContent = ({ rain: "喫茶店", music: "音楽", flower: "華道", build: "建築",
          stars: "天体観測", ocean: "雑貨", film: "映画祭", food: "飲食店", salon: "美容室",
          reef: "水族館・お手本", tea: "茶寮", "ocean-luna": "水族館・Luna",
          "pottery-fold": "陶芸・ひらく", "camp-dial": "キャンプ・回す", "records-reel": "レコード・送る",
          atelier: "美容室・没入型", "moon-books": "書店・雑誌風", branch: "華道・ポスター風",
          "sail-immersive":"ヨット・没入型", "sail-folio":"ヨット・雑誌風", "sail-poster":"ヨット・ポスター風",
          "roast-folio":"珈琲・雑誌風", "roast-poster":"珈琲・ポスター風", "roast-immersive":"珈琲・没入型",
          ikebana:"華道・Luna", vinyl:"レコード・Luna", planet:"プラネタリウム・Luna",
          books:"古書店・Luna", bread:"パン屋・Luna", inn:"温泉旅館", rhythm:"ダンス", umbrella:"雨傘", balloon:"気球" })[id] || brief?.purpose || "作例";
        button.append(genreLabel, name);
        button.addEventListener("click", () => openSample(id));
        samples.append(button);
      }
    }
    for (const item of status.designs) design.add(new Option(item.genre + "｜" + item.style, item.id));
  }
  const selection = exampleList.value;
  exampleList.replaceChildren(...status.examples.map(({ id, name }) => new Option(name, id)));
  if (selection) exampleList.value = selection;
  byId("examples").hidden = !status.examples.length;
  briefForm.hidden = !liveEnabled;
  if (!currentSite && !liveEnabled) byId("brief-title").textContent = "作例を試す";
  showLedger(status.ledger);
  if (hasPresets && !currentSite && !busy) {
    expandSamples(false);
    await openSample(samples.firstElementChild.dataset.sample, true);
  }
}
refreshLedger().catch(() => {
  showMessage(byId("generate-status"), "利用状況を取得できませんでした。接続を確認して再読み込みしてください。", true);
});
