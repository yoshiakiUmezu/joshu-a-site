import { composeArtwork } from './artwork.js';

const byId = (id) => document.getElementById(id);
const briefForm = byId("brief-form");
const revisionForm = byId("revision-form");
const canvas = byId("canvas");
const viewport = byId("viewport");
const frame = byId("preview");
const revision = byId("revision");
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
  byId("live-mode").textContent = hasPresets && !id && design.value !== "legacy"
    ? (journey ? "ジャンルと名前から表紙や紹介に合う動きを設計します。" : "") +
      "新規生成・AI修正は各1回、APIを使用します。生成後の手動編集は無料です。"
    : "従来の自由設計は新規生成に最大5回、AI修正に1回、APIを使用します。";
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
  const sameGenre = prior && genre.value === (prior.genre || "other");
  if (genre.value !== "other") {
    brief.purpose = sameGenre && prior.purpose ? prior.purpose : genre.selectedOptions[0].textContent;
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
  for (const button of document.querySelectorAll("[data-sample]")) button.disabled = busy || pending;
  byId("apply-content").disabled = !pending;
  byId("undo-edit").disabled = !undo.length && !pending;
  byId("revise").disabled = busy || pending || !remaining || !liveEnabled || !currentSite;
  revision.disabled = busy || !remaining || !liveEnabled || !currentSite;
  byId("edit-draft").hidden = !currentSite || !liveEnabled || !remaining;
  byId("edit-draft").disabled = busy;
  exampleList.disabled = busy;
  byId("load-example").disabled = busy || pending || !exampleList.value;
  byId("download").disabled = busy || pending || !currentSite;
  artwork.disabled = busy || !currentSite || Boolean(currentSite.content);
  byId("create-offer").disabled = busy || pending || !currentSite?.draftId || Boolean(currentSite.offerId);
  byId("create-offer").textContent = currentSite?.offerId ? "この版は作成済み" : "この版の確認画面を作成";
  byId("refresh-offers").disabled = busy;
  offerList.disabled = busy || !offers.length;
  byId("release-offer").disabled = busy;
}

function showLedger(ledger) {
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
    const action = currentSite.style.journey?.enabled
      ? "の文章や動きを修正します。例「表紙の動きをゆったりさせて」"
      : "の現在のデザインを保ち、AIが文章を修正します。";
    byId("revision-target").textContent = "「" + savedName + "」" + action + " APIを1回使用します。";
    byId("revise").textContent = byId("revision-title").textContent;
    return;
  }
  const nextName = byId("name").value.trim();
  const rename = nextName && nextName !== savedName;
  byId("revision-target").textContent = rename
    ? "「" + savedName + "」を「" + nextName + "」に改名し、上の入力内容と追加指示を反映します。"
    : "「" + savedName + "」に、上の入力内容と追加指示を反映します。";
  byId("revise").textContent = rename ? "改名して修正を反映" : "修正を反映";
}
byId("name").addEventListener("input", showRevisionTarget);

async function displayArtwork(choice, site = currentSite, anchor = "") {
  const html = await composeArtwork(site.modelHtml, choice);
  if (new Blob([html]).size > limits.maxHtmlBytes) throw new Error("表紙を含むHTMLが保存サイズの上限を超えます。");
  // Give the opaque sandbox its own document URL so #links scroll inside it.
  frame.setAttribute("sandbox", site.content ? "allow-scripts" : "");
  frame.src = "data:text/html;charset=utf-8," + encodeURIComponent(html) + anchor;
  currentSite = { ...site, html, choice, offerId: null };
  showMessage(offerFeedback, "");
  offerList.value = "";
  showSelectedOffer();
  artwork.value = choice;
}

async function displayDraft(data, brief, choice, editing = false) {
  const { content, style } = data;
  const site = { brief, modelHtml: data.html, draftId: data.draftId, content, style };
  const anchor = editing ? sectionHash() : "";
  showMessage(artStatus, "");
  try {
    await displayArtwork(choice, site, anchor);
  } catch (error) {
    if (choice === "auto") throw error;
    await displayArtwork("auto", site);
    showMessage(artStatus, "選んだ表紙を読み込めなかったため、AIの構成で表示しました。", true);
  }
  canvas.hidden = false;
  byId("empty").hidden = true;
  editor.hidden = !content;
  const revise = style?.journey?.enabled ? "AIで文章や動きを修正" : "AIで文章を修正";
  byId("edit-draft").textContent = content ? revise : "この初稿を編集";
  byId("revision-title").textContent = content ? revise : "デザインの修正";
  artwork.closest("label").hidden = Boolean(content);
  document.querySelector(".workspace").classList.toggle("editing", Boolean(content));
  byId("brief-title").textContent = content ? "デザインを編集" : liveEnabled ? "どんなサイトを作りますか？" : "作例を試す";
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
    for (const button of document.querySelectorAll("[data-sample]")) button.setAttribute("aria-pressed", String(button.dataset.sample === data.sample));
  }
  if (content) showEditor();
  fitPreview();
  byId("generate").textContent = "新しいサイトを生成";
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

byId("edit-draft").addEventListener("click", () => revision.focus());
byId("see-editor").addEventListener("click", () => byId("brief-title").scrollIntoView());
byId("see-preview").addEventListener("click", () => document.querySelector(".preview-panel").scrollIntoView());

async function openSample(id) {
  if (busy || pending) return;
  busy = true;
  updateControls();
  showMessage(sampleStatus, "作例を開いています…");
  try {
    const sample = await studioRequest("/api/presets", { id });
    await displayDraft({ ...sample, sample: id }, sample.brief, "auto");
    for (const el of [exampleStatus, byId("generate-status"), byId("revision-status")]) showMessage(el, "");
  } catch (error) {
    showMessage(sampleStatus, error.message || "作例を開けませんでした。", true);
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
  if (section.value === "collection") {
    const item = document.querySelector("#content-fields details[open]");
    if (item) return "#item-" + item.dataset.index;
  }
  return ["header", "hero"].includes(section.value) ? "" : "#" + section.value;
}

function textFields(container, target, specs, prefix = "") {
  for (const [key, title, max] of specs) {
    const label = document.createElement("label");
    const multiline = max > 120 || (edits.style.journey?.enabled && ["storyTitle", "asideTitle"].includes(key));
    const field = document.createElement(multiline ? "textarea" : "input");
    field.id = "edit-" + prefix + key;
    label.htmlFor = field.id;
    label.textContent = title;
    field.maxLength = max;
    field.value = target[key];
    field.required = true;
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

function showJourneyScenes(journey, key) {
  const container = byId("journey-scenes");
  container.replaceChildren();
  if (!journey?.enabled) return;
  if (key === "hero" && currentSite.brief.photoPreference !== "no") {
    choiceField(container, journey, "journey-", "cover", "表紙の素材", presetArt);
  }
  const parts = key === "hero" ? ["hero"] : key === "story" ? ["story", "aside"] : [];
  for (const part of parts) {
    const scene = journey[part];
    const details = document.createElement("details");
    details.className = "journey";
    const summary = document.createElement("summary");
    summary.textContent = ({ hero: "表紙", story: "本文", aside: "補足" })[part] + "の演出";
    details.append(summary);
    const prefix = "journey-" + part + "-";
    for (const [field, label] of Object.entries({
      subject: "動かすもの", path: "動き方", touch: "触れたとき", pace: "速さ", density: "密度",
    })) choiceField(details, scene, prefix, field, label);
    textFields(details, scene, [["action", "操作ボタンの名前", 24], ["caption", "短い英字見出し", 45]], prefix);
    container.append(details);
  }
}

function showMotion() {
  const { motion, effects, variants, journey } = edits.style;
  byId("motif-row").hidden = journey?.enabled || section.value !== "hero" || variants.hero !== 2;
  effect.parentElement.hidden = Boolean(journey?.enabled);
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
  textFields(container, content, fields[key]);
  if (key === "contact" && journey) {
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
  const allowArt = currentSite.brief.photoPreference !== "no";
  const choices = journey ? { ...journeyScenes } : scenes;
  if (journey && !allowArt) delete choices.photo;
  content.items.forEach((item, index) => {
    const details = document.createElement("details");
    details.dataset.index = index;
    details.name = "lineup";
    const summary = document.createElement("summary");
    summary.textContent = (index + 1) + "　" + item.title;
    details.append(summary);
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
    container.append(details);
  });
}

function snapshot() {
  const { brief, content, style } = currentSite;
  return { name: brief.name, content, style };
}

function showTints(mainColor, subColor) {
  for (const [key, value] of Object.entries({ mainColor, subColor })) {
    const hex = byId("edit-" + key);
    hex.value = hex.previousElementSibling.value = value;
  }
}

function showEditor() {
  pending = false;
  edits = structuredClone(snapshot());
  byId("edit-name").value = edits.name;
  showTints(edits.style.mainColor, edits.style.subColor);
  const { variants, journey } = edits.style;
  const settings = byId("journey-settings");
  settings.replaceChildren();
  byId("journey-design").hidden = !journey?.enabled;
  if (journey?.enabled) {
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
  if (journey?.enabled) section.insertBefore(story, collection);
  else section.insertBefore(collection, story);
  story.text = (journey?.enabled ? "03" : "04") + "　詳しい紹介";
  collection.text = (journey?.enabled ? "04" : "03") + "　ラインナップ";
  section.querySelector('[value="contact"]').text = journey?.enabled ? "05　お問い合わせ・よくある質問" : "05　お問い合わせ";
  for (const button of document.querySelectorAll("[data-layout]")) {
    const layout = Number(button.dataset.layout);
    const active = journey?.enabled ? layout === 3
      : layout === 2 ? variants.hero === 2 && variants.collection === 2
      : Object.values(variants).every(value => value === layout);
    button.setAttribute("aria-pressed", String(active));
  }
  showSection();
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
  if (field === section || field === effect || field === motif || field.type === "checkbox") return;
  if (field.type === "color") field.nextElementSibling.value = field.value.toUpperCase();
  if (field.closest(".tint") && field.type !== "color" && field.validity.valid) field.previousElementSibling.value = field.value;
  if (field.closest(".tint") && edits.style.journey?.enabled) byId("edit-journey-palette").value = "";
  pending = true;
  showMessage(editStatus, "変更を反映すると保存できます。");
  updateControls();
});

async function saveEdits(change, restore = false, whole = false) {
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
    if (whole) section.value = "hero";
    await displayDraft(data, data.brief, "auto", true);
    if (restore) undo.pop();
    else {
      undo.push(previous);
      if (undo.length > 20) undo.shift();
    }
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
    }, false, true);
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
  if (!presetRevision && !briefForm.reportValidity()) return;
  const status = byId(isRevision ? "revision-status" : "generate-status");
  const brief = presetRevision ? { ...currentSite.brief, mood: mood.value } : readBrief(isRevision);
  const body = { brief };
  if (isRevision) {
    if (presetRevision) {
      body.preset = currentSite.style.journey?.enabled ? "d" : "auto";
      body.draftId = currentSite.draftId;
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
  const waitMessage = isRevision ? "修正を反映しています…" : "初稿を制作しています…";
  byId("stage").setAttribute("aria-busy", "true");
  byId("wait-label").textContent = waitMessage;
  byId("production-wait").hidden = false;
  status.classList.add("working");
  showMessage(status, waitMessage);
  try {
    const response = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    if (data.ledger) showLedger(data.ledger);
    if (!response.ok) throw new Error(data.error || "生成に失敗しました。");
    if (typeof data.html !== "string" || !data.html) throw new Error("HTMLを受信できませんでした。");
    const choice = isRevision && brief.photoPreference !== "no" ? currentSite.choice : "auto";
    await displayDraft(data, data.brief || brief, choice);
    showMessage(exampleStatus, "");
    if (!isRevision) showMessage(byId("revision-status"), "");
    const result = isRevision ? "修正しました。" : "生成しました。";
    const layout = data.layout;
    const inspection = !layout?.checked ? "ブラウザ確認は未実施です。" : layout.issues.length
      ? layout.issues.join("。") + "。" : "PC・タブレット・スマホ幅の画像・リンク・横幅を確認しました。";
    const steps = (data.stages || []).map(step => ({ research: "実例調査", "design-plan": "設計書作成", "visual-critique": "実画面の講評" })[step]);
    const prepared = steps.length ? steps.join("・") + "を完了。" : "";
    showMessage(status, result + prepared + " 今回の使用量 " + number.format(data.usage.totalTokens + (data.preparationTokens || 0) + (data.reviewTokens || 0)) + " トークン（記録済み）。" + inspection + (data.review || ""));
  } catch (error) {
    showMessage(status, error instanceof SyntaxError || error instanceof TypeError
      ? "サーバーから結果を取得できませんでした。利用記録を確認してください。"
      : error.message, true);
    try {
      await refreshLedger();
    } catch {
      remaining = false;
      showMessage(byId("limits"), "最新の利用状況を取得できませんでした。接続を確認して再読み込みしてください。", true);
    }
  } finally {
    byId("production-wait").hidden = true;
    byId("stage").setAttribute("aria-busy", "false");
    status.classList.remove("working");
    busy = false;
    updateControls();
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

byId("download").addEventListener("click", () => {
  if (!currentSite) return;
  const url = URL.createObjectURL(new Blob([currentSite.html], { type: "text/html;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = (currentSite.brief.name.replace(/[^\p{L}\p{N}_-]+/gu, "-").slice(0, 60) || "site") + ".html";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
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
    showMessage(byId("generate-status"), "");
    showMessage(byId("revision-status"), "");
    showMessage(exampleStatus, "「" + data.brief.name + "」を開きました。");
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
  byId("new-site").hidden = !liveEnabled;
  document.querySelector(".revision-panel").hidden = !liveEnabled;
  if (!liveEnabled) {
    byId("intro").textContent = hasPresets ? "作例を選んで、動きや文章を自分好みに。APIは使用しません。" : "作例のプレビューと納品を試せます。";
    document.querySelector(".meter").hidden = true;
  }
  if (design.options.length === 1) {
    if (hasPresets) {
      design.options[0].text = "おまかせ（D 動く物語）";
      design.add(new Option("A　見開き", "preset-a"));
      design.add(new Option("B　ポスター", "preset-b"));
      design.add(new Option("C　動く情景", "preset-c"));
      design.add(new Option("D　動く物語", "preset-d"));
      design.add(new Option("従来の自由設計", "legacy"));
      for (const [id, name] of Object.entries(status.motifs || {})) motif.add(new Option(name, id));
      for (const { id, name } of status.presets) {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.sample = id;
        const genreLabel = document.createElement("span");
        genreLabel.textContent = ({ rain: "喫茶店", music: "音楽", flower: "華道", build: "建築",
          stars: "天体観測", ocean: "雑貨", film: "映画祭", food: "飲食店", salon: "美容室",
          reef: "水族館", tea: "茶寮" })[id];
        button.append(genreLabel, name);
        button.addEventListener("click", () => openSample(id));
        byId("samples").append(button);
      }
    }
    for (const item of status.designs) design.add(new Option(item.genre + "｜" + item.style, item.id));
  }
  const selection = exampleList.value;
  exampleList.replaceChildren(...status.examples.map(({ id, name }) => new Option(name, id)));
  if (selection) exampleList.value = selection;
  byId("examples").hidden = !status.examples.length;
  briefForm.hidden = !liveEnabled;
  if (!currentSite) byId("brief-title").textContent = liveEnabled ? "どんなサイトを作りますか？" : "作例を試す";
  showDesign();
  showLedger(status.ledger);
  if (!liveEnabled && hasPresets && !currentSite) await openSample(status.presets[0].id);
}
refreshLedger().catch(() => {
  showMessage(byId("generate-status"), "利用状況を取得できませんでした。接続を確認して再読み込みしてください。", true);
});
