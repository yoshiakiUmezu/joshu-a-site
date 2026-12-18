// A translucent bell, frilled oral arms and fine trailing filaments.
// Local origin is the centre of the rim. Time in seconds, energy in [0, 1].
function drawMedusa(ctx, time, energy = 0, seed = 0) {
  const {sin, cos, PI, abs, pow} = Math, t = time + seed*3.1;
  const pulse = t*(2.16+.12*sin(seed));
  const phase = pulse + .52*sin(pulse);
  const beat = pow((1+cos(phase))*.5, 1.4);
  const r = 147-24*beat, h = 135+23*beat, depth = 30-9*beat;
  const opacity = ctx.globalAlpha, blue = '#9cefff', ice = '#e0faff', violet = '#ac9cff', rose = '#ff998f';
  const m = ctx.getTransform(), large = Math.hypot(m.a,m.b) > .87;
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  const alpha = a => { ctx.globalAlpha = Math.min(1, a*(1+.34*energy)*opacity); };
  function gradient(g, stops) {
    stops.forEach((v,i) => g.addColorStop(i/(stops.length-1),v));
    return g;
  }
  function halo(x,y,size,...colors) {
    return gradient(ctx.createRadialGradient(x,y,0,x,y,size),colors);
  }
  function curve(points, color, width, a, fill=false) {
    ctx.beginPath();
    for (const p of points) ctx.lineTo(p[0],p[1]);
    alpha(a);
    if(fill){ctx.fillStyle = color; ctx.fill()}
    else {ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke()}
  }
  function glow(x,y,w,color,a) {
    ctx.fillStyle = color;alpha(a);
    ctx.fillRect(x-w/2,y-w/2,w,w);
  }
  function sequence(n,f) {
    const list = [];
    for(let j=0;j<=n;j++) list.push(f(j/n,j));
    return list;
  }
  const light = halo(-22,-54,260,'#7283ff','#2e5fde60','#2656bc00');
  glow(0,-44,620,light,.34+.15*beat+.22*energy);
  // Phi runs from the apex to a fluted rim. Front and back share the same mesh.
  function shell(theta,u) {
    const f = u*PI*.5, a = theta + .019*sin(5*theta+4*u+t);
    const flounce = pow(u,9), fold = sin(24*a+.6*sin(t)+.45*sin(8*a));
    const radial = r*sin(f)*(1+.018*cos(5*a+phase)*u)
      + flounce*(2.5*fold - beat*7 + 3*cos(8*a));
    return [radial*sin(a)+5*sin(f*2+phase)*u,
      -h*cos(f)-depth*cos(a)*sin(f) + flounce*(5*fold+4*cos(8*a)+3*sin(3*a+t))];
  }
  const rim = (front,u=1) => sequence(large?144:70,q=>shell((front?0:PI)+(q-.5)*PI,u));
  const rear = rim(false), front = rim(true);
  const edge = sequence(72,q=>q<=.5?shell(-PI/2,1-2*q):shell(PI/2,2*q-1));
  const dome = edge.concat(rear);
  curve(dome,halo(-33,-50,153,'#42349850','#4760dc95','#50ccff8e','#b3f4ffbf'),0,.67,true);
  curve(rear,blue,7,.08);
  curve(rear,ice,1,.55);
  ctx.globalCompositeOperation='lighter';
  const drift = u => u*(32*sin(.79*t-5*u)+15*sin(1.13*t-8*u+seed));
  const filament = gradient(ctx.createLinearGradient(0,-15,0,340),
    ['#bde8ff','#b3baff','#cc9effbb','#7bb6ff00']);
  // Delayed lateral motion and contraction travel from the attachment to the tip.
  for(let i=0;i<(large?38:17);i++){
    const theta = i*2.4, length = 157+147*sin(17*i+seed)+28*sin(5*i);
    const xo = r*.94*sin(theta), yo = -depth*cos(theta)-10;
    const points = sequence(large?46:24,u=>{
      const flow = 7*u+theta-1.55*t;
      return [xo*(1-.39*u)+drift(u)+u*24*sin(theta+seed)
        + (7+5*u)*sin(flow) + 3*sin(2.5*flow+u*4),
        yo + u*(108+.68*length) + 9*u*cos(flow)];
    });
    curve(points,i%9?filament:rose,.48+.26*cos(theta),.49+.16*cos(theta*2));
  }
  // Twisted ribbons with a finely folded edge.
  const silk = gradient(ctx.createLinearGradient(0,-80,0,268),
    ['#9d2947a8','#f47689','#c482fd','#7789ffda','#6bd2ff2e']);
  for(let k=0;k<(large?5:4);k++){
    const d = k*2.4+.45, len = 235+77*sin(4*d+seed), width=14+5*cos(d);
    const steps=large?105:49, folds=large?6:3;
    let prev;
    for(let j=0;j<=folds;j++){
      const f = j/folds*2-1;
      const arm = sequence(steps,u=>{
        const a = d+u*14-1.2*t+sin(7*u+d-t*.83);
        const frill = sin(40*u+.9*f-t*1.6+d)+.18*sin(79*u+d-t);
        const span = width*(.7+u*2)*pow(1-u,.66);
        return [
          r*.28*sin(d)*(1-.18*u)+drift(u)+sin(a*.66)*(7+10*u)
            + span*(cos(a)*f+.45*frill*f*f),
          -56+u*len+8*cos(a*.7)+span*(.6*sin(a)*f+.29*frill*f*f)
        ];
      });
      if(prev)curve(prev.concat(arm.slice().reverse()),silk,0,.18,true);
      if(j===0)curve(arm,silk,6,.09);
      curve(arm,silk,j===0?1.2:.65,.14+.35*f*f);
      prev=arm;
    }
  }
  // Warm organs shining through the pale bell.
  glow(0,-55,206,halo(0,-55,100,'#ff7540','#ff615d59','#eb62ac00'),.56);
  for(let i=0;i<6;i++){
    const theta=i*PI/3+.06*sin(t);
    const core=sequence(large?50:24,u=>{
      const a=theta+.38*sin(2*PI*u), radius=24+36*pow(sin(PI*u),2)+3*sin(11*PI*u);
      return [radius*sin(a),-53-40*sin(PI*u)+15*cos(a)+4*sin(8*PI*u+t)];
    });
    curve(core,rose,8,.085);curve(core,rose,2,.24);curve(core,ice,.6,.29);
  }
  const glass = edge.concat(front.slice().reverse());
  curve(glass,halo(4,-19,h,'#32135c0d','#3a245813','#4576bf3f','#b4f4ff6a'),0,.75,true);
  const ribs = large?40:19;
  for(let i=0;i<ribs;i++){
    const theta=(i/(ribs-1)-.5)*PI;
    const v=sequence(large?23:14,u=>shell(theta,u));
    const intensity = .11+.18*pow(cos(theta*8),4);
    curve(v,blue,i%3===0?1.25:.5,intensity);
    if(i%3===0){
      curve(v,blue,4,.045);
      if(large) for(let j=0;j<2;j++){
        const fork=sequence(17,u=>shell(theta+(j?1:-1)*.08*u,.43+.57*u));
        curve(fork,ice,.55,.24);
      }
    }
    if(large) for(let j=0;j<8;j++){
      const u=(j+.5+.39*sin(33*i+48*j))/8;
      const [x,y]=shell(theta+.035*sin(i+6*j),u);
      glow(x,y,.85+.46*sin(8*i+15*j),ice,.24+.14*sin(t*3+u*8+i));
    }
  }
  const sheen = halo(-59,-102,65,'#b4eeffac','#66cefe42','#7491ff00');
  curve(glass,sheen,0,.64,true);
  curve(edge,blue,4,.15);curve(edge,ice,1.1,.6);
  for(let j=1;j<(large?7:4);j++)curve(rim(true,1-j*.011),j%2?blue:violet,1.15-j*.08,.38-j*.04);
  curve(front,blue,6,.12);curve(front,ice,1.4,.68);
  for(let j=0;j<front.length;j+=2){
    const [x,y]=front[j];glow(x,y,2+sin(8*j),ice,.62+.26*sin(4*t+j*.25));
  }
  ctx.restore();
}
