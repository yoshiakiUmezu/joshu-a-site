// The drawing, pivots and materials come from the design, never from the genre.
function createKinetic({effect:e,layers,gesture}){
  const {sin,cos,min,max,PI}=Math,stars=seeds(48,116);
  function bounds(d){
    const a=d.match(/[\d.]+/g).map(Number);
    const x=a.filter((_,i)=>!(i%2)),y=a.filter((_,i)=>i%2);
    const w=max(...x)-min(...x),h=max(...y)-min(...y);
    return {x:min(...x)+w/2,y:min(...y)+h/2,w,h,start:[a[0],a[1]]};
  }
  const all=bounds(layers.map(l=>l.d).join(' '));
  const k=min(4,278/max(all.w,all.h));
  const paths=layers.map(l=>({...l,...bounds(l.d),p:new Path2D(l.d)}));
  // Find a broad moving surface and its upper hinge. Keep handles and the ground fixed.
  const flap=paths.find(l=>l.w>all.w*.56&&l.h>all.h*.16&&l.h<all.h*.72&&l.y<all.y&&l.paint==='solid');
  const hinge=flap&&flap.y-flap.h/2;
  // Keep adjoining painted pieces together. Free filaments and metal parts can spin.
  const panels=paths.filter(l=>l.paint==='solid'||l.paint==='glass'||l.paint==='metal'&&l.motion!=='turn');
  for(const l of panels)l.joined=panels.some(q=>q!==l&&
    Math.abs(q.x-l.x)<(q.w+l.w)/2+2&&Math.abs(q.y-l.y)<(q.h+l.h)/2+2);
  const shadow=new Path2D(),flecks=new Path2D();
  for(const u of seeds(650,227))flecks.rect(u.a*100,u.b*100,.11+u.c*.35,.14+u.d*.12);
  for(const l of paths)if(!['light','line'].includes(l.paint))shadow.addPath(l.p);
  return (c,t,b,age,accent,ink,density)=>{
    const a=c.globalAlpha,f=t+2*age*clamp(1-age/2.5)**3,s=sin(f),hit=b*sin(6*age),white='#ffffff';
    const stroke=(p,v,w)=>{c.strokeStyle=v;c.lineWidth=w;c.stroke(p)};
    const grad=(g,...colors)=>{
      colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
      return g;
    };
    const wake=e==='current',fire=e==='burst',steam=e==='mist',split=e==='prism';
    c.save();
    if(e==='echo'){
      c.scale(k,k);c.translate(-all.x,-all.y);
      for(let i=1;i<=8;i++){
        c.globalAlpha=a*(9-i)*.057;
        c.translate(-2.5-2*b,1.7*sin(f-i*.41));stroke(shadow,i%3?accent:ink,i===2?.65:.18);
      }
    }else if(wake||e==='thread'){
      for(let i=0;i<16;i++){
        const p=new Path2D(),h=i*4-29,v=i*.21+f*(wake?-1.2:1),r=sin(v)*(90+85*b);
        if(wake){
          p.moveTo(-178,h+30);p.bezierCurveTo(-74,r+54,69,-r-37,178,h-9);
        }else{
          p.moveTo(-129,99+h);p.bezierCurveTo(-218,r,145,-140,-18,h);
          p.bezierCurveTo(-105,90,235,-r,133,-112+h);
        }
        c.globalAlpha=a*(.42+.27*cos(v)+b*.27);c.setLineDash(i%4?[300,9]:[12,72]);c.lineDashOffset=-f*58;
        stroke(p,i%4?accent:ink,i%4?.64:1.8);
        if(wake&&i%3===0){
          c.setLineDash([.1,72]);c.lineDashOffset=f*44;
          stroke(p,ink,1.8+1.3*cos(v)+b*2);
        }
      }
    }else for(const u of stars){
      if(u.i>11+35*density)break;
      const z=wrap(u.d+f*(.19+u.b*.13)),r=sin(z*PI),color=u.c>.75?ink:accent;
      c.save();c.globalAlpha=a*r*(.56+.36*b);c.fillStyle=color;
      if(steam){
        const x=(u.a-.5)*178,y=24-z*206;
        c.translate(x,y);
        const p=new Path2D(),j=25*sin(t+u.a*6);
        p.moveTo(0,15);p.bezierCurveTo(-j,-3,j*2,-32,0,-55);
        stroke(p,color+'39',u.c*9+.6);stroke(p,color+'77',.45);
      }else{
        c.rotate(6.28*u.a+.11*s);c.translate((fire?90:55)+z*((fire?105:127)+49*b),0);
        if(fire){
          c.rotate(u.b>.5?0:f*3);
          if(u.c<.5){
            c.scale(r,r);c.fill(new Path2D('M-10 0Q0 0 0 -9Q0 0 10 0Q0 0 0 9Q0 0 -10 0'));
          }else c.fillRect(-12*r,-1,(9+27*u.c)*r,1+u.b*4);
        }else{
          c.scale(1+r,1+b);c.rotate(r*.57);
          c.fillStyle=grad(c.createLinearGradient(-62,0,9,9),color+'00',u.c<.35?'#6fffffa8':color,u.b>.6?'#ffa8dc':'#fff');
          c.fill(new Path2D('M-62 0L9 -6L0 7Z'));
        }
      }
      c.restore();
    }
    if(e==='thread'){
      const p=new Path2D();
      p.moveTo(-144,98);p.bezierCurveTo(-125,-36-51*s,159,34+51*s,137,-114);
      stroke(p,accent+'91',.56);
      c.setLineDash([.5,3,13,37]);c.lineDashOffset=-f*56;
      stroke(p,ink+'af',1.2+b*1.3);
    }
    c.restore();
    // The whole silhouette carries the large movement.
    c.translate(wake?hit*22:e==='echo'?b*18:0,steam?-32*b:fire?-b*16:hit*9);
    c.rotate((wake?.15:steam?.05:.11)*hit+(wake?.08:fire?.05:.018)*s);
    if(e==='thread'||split)c.transform(1,0,hit*.21+.04*s,1,0,0);
    c.scale(k*(1+b*(fire?.17:.07)),k*(1+b*(steam?.18:.08)));
    c.translate(-all.x,-all.y);
    const fold=gesture==='open'?smooth(age/.19)*smooth(1-(age-.19)/.68):gesture==='close'?b:0;
    for(const [i,{p,x,y,w,h,color:v,paint,motion:m,pivot,start,joined}] of paths.entries()){
      const j=sin(f*1.5+i*1.7);
      const edge=paint==='line'||paint==='light',glass=paint==='glass',metal=paint==='metal';
      c.save();
      if(flap&&fold&&y+h/2<=hinge+flap.h+2){
        c.translate(flap.x,hinge);
        c.scale(1-.82*fold,1+.39*fold);
        c.translate(-flap.x,-hinge);
      }else if(!flap&&fold&&m==='swing'&&joined&&Math.abs(x-all.x)>all.w*.12){
        // A hinged side piece fans outward. Never fold a full-height backdrop or torso.
        c.translate(...start);
        c.rotate(Math.sign((start[0]-x)*(y-start[1]))*.64*fold);
        c.translate(-start[0],-start[1]);
      }
      if(gesture==='lift'&&y<all.y+all.h*.32)c.translate(0,-7*b);
      if(gesture==='shine'&&b>.03&&(edge||metal||glass)){
        c.shadowColor=v;c.shadowBlur=b*18;
      }
      if(split&&edge)c.translate(sin(i*8)*b*3,hit*cos(i)*2);
      if(fire&&edge)c.translate((x-all.x)*b*.17,(y-all.y)*b*.17);
      if(m==='turn'||m==='swing'){
        const at=pivot||(m==='turn'?'center':'top');
        const [px,py]=at==='start'?start:[x,y+h*(at==='top'?-.5:at==='bottom'?.5:0)];
        c.translate(px,py);
        c.rotate(joined?sin(f*1.5)*(.033+b*.028):m==='turn'?t*.64+2*PI*smooth(age/1.48):j*(.15+b*.34));
        c.translate(-px,-py);
      }
      const [ax,ay]=m==='wave'&&pivot==='start'?start:[x,y];
      c.translate(ax,ay);
      const z=joined?.1:1,d=1+.077*j*(1+b)*z;
      if(m==='rise')c.translate(1.6*j*z,-(1+sin(f+i))*(3+b*5)*z);
      if(m==='wave')c.transform(1,.063*j*z,j*(.16+b*.21)*z,1,0,0);
      if(m==='breathe')c.scale(d,d);
      if(m==='bob')c.translate(j*1.7*z,cos(f*1.8+i)*(2.7+5*b)*z);
      c.translate(-ax,-ay);
      if(edge){
        if(paint==='light'){
          stroke(p,v+'1a',4.6);stroke(p,v+'60',1.6);
        }
        stroke(p,v,.72);
      }else{
        c.translate(0,.49);stroke(p,'#070a2038',.53);c.translate(0,-.49);
        c.fillStyle=glass?v+'ad':v;c.fill(p,'evenodd');
        if(joined&&!glass)stroke(p,v,.56);
        const g=c.createLinearGradient(x-w*.37,y-h*.5,x+w*.37,y+h*.5);
        c.fillStyle=metal?grad(g,'#19143083','#fff9dd91','#17153460','#ffffff61','#0709289a'):
          glass?grad(g,'#ffffff70','#deffff06','#09103836','#ffffff55'):
          grad(g,'#ffffff36','#ffffff00','#05092870');
        c.fill(p,'evenodd');
        const r=x+(w+2)*.82*sin(f*.86+i*.13),l=max(w*.17,2);
        const glint=grad(c.createLinearGradient(r-l,y,r+l,y+l*.5),'#ffffff00',metal?'#ffffff78':glass?'#ffffff3b':'#ffffff18','#ffffff00');
        c.fillStyle=glint;c.fill(p,'evenodd');
        stroke(p,glass?'#ffffff98':glint,glass?.31:.19);
        if(w*h>165){
          c.save();c.clip(p,'evenodd');
          c.fillStyle='#fff9e56e';c.fill(flecks);
          stroke(p,'#ffffff13',2.9);
          c.setLineDash([.5,1.3,5,2.1]);c.lineDashOffset=-f*3;
          stroke(p,'#ffffff24',1.3);c.restore();
        }
      }
      if(m==='trace'||paint==='light'){
        c.setLineDash([1.6,3,11,27]);c.lineDashOffset=-f*24;
        stroke(p,white,(paint==='light'?.44:.74)+b*.62);
      }
      c.restore();
    }
  };
}
