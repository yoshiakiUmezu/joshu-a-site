const $=q=>document.querySelector(q),$$=q=>document.querySelectorAll(q);
const head=$('header'),plan=JSON.parse(document.body.dataset.plan);
const stage=mountStage(plan);
for(const id of ['hero','story','aside']){
  const button=$('#'+id+' button');
  if(button)button.onclick=()=>stage.trigger(id);
}
const menu=$('.menu'),pictures=$('.drawings'),pages=$$('.captions article');
function toggle(open) {
  menu.setAttribute('aria-expanded',String(open));
  menu.setAttribute('aria-label',open?'メニューを閉じる':'メニューを開く');
  document.body.classList.toggle('open',open);
}
menu.onclick=()=>{toggle(!document.body.classList.contains('open'));if(document.body.classList.contains('open'))$('nav a').focus({preventScroll:true})};
document.addEventListener('click',e=>{if(!menu.contains(e.target))toggle(false)});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&document.body.classList.contains('open')){toggle(false);menu.focus()}
});
head.addEventListener('focusout',e=>{if(e.relatedTarget&&!head.contains(e.relatedTarget))toggle(false)});
matchMedia('(max-width:800px)').addEventListener('change',()=>toggle(false));
let current=0,swipe;
for (const el of $$('[data-specimen]')) el.innerHTML=specimen(el.dataset.specimen);
function select(step){
  current=(current+step+pages.length)%pages.length;
  pictures.style.setProperty('--dir',(step<0?'-':'')+'56px');
  pages.forEach((p,i)=>{p.hidden=current!==i;pictures.children[i].hidden=current!==i;pictures.children[i].classList.toggle('is-current',current===i)});
  $('.pager b').textContent=String(current+1).padStart(2,'0');
  $('.pager i').style.setProperty('--at',current*100+'%');
}
select(0);
$('.next').onclick=()=>select(1);$('.prev').onclick=()=>select(-1);
$('.plates').addEventListener('pointerdown',e=>{swipe=e.clientX;e.currentTarget.setPointerCapture(e.pointerId)});
$('.plates').addEventListener('pointerup',e=>{if(Math.abs(e.clientX-swipe)>42)select(e.clientX>swipe?-1:1)});
$('.atlas').onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();select(e.key==='ArrowLeft'?-1:1)}};
let order=0;
for(const line of $$('h1 span')){
  const text=line.textContent;line.replaceChildren();
  for(const ch of text){const letter=document.createElement('i');letter.textContent=ch;letter.style.setProperty('--n',Math.min(20,order++));line.append(letter)}
}
const reveal=new IntersectionObserver(entries=>{
  for(const e of entries)if(e.isIntersecting){e.target.classList.add('in');reveal.unobserve(e.target)}
},{rootMargin:'0px 0px -6% 0px'});
$$('.reveal').forEach(el=>reveal.observe(el));
document.body.classList.add('js');


function jump(hash) {
  const item=/^#item-(\d+)$/.exec(hash);
  if (item) select(Number(item[1]) - current);
  const section=document.getElementById(item?'collection':hash.slice(1));
  section?.scrollIntoView({behavior:'instant'});
}
if(location.hash) jump(location.hash);
addEventListener('hashchange',()=>{if(location.hash.startsWith('#item-'))jump(location.hash)});
if(location.protocol==='data:'){
  document.addEventListener('click',e=>{
    const link=e.target.closest('a[href^="#"]');
    if(!link)return;
    e.preventDefault();
    document.getElementById(link.hash.slice(1))?.scrollIntoView();
  });
}
