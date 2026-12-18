// Preview only. The iframe has an opaque origin. Only exchange a control name,
// a section, and a field identifier. Never pass the page or its text.
(() => {
  let picking = false;
  const style = document.createElement("style");
  style.textContent = "body :is(h1,h2,h3,p,summary,small,em,button,a,.plates,.drawings,.art-space,.art-description){pointer-events:auto!important;cursor:crosshair!important;scroll-margin-block:96px}";
  const highlight = document.createElement("div");
  highlight.style.cssText = "position:fixed;pointer-events:none;z-index:2147483647;outline:3px solid #5cffe0;box-shadow:0 0 0 5px #092e42;background:#5cffe01a;border-radius:4px";
  const notify = (action, field) => parent.postMessage({ studio: action, field }, "*");
  const position = el => [...el.parentElement.children].indexOf(el);
  const find = el => {
    const linkTarget = el.closest("#links a,.cuts a");
    if (linkTarget) {
      const id = linkTarget.hash.slice(1);
      if (linkTarget.closest("#links")) return ["header", "menu-" + id];
      return id === "collection" ? ["collection","collection"] : ["story",id + "Title"];
    }
    if (el.closest(".ribbon")) return el.closest("#collection") ? ["collection","collection"] : ["hero","kicker"];
    const item = el.closest("article[id^=item-],.captions article,.slide,dialog");
    if (item) {
      const index = item.matches("dialog") ? [...document.querySelectorAll("dialog")].indexOf(item) : position(item);
      const key = el.closest(".meta,small:last-child") ? "meta" : el.closest("em,.note,.bill p:not(.kicker),.entry-copy p:not(.index)") ? "subtitle"
        : el.closest("small,.index,.kicker") ? "label" : el.closest("p") ? "body" : "title";
      return ["collection", "item-" + index + "-" + key];
    }
    const link = el.closest("[data-page],.stops a,.index-tabs button");
    if (link) {
      const key = el.closest(".index-tabs.named,.routes,.stops b") ? "label" : "title";
      return ["collection", "item-" + (link.dataset.page ?? position(link)) + "-" + key];
    }
    if (el.closest(".plates")) {
      const current = document.querySelector(".captions article:not([hidden])");
      if (current) return ["collection", "photo-" + position(current)];
    }
    if (el.closest(".animal,.summon,.shine")) {
      const part = el.closest("section").id;
      return [part === "aside" ? "story" : part, "journey-" + part + (el.closest("em") ? "-caption" : "-action")];
    }
    if (el.closest("#faq details")) return ["contact", "faq-" + position(el.closest("details")) + (el.closest("p") ? "-a" : "-q")];
    if (el.closest(".ex-key,.ex-copy")) {
      const btn = el.closest(".ex-key");
      const index = (btn?.getAttribute("aria-controls") || el.closest(".ex-copy").id).slice(3);
      return ["experience", "step-" + index + (btn ? "-label" : el.closest("p") ? "-body" : "-title")];
    }
    if (el.closest("#experience")) return ["experience", "experience-title"];
    if (el.closest(".brand,.rise,header")) return ["header", "name"];
    if (el.closest("footer")) return ["footer", "footer"];
    if (el.closest("#contact")) return ["contact", el.closest(".inquiry") ? "email" : el.closest("p") ? "contact" : "contactTitle"];
    if (el.closest("#collection")) return ["collection", el.closest("p:not(.kicker)") ? "intro" : "collection"];
    if (el.closest("#story,#aside")) {
      const part = el.closest("#aside,article:nth-of-type(2)") ? "aside" : "story";
      return ["story", part + (el.closest("p") ? "" : "Title")];
    }
    if (el.closest("#hero,.ocean .stage") && !el.closest("h1,p,button,a,.ribbon,.imprint")) return ["hero", "cover"];
    return ["hero", el.closest(".kicker,.intro .latin") ? "kicker" : el.closest(".lead,.sub,.opening") ? "lead" : "headline"];
  };
  function setActive(value) {
    picking = value;
    if (picking) document.head.append(style);
    else { style.remove(); highlight.remove(); }
    document.documentElement.style.cursor = picking ? "crosshair" : "";
  }
  addEventListener("message", event => {
    if (event.source !== parent) return;
    const data = event.data;
    if (data?.studio === "pick") setActive(data.active === true);
    if (data?.studio === "jump") {
      const target = document.getElementById(data.anchor);
      if (target?.matches(".captions article[hidden]")) {
        document.querySelectorAll(".index-tabs button")[position(target)]?.click();
      }
      if (data.anchor === "header") scrollTo({top:0, behavior:"instant"});
      else target?.scrollIntoView({behavior:"instant"});
    }
    if (data?.studio === "focus" && Number.isInteger(data.index)) {
      if (data.part === "faq") {
        const faq = document.querySelectorAll("#faq details")[data.index];
        if (faq) { faq.open = true; faq.scrollIntoView({ block:"center", behavior:"instant" }); }
      }
      if (data.part === "experience") document.querySelectorAll(".ex-key")[data.index]?.click();
    }
  });
  addEventListener("pointermove", e => {
    if (!picking || e.pointerType === "touch") return;
    const node = e.target.closest("h1,h2,h3,p,summary,small,em,button,a,.plates,.art-space,.art-description,section,header,footer");
    if (!node) return highlight.remove();
    const { x, y, width, height } = node.getBoundingClientRect();
    Object.assign(highlight.style, { left:x+"px",top:y+"px",width:width+"px",height:height+"px" });
    if (!highlight.isConnected) document.body.append(highlight);
  });
  addEventListener("scroll", () => highlight.remove());
  addEventListener("pointerdown", event => { if (picking) event.stopImmediatePropagation(); }, true);
  addEventListener("click", event => {
    if (!picking || !event.isTrusted || event.target.closest(".menu")) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    setActive(false);
    const field = find(event.target);
    document.querySelector('.menu[aria-expanded="true"]')?.click();
    notify("picked", field);
  }, true);
  addEventListener("keydown", event => {
    if (event.key === "Escape") notify("escape");
  });
})();
