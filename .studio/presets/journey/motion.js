// Interaction and scheduling. The scene supplies its own artwork and its scroll cues.
function createStage(canvas, paint, onRest) {
  const ctx = canvas.getContext('2d', {alpha:true});
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  if(!ctx)return {paused:true,pause(){},pulse(){},get time(){return 0}};
  const pointer={x:-2000,y:-2000,tx:-2000,ty:-2000,engaged:0};
  const s={ctx,w:0,h:0,t:0,dt:0,pointer,pulses:[],paused:motion.matches};
  let raf=0,last=0,dirty=true,visible=true;
  function tick(now){
    raf=0;
    if(document.hidden)return;
    if(!s.paused && !dirty && now-last<23){raf=requestAnimationFrame(tick);return}
    s.dt=s.paused?0:Math.min(.08,(now-(last||now))/1000);
    last=now;s.t+=s.dt;
    pointer.x+=(pointer.tx-pointer.x)*.26;pointer.y+=(pointer.ty-pointer.y)*.26;
    pointer.engaged=Math.max(0,pointer.engaged-s.dt*.48);
    while(s.pulses.length&&s.t-s.pulses[0].time>3.4)s.pulses.shift();
    ctx.clearRect(0,0,s.w,s.h);
    paint(s);dirty=false;
    if(!ctx.isContextLost?.()&&!document.body.classList.contains('painted'))document.body.classList.add('painted');
    if(visible&&!s.paused&&!raf)raf=requestAnimationFrame(tick);
  }
  function request(){dirty=true;if(!raf)raf=requestAnimationFrame(tick)}
  function fit(){
    s.w=canvas.clientWidth;s.h=canvas.clientHeight;
    const d=Math.min(devicePixelRatio||1,1.8,2048/Math.max(s.w,s.h));
    canvas.width=Math.round(s.w*d);canvas.height=Math.round(s.h*d);ctx.setTransform(d,0,0,d,0,0);request();
  }
  function pause(value){
    s.paused=value;last=0;s.pulses.length=0;pointer.engaged=0;
    document.body.classList.toggle('paused',value);
    onRest?.(value);request();
  }
  function follow(e){
    if(s.paused)return;
    if(!pointer.engaged){pointer.x=e.clientX;pointer.y=e.clientY}
    pointer.tx=e.clientX;pointer.ty=e.clientY;pointer.engaged=1;
  }
  function pulse(x,y,section){
    if(s.paused)return;
    if(s.pulses.length>=6)s.pulses.shift();
    s.pulses.push({x,y,time:s.t,section});
    follow({clientX:x,clientY:y});
  }
  addEventListener('pointermove',follow,{passive:true});
  addEventListener('pointerdown',follow,{passive:true});
  addEventListener('scroll',request,{passive:true});
  document.addEventListener('visibilitychange',()=>{last=0;request()});
  canvas.addEventListener('contextlost',()=>document.body.classList.remove('painted'));
  canvas.addEventListener('contextrestored',fit);
  motion.addEventListener('change',()=>pause(motion.matches));
  new ResizeObserver(fit).observe(canvas);fit();pause(motion.matches);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;request()}).observe(canvas);
  return {pause,pulse,request,get time(){return s.t},get paused(){return s.paused}};
}
function seeds(n,seed=73){
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  return Array.from({length:n},(_,i)=>({i,a:random(),b:random(),c:random(),d:random(),e:random(),f:random(),x:0,y:0,vx:0,vy:0}));
}
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const smooth=v=>clamp(v)**2*(3-2*clamp(v));
const wrap=v=>v-Math.floor(v);
// A flow path controls the formation. Every member has its own spring, inertia and escape vector.
function flow(s,list,config,route,draw){
  const {ctx,w,h,t,dt,pointer:p}=s;
  const {amount=list.length,size=1,reach=120,force=1,damping=6,stiffness=12}=config;
  for(let i=0;i<Math.min(list.length,amount);i++){
    const unit=list[i], target=route(unit,t,w,h);
    if(!target)continue;
    let dx=0,dy=0;
    if(p.engaged>0){
      const ax=target.x+unit.x-p.x,ay=target.y+unit.y-p.y;
      const d=Math.hypot(ax,ay)||.001,k=smooth(1-d/reach)*smooth(p.engaged*2)*reach*force;
      dx=ax/d*k;dy=ay/d*k;
    }
    for(const hit of s.pulses){
      const age=t-hit.time;
      if(age>1.6)continue;
      const ax=target.x-hit.x,ay=target.y-hit.y,dist=Math.hypot(ax,ay)||.01;
      const k=smooth(1-Math.abs(dist/reach-age*2.25)/.78)*reach*force*(1-age/1.6);
      dx+=k*ax/dist;dy+=k*ay/dist;
    }
    unit.vx+=((dx-unit.x)*stiffness-unit.vx*damping)*dt;
    unit.vy+=((dy-unit.y)*stiffness-unit.vy*damping)*dt;
    unit.x+=unit.vx*dt;unit.y+=unit.vy*dt;
    const px=target.x+unit.x,py=target.y+unit.y,l=target.scale*size;
    if(px<-l||px>w+l||py<-l||py>h+l)continue;
    ctx.save();ctx.translate(px,py);
    ctx.rotate(target.angle+clamp(unit.vy*.003,-.7,.7)*(target.dir||1));
    ctx.scale(l*(target.dir||1),l);ctx.globalAlpha*=target.alpha;
    draw(ctx,unit,t);ctx.restore();
  }
}
// Reusable point emitters, with optional delayed trails from recent interactions.
function drift(s,list,config,draw){
  const {ctx,t,w,h}=s;
  const {rise=20,wind=2,wobble=18,size=1,alpha=1,shift=0}=config;
  for(const u of list){
    const z=.22+.78*u.c;
    const x=wrap(u.a+(t*wind*z+wobble*Math.sin(u.b*128+t*(.2+u.e*.42)))/w)*w;
    const y=wrap(u.b+(shift*z-t*rise*z)/h)*h;
    ctx.save();ctx.translate(x,y);ctx.globalAlpha*=alpha*(.28+.7*z)*(.76+.23*Math.sin(19*u.d+t*1.7));
    draw(ctx,u,t,size*z);ctx.restore();
  }
}
function bursts(s,list,{lift=85,width=104,life=2.9,gravity=0},draw){
  for(const hit of s.pulses){
    const age=s.t-hit.time;
    for(const u of list){
      const t=age-u.e*.29;
      if(t<=0||t>life)continue;
      const x=(u.a-.5)*width*(1-Math.exp(-t*5))+Math.sin(t*6+u.c*12)*t*6;
      const y=(u.b-.5)*45*(1-Math.exp(-t*6))-lift*t*(.6+u.d)+gravity*t*t;
      s.ctx.save();s.ctx.translate(hit.x+x,hit.y+y);s.ctx.globalAlpha*=smooth(t*12)*smooth((life-t)*1.5);
      draw(s.ctx,u,t);s.ctx.restore();
    }
  }
}
