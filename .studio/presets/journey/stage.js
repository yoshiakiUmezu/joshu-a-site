// The plan supplies shapes, timing, paths and touch responses. No genre dispatch.
function mountStage(plan){
  const $=q=>document.querySelector(q),{PI,sin,cos,min,max}=Math,TAU=PI*2;
  const stage=$('.stage'),photo=$('.surface-photo'),head=$('header'),gauge=$('.gauge'),scaleMark=$('.ruler'),readout=$('.depth b');
  const keys=['hero','story','aside'],controls=$('.pause'),areas=[...keys,'collection','contact'].map(id=>$('#'+id));
  const paper=plan.palette==='paper',ink=paper?'#33251e':'#fff',accent=plan.subColor;
  const dust=seeds(138,59),foam=seeds(20,803),release=seeds(26,509);
  const groups=keys.map((key,i)=>{
    const cfg=plan[key],fish=cfg.subject==='fish';
    const count=fish?(i===0?100:248):54;
    return {cfg,i,count,units:seeds(count,73+i*8),speed:{slow:.66,flow:1,quick:1.53}[cfg.pace],
      density:{sparse:.34,full:.68,dense:1}[cfg.density],lit:-10};
  });
  let lastLandmark='',lastDepth=-1;
  const fishLine=new Path2D('M.56 -.01 Q.27 -.185 .02 -.11 L-.14 -.18 L-.13 -.094 Q-.27 -.05 -.34 -.039 L-.39 0 Q-.18 .055 -.07 .10 Q.27 .17 .56 -.01Z');
  const fishShine=new Path2D('M.56 -.01 Q.27 -.185 .02 -.11 L-.33 -.025 Q.18 -.057 .32 .023Z');
  const fishFin=new Path2D('M-.34 -.04 L-.6 -.171 L-.50 0 L-.59 .15 L-.34 .032Z');
  function herring(c,u,t){
    const flick=sin(t*(5+u.a*3)+36*u.b),glint=(.5+.5*sin(t*1.64+u.i*1.35))**4;
    c.scale(1-.065*flick,1+.25*u.d);
    c.fillStyle='#1c6582';c.fill(fishLine);
    c.fillStyle=glint>.5?'#d2ffff':'#7acddd';c.fill(fishShine);
    c.save();c.translate(-.33,0);c.scale(.93+.25*flick,1);c.translate(.33,0);c.fill(fishFin);c.restore();
    c.fillStyle='rgba(230,255,255,'+(.3+.68*glint)+')';c.beginPath();c.moveTo(.54,0);c.lineTo(.19,.095);c.lineTo(-.29,.01);c.fill();
    if(u.c>.44){c.fillStyle='#002036';c.beginPath();c.arc(.37,-.015,.028,0,TAU);c.fill()}
  }
  function bubble(c,r){
    c.strokeStyle='#b4f6ff87';c.beginPath();c.arc(0,0,r,0,TAU);c.lineWidth=.45+.05*r;c.stroke();
    c.beginPath();c.arc(0,0,r*.78,3.53,4.57);c.strokeStyle='#efffff';c.lineWidth=.28+r*.115;c.stroke();
    c.beginPath();c.arc(0,0,r*.86,.86,1.83);c.strokeStyle='#63dbff';c.stroke();
  }
  function disc(c,r){c.beginPath();c.arc(0,0,r,0,TAU);c.fill()}
  function halo(c,x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,'#05152c00');c.fillStyle=g;
    c.fillRect(x-r,y-r,r*2,r*2);
  }
  function caustics(c,w,h,t,a){
    c.save();c.globalCompositeOperation='screen';c.globalAlpha=a;
    c.scale(w,h);
    for(let i=0;i<10;i++){
      const x=.43+i*.044+.012*sin(.35*t+i*2.7);
      const gradient=c.createLinearGradient(0,0,0,.77);
      gradient.addColorStop(0,'rgba(105,237,255,'+(.052+.04*sin(.8*t+2*i))+')');gradient.addColorStop(1,'#2999c000');
      c.fillStyle=gradient;c.beginPath();c.moveTo(x,0);c.lineTo(x+.022+.008*cos(.9*t+4*i),0);
      c.lineTo(x+.26+(x-.88)*1.1+.02*sin(i+t*.4),.85);c.lineTo(x-.02+(x-.83)*1.3,.85);c.fill();
    }
    c.restore();
  }

  const shapes={
    glyph:new Path2D(plan.glyph),
    leaf:new Path2D('M0 60Q37 -14 100 40Q56 96 0 60Z'),
    petal:new Path2D('M2 53Q34 -1 98 20L86 37Q119 86 49 79Q26 77 2 53Z'),
    grain:new Path2D('M2 50C5 4 98 1 98 50C95 96 2 99 2 50Z'),
    spark:new Path2D('M50 0Q53 47 97 50Q53 53 50 100Q47 53 3 50Q47 47 50 0Z'),
    facet:new Path2D('M5 42L24 9H74L95 42L50 96Z'),
    note:new Path2D('M36 27V13L92 2V71C92 92 56 92 60 73Q61 64 86 63V21L42 30V84C39 105 4 103 9 84Q11 73 36 74Z')
  };
  const veins={
    leaf:new Path2D('M-5 63Q37 52 95 41M38 52L54 33M60 49L75 56'),
    petal:new Path2D('M5 54Q52 47 82 36M20 53Q56 63 73 52'),
    grain:new Path2D('M7 50C45 66 58 34 94 50'),
    facet:new Path2D('M5 42H95M24 9L31 42L50 96L70 42L74 9M31 42L50 9L70 42')
  };
  function shape(c,u,t,subject){
    if(subject==='fish')return herring(c,u,t);
    const flutter=sin(u.b*21+t*1.2);
    if(subject==='spark'){c.save();c.globalAlpha*=.44;halo(c,0,0,1.3,accent);c.restore()}
    if(['leaf','petal','grain'].includes(subject))c.scale(1,.36+.72*Math.abs(flutter));
    c.scale(.01,.01);c.translate(-50,-50);
    const g=c.createLinearGradient(12,0,72+flutter*10,93);
    g.addColorStop(0,u.b>.55?ink:accent);g.addColorStop(.54,accent);g.addColorStop(1,plan.mainColor);
    c.fillStyle=g;c.fill(shapes[subject],'evenodd');
    c.strokeStyle=ink;c.globalAlpha*=.57;c.lineWidth=1.3;c.stroke(shapes[subject]);
    if(veins[subject]){c.lineWidth=subject==='grain'?5:1.45;c.stroke(veins[subject])}
  }
  // When a graphic cover uses only small particles, anchor them to the brand's own contour.
  function emblem(c,group,t,w,h,opacity){
    const size=min(w*(group.small?.46:.27),h*.28);
    c.save();
    c.translate(group.cx,group.cy+size*.03*sin(t));
    c.rotate(.07*sin(.58*t));
    c.scale(size/100,size/100);
    c.strokeStyle=accent;
    for(let k=14;k>=0;k--){
      c.save();
      const z=1+k*.05+.026*sin(k*.62-t);
      c.rotate(.022*k*sin(t*.33));
      c.scale(z,z);c.translate(-50,-50);
      c.globalAlpha=opacity*(k===0?.9:(1-k/16)*.42);
      c.lineWidth=k===0?.62:.24;
      if(!k){c.fillStyle=accent+'35';c.fill(shapes.glyph,'evenodd')}
      c.stroke(shapes.glyph);
      c.restore();
    }
    c.restore();
  }
  // Wide paths use the outer bands so the central text stays readable.
  // The opening and last act can also feature a single large emblem.
  function route(group,u,t,w,h){
    const {i,cfg,small,cx,cy}=group,fish=cfg.subject==='fish',story=i===1;
    const a=wrap(u.a+t*(.041+u.c*.01)),q=.65*u.b+.35*u.e-.5;
    const far=u.i%4===0,z=.27+u.c*.82;
    const bend=a*TAU*1.16+t*.42+(far?3:0);
    let x,y,angle=0,dir=1;
    if(cfg.path==='wave'){
      x=w*(1.09-1.18*a);
      const y0=(small?.48:.78)+q*.135+sin(a*6.3+t*.43)*.043+(far?-.105:0);
      const y1=.5+(far?-.25:.256)+.092*sin(bend)+.109*q*(1.5+cos(bend))+.052*(u.d-.5);
      y=(story?h*y1:i===2?cy+h*(.07*sin(bend)+q*.22):h*y0)+sin(t*2+u.d*54)*4;
      angle=-.1*cos(a*6.3+t*.43)-(story?.42:0)*cos(bend)+.09*sin(3*t+u.e*22);
      dir=-1;
    }else if(cfg.path==='orbit'||cfg.path==='spiral'){
      const spiral=cfg.path==='spiral',r=spiral?.19+u.b:1+q*.6;
      const theta=(spiral?u.b*9+u.i%3*TAU/3:u.a*TAU)+t*(.27+.11*u.d);
      const rx=w*(story?.46:small?.39:.205)*r,ry=h*(story?.36:small?.178:.28)*r;
      x=cx+cos(theta)*rx;y=cy+sin(theta)*ry;
      angle=Math.atan2(ry*cos(theta),-rx*sin(theta));
    }else if(cfg.path==='drift'){
      x=w*(a*1.22-.11);y=h*(u.b+.07*sin(bend));
      angle=.31*cos(bend);
    }else{
      const rise=cfg.path==='rise';
      x=w*u.b+sin(bend)*min(w*.115,74);
      y=h*((rise?1-a:a)*1.24-.12);
      angle=(rise?-1:1)*(1.57-.32*cos(bend));
    }
    if(u.i===0&&!story&&cfg.subject==='glyph'&&(i!==0||plan.layout!=='center'||small)){
      return {x:cx+12*sin(t*.78),y:cy+14*cos(t*.83),angle:.075*sin(t*.72),alpha:.9,scale:min(w*(small?.45:.29),h*.29)};
    }
    const scale=fish?(small?18:26)*z*(story?1.25:.83):min(w,h)*.064*z;
    if(!fish){angle=cfg.subject==='note'?.35*sin(bend):angle+sin(t*.69+u.d*22);dir=1}
    const center=story?1-.8*smooth(1-Math.abs(.5-y/h)*4):1;
    return {x,y,angle,scale,dir,alpha:clamp((far?.41:.79)*z*center)};
  }
  function constellation(s,group,t,lum){
    const {ctx:c,w,h,pointer}=s;
    const {cfg,cx,cy,small,density}=group;
    const since=s.t-group.lit,en=clamp(1-since/2.1)**2;
    const follow=s.paused||!cfg.enabled?0:smooth(pointer.engaged)*lum;
    const turn=cfg.path==='orbit'||cfg.path==='spiral';
    const lift=cfg.path==='rise'?-1:1;
    const x=cx+min(w,h)*(turn?.088*cos(t*.46):.04*sin(t*.49))+clamp((pointer.x-cx)*.17,-w*.09,w*.09)*follow;
    const y=cy+min(h,w)*(turn?.079*sin(t*.46):cfg.path==='wave'?.057*cos(t*.85):lift*.045*sin(t*.78))+
      clamp((pointer.y-cy)*.12,-h*.05,h*.052)*follow;
    const base=min(w*(small?.64:.335),h*(small?.32:.44))/300;
    group.spot=[x,y];
    c.save();if(!paper)c.globalCompositeOperation='screen';c.globalAlpha=lum;
    halo(c,x,y,base*414,en>.45?'#6f4999af':'#263c9c9c');
    halo(c,x-89*base,y+60*base,base*255,'#992e6c44');
    for(const [ox,oy,f,angle,d] of [[-.59,.38,.27,.4,4],[.43,-.26,.38,.31,8],[-.58,-.18,.17,-.3,6],[0,0,1,-.33,0]]){
      if(d>0&&d>2+6*density)continue;
      c.save();
      const age=since-(d?d*.107:0), surge=clamp(1-age/1.9)**2*smooth(age*12);
      const k=base*f;
      if(surge>.01){
        c.globalAlpha=lum*surge*(d?1:.52);
        halo(c,x+ox*base*(small?389:540),y+oy*base*(small?442:553),k*340,'#eb91fecc');
      }
      c.translate(x+ox*base*(small?389:540)+sin(t*.33+d)*k*19,y+oy*base*(small?442:553)+cos(t*1.16+d)*k*10);
      c.rotate(angle+sin(t*.36+d)*.096);
      c.scale(k*(1-.09*surge),k*(1+.074*surge));c.globalAlpha=lum*(d?.38+.19*cos(t*.61+d):1);
      drawMedusa(c,t,surge,d);c.restore();
    }
    if(en>0){c.globalAlpha*=en*.66;halo(c,x,y,base*440,'#83faffaa')}
    c.restore();
  }

  function reaction(s,group){
    const {ctx:c,t,w}=s,{touch,subject}=group.cfg;
    if(!s.pulses.length)return;
    for(const hit of s.pulses){
      const a=(t-hit.time)/1.33;if(a>=1)continue;
      c.save();c.translate(hit.x,hit.y);
      if(!paper)c.globalCompositeOperation='screen';
      if(touch==='glow'&&subject!=='jelly'){
        c.save();c.globalAlpha*=(1-a)**2*.75;
        halo(c,0,0,min(w*.85,435),accent);c.restore();
      }
      for(let j=0;j<3;j++){
        const p=clamp(a-j*.115);
        if(!p)continue;
        const size=(2-p)*p*min(w*.47,245);
        c.globalAlpha*=(1-p)**2;
        c.strokeStyle=j?accent:ink;c.lineWidth=1.4;
        c.beginPath();c.ellipse(0,0,size,size*.81,.08,0,TAU);c.stroke();
      }
      c.restore();
    }
    if(touch==='ripple')return;
    const spray=touch==='scatter',trail=touch==='trails';
    const bubbles=touch==='bubbles'||spray&&subject==='fish'||touch==='glow'&&subject==='jelly';
    bursts(s,release,{lift:spray?176:89,width:spray?398:120,life:3.1,gravity:spray?71:0},(ctx,u,age)=>{
      if(bubbles)return bubble(ctx,(1+u.c**3*8)*(1+.11*sin(u.a*100+age*10)));
      ctx.rotate(u.b*18+age*1.6);
      if(trail){
        ctx.strokeStyle=accent;ctx.lineWidth=.5+u.e*1.5;
        ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(6,14,3,38*u.a);ctx.stroke();
      }
      if(spray&&subject!=='jelly'){ctx.scale(16,16);shape(ctx,u,t,subject)}
      else {ctx.fillStyle=u.c>.5?ink:accent;disc(ctx,1+u.a*2)}
    });
  }
  function render(s){
    const {ctx:c,w,h,pointer}=s;
    if(!w||!h)return;
    const small=w<=800&&h>w;
    const r=areas.map(el=>el.getBoundingClientRect());
    const centers=r.map(box=>(box.top+box.bottom-h)*.5);
    const phase=clamp(-centers[1]/(centers[2]-centers[1]));
    const arrival=clamp(-r[0].top/max(1,centers[1]-r[0].top));
    const abyss=clamp(-centers[2]/(r[3].top-62-centers[2]));
    const depart=smooth((1.22*h-r[4].top)/(.54*h));
    const m=plan.meter==='depth'?[0,120,500,1000]:[0,33,67,100];
    const depth=Math.round(m[0]+arrival*(m[1]-m[0])+phase*(m[2]-m[1])+abyss*(m[3]-m[2]));
    const landmark=r[4].top<95?'pale':r[0].top<-60?'sunk':'top';
    if(landmark!==lastLandmark){
      head.classList.toggle('sunk',landmark!=='top');head.classList.toggle('pale',landmark==='pale');lastLandmark=landmark;
    }
    if(lastDepth!==depth){
      readout.textContent=depth.toLocaleString('en-US');
      scaleMark.style.setProperty('--level',depth/m[3]*100+'%');
      gauge.classList.toggle('deep',depth>m[3]*.032);lastDepth=depth;
    }
    gauge.classList.toggle('off',r[4].top<.84*h);
    gauge.classList.toggle('final',small&&abyss>.7);
    if(r[4].top<0)return;
    const top=1-smooth(1.37*arrival);

    const focus=smooth(arrival),below=smooth(phase);
    const weights=[1-focus,focus*(1-below),below*(1-smooth(abyss*1.8))];
    const active=groups[weights.indexOf(max(...weights))];
    const enabled=abyss>.7 ? plan.collectionMotion : active.cfg.enabled;
    const t=enabled?s.t:0;
    const mouse=pointer.engaged*smooth(1.1-arrival);
    stage.style.setProperty('--water',top.toFixed(3));
    stage.style.setProperty('--ambient',(focus*(1-phase)*.92).toFixed(3));
    stage.style.setProperty('--zoom',(1+.012*(1-cos(t*.43))+(s.paused?0:.15*arrival)).toFixed(4));
    stage.style.setProperty('--drift',(-h*arrival*(s.paused?0:.27)+3*sin(t*.7)).toFixed(1)+'px');
    photo.style.translate=s.paused||!enabled?'0px 0':(mouse*clamp(1-2*pointer.x/w,-1,1)*7).toFixed(1)+'px 0';

    const water=groups.reduce((a,g,i)=>a+(['fish','jelly'].includes(g.cfg.subject)||g.cfg.touch==='bubbles'?weights[i]:0),0);
    if(water>.005)caustics(c,w,h,t,water*(1-below)*(.88+.1*sin(t)));
    for(const group of groups){
      const {cfg,i,speed,density,units,count}=group,opacity=weights[i];
      if(opacity<.002)continue;
      const centered=i===1||i===0&&plan.layout==='center';
      group.cx=w*(small||centered?.5:i===0&&plan.layout==='right'?.31:.69);
      group.cy=h*(small?.293:centered?.5:.4)+(s.paused?0:centers[i]*.39);
      group.small=small;
      const time=cfg.enabled?s.t*speed:0;
      if(i===0 && plan.emblem)emblem(c,group,time,w,h,opacity*(centered&&!small?.32:1));
      const pulses=cfg.enabled?s.pulses.filter(hit=>hit.section===i):[];
      if(cfg.subject==='jelly')constellation(s,group,time,opacity);
      else{
        group.spot=i===1?[w*.43,h*.715]:cfg.path==='wave'&&i===0?[w*.45,h*(small?.48:.78)]:[group.cx,group.cy];
        const amount=Math.round(count*density*(small?.63:1));
        const settings={reach:small?96:158,force:cfg.touch==='scatter'?2.33:1.65,damping:5.8,stiffness:16,amount};
        c.save();c.globalAlpha=opacity;
        flow({...s,pulses,dt:cfg.enabled?s.dt:0},units,settings,
          u=>route(group,u,time,w,h),(ctx,u)=>shape(ctx,u,time,cfg.subject));
        c.restore();
      }
      if(pulses.length){c.save();c.globalAlpha=opacity;reaction({...s,pulses},group);c.restore()}
    }
    drift({...s,t},dust,{rise:16,wobble:16,wind:6,size:1.7,alpha:.7-.4*depart,shift:s.paused?0:-h*(arrival*.6+phase*.64+abyss*.48)},(ctx,u,time,size)=>{
      ctx.fillStyle=u.d<.72?ink:accent;disc(ctx,size*(u.a+.21));
    });
    if(water>.01)drift({...s,t},foam,{rise:41,wind:-3,wobble:22,size:4.1,alpha:water*.57,shift:s.paused?0:-depth*.73},(ctx,u,time,r)=>bubble(ctx,r));
  }
  const scene=createStage($('.stage canvas'),render,stopped=>{
    controls.setAttribute('aria-label',stopped?'動きを再生':'動きを止める');
    controls.setAttribute('aria-pressed',String(stopped));
  });
  controls.onclick=()=>scene.pause(!scene.paused);

  function trigger(section,x,y){
    const group=groups[keys.indexOf(section)];
    if(scene.paused||!group?.cfg.enabled)return;
    if(x==null)[x,y]=group.spot||[innerWidth*.5,innerHeight*.5];
    group.lit=scene.time;
    scene.pulse(x,y,group.i);
  }
  for(const el of document.querySelectorAll('.water')){
    el.addEventListener('click',e=>{
      if(!e.target.closest('a,button'))trigger(el.id,e.clientX,e.clientY);
    });
  }
  scene.trigger=trigger;
  return scene;
}
