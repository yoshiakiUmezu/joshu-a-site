const $=q=>document.querySelector(q),$$=q=>document.querySelectorAll(q);
const head=$('header'),plan=JSON.parse(document.body.dataset.plan);
const stage=mountStage(plan);
for(const id of ['hero','story','aside']){
  const button=$('#'+id+' button');
  if(button){
    button.onclick=()=>stage.trigger(id);
    button.onanimationend=e=>{if(e.animationName==='echo-tap')button.classList.remove('tapped')};
  }
}
const menu=$('.menu'),pictures=$('.drawings'),pages=$$('.captions article'),bodyClasses=document.body.classList;
const seal=$('.seal'),coverArt=pictures.children[seal.dataset.plate]?.querySelector('.etching');
if(coverArt){const copy=coverArt.cloneNode(true);copy.removeAttribute('id');seal.prepend(copy)}
function toggle(open) {
  menu.setAttribute('aria-expanded',String(open));
  menu.setAttribute('aria-label',open?'メニューを閉じる':'メニューを開く');
  bodyClasses.toggle('open',open);
  // The dimmed page must not respond to a tap meant to close the menu.
  for(const el of $$('main,footer')) el.inert=open;
  if(open)$('nav a').focus({preventScroll:true});
}
menu.onclick=()=>toggle(!bodyClasses.contains('open'));
document.addEventListener('click',e=>{if(bodyClasses.contains('open')&&!menu.contains(e.target))toggle(false)});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&bodyClasses.contains('open')){toggle(false);menu.focus()}
});
head.addEventListener('focusout',e=>{if(e.relatedTarget&&!head.contains(e.relatedTarget))toggle(false)});
matchMedia('(max-width:800px)').addEventListener('change',e=>{if(!e.matches)toggle(false)});
let current=0,swipe;
const plates=$('.plates'),tabs=$$('.index-tabs button');
tabs.forEach((tab,i)=>{
  const art=!tab.closest('.named')&&pictures.children[i].querySelector('.photograph,svg');
  if(art){
    const icon=art.cloneNode(true);
    icon.removeAttribute('id');
    // Built-in illustrations can contain their own clipping paths and patterns.
    for(const shape of icon.querySelectorAll('[id]')){
      const ref='url(#'+shape.id+')';
      shape.id='tab-'+shape.id;
      for(const attribute of ['fill','clip-path'])for(const el of icon.querySelectorAll('['+attribute+']')){
        if(el.getAttribute(attribute)===ref)el.setAttribute(attribute,'url(#'+shape.id+')');
      }
    }
    icon.setAttribute('aria-hidden','true');
    tab.append(icon);
  }
  tab.style.setProperty('--pos',i-(tabs.length-1)/2);
  tab.onclick=()=>select(i-current);
});
for (const el of $$('[data-specimen]')) el.innerHTML=specimen(el.dataset.specimen);
function select(step){
  current=(current+step+pages.length)%pages.length;
  pictures.style.setProperty('--dir',(step<0?'-':'')+'56px');
  plates.style.setProperty('--sign',step<0?-1:1);
  tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',i===current));
  pages.forEach((p,i)=>{p.hidden=current!==i;pictures.children[i].hidden=current!==i;pictures.children[i].classList.toggle('is-current',current===i)});
  $('.pager b').textContent=String(current+1).padStart(2,'0');
  $('.pager i').style.setProperty('--at',current*100+'%');
}
select(0);
function focusItem(){pages[current].focus({preventScroll:true})}
for(const link of $$('.routes a,.bill a'))link.onclick=()=>{
  select(Number(link.dataset.page)-current);
  focusItem();
};
$('.next').onclick=()=>select(1);$('.prev').onclick=()=>select(-1);
plates.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||e.target.closest('button'))return;
  swipe=e.clientX;plates.setPointerCapture(e.pointerId);
});
plates.addEventListener('pointermove',e=>{
  if(swipe==null||!e.isPrimary||!plan.collectionMotion||stage.paused)return;
  plates.style.setProperty('--pull',clamp((e.clientX-swipe)/plates.clientWidth,-.6,.6));
});
plates.addEventListener('pointerup',e=>{
  if(!e.isPrimary||swipe==null)return;
  if(Math.abs(e.clientX-swipe)>42)select(e.clientX>swipe?-1:1);
  swipe=undefined;plates.style.removeProperty('--pull');
});
plates.addEventListener('pointercancel',()=>{swipe=undefined;plates.style.removeProperty('--pull')});
$('.atlas').onkeydown=e=>{
  if(e.altKey||e.metaKey||e.ctrlKey)return;
  const tab=e.target.closest('.index-tabs');
  const step={ArrowLeft:-1,ArrowRight:1,Home:tab&&-current,End:tab&&tabs.length-1-current}[e.key];
  if(typeof step!=='number')return;
  e.preventDefault();select(step);
  if(tab)tabs[current].focus();
  else if(e.target.matches('article'))focusItem();
};
let order=0;
const glyphs=Intl.Segmenter && new Intl.Segmenter('ja');
for(const line of $$('h1 span')){
  const text=line.textContent;line.replaceChildren();
  // Keep a base letter and its diacritics (or an emoji sequence) together.
  const units=glyphs?Array.from(glyphs.segment(text),part=>part.segment):text;
  for(const ch of units){
    const letter=document.createElement('i');
    letter.textContent=ch;
    letter.style.setProperty('--n',Math.min(20,order));
    letter.style.setProperty('--slot',order++);
    line.append(letter);
  }
}
const reveal=new IntersectionObserver(entries=>{
  for(const e of entries)if(e.isIntersecting){e.target.closest('.reveal,#footer').classList.add('in');reveal.unobserve(e.target)}
},{rootMargin:'0px 0px -6% 0px'});
// The cinema grid uses display:contents. Its wrapper has no box to observe.
$$('.reveal,#footer').forEach(el=>reveal.observe(plan.format==='cinema'&&el.matches('.scene-text')?el.querySelector('h2'):el));
bodyClasses.add('js');

// Leave scrolling, focus and history to native links. A brief intertitle
// uses the selected destination, never an extra wait or a scroll lock.
const passage=document.createElement('div');
passage.className='passage';
passage.setAttribute('aria-hidden','true');
passage.onanimationend=passage.onanimationcancel=event=>{if(event.target===passage)passage.remove()};
document.addEventListener('click',e=>{
  const a=e.target.closest('a[href^="#"]');
  if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||a.matches('.skip')||stage.paused)return;
  const dest=document.getElementById(a.hash.slice(1));
  const section=dest?.closest('section');
  if(!section||Math.abs(dest.getBoundingClientRect().top)<innerHeight*.38||section.hasAttribute('data-still')||a.closest('[data-still]'))return;
  const title=dest.querySelector('h1,h2,h3');
  if(!title)return;
  const cue=document.createElement('span');
  cue.textContent=title.innerText.replace(/\n/g,'　');
  passage.dataset.no=section.dataset.no;
  passage.replaceChildren(cue);
  passage.remove();
  document.body.append(passage);
});

function jump(initial) {
  const dest=document.getElementById(location.hash.slice(1));
  if(!initial&&!dest?.hidden)return;
  if(dest?.matches('article'))select(Number(dest.id.slice(5))-current);
  dest?.scrollIntoView({behavior:'instant'});
}
if(location.hash)jump(true);
// Native fragment navigation scrolls to visible items. Restore hidden ones on Back.
addEventListener('hashchange',()=>jump(false));
if(location.protocol==='data:'){
  document.addEventListener('click',e=>{
    const link=e.target.closest('a[href^="#"]');
    if(!link)return;
    e.preventDefault();
    document.getElementById(link.hash.slice(1))?.scrollIntoView();
  });
}
