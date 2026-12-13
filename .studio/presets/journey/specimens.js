function specimen(id) {
  const key = 'sp-' + (specimen.count = (specimen.count || 0) + 1) + '-';
  const {cos,sin,PI}=Math, tau=PI*2, round=n=>Math.round(n*10)/10;
  let seed=317, defs='';
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i,i/n)).join('');
  const url=n=>'url(#'+key+n+')';
  const path=(d,f='none',s='none',w=1,o=1)=>`<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${w}" opacity="${o}"/>`;
  const line=(d,s,w=1,o=1)=>path(d,'none',s,w,o);
  const dot=(x,y,r,f,o=1)=>`<circle cx="${round(x)}" cy="${round(y)}" r="${round(r)}" fill="${f}" opacity="${o}"/>`;
  const polar=(x,y,r,a)=>[round(x+r*cos(a)),round(y+r*sin(a))];
  const grad=(name,colors,x=37,y=30,r=70)=>{
    defs+=`<radialGradient id="${key+name}" cx="${x}%" cy="${y}%" r="${r}%">${colors.split(' ').map((c,i,a)=>`<stop offset="${i/(a.length-1)}" stop-color="#${c}"/>`).join('')}</radialGradient>`;
    return url(name);
  };
  const group=(t,body,c='')=>`<g transform="${t}"><g class="${c}">${body}</g></g>`;
  const clip=(n,d,body)=>{
    defs+=`<clipPath id="${key+n}">${path(d,'white')}</clipPath>`;
    return `<g clip-path="${url(n)}">${body}</g>`;
  };
  // Batch the stipple marks by size instead of creating thousands of SVG nodes.
  const sand=(x,y,w,h,n,c,a)=>many(4,(i,t)=>line(many(Math.ceil(n*[.5,.29,.14,.07][i]),()=>{
    const px=round(x+w*random()),py=round(y+h*random());
    return 'M'+px+' '+py+'h.01';
  }),c,.72+t*3.2,a*(.66+.3*t)));
  const iris=grad('iris','03162a 081e37 4c8895 eca963 fff3c0 422334',48,51,51);
  function eye(x,y,r,squid=false) {
    return group(`translate(${x} ${y}) scale(${r/25})`,
      dot(0,0,29,'#2a102a',.65)+dot(0,0,26,iris)+
      many(51,(_,t)=>line('M'+polar(0,0,15+random()*3,t*tau)+'L'+polar(0,0,23,t*tau),'#fff9bd',.68,.58))+
      (squid?path('M-23 3Q-2 -10 23 2Q2 10-23 3','#100b20'):dot(0,0,16,'#060920'))+
      dot(-8,-9,4.7,'#fff',.95)+dot(-1,-13,1.9,'white')+line('M-19-14 Q-2-34 20-13','#fff4c9',2,.84)+line('M-13 19 Q6 30 22 9','#75f6ff',1.5,.7));
  }
  function octopus(){
    const red=grad('red','ffe8af ff9f75 ee5b53 c0364a 732345 491539',37,15,79);
    const skirt=grad('skirt','f68f6a d3404c 9c2447 631336 321233',40,0,95);
    const fin=grad('fin','fff59b ff9670 fc5549 8e2543',35,27,80);
    const cream='#ffe5a7',pink='#ff9784';
    const hood='M152 246C167 192 142 120 239 99C318 81 392 119 404 177C419 253 439 260 519 306C548 322 515 347 482 336C461 328 455 322 441 334C399 373 374 366 324 352C264 337 260 385 199 365C143 345 181 325 110 332C49 340 37 309 84 290Q131 275 152 246Z';
    function wing(x,y,s,a) {
      const d='M0 0C-39-11-113-8-107-81C-105-112-84-83-50-84C12-87 25-35 0 0Z';
      return group(`translate(${x} ${y}) scale(${s} 1) rotate(${a})`,path(d,fin,pink,2)+
       many(22,(_,t)=>line(`M0 0Q${-12-76*t} ${-28+23*t} ${-23-82*t} ${-73-13*t}`,cream,.8,.55))+
       clip(x,d,sand(-110,-100,120,90,90,cream,.84)),'sp-wave');
    }
    const hands=group('translate(290 302)',many(6,(i,t)=>{
      const k=i%2?1:-1;
      return group(`translate(${round((t-.4)*370)} 0) scale(${k*(1+random()*.38)} ${.6+random()*.52})`,
        path('M-25 0Q-31 81 35 64C101 52 65 119 50 90C40 83 47 71 55 76C40 81 55 91 60 82Q65 70 39 77Q-47 101-52 9Z',skirt,pink,1.8)+
        many(13,(j,u)=>dot(-38+82*u*u,23+51*sin(u*1.75),4-2*u,cream,.84)),'sp-tip');
    }));
    const ribs=many(56,(i,t)=>{
      const a=218*t+172;
      return line(`M${a} ${224+9*sin(t*25)} Q${a+28*(t-.5)} 301 ${53+503*t} ${316+52*sin(t*PI)}`,i%7===0?'#611337':cream,i%7===0?8:1,.22);
    });
    const body=path(hood,red,cream,2)+clip('skin',hood,
      ribs+many(48,(i,t)=>line(`M${276+151*t} 82Q${423-41*t} 139 ${404-41*t} 241`,'#ffd38a',.55,.34))+
      sand(143,91,276,186,860,cream,.65)+sand(64,259,464,112,330,pink,.95)+
      many(62,(_,t)=>dot(77+442*t,322+26*sin(t*3)+7*sin(t*31),1+random()*3,cream,.72))+
      line('M130 289C225 201 124 144 239 102','#fffde3',8,.35));
    return group('translate(12 9) scale(.96) rotate(-10 290 226)',hands+wing(199,171,.94,4)+wing(332,159,-1.19,-9)+body+
      dot(160,207,27,red)+eye(157,207,17,true)+
      path('M304 238C275 205 297 154 341 166C391 180 386 234 361 248Q328 263 304 238',fin,pink)+
      many(10,(i,t)=>line(`M${298+t*6} 215Q328 ${135+29*t} 372 213`,cream,.9,.52))+
      eye(334,208,29,true)+line('M301 227Q332 269 373 226',cream,2,.74)+
      line('M214 213Q222 182 241 180',cream,1.4,.55)+line('M206 126Q252 85 322 104','#fff4cf',3));
  }
  function nautilus(){
    const ivory=grad('ivory','fffdf3 fcf0c0 e9c79e a47669 5b273b',30,24,79);
    const coral=grad('coral','ffbb76 bd6137 8c2920 64132b',42,12,77);
    const umber=grad('umber','ffe5ab db966c 914539 381525',44,10,87);
    const milk='#ffe9c2',brown='#7c2828';
    const x=231,y=221,R=167;
    const feelers=many(29,(i,t)=>{
      const j=round(random()*66),u=round(138+161*t+j),v=round(467+j+23*random());
      const d=`M370 243 C442 ${225+95*t} ${v-35} ${u+45-j*1.6} ${v} ${u} q24 ${j-33} 35 ${j-43}`;
      return `<g class="sp-thread" style="animation-delay:-${t*6}s">`+line(d,brown,5.6)+line(d,i%2?milk:'#ffc184',3+random(),.8)+line(d,'#fff7ce',1)+dot(v+35,u+j-43,2.2,'#f6cb90')+`</g>`;
    });
    const shell=dot(x,y,R,ivory)+
     many(19,(i,t)=>{
       const a=t*tau,pt=(r,k=0)=>polar(x,y,r,a+k);
       return path(`M${pt(R,-.18)}Q${pt(130,.07)} ${pt(65+34*random(),.46)}Q${pt(123,.17)} ${pt(R,.03)} Z`,coral,'none',0,.88)+
       path(`M${pt(R,-.08)}Q${pt(118,-.02)} ${pt(69,.1)}Q${pt(127,-.16)} ${pt(R,-.17)} Z`,coral,'none',0,.74);
     })+
     many(142,(i,t)=>{
       const pt=(r,k=0)=>polar(x,y,r,t*tau+k);
       return line(`M${pt(52,.39)}Q${pt(125,.25)} ${pt(R)}`,i%3?'#fff6ce':brown,.85,.6);
     })+
     clip('shell',`M64 221a167 167 0 1 0 334 0a167 167 0 1 0-334 0`,sand(61,50,350,350,405,milk,.8))+
     many(24,(i,t)=>line('M'+polar(x,y,R-i*1.13,1.04)+'A'+(R-i*1.13)+' '+(R-i*1.13)+' 0 0 1 '+polar(x,y,R-i*1.13,2.86),brown,.69,.62))+
     dot(x,y,74,ivory,.79)+many(57,(i,t)=>{
       const p1=polar(x,y,24+random()*9,t*tau+.24),p2=polar(x,y,79+10*random(),t*tau-.18);
       return line('M'+p1+' L'+p2,i%4?milk:brown,i%4?.76:2,.48);
     })+many(3,i=>{
       const spiral='M'+Array.from({length:156},(_,k)=>polar(x,y,3*Math.exp(k/39)+i*1.75, k*.114-3.18)).join('L');
       return line(spiral,[brown,'#8e5744',milk][i],[6,4,1.4][i],.68);
     })+line('M69 180A167 167 0 0 1 390 169',milk,3,.86);
    const hood='M289 296Q342 78 449 181Q486 223 413 228L362 303Z';
    const body='M277 302Q298 378 408 313Q431 294 406 224L358 217Z';
    return group('translate(8 14) scale(.94) rotate(-10 300 230)',feelers+shell+path(body,umber,milk)+clip('body',body,sand(277,212,160,148,270,milk,.93))+
      path(hood,ivory,milk,2)+clip('cap',hood,
        many(183,()=>dot(302+random()*183,133+random()*150,random()**2*5,coral,.8))+
        line('M297 302 Q377 211 464 211',milk,9,.75))+
      path('M307 309Q283 385 419 313Q432 277 412 251Q409 328 307 309',ivory,brown)+
      eye(388,251,19)+line('M358 251Q389 309 413 257',milk,2,.72));
  }
  function angler() {
    const skin=grad('skin','69d1d5 488caf 2e527d 1d2d54 0a0f27',37,10,92);
    const throat=grad('throat','db9989 9e3c64 54224a 200e2a',17,55,55);
    const blade=grad('blade','ffecab e59b84 745679 253158',30,15,80);
    const blue='#98eaf5',gold='#ffe5b4',dark='#142044';
    const fish='M137 195C163 115 276 104 344 149C398 187 413 236 471 243L471 309C416 301 384 345 342 367C265 417 111 385 74 301Q125 333 211 294Q194 228 137 195';
    const fan=(x,y,angle,w,h)=>group(`translate(${x} ${y}) rotate(${angle}) scale(${w} ${h})`,
      path('M0-15Q64-44 112-81Q127-11 110 83L0 16Z',skin,blue,1.4)+many(24,(i,t)=>line(`M0 ${27*t-13}Q66 ${-38+t*72} ${119+sin(PI*t)*10} ${173*t-84}`,i%3?blue:gold,i%3?.85:1.8,.7)),'sp-tip');
    const teeth= many(19,(i,t)=>{
      const x=84+130*t,y=307-12*t+16*sin(t*PI),j=18+random()*24;
      return path(`M${x} ${y}q0 -10 ${round(14-31*t)} ${-j}q${round(15*t-4)} 18 ${round(31*t-8)} ${j}z`,gold,blue,.6);
    })+many(9,(i,t)=>path(`M${132+80*t} ${185+92*t}l-6 40 15 -29z`,gold));
    const lamp=grad('lamp','ffffff eaffda 8fffea 31f4e2');
    defs+=`<radialGradient id="${key}glow"><stop stop-color="#d4ffef" stop-opacity=".83"/><stop offset="1" stop-color="#09f2ca" stop-opacity="0"/></radialGradient>`;
    const stalk='M227 149C261-8 72 7 72 147';
    const lure=group('translate(0 0)',line(stalk,dark,8)+line(stalk,blue,4)+line(stalk,'#dbfff9',1.5)+
      dot(72,147,70,url('glow'))+dot(72,147,15,lamp)+dot(69,144,8,'white')+many(30,(i,t)=>{
        const [x,y]=polar(72,147,21+31*random(),tau*t);
        return dot(x,y,random()*2,'#8affef',.85);
      }),'sp-lure');
    const back=many(20,(i,t)=>{
      const x=243+180*t,y=132+108*t*t;
      return path(`M${x} ${y+5}q14 -10 27 -32q-7 27 -10 45Z`,skin,blue,.85);
    });
    const ridges=many(29,(i,t)=>line(`M${260+t*59} 128Q${342+t*132} ${195+144*t} ${211+157*t} 406`,blue,.8,.39));
    return group('translate(16 9) scale(.96) rotate(-6 288 228)',lure+back+fan(454,275,4,.91,.92)+fan(320,322,27,.73,.42)+
      path('M136 188Q241 251 235 315Q144 355 74 301L100 294Z',throat,dark,2)+teeth+
      path(fish,skin,blue,1.2)+clip('fish',fish,ridges+sand(68,110,420,270,1170,blue,.69)+
        many(60,(i,t)=>dot(130+t*266,359+22*sin(t*5)-55*t,2+random()*2,blue,.52))+
        many(10,(i,t)=>line(`M100 ${311+t*20} Q244 ${346+t*27} 274 ${268+45*t}`,blue,.92,.36)))+
      line('M136 191Q197 226 218 294Q165 338 78 302',blade,9)+line('M136 191Q197 226 218 294Q165 338 78 302',gold,1.6)+
      fan(288,256,16,.87,.55)+
      many(6,(i,t)=>line(`M${236+t*21} 180Q${311+t*40} 226 ${238+24*t} 307`,i%2?dark:blue,2,.78))+
      eye(212,196,28)+line('M169 189Q200 122 253 187',blue,3)+
      many(13,(i,t)=>dot(268+166*t,191+93*t+11*sin(t*8),3+.8*cos(t*15),'#bafbe4',.86)));
  }
  const body=({octopus,nautilus,angler})[id]();
  return `<svg viewBox="0 0 600 460" class="sp-plate" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" stroke-linecap="round" stroke-linejoin="round"><defs>${defs}</defs>${body}</svg>`;
}
