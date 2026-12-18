import { session, active, version, recordVersion, selectProject, persist, needsSave, atRisk } from './session.js';
import { composeArtwork } from './artwork.js';
import { thumbnail, fitPhotos } from './photos.js';
import { comparePreviews, describeChanges } from './compare.js';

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
const changes = byId("changes");
const comparison = byId("comparison");
const paneButtons = document.querySelectorAll("[data-pane]");
const previewPanel = document.querySelector(".preview-panel");
const mobile = matchMedia("(max-width: 57rem)");
const fieldsIn = form => [...form.querySelectorAll("[name]")];
let pane = "copy";
let picker, pickerHash;
let connected = false;
let ready = false;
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
  if (currentSite && !currentSite.content && mood.value === currentSite.brief.mood) mood.value = "";
  const option = genre.selectedOptions[0];
  const topic = option?.parentElement.dataset.genre || genre.value;
  byId("name").placeholder = "例）" + ({
    food: "喫茶 灯り", shop: "森の雑貨店", service: "ひだまり教室",
    portfolio: "西野写真室", event: "星空と音の夜"
  }[topic] || "お店や活動の名前");
  showPurpose();
});

function showDesign() {
  const id = selectedDesign();
  const journey = !design.value || design.value.startsWith("preset-d");
  const editable = hasPresets && !id && design.value !== "legacy";
  byId("intro").textContent = design.value.startsWith("preset-d/")
    ? "見せ方を引き継ぎ、文章・絵・色は新しい依頼に合わせます。"
    : editable
    ? "文章・色・動きは、あとから無料で編集。"
    : "完成後は、追加の指示でAIに修正を頼めます。";
  byId("generate-cost").textContent = "API " + (!editable ? "最大5回" : journey ? "最大4回" : "1回");
  const cost = !editable ? "自由設計では手動編集ができません。検索料金がかかる場合があります。"
    : journey ? "必要に応じて初稿の画像もOpenAIに送って点検します。" : "";
  byId("live-mode").textContent = remaining
    ? "AI生成は有料です。" + cost + "追加のAI修正は1回ずつです。"
    : "APIの上限に達しました。作例と手動編集は無料で使えます。";
  byId("design-preview").hidden = !id;
  if (!id) return;
  byId("design-page").href = "/studio/designs/" + id + ".html";
  byId("design-shot").src = "/studio/designs/" + id + ".jpg";
}
function selectedDesign() {
  return design.value.startsWith("preset-") || design.value === "legacy" ? "" : design.value;
}
design.addEventListener("change", showDesign);

// Keep the selected layout in the brief, independent of whichever site is open
// when the user returns to it. No draft content or ID is needed for a new site.
const layoutOption = new Option();
function offerLayout(value) {
  const [,format, instrument] = value.split("/");
  if (!Object.hasOwn(journeyOptions.format, format)) return;
  layoutOption.value = value;
  layoutOption.text = journeyOptions.format[format] + " ＋ " + (journeyOptions.instrument[instrument] || "体験はおまかせ");
  design.add(layoutOption, 1);
}
byId("reuse-layout").addEventListener("click", () => {
  const { journey, variants } = currentSite.style;
  if (journey.enabled) {
    offerLayout(["preset-d", journey.format, journey.instrument || ""].join("/"));
    design.value = layoutOption.value;
  } else design.value = ["preset-a", "preset-b", "preset-c"][variants.hero];
  showDesign();
  byId("new-site").open = true;
  rememberForm();
  genre.focus({ preventScroll:true });
  byId("new-site").scrollIntoView({ block:"start" });
});

const optionalFields = fieldsIn(byId("visual-settings"));
const resetOptions = byId("reset-options");
let cleared;
function showOptions() {
  const count = optionalFields.filter(field => field.value.trim()).length;
  byId("optional-count").textContent = count ? "指定 " + count + "件" : "任意";
  resetOptions.hidden = !count && !cleared;
  resetOptions.textContent = cleared ? "消した指定を戻す" : "任意の指定をクリア";
}
resetOptions.addEventListener("click", () => {
  const saved = optionalFields.map(field => field.value);
  optionalFields.forEach((field, i) => { field.value = cleared?.[i] || ""; });
  cleared = cleared ? null : saved;
  for (const key of ["mainColor", "subColor"]) showColor(byId(key));
  rememberForm();
});

function showBrief(brief, legacy = false) {
  cleared = null;
  if (brief.designId?.startsWith("preset-d/")) offerLayout(brief.designId);
  for (const field of fieldsIn(briefForm)) {
    field.value = brief[field.name] ?? "";
    field.setCustomValidity("");
  }
  const specific = [...genre.options].find(option =>
    option.parentElement.dataset.genre === brief.genre && option.textContent === brief.purpose);
  if (specific) genre.value = specific.value;
  if (hasPresets && !design.value && legacy) design.value = "legacy";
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
  showOptions();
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
  const locked = busy || Boolean(session.job);
  const unavailable = locked || !connected;
  byId("generate").disabled = unavailable || pending || !remaining || !liveEnabled;
  byId("brief-fields").disabled = busy;
  byId("preset-fields").disabled = locked;
  for (const button of samples.children) button.disabled = locked;
  byId("recent").disabled = locked || !session.projects.length;
  byId("pick").disabled = locked;
  const current = active();
  changes.hidden = !currentSite?.content || !current?.index;
  changes.disabled = locked || pending;
  byId("expand-preview").disabled = busy || canvas.hidden;
  allSamples.disabled = busy;
  byId("try-example").disabled = locked;
  document.querySelector(".revision-panel").hidden = !liveEnabled || !currentSite;
  byId("apply-content").disabled = !pending;
  byId("undo-edit").disabled = !current?.index && !pending;
  byId("undo-edit").title = pending ? "反映前の変更を取り消す" : "前の版に戻す";
  if (undone && undone.draftId !== currentSite?.draftId) undone = null;
  byId("redo-edit").disabled = pending || !current || (!undone && current.index >= current.versions.length - 1);
  byId("revise").disabled = unavailable || pending || !remaining || !liveEnabled || !currentSite;
  revision.disabled = busy || !liveEnabled || !currentSite;
  revisionScope.disabled = revision.disabled || pending || !currentSite?.style?.journey?.enabled;
  byId("edit-draft").hidden = !currentSite || !liveEnabled || !remaining;
  byId("edit-draft").disabled = busy;
  exampleList.disabled = busy;
  byId("load-example").disabled = locked || !exampleList.value;
  byId("download").hidden = !currentSite;
  byId("download").disabled = busy || !currentSite;
  byId("open-project").disabled = locked;
  byId("save-project").hidden = byId("pick").hidden = byId("save-hint").hidden = !currentSite?.content;
  byId("save-project").disabled = busy;
  byId("reuse-layout").hidden = !liveEnabled || !remaining || !currentSite?.content;
  byId("reuse-layout").disabled = locked || pending;
  byId("reuse-layout").textContent = currentSite?.style?.journey?.enabled ? "この構成で新規入力" : "表紙の型を新規入力に使う";
  byId("save-advice").textContent = pending ? "保存すると、入力中の変更も反映します。"
    : "次回の編集には「編集用に保存」。サイトを見るには「HTMLを保存」。";
  artwork.disabled = locked || !currentSite || Boolean(currentSite.content);
  byId("create-offer").disabled = busy || pending || !currentSite?.draftId || Boolean(currentSite.offerId);
  byId("create-offer").textContent = currentSite?.offerId ? "この版は作成済み" : "この版の確認画面を作成";
  byId("refresh-offers").disabled = busy;
  offerList.disabled = busy || !offers.length;
  byId("release-offer").disabled = busy;
  byId("revision-error").textContent = !remaining && liveEnabled ? "APIの上限に達しました。" :
    pending ? "先に手動の変更を反映するか、元に戻してください。" : "";
  byId("brief-error").textContent = pending ? "編集中の変更を反映するか、元に戻してから生成してください。" : "";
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
  // A desktop preview on a phone should still have a desktop aspect ratio.
  const height = {1280:960, 768:1024, 390:920}[previewWidth];
  byId("stage").style.setProperty("--scaled-height", Math.round(height * scale) + "px");
  viewport.style.width = previewWidth * scale + "px";
  viewport.style.height = canvas.clientHeight + "px";
  frame.style.width = previewWidth + "px";
  frame.style.height = Math.floor(canvas.clientHeight / scale) + "px";
  frame.style.transform = "scale(" + scale + ")";
}

const modes = document.querySelectorAll("[data-width]");
function selectWidth(width) {
  session.width = previewWidth = width;
  if (ready) persist();
  for (const mode of modes) {
    mode.setAttribute("aria-pressed", String(Number(mode.dataset.width) === width));
  }
  byId("dimension").textContent = "表示幅 " + number.format(width) + " px";
  fitPreview();
}
for (const mode of modes) {
  mode.addEventListener("click", () => selectWidth(Number(mode.dataset.width)));
}
selectWidth(session.width || (matchMedia("(max-width: 42rem)").matches ? 390 : 1280));
new ResizeObserver(fitPreview).observe(canvas);

function showMessage(element, message, isError = false) {
  element.classList.toggle("error", isError);
  if (element.textContent !== message) element.textContent = message;
}

function showRevisionTarget() {
  if (!currentSite) return;
  const savedName = currentSite.brief.name.trim();
  if (currentSite.content) {
    const action = !currentSite.style.journey?.enabled
      ? "の現在のデザインを保ち、AIが文章を修正します。"
      : revisionScope.value ? "の「" + revisionScope.selectedOptions[0].textContent + "」だけを修正します。"
      : "の文章や動きを修正します。";
    const photos = currentSite.style.itemImages && ["", "collection"].includes(revisionScope.value);
    byId("revision-target").textContent = "「" + savedName + "」" + action +
      (photos ? "写真はAIに送りません。項目の追加や並べ替えは「文章・写真」でできます。" : "");
    byId("revise-label").textContent = "AIで修正する";
    return;
  }
  const nextName = byId("name").value.trim();
  const rename = nextName && nextName !== savedName;
  byId("revision-target").textContent = rename
    ? "「" + savedName + "」を「" + nextName + "」に改名し、上の入力内容と追加指示を反映します。"
    : "「" + savedName + "」に、上の入力内容と追加指示を反映します。";
  byId("revise-label").textContent = rename ? "改名してAIで修正" : "AIで修正する";
}
byId("name").addEventListener("input", showRevisionTarget);
revisionScope.addEventListener("change", () => {
  showRevisionTarget();
  revision.placeholder = revisionScope.value.endsWith("-art")
    ? "例）形は残して、藍色と金色の絵に描き直して" : "例）動きをゆったりさせて、説明を短く";
  pointPreview("#" + (revisionScope.value.replace("-art","") || "hero"));
});

let previewAnchor;
function pointPreview(anchor) {
  previewAnchor = anchor;
  frame.contentWindow.postMessage({studio:"jump", anchor:anchor.slice(1)}, "*");
}

function previewURL(html, scripted) {
  if (scripted && picker) {
    // The single fixed script is added only here, never to the saved or delivered HTML.
    html = html.replace("script-src ", () => "script-src " + pickerHash + " ")
      .replace("</body>", () => "<script>" + picker + "</script></body>");
  }
  // Give the opaque sandbox its own document URL so #links scroll inside it.
  return "data:text/html;charset=utf-8," + encodeURIComponent(html);
}

function previewPage(html, scripted, anchor = "") {
  setPicking(false);
  frame.setAttribute("sandbox", scripted ? "allow-scripts" : "");
  // Native fragment focus in an opaque iframe steals focus from the editor.
  previewAnchor = anchor;
  frame.src = previewURL(html, scripted);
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
  const wasLegacy = currentSite && !currentSite.content;
  showMessage(artStatus, "");
  try {
    await displayArtwork(choice, site, anchor);
  } catch (error) {
    if (choice === "auto") throw error;
    await displayArtwork("auto", site);
    showMessage(artStatus, "選んだ表紙を読み込めなかったため、AIの構成で表示しました。", true);
  }
  byId("try-example").hidden = true;
  if (editing) {
    showMessage(revisionStatus, "");
    showMessage(generateStatus, "");
  }
  if (data.resume) {
    selectProject(data.resume.project);
    active().index = data.resume.index;
    currentSite.offerId = version().offerId;
  } else {
    recordVersion(currentSite, editing ? "" : (data.kind || (data.sample ? "作例" : "AI生成")), data.sample);
    version().anchor = anchor;
  }
  const project = active();
  const sample = version().sample;
  previewTitle.textContent = (sample ? "作例　" : "") + brief.name;
  previewTitle.title = previewTitle.textContent;
  showMessage(projectStatus, "");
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
  byId("brief-title").textContent = content ? "サイトを編集" : liveEnabled ? "ジャンルと名前だけで作れます" : "作例を試す";
  if (content && liveEnabled) {
    const cost = document.createElement("small");
    cost.textContent = "手動編集は無料";
    byId("brief-title").append(cost);
  }
  if (!editing) {
    byId("new-site").open = !content || Boolean(project.formOpen);
    section.value = project.section || "hero";
    pane = project.pane || (sample ? "look" : "copy");
    revision.value = project.revision || "";
    revision.setCustomValidity("");
    if (style?.journey?.enabled && project.scope) revisionScope.value = project.scope;
    showMessage(editStatus, "");
    showMessage(sampleStatus, "");
  }
  selectSample(sample);
  pending = false;
  if (content) {
    showEditor(anchor, project.pending);
    if (wasLegacy) showBrief(session.form || {});
    if (pending) showMessage(editStatus, "反映前の入力を復元しました。");
  } else {
    showBrief(project.form || brief, true);
  }
  byId("generate-label").textContent = "新しいサイトを生成";
  showRevisionTarget();
}

artwork.addEventListener("change", async () => {
  if (busy || !currentSite) return;
  busy = true;
  updateControls();
  try {
    await displayArtwork(artwork.value);
    recordVersion(currentSite);
    remember();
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
function showPane(id) {
  pane = id;
  for (const button of paneButtons) {
    const selected = button.dataset.pane === id;
    button.setAttribute("aria-pressed", String(selected));
    byId(button.getAttribute("aria-controls")).hidden = !selected;
  }
  byId("editing-part").hidden = id === "look";
  byId("part-label").textContent = id === "motion" ? "動きを変える場所" : "編集する場所";
  placeExperience();
}
function placeExperience() {
  const picks = byId("experience-picks");
  if (pane === "motion" && section.value === "experience") byId("motion-pane").prepend(picks);
  else byId("color-pairs").before(picks);
}
function reachEditor() {
  byId("new-site").open = false;
  document.querySelector('[data-pane][aria-pressed="true"]').focus({ preventScroll:true });
  document.querySelector(".brief-panel").scrollIntoView({ block:"start" });
}
for (const button of paneButtons) button.addEventListener("click", () => {
  showPane(button.dataset.pane);
  remember();
});
byId("see-editor").addEventListener("click", reachEditor);
byId("see-preview").addEventListener("click", seeResult);

function setPicking(on) {
  byId("pick-guide").hidden = !on;
  byId("pick").setAttribute("aria-pressed", String(on));
  frame.contentWindow.postMessage({studio:"pick", active:on}, "*");
}
const expand = byId("expand-preview");
function zoom(open) {
  if (open) setPicking(false);
  previewPanel.classList.toggle("large", open);
  for (const side of document.querySelectorAll(".masthead,main > :not(.workspace),.workspace > :not(.preview-panel)")) side.inert = open;
  expand.setAttribute("aria-pressed", String(open));
  expand.title = open ? "拡大を終了" : "プレビューを拡大";
  expand.setAttribute("aria-label", expand.title);
  if (!open) expand.focus({preventScroll:true});
}
function escapeTool() {
  if (!byId("pick-guide").hidden) {
    setPicking(false);
    byId("pick").focus();
  } else if (previewPanel.classList.contains("large")) zoom(false);
}
expand.addEventListener("click", () => zoom(!previewPanel.classList.contains("large")));
byId("pick").addEventListener("click", () => {
  const on = byId("pick-guide").hidden;
  setPicking(on);
  if (on) seeResult();
});
byId("cancel-pick").addEventListener("click", escapeTool);
window.addEventListener("keydown", event => { if (event.key === "Escape") escapeTool(); });
window.addEventListener("message", event => {
  if (event.source !== frame.contentWindow || event.origin !== "null") return;
  if (event.data?.studio === "escape") return escapeTool();
  if (event.data?.studio !== "picked" || byId("pick-guide").hidden || busy || editor.hidden ||
      !Array.isArray(event.data.field) || !event.data.field.every(x => typeof x === "string")) return;
  setPicking(false);
  const [part, key] = event.data.field;
  if (![...section.options].some(option => !option.hidden && option.value === part)) return;
  zoom(false);
  if (!validEdits()) return;
  section.value = part;
  const motion = key.startsWith("journey-");
  showPane(motion ? "motion" : "copy");
  showSection();
  if (!revision.value && currentSite.style.journey?.enabled) {
    const scope = key.startsWith("aside") || key.startsWith("journey-aside") ? "aside" : part;
    revisionScope.value = scope === "header" ? "" : scope;
    showRevisionTarget();
  }
  byId("new-site").open = false;
  const field = key === "cover" ? byId("choose-cover") || byId("edit-headline")
    : key.startsWith("photo-") ? byId("choose-" + key) || byId("edit-item-" + key.slice(6) + "-title")
    : byId("edit-" + key);
  if (field && byId(pane + "-pane").contains(field)) {
    const details = field.closest("details");
    if (details) details.open = true;
    field.focus({preventScroll:true});
    field.scrollIntoView({block:"center"});
  } else reachEditor();
  remember();
});
function syncPreviewChoice() {
  if (!currentSite?.style?.journey?.enabled || !["experience","contact"].includes(section.value)) return;
  const details = [...byId("content-fields").querySelectorAll("details")];
  const index = details.findIndex(el => el.open);
  if (index >= 0) frame.contentWindow.postMessage({studio:"focus", part:section.value === "contact" ? "faq" : "experience", index}, "*");
}
frame.addEventListener("load", () => {
  // The user may have armed the picker before the new preview was listening.
  if (!byId("pick-guide").hidden) setPicking(true);
  if (previewAnchor) pointPreview(previewAnchor);
  syncPreviewChoice();
});

function expandSamples(open) {
  const search = byId("sample-search");
  search.hidden = !open;
  search.labels[0].hidden = !open;
  search.value = "";
  for (const button of samples.children) {
    button.hidden = false;
    if (open && !button.querySelector("img")) {
      const image = new Image(384, 240);
      image.alt = "";
      image.loading = "lazy";
      image.src = "./thumbs/" + button.dataset.sample + ".jpg";
      button.prepend(image);
    }
  }
  byId("no-match").hidden = true;
  samples.classList.toggle("expanded", open);
  allSamples.setAttribute("aria-expanded", String(open));
  allSamples.textContent = open ? "閉じる" : "全" + samples.childElementCount + "件";
  const selected = samples.querySelector('[aria-pressed="true"]');
  if (!open && selected) samples.scrollLeft = selected.offsetLeft - (samples.clientWidth - selected.offsetWidth) / 2;
}
allSamples.addEventListener("click", () => {
  expandSamples(!samples.classList.contains("expanded"));
  if (samples.classList.contains("expanded") && !matchMedia("(pointer:coarse)").matches) byId("sample-search").focus();
});
const aliases = {
  音楽:"おんがく ライブ コンサート", 洋菓子:"ようがし ケーキ スイーツ", 印刷:"いんさつ 製本 工房",
  陶芸:"とうげい やきもの 焼き物", 水族館:"すいぞくかん アクアリウム", 美容室:"びようしつ 美容院 サロン",
  珈琲:"コーヒー カフェ 喫茶", 喫茶:"きっさ 珈琲 コーヒー カフェ", 華道:"かどう いけばな 生け花",
  書店:"ほんや 本屋 ブック", レコード:"音楽 アナログ", 映画祭:"えいが シネマ", パン:"ベーカリー",
};
const normalize = text => text.normalize("NFKC").toLowerCase().replace(/[ぁ-ゖ]/g, ch => String.fromCharCode(ch.charCodeAt(0)+96)).replace(/\s/g,"");
byId("sample-search").addEventListener("input", event => {
  const words = event.target.value.trim().split(/\s+/).map(normalize);
  for (const button of samples.children) button.hidden = !words.every(word => button.dataset.search.includes(word));
  samples.scrollTop = 0;
  byId("no-match").hidden = !!samples.querySelector("button:not([hidden])");
});

function selectSample(id) {
  for (const button of samples.children) button.setAttribute("aria-pressed", String(button.dataset.sample === id));
  expandSamples(false);
}

function seeResult() {
  previewTitle.focus({ preventScroll: true });
  if (mobile.matches) previewPanel.scrollIntoView({block:"start"});
  else {
    const workspace = previewPanel.parentElement;
    if (workspace.getBoundingClientRect().top < 0 || previewPanel.getBoundingClientRect().bottom > innerHeight) {
      workspace.scrollIntoView({block:"start"});
    }
  }
}

async function openSample(id, welcome = false) {
  if (busy) return;
  if (!welcome && version()?.sample === id) {
    expandSamples(false);
    seeResult();
    return;
  }
  if (!welcome && !canStartProject()) return;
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
    remember();
    if (!welcome) seeResult();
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
const renameCopy = byId("rename-copy");
// The same name often appears on the ribbon, in the introduction and in the
// footer. Only suggest replacements in unmodified copy, never URLs or settings.
function nameMatches(draft) {
  const from = currentSite.brief.name, to = draft.name.trim();
  if (!to || from === to) return [];
  const matches = [];
  for (const [key, title, max] of Object.values(fields).flat()) {
    const value = draft.content[key];
    if (value !== currentSite.content[key] || !value?.includes(from)) continue;
    const text = value.replaceAll(from, () => to);
    if (text.length <= max) matches.push({key, title, text});
  }
  return matches;
}
function showNameMatches() {
  const matches = nameMatches(edits);
  const hint = renameCopy.parentElement;
  hint.hidden = !matches.length;
  if (!matches.length) return;
  renameCopy.checked = edits.renameCopy ?? (currentSite.brief.name.length > 1 || matches.every(({key}) => edits.content[key] === currentSite.brief.name));
  hint.querySelector("span").textContent = matches.map(({title}) => title).join("・") + "の「" + currentSite.brief.name + "」も変更";
}
renameCopy.addEventListener("change", () => {
  edits.renameCopy = renameCopy.checked;
  remember();
});

function sectionHash() {
  if (section.value === "experience" && edits.style.journey.instrument === "none") return "#contact";
  const motion = pane === "motion" && byId("journey-scenes").querySelector("details[open]");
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
    if (key === "email") {
      field.type = "email";
      field.placeholder = "例）hello@example.jp";
    }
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
    const moveIn = list => list.splice(to, 0, list.splice(index, 1)[0]);
    moveIn(items);
    if (items === edits.content.items && edits.style.itemImages) moveIn(edits.style.itemImages);
    focusItem(to);
  }
  const up = editButton("↑ 上へ", "secondary", () => move(index - 1));
  const down = editButton("↓ 下へ", "secondary", () => move(index + 1));
  up.disabled = index === 0;
  down.disabled = index === items.length - 1;
  controls.append(up, down);
  return controls;
}

function photoControl(container, index, fields) {
  const cover = index == null;
  const key = cover ? "cover" : "photo-" + index;
  const { style, content } = edits;
  const controls = byId("photo-control").content.cloneNode(true);
  const thumb = controls.querySelector("img");
  const input = controls.querySelector("input");
  const [choose, clear] = controls.querySelectorAll("button");
  const message = controls.querySelector("p");
  input.id = key + "-file";
  thumb.id = key + "-thumb";
  choose.id = "choose-" + key;
  clear.id = "clear-" + key;
  message.id = key + "-message";
  choose.setAttribute("aria-describedby", cover ? "cover-note" : "item-photo-note");
  function display(src) {
    if (src) thumb.src = src;
    else thumb.removeAttribute("src");
    thumb.hidden = clear.hidden = !src;
    choose.textContent = src ? "写真を変更" : cover ? "自分の写真を使う" : "この項目に写真を使う";
    for (const field of fields) field.disabled = Boolean(src);
  }
  function setPhoto(src) {
    if (cover) style.image = src;
    else {
      style.itemImages ??= Array(content.items.length).fill("");
      style.itemImages[index] = src;
    }
    display(src);
    markPending();
    showMessage(message, src ? "「変更を反映」で写真を表示します。" : "「変更を反映」で元の素材に戻ります。");
  }
  display(cover ? style.image : style.itemImages?.[index]);
  clear.addEventListener("click", () => setPhoto(""));
  choose.addEventListener("click", () => input.click());
  input.addEventListener("change", async () => {
    const file = input.files[0];
    input.value = "";
    if (!file || busy) return;
    busy = true;
    updateControls();
    showMessage(message, "写真を準備しています…");
    try {
      setPhoto(cover ? await thumbnail(file) : await thumbnail(file, 32 * 1024, 760));
    } catch (error) {
      showMessage(message, error instanceof DOMException ? "この写真を読み込めません。別の写真を選んでください。" : error.message, true);
    } finally {
      busy = false;
      updateControls();
    }
  });
  container.append(controls);
}

function anotherChoice(options, selected) {
  const choices = Object.keys(options).filter(option => option !== selected);
  return choices[Math.floor(Math.random() * choices.length)];
}

function showJourneyScenes(journey, key) {
  const container = byId("journey-scenes");
  container.replaceChildren();
  byId("cover-select").replaceChildren();
  const allowImage = journey?.enabled && key === "hero" && currentSite.brief.photoPreference !== "no";
  byId("cover-upload").hidden = !allowImage;
  byId("cover-tools").replaceChildren();
  if (!journey?.enabled) return;
  if (allowImage) {
    const field = choiceField(byId("cover-select"), journey, "journey-", "cover", "表紙の素材", presetArt);
    photoControl(byId("cover-tools"), null, [field]);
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
  byId("motion-hint").textContent = !motion[section.value] ? "この部分の動きはオフです。" :
    matchMedia("(prefers-reduced-motion: reduce)").matches ? "端末の設定で動きを抑えています。" : "";
  byId("journey-scenes").hidden = !motion[section.value];
}

function variantCount(key) {
  return key === "hero" || key === "collection" ? 3 : 2;
}

function showSection() {
  placeExperience();
  const key = section.value;
  const { content, style } = edits;
  const journey = style.journey?.enabled;
  byId("site-name").hidden = key !== "header" && key !== "hero";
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
  if (key === "header" && journey) {
    const hint = document.createElement("p");
    hint.className = "feedback";
    hint.textContent = "メニューの名前を10文字以内で変更できます。空欄にすると元の表示に戻ります。";
    container.append(hint);
    const links = {story:["詳しい紹介","自動で表示"], aside:["補足","自動で表示"], collection:["一覧",content.collection],
      experience:["選んで体験","体験する"], faq:["質問","よくあるご質問"],
      contact:["ご案内",style.email ? "お問い合わせ" : content.contactTitle]};
    if (!content.experience || style.journey.instrument === "none") delete links.experience;
    style.menu ??= {};
    for (const [id,[name,original]] of Object.entries(links)) {
      textFields(container, style.menu, [[id, name, 10]], "menu-");
      const field = container.lastElementChild;
      field.required = false;
      field.placeholder = original;
    }
    return;
  }
  if (key === "experience") {
    const experience = content.experience;
    textFields(container, experience, [["title", "問いかけ", 20]], "experience-");
    experience.steps.forEach((step, index) => {
      const details = document.createElement("details");
      details.dataset.index = index;
      details.name = "experience-choice";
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
      details.name = "faq-choice";
      summary.textContent = "Q" + (index + 1) + "　" + entry.q;
      details.addEventListener("input", () => { summary.textContent = "Q" + (index + 1) + "　" + entry.q; });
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
  if (journey && allowArt) {
    const note = document.createElement("p");
    note.id = "item-photo-note";
    note.className = "feedback";
    note.textContent = "項目を開くと自分の写真に替えられます。JPEG・PNG・WebPを端末で縮小し、AIには送りません。";
    container.append(note);
  }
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
      style.itemImages?.splice(index, 1);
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
        photoControl(details, index, [scene, art]);
      }
    }
    textFields(details, item, itemFields, prefix);
    details.querySelector("#edit-" + prefix + "title").addEventListener("input", showTitle);
    container.append(details);
  });
  const add = editButton("＋ 項目を追加（" + items.length + " / 6）", "secondary", () => {
    items.push({ label:"ご紹介", title:"新しい項目", subtitle:"特徴", body:"ここに説明を入れます。", meta:"補足",
      art:"graphic", scene:journey ? "glyph" : items.at(-1).scene });
    style.itemImages?.push("");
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

function remember() {
  if (!ready) return;
  const project = active();
  if (project && currentSite) {
    project.section = section.value;
    project.pane = pane;
    project.formOpen = byId("new-site").open;
    project.revision = revision.value;
    project.scope = revisionScope.value;
    if (pending) {
      edits.name = byId("edit-name").value;
      for (const key of ["mainColor", "subColor"]) edits.style[key] = byId("edit-" + key).value;
      project.pending = edits;
    } else delete project.pending;
  }
  if (!persist()) {
    byId("session-note").hidden = false;
    byId("session-note").textContent = "一時保存ができません。画面を閉じる前にファイルに保存してください。";
  }
}

function rememberForm(event) {
  if (!ready) return;
  if (optionalFields.includes(event?.target)) cleared = null;
  showOptions();
  const state = currentSite && !currentSite.content ? active() : session;
  state.form = Object.fromEntries(fieldsIn(briefForm).map(field => [field.name, field.value]));
  state.optionsOpen = byId("visual-settings").open;
  remember();
}
for (const event of ["input","change"]) briefForm.addEventListener(event, rememberForm);
byId("new-site").addEventListener("toggle", remember);
byId("visual-settings").addEventListener("toggle", rememberForm);
revisionForm.addEventListener("input", remember);
revisionScope.addEventListener("change", remember);
window.addEventListener("beforeunload", event => {
  if (session.job || session.projects.some(needsSave)) {
    event.preventDefault();
    event.returnValue = true;
  }
});

async function restore(project, index = project.index, initial = false) {
  if (busy) return;
  const entry = project.versions[index];
  const isStep = !initial && active() === project && project.index !== index;
  busy = true;
  updateControls();
  try {
    const data = await studioRequest("/api/resume", { draftId:entry.draftId });
    const part = project.section;
    const anchor = part && !["header","hero"].includes(part) ? "#" + part : "";
    await displayDraft({ ...data, resume:{ project, index } }, data.brief, entry.choice || "auto", isStep, anchor);
    for (const status of [exampleStatus, generateStatus, revisionStatus]) showMessage(status, "");
    if (isStep) showMessage(editStatus, "履歴の変更を反映しました。");
    else {
      if (!session.job) showMessage(projectStatus, "このタブの作業を復元しました。追加のAPI利用はありません。");
      if (!initial) seeResult();
    }
    remember();
    return true;
  } catch (error) {
    if (initial && error.status !== 404) throw error;
    const note = byId("session-note");
    note.hidden = false;
    note.textContent = error.status === 404
      ? "前の制作室は終了しています。保存した編集データから再開できます。"
      : "履歴を開けませんでした。接続を確認して、もう一度お試しください。";
    if (initial) session.projects = [];
    return false;
  } finally {
    busy = false;
    updateControls();
  }
}
// Ask before starting a paid request. A recovered response must not depend on another confirmation.
function canStartProject() {
  const oldest = atRisk();
  if (!oldest) return true;
  const name = oldest.pending?.name.trim() || version(oldest).name;
  if (confirm("「" + name + "」には未保存の作業があります。\n続けると作業履歴の12件から外れます。\n\nこのまま続けますか？ キャンセルすると履歴を開きます。")) return true;
  showHistory(oldest);
  return false;
}

byId("recent").addEventListener("click", () => showHistory());
function showHistory(focus) {
  const list = byId("recent-list");
  list.replaceChildren();
  let target;
  for (const project of session.projects) {
    const button = editButton(project.pending?.name.trim() || version(project).name, "secondary", () => {
      byId("recents").close();
      restore(project);
    });
    const note = document.createElement("small");
    const time = new Date(project.time).toLocaleTimeString("ja-JP", {hour:"2-digit",minute:"2-digit"});
    const state = project.pending ? "・反映前の変更あり" : needsSave(project) ? "・未保存" :
      version(project).saved ? "・保存操作済み" : "";
    note.textContent = time + "　" + project.kind + state + (project.revision?.trim() ? "・修正依頼を入力中" : "") + (project === active() ? "・表示中" : "");
    button.prepend(note);
    if (project.lastUse) {
      const usage = document.createElement('small');
      usage.textContent = '直近のAI制作　' + project.lastUse;
      button.append(usage);
    }
    button.disabled = project === active();
    if (project === focus) {
      target = button;
      button.classList.add("at-risk");
      note.textContent = "先に開いて保存　" + note.textContent;
      list.prepend(button);
    } else list.append(button);
  }
  byId("recents").showModal();
  list.scrollTop = 0;
  target?.focus();
}

function showTints(mainColor, subColor) {
  for (const [key, value] of Object.entries({ mainColor, subColor })) {
    const hex = byId("edit-" + key);
    hex.value = hex.previousElementSibling.value = value;
  }
}

function showEditor(anchor = "", draft) {
  pending = Boolean(draft);
  edits = structuredClone(draft || snapshot());
  showPane(pane);
  byId("edit-name").value = edits.name;
  showNameMatches();
  byId("edit-name").setCustomValidity("");
  showTints(edits.style.mainColor, edits.style.subColor);
  const { variants, journey } = edits.style;
  byId("journey-format").hidden = !journey?.enabled;
  if (!journey?.enabled) byId("design-type").open = true;
  byId("shuffle-layout").textContent = journey?.enabled ? "別の見せ方を試す" : "別の組み合わせを試す";
  const settings = byId("journey-settings");
  settings.replaceChildren();
  byId("journey-design").hidden = !journey?.enabled;
  const pairs = byId("color-pairs");
  pairs.hidden = !journey?.enabled;
  if (journey?.enabled) {
    const formats = byId("formats");
    if (!formats.childElementCount) {
      const hints = { immersive:"場面を巡る", folio:"絵と文章を読む", poster:"見出しが主役",
        cinema:"幕が開く", program:"目次から選ぶ", stack:"色紙を重ねる" };
      for (const [id, name] of Object.entries(journeyOptions.format)) {
        const button = editButton(name, "secondary", () => {
          if (id !== edits.style.journey.format) saveEdits(style => { style.journey.format = id; }, "hero");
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
    if (!pairs.childElementCount) {
      for (const [id, [mainColor, subColor]] of Object.entries(journeyColors)) {
        const button = editButton(journeyOptions.palette[id], "secondary", () => {
          if (button.getAttribute("aria-pressed") === "true") return;
          saveEdits(style => {
            style.journey.palette = id;
            Object.assign(style, {mainColor, subColor});
          });
        });
        button.dataset.palette = id;
        button.style.setProperty("--main", mainColor);
        button.style.setProperty("--sub", subColor);
        pairs.append(button);
      }
    }
    for (const button of pairs.children) {
      const [a, b] = journeyColors[button.dataset.palette];
      button.setAttribute("aria-pressed", String((a+b).toLowerCase() === (edits.style.mainColor+edits.style.subColor).toLowerCase()));
    }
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
      item.open = (item.dataset.part && pane === "motion" && anchor === "#" + item.dataset.part) ||
        (section.value === "collection" && anchor === "#item-" + item.dataset.index);
    }
  }
}

// Browser validation cannot focus a field in another pane or a closed item.
function validEdits() {
  for (const field of editor.querySelectorAll("input,textarea")) {
    field.setCustomValidity("");
    if (field.required && !field.value.trim()) field.setCustomValidity("空白以外の文字を入力してください。");
    if (field.type === "email" && field.value &&
        !/^[a-z0-9_+.-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(field.value)) {
      field.setCustomValidity("メールアドレスを hello@example.jp のように入力してください。");
    }
    if (field.validity.patternMismatch && field.closest(".tint")) field.setCustomValidity("左の色見本から選ぶか、# と6桁のカラーコードを入力してください。");
    if (field.validity.valid) continue;
    byId("new-site").open = false;
    showPane(field.closest("[id$='-pane']").id.split("-")[0]);
    const details = field.closest("details");
    if (details) details.open = true;
    field.focus();
    field.scrollIntoView({block:"center"});
    field.reportValidity();
    showMessage(editStatus, field.validationMessage, true);
    return false;
  }
  return true;
}
editor.noValidate = true;
section.addEventListener("change", () => {
  if (!validEdits()) {
    section.value = byId("content-fields").dataset.section;
    return;
  }
  showSection();
  pointPreview(sectionHash() || "#hero");
  remember();
});
byId("content-fields").addEventListener("toggle", event => {
  const item = event.target;
  if (!item.open || !item.isConnected || busy) return;
  if (section.value === "collection" && item.dataset.index < currentSite.content.items.length) {
    pointPreview("#item-" + item.dataset.index);
  } else syncPreviewChoice();
}, true);

function showCount(field) {
  if (!field.matches("input[maxlength],textarea[maxlength]") || field.maxLength < 8) return;
  const label = field.labels[0];
  label.dataset.count = field.value.length + " / " + field.maxLength;
  label.toggleAttribute("data-limit", field.value.length === field.maxLength);
}
// A newly sticky Apply bar can cover the last field or its rename option.
function keepFieldVisible(field) {
  if (!pending || !field.closest("#preset-editor") || !field.matches("input,textarea,select,summary")) return;
  requestAnimationFrame(() => {
    if (document.activeElement !== field) return;
    const box = (field.closest("#site-name") || field).getBoundingClientRect();
    const bar = editor.querySelector(".edit-actions").getBoundingClientRect().top;
    const view = window.visualViewport;
    const edge = Math.min(bar, view ? view.offsetTop + view.height : innerHeight);
    const shift = Math.min(box.bottom + 16 - edge, box.top - (view?.offsetTop || 0) - 38);
    if (shift > 0) window.scrollBy({ top: Math.ceil(shift), behavior:"instant" });
  });
}
editor.addEventListener("focusin", event => {
  showCount(event.target);
  keepFieldVisible(event.target);
});
window.visualViewport?.addEventListener("resize", () => keepFieldVisible(document.activeElement));
editor.addEventListener("input", event => {
  const field = event.target;
  if (field === section || field === effect || field === motif || field.type === "checkbox" || field.type === "file") return;
  field.setCustomValidity("");
  showCount(field);
  if (field.type === "color") field.nextElementSibling.value = field.value.toUpperCase();
  if (field.closest(".tint") && field.type !== "color" && field.validity.valid) field.previousElementSibling.value = field.value;
  if (field.closest(".tint")) byId("color-pairs").querySelector('[aria-pressed="true"]')?.setAttribute("aria-pressed","false");
  markPending();
});

let undone;
function markPending() {
  pending = true;
  undone = null;
  remember();
  showNameMatches();
  showMessage(editStatus, "「変更を反映」でプレビューを更新できます。");
  updateControls();
  keepFieldVisible(document.activeElement);
}

async function renderEdits(body) {
  const render = () => studioRequest("/api/presets", { ...body, fitPhotos:true });
  // Imported projects are validated by the server before decoding any photos.
  const { style } = body.project || body;
  let resized = !body.project && await fitPhotos(style);
  let data = await render();
  if (data.excess) {
    if (!style.image && !style.itemImages?.some(Boolean)) throw new Error("素材が収まりません。表紙か一覧の素材を変えてください。");
    resized = await fitPhotos(style, data.excess);
    data = await render();
    if (data.excess) throw new Error("写真の枚数を減らすか、表紙の素材を変えてください。");
  }
  return {data, resized};
}

async function saveEdits(change, jump = "") {
  if (busy || !currentSite?.content) return false;
  if (!validEdits()) {
    showMotion();
    return false;
  }
  const next = structuredClone(edits);
  if (renameCopy.checked) {
    for (const { key, text } of nameMatches(next)) next.content[key] = text;
  }
  delete next.renameCopy;
  if (change) change(next.style);
  const openItem = byId("content-fields").querySelector("details[open]");
  const keepOpen = !jump && openItem?.name !== "lineup"
    ? [...byId("content-fields").querySelectorAll("details")].indexOf(openItem) : -1;
  busy = true;
  updateControls();
  try {
    const { data, resized } = await renderEdits({ draftId:currentSite.draftId, ...next });
    if (jump) section.value = jump;
    const anchor = section.value === "experience"
      ? data.content.experience && data.style.journey.instrument !== "none" ? "#experience" : "#contact"
      : jump === "hero" ? "" : keepOpen >= 0 ? "#faq" : sectionHash();
    await displayDraft(data, data.brief, "auto", true, anchor);
    if (keepOpen >= 0) byId("content-fields").querySelectorAll("details")[keepOpen].open = true;
    remember();
    showMessage(editStatus, resized ? "写真を縮小してプレビューに反映しました。" : "プレビューに反映しました。");
    if (mobile.matches) seeResult();
    return true;
  } catch (error) {
    showMotion();
    showMessage(editStatus, error instanceof TypeError ? "制作室に接続できません。入力は残っています。" : error.message, true);
    return false;
  } finally {
    busy = false;
    updateControls();
  }
}

editor.addEventListener("submit", event => {
  event.preventDefault();
  if (pending) saveEdits();
});
byId("undo-edit").addEventListener("click", () => {
  if (!pending) return restore(active(), active().index - 1);
  undone = { draftId:currentSite.draftId, changes:edits };
  showEditor();
  remember();
  showMessage(editStatus, "未反映の変更を取り消しました。");
  updateControls();
});
byId("redo-edit").addEventListener("click", () => {
  if (!undone) return restore(active(), active().index + 1);
  showEditor("", undone.changes);
  markPending();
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
    }, "hero");
  });
}
for (const button of document.querySelectorAll("[data-instrument]")) {
  button.addEventListener("click", async () => {
    const kind = button.dataset.instrument;
    if (!pending && kind === edits.style.journey.instrument) {
      section.value = "experience";
      section.dispatchEvent(new Event("change"));
    } else {
      if (!await saveEdits(style => { style.journey.instrument = kind; }, "experience")) return;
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

changes.addEventListener("click", async () => {
  const project = active();
  if (busy || !project?.index || pending) return;
  busy = true;
  setPicking(false);
  updateControls();
  try {
    const draftId = project.versions[project.index - 1].draftId;
    const prior = await studioRequest("/api/resume", { draftId });
    describeChanges(comparison, prior, currentSite, fields, itemFields, journeyOptions, presetArt, journeyScenes);
    comparePreviews(comparison, frame, [previewURL(prior.html, true), previewURL(currentSite.html, true)], version().anchor);
  } catch {
    showMessage(projectStatus, "直前の版を開けませんでした。接続を確認してください。", true);
  } finally {
    busy = false;
    updateControls();
  }
});
byId("keep-revision").addEventListener("click", () => comparison.close());
byId("before-revision").addEventListener("click", () => {
  comparison.close();
  byId("undo-edit").click();
  previewTitle.focus({preventScroll:true});
});

async function generate(isRevision) {
  if (busy || session.job || !connected || pending || !remaining || !liveEnabled || (isRevision && !currentSite)) return;
  const presetRevision = isRevision && currentSite.content;
  const journeyRevision = Boolean(presetRevision && currentSite.style.journey?.enabled);
  if (!presetRevision && !briefForm.reportValidity()) return;
  const brief = presetRevision ? { ...currentSite.brief } : readBrief(isRevision);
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
    const [preset, format, instrument] = design.value.split("/");
    body.preset = preset.split("-")[1] || "auto";
    if (format) body.structure = { format, instrument };
  }
  if (!presetRevision && !canStartProject()) return;
  session.job = { requestId: crypto.randomUUID(), started: Date.now(), isRevision,
    name: brief.name, preset: body.preset, scope: body.scope, before: lastLedger };
  remember();
  await receiveDraft(body);
}

// A lost response is recoverable while the authenticated server is running.
// Only the user's original submit can POST to /generate, even after a reload.
async function resumeGeneration(requestId) {
  for (;;) {
    const reply = await studioRequest("/api/resume", { requestId });
    if (!reply.pending) return reply;
    await new Promise(resolve => setTimeout(resolve, 1200));
  }
}

async function receiveDraft(body) {
  const { requestId, isRevision, started, name, preset, scope, before } = session.job;
  const status = isRevision ? revisionStatus : generateStatus;
  if (isRevision && currentSite?.content) byId("new-site").open = false;
  busy = true;
  setPicking(false);
  showMessage(projectStatus, "");
  updateControls();
  const previousTitle = previewTitle.textContent;
  previewTitle.textContent = isRevision ? "AIで修正中" : "サイトを制作中";
  const waitMessage = isRevision ? "修正を反映しています" : "初稿を制作しています";
  byId("stage").setAttribute("aria-busy", "true");
  canvas.inert = true;
  byId("wait-name").textContent = name;
  byId("wait-label").textContent = waitMessage;
  byId("wait-tip").textContent = !body ? "送信済みの結果を確認中です。追加のAPI利用はありません。" : preset
    ? "完成後は文章・色・動きも無料で編集できます。"
    : "完成したら、PCとスマホの表示を見比べられます。";
  const tick = () => { byId("elapsed").textContent = Math.floor((Date.now() - started) / 1000) + "秒"; };
  tick();
  const timer = setInterval(tick, 1000);
  byId("production-wait").hidden = false;
  showMessage(isRevision ? generateStatus : revisionStatus, "");
  status.classList.add("working");
  showMessage(status, waitMessage);
  seeResult();
  try {
    let data;
    if (body) {
      try {
        data = await studioRequest("/api/generate", body, requestId);
      } catch (error) {
        if (error.status && error.status !== 409) throw error;
        byId("wait-tip").textContent = "通信が途切れました。追加で生成せず、送信済みの結果を確認しています。";
      }
    }
    data ??= await resumeGeneration(requestId);
    lastLedger = before;
    const estimate = estimateDraft(data.ledger, data.callCount);
    if (data.ledger) showLedger(data.ledger);
    if (typeof data.html !== "string" || !data.html) throw new Error("HTMLを受信できませんでした。");
    const brief = data.brief || body.brief;
    const choice = isRevision && brief.photoPreference !== "no" ? currentSite.choice : "auto";
    const unchanged = isRevision && currentSite?.modelHtml === data.html;
    if (unchanged) {
      previewTitle.textContent = previousTitle;
    } else if (isRevision && preset) {
      const part = scope?.replace("-art","") || "hero";
      section.value = part === "aside" ? "story" : part;
      await displayDraft(data, brief, choice, true, "#" + part);
      revision.value = "";
      showMessage(editStatus, "AIの修正を反映しました。「元に戻す」で修正前に戻せます。");
    } else {
      await displayDraft(data, brief, choice);
    }
    delete session.job;
    showMessage(exampleStatus, "");
    const result = unchanged ? "AIの返答に変更がありませんでした。前の版と指示を残しています。"
      : isRevision ? "修正しました。" : "サイトができました。";
    const layout = data.layout;
    const inspection = !layout?.checked ? "ブラウザ確認は未実施です。" : layout.issues.length
      ? layout.issues.join("。") + "。" : "PC・タブレット・スマホ幅の画像・リンク・横幅を確認しました。";
    const steps = (data.stages || []).map(step => ({ research: "実例調査", "design-plan": "設計書作成", "visual-critique": "実画面の講評" })[step]);
    const prepared = steps.length ? steps.join("・") + "を完了。" : "";
    const proofread = data.copyWarnings?.length ? "絵と説明をご確認ください。" + data.copyWarnings.join("。") + "。"
      : data.correctionUsage ? "本文を自動校正しました。" : "";
    const tokens = data.usage.totalTokens + (data.preparationTokens || 0) + (data.reviewTokens || 0) + (data.correctionUsage?.totalTokens || 0);
    const calls = Number.isInteger(data.callCount) ? "API " + data.callCount + "回・" : "";
    const receipt = calls + number.format(tokens) + " トークン" + estimate;
    active().lastUse = receipt;
    remember();
    showMessage(status, result + "　今回 " + receipt + "\n"
      + proofread + (data.review || "") + prepared + inspection);
  } catch (error) {
    previewTitle.textContent = previousTitle;
    const reason = error instanceof SyntaxError || error instanceof TypeError
      ? "結果を受け取れませんでした。" : error.message;
    const kept = currentSite ? "現在の版はそのままです。" : "入力内容は残っています。";
    let usage = "";
    if (error.status) {
      delete session.job;
      remember();
      try {
        await refreshLedger();
        usage = "API累計 " + byId("calls").textContent + " 回。"
          + (remaining ? "再送すると別の利用になります。" : "上限に達しました。");
      } catch {
        usage = "利用状況を取得できません。";
        disconnected();
      }
    } else disconnected();
    showMessage(status, usage ? reason + " " + kept + "\n" + usage : "", true);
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

for (const field of [purpose, byId("name"), revision]) {
  field.addEventListener("input", () => {
    field.setCustomValidity(field.value && !field.value.trim() ? "空白以外の文字を入力してください。" : "");
  });
}
briefForm.addEventListener("keydown", event => {
  if (event.key === "Enter" && event.target.matches("input") && !event.isComposing) event.preventDefault();
});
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
  return link.download;
}
byId("download").addEventListener("click", async () => {
  if (!currentSite || busy || (pending && !await saveEdits())) return;
  const file = downloadFile(currentSite.html, "text/html;charset=utf-8", ".html");
  showMessage(projectStatus, file + " をダウンロードします。" +
    (currentSite.content ? " 続きから編集するには「編集用に保存」も選んでください。" : ""));
  if (!currentSite.content) {
    version().saved = true;
    remember();
  }
});

const projectFile = byId("project-file");
const projectStatus = byId("project-status");
byId("save-project").addEventListener("click", async () => {
  if (!currentSite?.content || busy || (pending && !await saveEdits())) return;
  const { content, style, brief } = currentSite;
  const { name, purpose, genre, photoPreference } = brief;
  const project = { version: 1, brief: { name, purpose, genre, photoPreference }, content, style };
  const file = downloadFile(JSON.stringify(project), "application/json", ".studio.json");
  version().saved = true;
  remember();
  showMessage(projectStatus, file + " をダウンロードします。次回は「編集データを開く」でこのファイルを選んでください。");
});
byId("open-project").addEventListener("click", () => projectFile.click());
projectFile.addEventListener("change", async () => {
  const file = projectFile.files[0];
  projectFile.value = "";
  if (!file || busy) return;
  busy = true;
  updateControls();
  try {
    if (/\.html?$/i.test(file.name)) throw new Error("HTMLはサイトを見るためのファイルです。続きから編集するには「編集用に保存」で作った .studio.json を選んでください。");
    if (file.size > limits.maxHtmlBytes) throw new Error("ファイルが大きすぎます。" + (limits.maxHtmlBytes / 1024) + " KB以下の .studio.json を選んでください。");
    const project = JSON.parse(await file.text());
    if (project?.version !== 1) throw new Error("この制作室で開ける形式は「編集用に保存」で作った .studio.json です。");
    const { data, resized } = await renderEdits({ project });
    if (!canStartProject()) return;
    await displayDraft({ ...data, kind:"ファイル" }, data.brief, "auto");
    remember();
    seeResult();
    for (const el of [exampleStatus, generateStatus, revisionStatus]) showMessage(el, "");
    showMessage(projectStatus, "「" + data.brief.name + "」を開きました。" +
      (resized ? "写真を縮小しました。元ファイルはそのままです。" : "") + "APIは使っていません。");
  } catch (error) {
    if (error instanceof TypeError) disconnected();
    const reason = error instanceof TypeError ? "制作室との接続を確認してから、同じファイルを選び直してください。"
      : error instanceof SyntaxError || error instanceof DOMException ? "ファイルの中身を読み取れません。「編集用に保存」で作った .studio.json を選んでください。"
      : error.message;
    showMessage(projectStatus, "開けませんでした。" + reason, true);
    projectStatus.scrollIntoView({block:"nearest"});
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

async function studioRequest(url, body, requestId) {
  const response = await fetch(url, body === undefined ? { cache: "no-store" } : {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(requestId && { "X-Studio-Request": requestId }) },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error || "制作室から情報を取得できませんでした。"), { status:response.status });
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
      version().offerId = currentSite.offerId = result.offer.id;
      remember();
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
  if (busy || !exampleList.value || !canStartProject()) return;
  busy = true;
  updateControls();
  showMessage(exampleStatus, "作例を読み込んでいます…");
  try {
    const data = await studioRequest("/api/examples", { id: exampleList.value });
    await displayDraft({ ...data, kind:"作例" }, data.brief, data.choice);
    remember();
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
  connected = true;
  byId("connection").hidden = true;
  picker = status.picker;
  pickerHash = status.pickerHash;
  limits = status.limits;
  liveEnabled = status.liveEnabled;
  byId("mode-label").textContent = liveEnabled ? "AI制作" : "無料体験";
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
  byId("limits").hidden = !liveEnabled;
  if (design.options.length === 1) {
    if (hasPresets) {
      design.options[0].text = "おまかせ（おすすめ）";
      design.add(new Option("動く物語　章ごとに変化", "preset-d"));
      design.add(new Option("動く挿絵　読み物向き", "preset-c"));
      design.add(new Option("見開き　一覧から選ぶ", "preset-a"));
      design.add(new Option("自動スライド　写真で紹介", "preset-b"));
      design.add(new Option("従来の自由設計", "legacy"));
      for (const [id, name] of Object.entries(status.motifs || {})) motif.add(new Option(name, id));
      const featured = ["reef", "live-program", "lemon-stack", "press-folio", "branch", "camp-dial",
        "pottery-fold", "records-reel", "atelier", "moon-books"];
      const rank = id => featured.includes(id) ? featured.indexOf(id) : featured.length;
      for (const { id, name, brief } of [...status.presets].sort((a, b) => rank(a.id) - rank(b.id))) {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.sample = id;
        const genreLabel = document.createElement("span");
        genreLabel.textContent = ({ rain: "喫茶店", music: "音楽", flower: "華道", build: "建築",
          stars: "天体観測", ocean: "雑貨", film: "映画祭", food: "飲食店", salon: "美容室",
          reef: "水族館・お手本", tea: "茶寮", "ocean-luna": "水族館・Luna",
          "live-program":"音楽・プログラム", "lemon-stack":"洋菓子・重ね紙", "press-folio":"活版印刷・雑誌風",
          "pottery-fold": "陶芸・ひらく", "camp-dial": "キャンプ・回す", "records-reel": "レコード・送る",
          atelier: "美容室・没入型", "moon-books": "書店・雑誌風", branch: "華道・ポスター風",
          "sail-immersive":"ヨット・没入型", "sail-folio":"ヨット・雑誌風", "sail-poster":"ヨット・ポスター風",
          "roast-folio":"珈琲・雑誌風", "roast-poster":"珈琲・ポスター風", "roast-immersive":"珈琲・没入型",
          ikebana:"華道・Luna", vinyl:"レコード・Luna", planet:"プラネタリウム・Luna",
          books:"古書店・Luna", bread:"パン屋・Luna", inn:"温泉旅館", rhythm:"ダンス", umbrella:"雨傘", balloon:"気球" })[id] || brief?.purpose || "作例";
        button.append(genreLabel, name);
        const extra = Object.keys(aliases).filter(key => genreLabel.textContent.includes(key)).map(key => aliases[key]);
        button.dataset.search = normalize([name, genreLabel.textContent, brief?.purpose, ...extra].join(" "));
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
}

function disconnected() {
  connected = false;
  const box = byId("connection");
  box.hidden = false;
  box.querySelector("span").textContent = session.job
    ? "通信が途切れました。再送せず「接続を確認」を押してください。確認に追加料金はかかりません。"
    : "制作室に接続できませんでした。入力を残したまま再接続できます。";
  updateControls();
}
async function start() {
  byId("reconnect").disabled = true;
  try {
    await refreshLedger();
    if (!ready) {
      ready = true;
      if (session.form) {
        showBrief(session.form);
        byId("visual-settings").open = Boolean(session.optionsOpen);
      }
      if (active()) await restore(active(), active().index, true);
      if (hasPresets && !currentSite && !session.job) await openSample(samples.firstElementChild.dataset.sample, true);
    }
    if (session.job) await receiveDraft();
  } catch {
    if (!currentSite) ready = false;
    disconnected();
  } finally {
    byId("reconnect").disabled = false;
    if (!connected) byId("connection").scrollIntoView({ block:"center" });
    updateControls();
  }
}
byId("reconnect").addEventListener("click", start);
start();
