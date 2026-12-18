// Authored in the same 300-unit frame as the other interactive illustrations.
function drawObject(subject,c,t,burst,accent,ink){
  const {sin,cos,PI}=Math;
  function paint(color,edge,w=1){
    if(color){c.fillStyle=color;c.fill()}
    if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke()}
  }
  function oval(x,y,a,b,color,angle=0,edge){
    c.beginPath();c.ellipse(x,y,a,b,angle,0,2*PI);paint(color,edge);
  }
  function band(x,y,X,Y,...colors){
    const g=c.createLinearGradient(x,y,X,Y);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
  }
  function line(color,w,x,y,...p){
    c.beginPath();c.moveTo(x,y);c.bezierCurveTo(...p);paint(null,color,w);
  }
  const gold=band(-75,-40,85,70,'#99601e','#fff5a9','#d8a83c','#ffe2a2');
  c.save();
  if(subject==='book'){
    c.rotate(-.095+.042*sin(t*.67));
    // A curved leaf projected from the spine, with lines following the same bend.
    function page(z,fold,dye,edge,print){
      const u=113*z,v=-31-66*fold;
      function point(a,b){
        return [a*u*(1+b*.11),-52+b*147+v*a-(12+fold*23)*sin(PI*a)+a*b*5];
      }
      function row(l,r,h){
        c.moveTo(...point(l,h));
        for(let j=1;j<=16;j++)c.lineTo(...point(l+(r-l)*j/16,h));
      }
      c.beginPath();row(0,1,0);c.lineTo(...point(1,1));
      for(let j=15;j>=0;j--)c.lineTo(...point(j/16,1));
      c.closePath();paint(dye,edge);
      if(!print)return;
      c.save();c.clip();
      for(let i=0;i<16;i++){
        c.beginPath();row(.12,i%6===5?.53:.88,.22+i*.04);
        paint(null,i===0?'#83422f':'#61473c94',i===0?2.3:.9);
      }
      c.beginPath();row(.11,.89,.115);row(.11,.89,.90);paint(null,'#a77733');
      oval(...point(.5,.115),4,4,gold);
      const x=170*sin(t*1.1);
      c.fillStyle=band(x-43,0,x+43,-15,'#fff0','#fff7c7d8','#fff0');c.fillRect(-145,-170,290,285);
      c.restore();
    }
    for(const s of [-1,1]){
      c.save();c.translate(0,18);c.scale(1.1,1.06);
      page(s,0,'#5b2020',gold);c.scale(.96,.96);page(s,0,'#82322a',gold);c.restore();
      for(let j=7;j>0;j--){
        c.save();c.translate(0,j*2);page(s,0,'#bb894a','#ffe5a2');c.restore();
      }
      page(s,0,band(0,0,110*s,0,'#906542','#eed2a4','#fff8dd','#fffdf4','#e3bb82'),gold,true);
    }
    line('#923124',6,0,86,-6,108,-25,94,-28,124);
    const a=t*1.24+burst*1.73,z=cos(a),f=Math.abs(sin(a));
    if(Math.abs(z)>.018)page(z,f,band(0,0,z*119,-f*78,'#b08b5f','#fff9dc','#ffecc8','#fffef1'),gold,true);
  }else if(subject==='bread'){
    for(const s of [-1,1]){
      c.save();c.translate(s*65,62);c.rotate(.36*s+.03*sin(t));
      line('#be8b3b',1.6,0,0,3,-71,11,-115,0,-172);
      for(let i=0;i<9;i++)for(const n of [-1,1]){
        const y=-86-i*9,x=7-i*.45+7*n;
        oval(x,y,4,11,gold,n*.64,'#a7682355');
        line('#daa444',.65,x,y,x+n*11,y-12,x+n*15,y-23,x+n*16,y-30);
      }
      c.restore();
    }
    const loaf=new Path2D('M-106 27C-106 -40 -64 -72 0 -72C68 -72 106 -28 106 27C106 103 -106 103 -106 27Z');
    c.translate(0,11);c.rotate(-.082);
    oval(0,66,102,18,'#33130034');
    const crust=band(-24,-70,15,75,'#ffd686','#da7a26','#bd541a','#652309','#2f140a');
    const flour=band(0,-42,0,43,'#fff6d2','#efbd78','#a9561a');
    for(const s of [-1,1]){
      c.save();c.translate(s*21*burst,0);c.rotate(s*.14*burst);
      c.beginPath();c.rect(0,-100,120*s,200);c.clip();
      c.fillStyle=crust;c.fill(loaf);c.clip(loaf);
      for(let i=0;i<380;i++){
        const x=107*sin(i*33),y=78*sin(i*71.4);
        oval(x,y,1+cos(i),.6+sin(i)*.49,i%2?'#fffac05c':'#5c151653');
      }
      for(const i of [-2,-1,0,1,2]){
        const x=40*i+8;
        line('#63260e',13,x-20,-64,x-53,-36,x+1,5,x+25,32);
        line(flour,9,x-22,-63,x-56,-31,x-7,1,x+23,32);
        line('#ffeab8af',2,x-30,-64,x-60,-31,x-13,4,x+20,35);
      }
      c.restore();
      if(burst>.01){
        c.save();c.translate(s*23*burst,0);c.scale(burst,1);
        oval(0,0,18,73,crust);oval(0,0,15,65,'#ffdf9a');
        for(let i=0;i<58;i++)oval(10*sin(i*9),53*cos(i*47),2+cos(i),3+sin(i),'#a9531c70',i,'#fff1ac');
        c.restore();
      }
    }
    const steam=band(0,-55,0,-151,ink==='#fff'||ink==='#ffffff'?'#fffce174':'#8541128c','#fffbe100');
    for(let i=0;i<8;i++){
      const x=i*11-41,b=21*sin(t*1.86+i);
      line(steam,1+i*.52,x,-53,x-b,-92,x+b*2,-99,x-b,-159);
    }
  }
  c.restore();
}
