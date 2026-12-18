// Compare only visitor-facing words and settings. Never print photo data or the internal plan.
export function describeChanges(comparison, before, after, fields, itemFields, journeyOptions, art, scenes) {
  const list = comparison.querySelector("dl");
  list.replaceChildren();
  const add = (label, oldText, newText, anchor = "hero") => {
    if (oldText === newText) return;
    for (const [tag, text] of [["dt",label],["dd",oldText],["dd",newText]]) {
      const row = document.createElement(tag);
      if (tag === "dt") {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = label;
        button.dataset.anchor = anchor;
        button.title = "両方のプレビューをこの場所に移動";
        row.append(button);
      } else {
        row.textContent = text || "（なし）";
        if (/^#[0-9a-f]{6}$/i.test(text)) {
          const chip = document.createElement("i");
          chip.style.backgroundColor = text;
          row.prepend(chip);
        }
      }
      list.append(row);
    }
  };
  const a = before.content, b = after.content;
  add("サイト名", before.brief.name, after.brief.name);
  const menus = {story:"詳しい紹介", aside:"補足", collection:"一覧", experience:"選んで体験", faq:"質問", contact:"ご案内"};
  for (const [key, label] of Object.entries(menus)) {
    add("メニュー・" + label, before.style.menu?.[key] || "自動", after.style.menu?.[key] || "自動", "header");
  }
  for (const [key, name] of [["mainColor","メインの色"],["subColor","サブの色"],["email","公開用メール"]]) {
    add(name, before.style[key], after.style[key], key === "email" ? "contact" : "hero");
  }
  const names = {header:"ヘッダー", hero:"表紙", collection:"一覧", story:"詳しい紹介", experience:"選んで体験", contact:"ご案内", footer:"フッター"};
  const effects = {auto:"おすすめ", float:"ふわっと", wipe:"幕を開く", rhythm:"リズミカル"};
  const left = before.style.journey, right = after.style.journey;
  if (left?.enabled !== right?.enabled) {
    const type = entry => entry?.enabled ? "動く物語" : "部分ごとに選ぶ";
    add("ページ全体のタイプ", type(left), type(right));
  }
  for (const [part, name] of Object.entries(names)) {
    const showMotion = style => style.motion[part] ? effects[style.effects?.[part] || "auto"] : "オフ";
    if (part === "experience" && (!a.experience || !b.experience)) continue;
    add(name + "・動き", showMotion(before.style), showMotion(after.style), part);
    if (!left?.enabled && !right?.enabled) {
      const variant = style => ["A","B","C"][style.variants[part]];
      add(name + "・デザイン", variant(before.style), variant(after.style), part);
    }
  }
  for (const [part, specs] of Object.entries(fields)) {
    for (const [key,label] of specs) add(label.startsWith(names[part]) ? label : names[part] + "・" + label, a[key], b[key], key.startsWith("aside") && after.style.journey?.enabled ? "aside" : part);
  }
  function rows(name, left = [], right = [], specs, id) {
    for (let i=0; i<Math.max(left.length,right.length); i++) {
      for (const [key,label] of specs) add(name + (i+1) + "・" + label, left[i]?.[key], right[i]?.[key], id + "-" + i);
    }
  }
  rows("項目", a.items, b.items, itemFields, "item");
  function photo(label, prev, next, anchor) {
    if (prev !== next && (prev || next)) {
      add(label, prev ? "以前の写真" : "元の素材", next ? "選んだ写真" : "元の素材", anchor);
    }
  }
  photo("表紙の写真", before.style.image, after.style.image, "hero");
  b.items.forEach((item,i) => photo("項目" + (i+1) + "の写真", before.style.itemImages?.[i], after.style.itemImages?.[i], "item-" + i));
  add("体験の問い", a.experience?.title, b.experience?.title, "experience");
  rows("体験", a.experience?.steps, b.experience?.steps, [["label","言葉"],["title","見出し"],["body","説明"]], "experience");
  if (left?.enabled && right?.enabled) {
    add("表紙の素材", art[left.cover], art[right.cover]);
    add("進み具合の表示", journeyOptions.meter[left.meter], journeyOptions.meter[right.meter]);
    add("図版の切り替え方", journeyOptions.gallery[left.gallery || "auto"], journeyOptions.gallery[right.gallery || "auto"], "collection");
    const picture = item => item?.scene === "photo" ? art[item.art] : scenes[item?.scene];
    for (let i=0; i<Math.min(a.items.length,b.items.length); i++) {
      add("項目" + (i+1) + "・挿絵", picture(a.items[i]), picture(b.items[i]), "item-" + i);
    }
    for (const [key, label] of [["format","見せ方"],["instrument","選んで体験"],["layout","構図"]]) {
      add(label, journeyOptions[key][left[key]], journeyOptions[key][right[key]], key === "instrument" ? "experience" : "hero");
    }
    rows("よくある質問", left.faq, right.faq, [["q","質問"],["a","回答"]], "faq");
    for (const key of ["hero","story","aside"]) {
      const label = {hero:"表紙",story:"本文",aside:"補足"}[key];
      const layers = chapter => JSON.stringify(chapter.artwork?.layers);
      if (layers(left[key]) !== layers(right[key])) add(label + "・挿絵", "以前の絵", "描き直した絵", key);
      add(label + "・ボタン", left[key].action, right[key].action, key);
      add(label + "・英字", left[key].caption, right[key].caption, key);
      const labels = {subject:"主役",touch:"触れたとき",pace:"速さ",density:"量",path:"動き方",effect:"絵の演出",gesture:"絵の動き"};
      for (const [option, title] of Object.entries(labels)) {
        const choice = scene => journeyOptions[option][scene.artwork?.[option] ?? scene[option]];
        add(label + "・" + title, choice(left[key]), choice(right[key]), key);
      }
    }
  }
}

// Give each side its own sandbox and the same viewport, even on narrow screens.
// Switching sides retains the scroll position and playback of each version.
export function comparePreviews(dialog, preview, sources, anchor) {
  const stage = dialog.querySelector("#compare-stage");
  const buttons = dialog.querySelectorAll("#compare-modes button");
  const width = preview.clientWidth, height = preview.clientHeight;
  const list = dialog.querySelector("dl");
  function jump(view, target) {
    const choice = /^(faq|experience)-(\d+)$/.exec(target);
    view.contentWindow.postMessage({studio:"jump", anchor:choice?.[1] || target}, "*");
    if (choice) view.contentWindow.postMessage({studio:"focus", part:choice[1], index:Number(choice[2])}, "*");
  }
  let target = anchor?.slice(1);
  const frames = sources.map((src, index) => {
    const view = document.createElement("iframe");
    view.title = buttons[index].textContent + "のプレビュー";
    view.setAttribute("sandbox", "allow-scripts");
    view.width = width;
    view.height = height;
    view.onload = () => {
      if (target) jump(view, target);
    };
    view.src = src;
    stage.append(view);
    return view;
  });
  const select = index => frames.forEach((view, i) => {
    view.inert = i !== index;
    buttons[i].setAttribute("aria-pressed", String(i === index));
  });
  buttons.forEach((button, i) => { button.onclick = () => select(i); });
  select(1);
  list.onclick = e => {
    const button = e.target.closest("[data-anchor]");
    if (!button) return;
    target = button.dataset.anchor;
    for (const view of frames) jump(view, target);
  };
  const size = new ResizeObserver(() => {
    const scale = Math.min(1, stage.clientWidth / width, stage.clientHeight / height);
    for (const view of frames) view.style.transform = "translate(-50%, -50%) scale(" + scale + ")";
  });
  size.observe(stage);
  dialog.onclose = () => {
    size.disconnect();
    stage.replaceChildren();
    list.onclick = null;
    list.replaceChildren();
    for (const button of buttons) button.onclick = null;
    dialog.onclose = null;
  };
  dialog.showModal();
  list.scrollTop = 0;
  dialog.scrollTop = 0;
}
