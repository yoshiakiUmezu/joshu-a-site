// All three readings use real buttons. Pointer motion previews a choice without
// changing the spoken text until the reader lets go.
{
  const section=$('#experience'),track=$('.ex-track'),wheel=$('.ex-wheel');
  const keys=[...$$('.ex-key')],copies=$$('.ex-copy');
  const status=document.createElement('span');
  status.className='ex-status';
  status.setAttribute('role','status');
  section.append(status);
  let selected=0,drag;
  function dialLabel(i){
    if(!wheel)return;
    const word=document.createElement('em');
    word.textContent=keys[i].querySelector('span').textContent;
    word.style.setProperty('--chars',word.textContent.length);
    wheel.querySelector('b').replaceChildren('0'+(1+i),word);
  }
  dialLabel(0);
  function choose(i){
    section.style.setProperty('--pos',i);
    if(i===selected)return;
    selected=i;
    section.dataset.current=i;
    keys.forEach((key,n)=>{
      key.setAttribute('aria-pressed',n===i);
      key.closest('.ex-part').classList.toggle('selected',n===i);
      copies[n].hidden=n!==i;
    });
    dialLabel(i);
    status.textContent=copies[i].innerText;
  }
  keys.forEach((key,i)=>{
    key.onclick=()=>choose(i);
    key.onkeydown=e=>{
      if(e.altKey||e.metaKey||e.ctrlKey)return;
      const to={ArrowLeft:(i+2)%3,ArrowRight:(i+1)%3,Home:0,End:2}[e.key];
      if(typeof to!=='number')return;
      e.preventDefault();choose(to);keys[to].focus({preventScroll:true});
    };
  });
  function position(x,y){
    if(!drag.wheel)return clamp(selected+(drag.x-x)/Math.min(310,track.clientWidth*.57),0,2);
    const {left,top,width}=drag.wheel;
    const angle=Math.atan2(x-left-width/2,Math.max(1,top+width/2-y));
    return clamp(1+angle*3/Math.PI,0,2);
  }
  track.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,wheel:e.target.matches('.ex-arc')&&wheel.getBoundingClientRect()};
    // Preserve native button clicks until a horizontal gesture takes over.
    (e.target.closest('button')||track).setPointerCapture(e.pointerId);
  };
  track.onpointermove=e=>{
    if(e.pointerId!==drag?.id||!e.buttons)return;
    if(!drag.active){
      const dx=Math.abs(e.clientX-drag.x),dy=Math.abs(e.clientY-drag.y);
      if(dy>dx&&dy>8&&!drag.wheel){drag=null;return}
      if(dx<6&&dy<6)return;
      drag.active=true;track.setPointerCapture(e.pointerId);
      section.classList.add('dragging');
    }
    if(!stage.paused&&!section.hasAttribute('data-still'))section.style.setProperty('--pos',position(e.clientX,e.clientY));
  };
  track.onpointerup=track.onlostpointercapture=track.onpointercancel=e=>{
    if(e.pointerId!==drag?.id)return;
    if(e.type==='lostpointercapture'&&e.target!==track)return;
    let to=selected;
    if(e.type==='pointerup'){
      const delta=drag.x-e.clientX;
      if(drag.wheel)to=Math.round(position(e.clientX,e.clientY));
      else if(drag.active&&Math.abs(delta)>38)to=clamp(selected+Math.sign(delta),0,2);
    }
    drag=null;section.classList.remove('dragging');choose(to);
  };
}
