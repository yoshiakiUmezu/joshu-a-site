// The plan supplies shapes, timing, paths and touch responses. No genre dispatch.
function mountStage(plan){
  const $=q=>document.querySelector(q),{PI,sin,cos,min,max}=Math,TAU=PI*2;
  const stage=$('.stage'),photo=$('.surface-photo'),head=$('header'),gauge=$('.gauge'),scaleMark=$('.ruler'),readout=$('.depth b');
  const keys=['hero','story','aside'],controls=$('.pause'),areas=[...keys,'collection','contact'].map(id=>$('#'+id));
  const storyText=$('#story .scene-text');
  const frames=[...document.querySelectorAll('.art-space')];
  const front=$('.front-plate');
  const copy=[...document.querySelectorAll('.water h1,.water .sub,.scene-text,.bill,.cuts,.animal')];
  const photoCover=!document.body.classList.contains('abstract');
  const paper=plan.palette==='paper',ink=paper?'#33251e':'#ffffff',accent=plan.subColor;
  const dust=seeds(138,59),foam=seeds(20,803),release=seeds(26,509);
  const groups=keys.map((key,i)=>{
    const cfg=plan[key],fish=cfg.subject==='fish';
    const count=fish?(i===0?100:248):54;
    const artwork=cfg.subject==='glyph'&&cfg.artwork&&createKinetic(cfg.artwork);
    return {cfg,i,count,artwork,units:seeds(count,73+i*8),speed:{slow:.66,flow:1,quick:1.53}[cfg.pace],
      density:{sparse:.34,full:.68,dense:1}[cfg.density],lit:-10};
  });
  const navLinks=head.querySelectorAll('nav a'),faq=$('#faq'),experience=$('#experience');
  let lastLandmark='',lastDepth=-1,lastLink='';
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
    if(subject==='coffee'){
      c.rotate(.47);c.lineWidth=.052;
      const bean=c.createLinearGradient(-.5,0,.5,.1);
      bean.addColorStop(0,'#c68643');bean.addColorStop(.53,'#703c23');bean.addColorStop(1,'#31170e');
      c.fillStyle=bean;c.strokeStyle='#ffc686c9';
      c.beginPath();c.ellipse(0,0,.43,.27,0,0,TAU);c.fill();c.stroke();
      c.beginPath();c.moveTo(-.4,0);c.bezierCurveTo(-.14,-.19,.14,.19,.41,0);c.stroke();
      return;
    }
    const blossom=subject==='flower';
    subject=parts[subject]||subject;
    const flutter=sin(u.b*21+t*1.2);
    if(subject==='spark'){c.save();c.globalAlpha*=.44;halo(c,0,0,1.3,accent);c.restore()}
    if(['leaf','petal','grain'].includes(subject))c.scale(1,.36+.72*Math.abs(flutter));
    c.scale(.01,.01);c.translate(-50,-50);
    const g=c.createLinearGradient(12,0,72+flutter*10,93);
    g.addColorStop(0,blossom?'#fff3dc':u.b>.55?ink:accent);
    g.addColorStop(.54,blossom?'#fc9d98':accent);g.addColorStop(1,blossom?'#d74977':plan.mainColor);
    c.fillStyle=g;c.fill(shapes[subject],'evenodd');
    c.strokeStyle=ink;c.globalAlpha*=.57;c.lineWidth=1.3;c.stroke(shapes[subject]);
    if(veins[subject]){c.lineWidth=subject==='grain'?5:1.45;c.stroke(veins[subject])}
  }
  // When a graphic cover uses only small particles, anchor them to the brand's own contour.
  function emblem(c,group,t,w,h,opacity){
    const size=group.size*.6;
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
    const {i,cfg,small,cx,cy}=group,fish=cfg.subject==='fish',story=i===1,wide=story&&!folio&&!poster;
    const a=wrap(u.a+t*(.041+u.c*.01)),q=.65*u.b+.35*u.e-.5;
    const far=u.i%4===0,z=.27+u.c*.82;
    const bend=a*TAU*1.16+t*.42+(far?3:0);
    let x,y,angle=0,dir=1;
    if(cfg.path==='wave'){
      x=w*(1.09-1.18*a);
      const y0=(small?.48:.78)+q*.135+sin(a*6.3+t*.43)*.043+(far?-.105:0);
      const y1=.5+(far?-.25:.256)+.092*sin(bend)+.109*q*(1.5+cos(bend))+.052*(u.d-.5);
      y=(wide?h*y1:i!==0?cy+h*(.07*sin(bend)+q*.22):h*y0)+sin(t*2+u.d*54)*4;
      angle=-.1*cos(a*6.3+t*.43)-(story?.42:0)*cos(bend)+.09*sin(3*t+u.e*22);
      dir=-1;
    }else if(cfg.path==='orbit'||cfg.path==='spiral'){
      const spiral=cfg.path==='spiral',r=spiral?.19+u.b:1+q*.6;
      const theta=(spiral?u.b*9+u.i%3*TAU/3:u.a*TAU)+t*(.27+.11*u.d);
      const rx=w*(wide?.46:small?.39:.205)*r,ry=h*(wide?.36:small?.178:.22)*r;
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
    const scale=fish?(small?18:26)*z*(story?1.25:.83):min(w,h)*.064*z;
    if(!fish){angle=cfg.subject==='note'?.35*sin(bend):angle+sin(t*.69+u.d*22);dir=1}
    const distance=Math.hypot((x-cx)/w,(y-cy)/h);
    const fade=parts[cfg.subject]||cfg.subject==='glyph';
    const center=wide?1-.8*smooth(1-Math.abs(.5-y/h)*4):
      (fade?.54:1)*(1-.83*smooth((distance-.25)*6));
    return {x,y,angle,scale,dir,alpha:clamp((far?.41:.79)*z*center)};
  }
  function constellation(s,group,t,lum){
    const {ctx:c,w,h,pointer}=s;
    const {cfg,cx,cy,small,density}=group;
    const since=group.scrub??(s.t-group.lit),en=clamp(1-since/2.1)**2;
    const follow=s.paused||!cfg.enabled?0:smooth(pointer.engaged)*lum;
    const turn=cfg.path==='orbit'||cfg.path==='spiral';
    const lift=cfg.path==='rise'?-1:1;
    const x=cx+min(w,h)*(turn?.088*cos(t*.46):.04*sin(t*.49))+clamp((pointer.x-cx)*.17,-w*.09,w*.09)*follow;
    const y=cy+min(h,w)*(turn?.079*sin(t*.46):cfg.path==='wave'?.057*cos(t*.85):lift*.045*sin(t*.78))+
      clamp((pointer.y-cy)*.12,-h*.05,h*.052)*follow;
    const base=group.size*.78/300;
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

  // Subjects share a 300-unit drawing space. A tap sets off a short
  // impulse in the illustration itself, in addition to the chosen particle effect.
  const parts={coffee:'grain',flower:'petal',vinyl:'note',planet:'spark',book:'spark',bread:'grain'};
  // Fit both compact and wide silhouettes to the same engraving area.
  const coords=plan.glyph.match(/[\d.]+/g).map(Number);
  const xs=coords.filter((_,i)=>!(i%2)),ys=coords.filter((_,i)=>i%2);
  const gw=max(...xs)-min(...xs),gh=max(...ys)-min(...ys);
  const grain=seeds(180,33);
  function illustrate(s,group,t,opacity){
    const {ctx:c,w,h,pointer:p}=s,{cfg,cx,cy,size,density}=group;
    const age=group.scrub??(s.t-group.lit),burst=smooth(age*4)*smooth(1-age/2.5);
    const track=s.paused||!cfg.enabled?0:p.engaged*size*.043;
    const x=cx+clamp((p.x-cx)/size,-1,1)*track;
    const y=cy+clamp((p.y-cy)/size,-1,1)*track+size*.017*sin(t*1.25);
    group.spot=[x,y];
    c.save();c.globalAlpha=opacity;c.translate(x,y);c.scale(size/300,size/300);
    c.lineCap='round';c.lineJoin='round';
    if(group.artwork){
      if(!frames.length&&!photoCover&&!folio&&!poster){
        // A moving light field connects the three planes during an immersive scroll.
        const z=1-opacity;
        c.save();
        c.rotate(-.23+.1*sin(t*.4)+z*.65);
        const flare=c.createRadialGradient(0,0,6,0,0,199);
        flare.addColorStop(0,accent+'63');flare.addColorStop(1,accent+'00');
        c.fillStyle=flare;c.fillRect(-200,-200,400,400);
        for(let i=0;i<8;i++){
          const offset=sin(t*.53+i*.13)*17;
          c.beginPath();
          c.moveTo(-326,offset+i*3+96);
          c.bezierCurveTo(-158,-130+i*12+offset,128,180-i*8-offset,350,-65+i);
          c.lineWidth=i===3?1.6:.7;
          c.strokeStyle=accent+(i===3?'b0':'48');
          c.setLineDash(i===3?[1,9]:[20+i*8,5+i]);
          c.lineDashOffset=-t*(15+i*3)-z*96;
          c.stroke();
        }
        c.restore();
        if(!s.paused&&cfg.enabled){c.scale(1+.42*z,1+.42*z);c.rotate(z*.32)}
      }
      group.artwork(c,t,burst,age,accent,ink,density);
      c.restore();return;
    }
    const gradient=(g,...colors)=>{
      colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
      return g;
    };
    const band=(x,y,...colors)=>gradient(c.createLinearGradient(-x,-y,x,y),...colors);
    const stroke=(color,d=1)=>{c.strokeStyle=color;c.lineWidth=d;c.stroke()};
    const fill=color=>{c.fillStyle=color;c.fill()};
    const oval=(x,y,r,b,color,edge,d)=>{
      c.beginPath();c.ellipse(x,y,r,b,0,0,TAU);
      if(color)fill(color);if(edge)stroke(edge,d);
    };
    const curve=(color,d,...coords)=>{
      c.beginPath();c.moveTo(coords[0],coords[1]);c.bezierCurveTo(...coords.slice(2));stroke(color,d);
    };
    const gold=band(78,12,'#8a4519','#f9cc77','#fffbe9','#cb8829','#fff3be');
    const overlay=group.i===0&&photoCover;
    if(!overlay)halo(c,0,0,204,accent+'47');
    if(cfg.subject==='book'||cfg.subject==='bread')drawObject(cfg.subject,c,t,burst,accent,ink);
    if(cfg.subject==='glyph'){
      const r=126+burst*12,phase=t*.27;
      c.save();c.rotate(phase);
      oval(0,0,r,r,null,ink+'4f',.55);
      c.setLineDash([.6,5]);oval(0,0,r+6,r+6,null,accent+'cb');c.setLineDash([]);
      for(let i=0;i<3;i++){
        c.rotate(TAU/3);
        oval(r,0,3,3,gold);
        c.beginPath();c.arc(0,0,r,.12,.54);stroke(accent,2);
      }
      c.restore();
      const k=188/max(24,gw,gh),mark=shapes.glyph;
      c.scale(k,k);c.rotate(.075*sin(t*.72)+burst*.15);
      c.translate(-min(...xs)-gw/2,-min(...ys)-gh/2);
      const x=min(...xs),y=min(...ys),shift=.5+.42*sin(t*1.28);
      const glaze=gradient(c.createLinearGradient(x,y,x+gw,y),
        '#271926',accent,'#ffdda8',accent,'#432b35','#d29559');
      c.fillStyle=glaze;c.fill(mark,'evenodd');
      c.strokeStyle=ink+'6a';c.lineWidth=.7;c.stroke(mark);
      c.save();c.clip(mark,'evenodd');
      const glint=gradient(c.createLinearGradient(x,y,x,y+gh),
        '#20141ed5','#eec98b2b',accent+'48','#27162691','#ffd58955');
      c.fillStyle=glint;c.fillRect(0,0,100,100);
      for(let i=-4;i<54;i++){
        const a=i/48,z=y+a*gh,v=sin(a*7+t)*.055*gh;
        const color=i%11===0?'#fbdda6dc':i%3?'#fff1be8a':'#430f164d';
        curve(color,i%11?.31:.9,x,z,x+.26*gw,z+v,x+.78*gw,z+v+gh*.22,x+gw,z);
      }
      for(const f of grain)oval(x+f.a*gw,y+f.b*gh,f.c*.46,f.c*.28,f.d>.5?'#ffd697ac':'#300d244a');
      const gleam=gradient(c.createLinearGradient(shift*gw-15+x,y,shift*gw+15+x,y+6),
        '#fffcdd00',burst>.15?'#fffad9d4':'#ffe9ab68','#fffcdd00');
      c.fillStyle=gleam;c.fillRect(0,0,100,100);
      c.restore();
    }
    if(cfg.subject==='coffee'){
      const porcelain=band(72,54,'#fff9d9','#f7e8cd','#e2d2bc','#a18069','#775448');
      c.translate(-7,14);c.rotate(-.095);
      oval(3,56,124,50,'#2010124d');
      oval(0,47,125,50,porcelain,gold,2);
      for(const r of [112,84,79])oval(0,46,r,r*.37,null,'#926648a6');
      oval(9,52,67,25,'#4b200e55');
      oval(88,1,32,27,null,'#a88c7d',14);
      oval(86,-3,32,27,null,porcelain,11);
      oval(86,-3,32,27,null,gold,2);
      oval(0,50,46,17,porcelain,gold,2);
      const bowl=new Path2D('M-91 -30 C-86 84 82 89 91 -30Z');
      c.fillStyle=band(84,5,'#967566','#fff3d5','#fffdea','#f2e4cc','#cfb8a1','#967060','#694b3a');c.fill(bowl);
      for(let i=-7;i<=7;i++){
        const k=i*.184;
        curve('#90634455',.78,sin(k)*88,-23*cos(k)-3,sin(k)*85,6,sin(k)*57,40,sin(k)*34,46+8*cos(k));
      }
      oval(0,-30,91,37,porcelain,gold,2.4);
      oval(0,-29,84,32,band(0,40,'#553427','#fff3c7'));
      oval(0,-25,82,28,band(0,46,'#301514','#763412','#ecae52'));
      c.save();c.translate(0,-25);c.scale(1,.335);
      c.rotate(.78+.43*sin(.78*t)+burst*2.1);c.beginPath();
      for(let i=0;i<155;i++){
        const a=i*.157,r=15+i*.41+sin(a*3+t)*2;
        c.lineTo(r*cos(a),r*sin(a));
      }
      stroke('#ffc473ad',4);
      const cream='#fff3ce';
      for(let i=0;i<7;i++){
        const z=i*12-38,b=37+19*sin(i*.58)+sin(i*.8+t)*3;
        for(const sign of [-1,1])curve(cream,5.85,0,z,sign*b,z-26,sign*b,z-2,sign*6,z-13);
      }
      curve(cream,3.6,0,-47,-3,-24,2,17,0,45);
      c.fillStyle=cream;
      c.fill(new Path2D('M0 43C-35 30 -14 61 0 50C16 61 32 30 0 43Z'));
      c.restore();
      const steam=gradient(c.createLinearGradient(0,-28,0,-167),paper&&!overlay?'#8d4a2840':'#fffdeb65','#fff6e854','#fff7eb00');
      for(let i=0;i<9;i++){
        const x=(i%3-1)*27+3*sin(i*4),z=24*sin(t*1.72+i*1.86);
        curve(steam,1+i*.63,x,-35,x-z,-90,x+z*1.6,-119,x-2*z,-171);
      }
      if(burst>.01){
        const pour=gradient(c.createLinearGradient(0,-206,0,-29),'#f1c48200','#a26216','#ffdb8b');
        curve(pour,10*burst,-22,-204,17,-106,2,-108,0,-25);
        oval(0,-25,21*burst,7*burst,'#fff4df');
      }
    }
    if(cfg.subject==='flower'){
      c.rotate(.058*sin(t*.92)+burst*.09);
      const stem=band(50,80,'#bfd781','#5e994e','#3f6047','#d8c28a');
      curve(stem,4,-74,145,-26,69,98,56,29,-122);
      curve(stem,2,52,-38,66,-64,102,-80,121,-72);
      curve(stem,3,-6,82,-40,48,-95,100,-114,14);
      const leaf=new Path2D('M0 0Q-31 -42 4 -80Q31 -37 0 0');
      for(const [x,y,z,k] of [[33,20,1.54,1.22],[-20,95,-1.4,1.22],[48,-39,.21,1.21],[0,78,.96,1.33],[-86,61,-.27,1],[39,35,2.1,.92]]){
        c.save();c.translate(x,y);c.rotate(z+.096*cos(t*1.6+x));c.scale(k,k);
        c.fillStyle=band(14,0,'#204048','#506e36','#bed679');c.fill(leaf);
        curve('#cbe592ae',.95,0,0,4,-24,-7,-39,4,-78);
        for(let j=0;j<7;j++)for(const n of [-1,1]){
          const v=-7*j-6;curve('#cedc8788',.45,0,v,n*6,v-10,n*9,v-7,n*12,v-15);
        }
        c.restore();
      }
      for(const [x,y,k] of [[46,-101,.4],[91,-60,.32],[-91,35,.46],[-12,-16,1]]){
        c.save();c.translate(x,y);c.scale(k,k);
        const petal=new Path2D('M0 1 C-54 -58 -28 -115 -5 -96 Q6 -84 17 -97 C46 -76 22 -35 0 1');
        for(let i=21;i>=0;i--){
          const a=i*2.4+sin(t+i)*.058;
          const length=(.3+i*.035)*(.81+burst*.23+.09*sin(t*1.58+a));
          c.save();c.rotate(a);c.scale(.72+.32*burst,length);
          c.fillStyle=gradient(c.createLinearGradient(0,0,8,-100),'#832549',i%2?'#e7577d':'#ff968d','#ffede5');
          c.fill(petal);c.strokeStyle='#ffdfbe9c';c.lineWidth=.85;c.stroke(petal);
          for(const j of [-1,0,1])curve('#ffead0a6',.75,0,-4,j*16,-49,j*16,-40,j*11,-85);
          c.restore();
        }
        for(let i=0;i<40;i++){
          const a=i*2.4+t*.32,d=3+Math.sqrt(i)*2.5;
          oval(d*sin(a),d*cos(a),2,2.7,i%4?'#ffdf68':'#9d4730');
        }
        c.restore();
      }
    }
    if(cfg.subject==='vinyl'){
      const chrome=band(87,26,'#928983','#fffce5','#96837b','#f8f4ed');
      c.rotate(-.17);
      const pulse=t*2.4+burst*.8;
      for(let i=0;i<114;i++){
        c.rotate(TAU/114);
        const amp=(1+cos(i*.7+sin(pulse)*5))*(5+4*sin(i*.33-pulse*4))*(1+burst*1.4);
        c.beginPath();c.moveTo(0,118);c.lineTo(0,122+amp);stroke(i%6?accent:ink,1.8);
      }
      oval(0,0,112,112,'#11111d',chrome,3);
      c.save();c.rotate(t*1.7+burst*1.85);
      for(let i=43;i<111;i+=1.55)oval(0,0,i,i,null,i%11<2?'#98a2b5aa':'#868ead4a',.65);
      const shine=c.createConicGradient(.22,0,0);
      for(const a of [.1,.6]){
        shine.addColorStop(a-.09,'#c4eaff00');shine.addColorStop(a,'#ffffef63');shine.addColorStop(a+.08,'#b0b2e900');
      }
      oval(0,0,109,109,shine);
      oval(0,0,40,40,band(30,10,accent,'#ef4924'),gold);
      c.beginPath();c.arc(0,0,34,.22,2.9);stroke('#fdf4d9',1.4);
      for(let i=-6;i<=6;i++){
        oval(i*4,-19,1.1,3+2*cos(i*2),i%2?'#382627':'#fff7e9');
      }
      oval(0,0,4,4,chrome,'#282839');c.restore();
      c.translate(119,-75);c.rotate(.36+.16*sin(t*.55)+.19*burst);
      oval(0,0,19,19,chrome,'#5c4549',2);
      curve('#26202070',12,4,4,10,84,6,74,-17,110);
      curve(chrome,8,0,-4,5,79,0,69,-23,100);
      curve('#fffefe',1.1,-2,-4,3,79,-2,69,-25,100);
      oval(0,0,10,10,'#272741',gold,2);
      c.translate(-24,100);c.rotate(.7);c.fillStyle=chrome;c.fillRect(-7,-7,14,27);
      c.fillStyle=accent;c.fillRect(-4,10,8,7);
    }
    if(cfg.subject==='planet'){
      c.rotate(-.38+burst*.2+sin(t*.64)*.05);
      const tilt=.29+.065*sin(t*.62)+.12*burst;
      halo(c,-26,-12,174,'#ffa6738c');
      for(const front of [false,true]){
        if(front){
          c.save();oval(0,0,79,79,'#f3be78');c.clip();
          for(let j=0;j<48;j++){
            const y=j*3.36-80;
            curve(['#b45841','#ffc480','#ffdc99','#c6754f','#ffd8ba','#ea866a'][j%6],3+j%4,
              -80,y,-35,y+16*sin(t*.8+j*.24),18,y-cos(j*.22+t)*16,80,y);
          }
          const shade=c.createRadialGradient(-47,-39,0,-34,-26,119);
          oval(0,0,80,80,gradient(shade,'#fff5acdd','#ffce6036','#6b234b4f','#1d1448fa','#cda685'));
          c.restore();
        }
        for(let k=0;k<37;k++){
          const r=87+1.6*k;
          if(k===17||k===18||k===31)continue;
          c.beginPath();c.ellipse(0,0,r,r*tilt,0,front?0:PI,front?PI:TAU);
          stroke(k%3===1?gold:k%4?'#ffd2b493':accent,.73+.57*cos(k*6));
        }
        for(let i=0;i<3+density*3;i++){
          const a=i*2.4+t*(.53+i*.095)+burst*1.94;
          if((sin(a)>0)!==front)continue;
          const r=119+7*i,x=r*cos(a),y=r*tilt*sin(a)+28*sin(a+i);
          const d=i?4+i*.58:13;
          oval(x,y,d,d,gradient(c.createRadialGradient(x-d*.52,y-d*.25,0,x,y,d),'#fffde6',accent,'#35294c'),accent,.6);
        }
      }
    }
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
        c.save();c.globalAlpha*=(1-a)**2*(paper||folio ? .16 : .58);
        halo(c,0,0,min(w*.85,435),accent);c.restore();
      }
      if(!group.artwork||touch==='ripple')for(let j=0;j<3;j++){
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
  // Centers and maximum spans correspond to the open space next to the text in each layout.
  const right=plan.layout==='right',folio=plan.format==='folio',poster=plan.format==='poster';
  const continuous=!frames.length&&!folio&&!poster;
  const placements=folio?[[right?.28:.72,.52,.42],[.30,.50,.38],[.70,.50,.38]]:
    poster?[[right?.31:.69,.50,.48],[.50,.35,.46],[.33,.53,.42]]:
    [[right?.29:.71,.46,.41],[.81,.52,.245],[.70,.48,.4]];
  function render(s){
    const {ctx:c,w,h,pointer}=s;
    if(!w||!h)return;
    const small=w<=800&&h>w;
    const r=areas.map(el=>el.getBoundingClientRect());
    const edge=experience?.getBoundingClientRect()??r[4];
    const reading=copy.map(el=>[el,el.getBoundingClientRect()]);
    if(experience){
      const value=s.paused||experience.hasAttribute('data-still')?'1':clamp((h-edge.top)/(.68*h)).toFixed(3);
      if(experience.style.getPropertyValue('--visit')!==value)experience.style.setProperty('--visit',value);
      if(edge.top<h*.87)experience.classList.add('entered');
    }
    const bodyBounds=!frames.length&&groups[1].artwork&&!folio&&!poster&&storyText.getBoundingClientRect();
    if(frames.length&&!folio&&!poster)r.forEach(({top,height},i)=>{
      const enabled=i<3?groups[i].cfg.enabled:i===3?plan.collectionMotion:plan.contactMotion;
      const progress=s.paused||!enabled?'.5':clamp((h-top)/(h+height)).toFixed(4);
      if(areas[i].style.getPropertyValue('--progress')!==progress)areas[i].style.setProperty('--progress',progress);
    });
    const centers=r.map(box=>(box.top+box.bottom-h)*.5);
    const phase=clamp(-centers[1]/(centers[2]-centers[1]));
    const arrival=clamp(-r[0].top/max(1,min(centers[1],centers[3])-r[0].top));
    const abyss=continuous ? clamp(-centers[2]/(r[3].top-62-centers[2])) : 0;
    const depart=smooth((1.22*h-r[4].top)/(.54*h));
    const m=plan.meter==='depth'?[0,120,500,1000]:[0,33,67,100];
    const depth=Math.round(!continuous ? m[3]*clamp(-r[0].top/max(1,edge.top-r[0].top-h)) :
      m[0]+arrival*(m[1]-m[0])+phase*(m[2]-m[1])+abyss*(m[3]-m[2]));
    const landmark=r[4].top<95?'pale':r[0].top<-60?'sunk':'top';
    const activeSection=r.findIndex(box=>box.top<=h*.42&&box.bottom>h*.42);
    const link=activeSection===4 ? (faq.getBoundingClientRect().top<h*.42?'#faq':'#contact') :
      experience&&edge.top<=h*.42&&edge.bottom>h*.42?'#experience':
      activeSection>0?'#'+areas[activeSection].id:'';
    if(link!==lastLink){
      for(const a of navLinks)if(a.hash===link)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');
      lastLink=link;
    }
    if(landmark!==lastLandmark){
      head.classList.toggle('sunk',landmark!=='top');head.classList.toggle('pale',landmark==='pale');lastLandmark=landmark;
    }
    if(lastDepth!==depth){
      readout.textContent=depth.toLocaleString('en-US');
      scaleMark.style.setProperty('--level',depth/m[3]*100+'%');
      gauge.classList.toggle('deep',depth>m[3]*.032);lastDepth=depth;
    }
    gauge.classList.toggle('off',edge.top<.84*h);
    gauge.classList.toggle('final',small&&abyss>.7);
    if(edge.top<0)return;
    const top=1-smooth(1.37*arrival);

    const focus=smooth(arrival),below=smooth(phase);
    // A spread may place the index before or between the illustrated chapters.
    // Anchor each drawing to its own page, including when two pages are visible.
    const boxes=frames.map(el=>el.getBoundingClientRect());
    const weights=boxes.length ? boxes.map(box=>smooth(min(box.bottom,h-box.top)/max(1,box.height*.52))) :
      !continuous ? r.slice(0,3).map(box=>smooth(min(box.bottom,h-box.top)/h)) :
      [1-focus,focus*(1-below),below*(1-smooth(abyss*1.8))];
    const active=groups[weights.indexOf(max(...weights))];
    const enabled=abyss>.7||!weights.some(Boolean) ? plan.collectionMotion : active.cfg.enabled;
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
      const {cfg,i,speed,density,units,count,artwork}=group,opacity=weights[i];
      // Demonstrate each action once after the reader settles on its chapter.
      // A manual tap takes precedence. Scene time stops when the tab or animation rests.
      if (!s.paused && cfg.enabled && group.lit<0) {
        const settled = active===group && opacity>.84 && !depart && Math.abs(centers[i])<h*.34;
        if (!settled) group.arrival=undefined;
        else if (s.t-(group.arrival??=s.t) > (i ? .55 : 1.35)) trigger(keys[i]);
      }
      if(opacity<.002)continue;
      const centered=!frames.length&&!folio&&!poster&&(i===1||i===0&&plan.layout==='center');
      const [px,py,span]=placements[i];
      const stacked=small||i===0&&!poster&&!folio&&w/h<=1.2;
      group.cx=w*(stacked?.5:px);
      group.cy=h*(stacked?centered&&i===1?.84:.31:py)+(s.paused?0:centers[i]*.48);
      group.size=stacked?min(w*.71,h*(centered&&i===1?.21:.366)):min(w*span,h*(poster&&i===1?.40:.56));
      if(stacked&&i===0&&h<=650&&(folio||poster)){
        group.size=min(group.size,h*.27);
        group.cy-=h*.015;
      }
      if(centered&&!stacked&&i===0){group.cx=w*.82;group.size=min(group.size,w*.23)}
      const plate=boxes[i]||i===0&&front?.getBoundingClientRect();
      if(plate){
        const {left,top,width,height}=plate;
        group.cx=left+width/2;
        group.cy=top+height/2;
        group.size=min(width,height)*(s.paused||!cfg.enabled ? 1 : .78+.22*opacity);
      }
      if(artwork&&i===1&&centered){
        if(stacked){
          const room=max(110,(h-bodyBounds.height)*.5);
          group.cy=h+centers[1]-room*.53;
          group.size=min(w*.71,room*.82);
        }else{
          group.cx=w*.81;
          group.size=min(h*.55,w*.27,max(.16*w,1.8*(group.cx-bodyBounds.right)));
        }
      }
      // Treat large drawings as a small moving seal beside a photograph.
      if(!frames.length&&i===0&&photoCover&&(parts[cfg.subject]||cfg.subject==='glyph'||cfg.subject==='jelly')){
        group.cx=w*(stacked?.75:right?.16:.84);
        group.cy+=h*(stacked?.10:.18);
        group.size*=.39;
      }
      group.small=small;
      const time=cfg.enabled?s.t*speed+(group.offset||0):0;
      if(i===0&&!artwork&&plan.emblem&&!parts[cfg.subject])emblem(c,group,time,w,h,opacity);
      const pulses=cfg.enabled?s.pulses.filter(hit=>hit.section===i):[];
      if(cfg.subject==='jelly')constellation(s,group,time,opacity);
      else{
        group.spot=i===1&&centered?[w*.43,h*.715]:!plate&&cfg.path==='wave'&&i===0?[w*.45,h*(small?.48:.78)]:[group.cx,group.cy];
        const amount=Math.round(count*density*(small?.63:1));
        const settings={reach:small?96:158,force:cfg.touch==='scatter'?2.33:1.65,damping:5.8,stiffness:16,amount};
        c.save();c.globalAlpha=opacity*(artwork?.45:1);
        flow({...s,pulses,dt:cfg.enabled?s.dt:0},units,settings,
          u=>route(group,u,time,w,h),(ctx,u)=>shape(ctx,u,time,cfg.subject));
        c.restore();
        if(parts[cfg.subject]||cfg.subject==='glyph')illustrate(s,group,time,opacity);
      }
      if(pulses.length){c.save();c.globalAlpha=opacity;reaction({...s,pulses},group);c.restore()}
    }
    drift({...s,t},dust,{rise:16,wobble:16,wind:6,size:1.7,alpha:.7-.4*depart,shift:s.paused?0:-h*(arrival*.6+phase*.64+abyss*.48)},(ctx,u,time,size)=>{
      ctx.fillStyle=u.d<.72?ink:accent;disc(ctx,size*(u.a+.21));
    });
    if(water>.01)drift({...s,t},foam,{rise:41,wind:-3,wobble:22,size:4.1,alpha:water*.57,shift:s.paused?0:-depth*.73},(ctx,u,time,r)=>bubble(ctx,r));
    // Fade only the canvas behind live type, including while a burst crosses the text.
    for(const [el,{top,left,bottom,width,height}] of reading){
      if(!width||!height||top>h||bottom<0)continue;
      c.save();c.translate(left+width/2,top+height/2);c.scale(width*.8+12,height*.8+12);
      c.globalCompositeOperation='destination-out';
      const shade=c.createRadialGradient(0,0,.67,0,0,1);
      shade.addColorStop(0,el.matches('h1,.bill,.cuts')?'#0009':'#000d');shade.addColorStop(1,'#0000');
      c.fillStyle=shade;c.fillRect(-1,-1,2,2);c.restore();
    }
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
    areas[group.i].querySelector('button')?.classList.add('tapped');
    scene.pulse(x,y,group.i);
  }
  for(const el of document.querySelectorAll('.water')){
    el.addEventListener('click',e=>{
      if(!e.target.closest('a,button'))trigger(el.id,e.clientX,e.clientY);
    });
    const group=groups[keys.indexOf(el.id)],button=el.querySelector('button');
    if(!button)continue;
    // Drag horizontally to explore a mechanical action, leave vertical reading to the browser.
    el.classList.add('playable');
    button.title='押すと再生。左右になぞるか、左右の矢印キーで動きを調整できます';
    button.setAttribute('aria-keyshortcuts','ArrowLeft ArrowRight');
    let start,dragged,skipClick,steps,releaseKey;
    function seek(amount, direction=1){
      // Keep the new pose when the hand lifts, even for particles and
      // dedicated illustrations whose idle motion runs independently.
      group.offset=(group.offset||0)+direction*(amount*1.75-(group.scrub||0));
      group.scrub=amount*1.75;
      el.classList.add('scrub');
      el.style.setProperty('--sweep',amount*100+'%');
      // The heading follows the reader's hand. One update per gesture sample,
      // regardless of the length of the title.
      steps??=el.querySelectorAll('h1 i,.scene-text h2 b').length-1;
      el.style.setProperty('--travel',steps*(direction<0?1-amount:amount));
    }
    function resume(){
      clearTimeout(releaseKey);
      if(group.scrub==null)return;
      group.lit=scene.time-group.scrub;
      group.scrub=undefined;el.classList.remove('scrub');
    }
    button.onkeydown=e=>{
      if(scene.paused||dragged||e.altKey||e.ctrlKey||e.metaKey)return;
      if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;
      e.preventDefault();
      clearTimeout(releaseKey);
      const forward=e.key==='ArrowRight';
      const from=group.scrub==null?(forward?0:1):group.scrub/1.75;
      seek(clamp(from+(forward?.1:-.1)));
    };
    // A short key press can end before the next paint. Let repeated taps
    // continue the same gesture, then ease back as on pointer release.
    button.onkeyup=e=>{
      if(!dragged&&group.scrub!=null&&(e.key==='ArrowRight'||e.key==='ArrowLeft')){
        clearTimeout(releaseKey);
        releaseKey=setTimeout(resume,180);
      }
    };
    button.onblur=()=>{if(!dragged)resume()};
    el.onpointerdown=e=>{
      if(!e.isPrimary)return;
      skipClick=false;
      if(e.button!==0||scene.paused||e.target.closest('a,h1,h2,p'))return;
      resume();dragged=false;start={id:e.pointerId,x:e.clientX,y:e.clientY};
    };
    el.onpointermove=e=>{
      if(e.pointerId!==start?.id||scene.paused)return;
      if(!e.buttons&&!dragged){start=null;return}
      const dx=Math.abs(e.clientX-start.x),dy=Math.abs(e.clientY-start.y);
      if(!dragged){
        if(dy>dx&&dy>8){start=null;return}
        if(dx<8)return;
        dragged=true;el.setPointerCapture(e.pointerId);
        group.lit=scene.time;
      }
      seek(clamp(dx/min(275,innerWidth*.5)),Math.sign(e.clientX-start.x));
    };
    el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>{
      if(e.pointerId!==start?.id)return;
      start=null;
      if(!dragged)return;
      // Touch drags often end without a synthetic click. Always release the
      // keyboard and suppress only a click from this same gesture.
      dragged=false;skipClick=true;
      resume();
    };
    el.addEventListener('click',e=>{
      if(skipClick&&e.detail){skipClick=false;e.stopImmediatePropagation()}
    },true);
  }
  scene.trigger=trigger;
  return scene;
}
