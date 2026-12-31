const bundle={"mode":"lite","items":[{"id":"folio","name":"Frame Index","genre":"作品集","style":"写真・イラスト3点と依頼窓口","group":"作品・出版","map":["トップ","作品","プロフィール"],"thumb":"./folio.webp"},{"id":"studio","name":"稜線建築","genre":"建築設計","style":"大判写真から作品へ入る展示型","group":"作品・出版","map":["トップ","作品","設計ノート"],"thumb":"./studio.webp"},{"id":"pulse","name":"PULSE HALL","genre":"電子音楽公演","style":"タイポグラフィポスターと時刻表","group":"イベント","map":["トップ","時刻表","入場案内"],"thumb":"./pulse.webp"},{"id":"desk","name":"Relay Desk","genre":"法人サービス","style":"料金・導入手順・相談窓口","group":"企業・店舗","map":["トップ","導入手順","料金・相談"],"thumb":"./desk.webp"},{"id":"still","name":"凪の間","genre":"宿泊施設","style":"余白と一枚の室内写真で迎える宿案内","group":"観光・宿泊","map":["トップ","客室","滞在案内"],"thumb":"./still.webp"},{"id":"table","name":"匙と皿","genre":"食堂","style":"献立を最初に読むメニュー表","group":"企業・店舗","map":["トップ","献立","営業日"],"thumb":"./table.webp"},{"id":"press","name":"余白通信","genre":"独立出版・雑誌","style":"大見出しと段組の新聞型","group":"作品・出版","map":["トップ","目次","購読"],"thumb":"./press.webp"},{"id":"loom","name":"LOOM STOCK","genre":"古着店","style":"写真の大小で見せるルックブック","group":"企業・店舗","map":["トップ","入荷","試着"],"thumb":"./loom.webp"},{"id":"field","name":"潮路を歩く","genre":"海辺の観光","style":"旅の順序をたどるルートガイド","group":"観光・宿泊","map":["トップ","散歩道","持ち物"],"thumb":"./field.webp"},{"id":"lesson","name":"ことのは教室","genre":"語学スクール","style":"学びたい目的から選ぶ分岐型","group":"教室・相談","map":["トップ","クラス","体験"],"thumb":"./lesson.webp"},{"id":"repair","name":"直す室","genre":"自転車修理","style":"症状から答えを開く相談窓口","group":"教室・相談","map":["トップ","症状","受付"],"thumb":"./repair.webp"},{"id":"meter","name":"粒子観測所","genre":"科学展示","style":"数値と実験記録を読む展示台帳","group":"イベント","map":["トップ","観察手順","開放日"],"thumb":"./meter.webp"},{"id":"blank","name":"自由制作","genre":"オリジナル","style":"自由に構成を組み立てる","group":"自由制作","source":"\u003c!doctype html>\u003chtml lang=\"ja\">\u003chead>\u003cmeta charset=\"utf-8\">\u003cmeta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\u003ctitle>自由制作\u003c/title>\u003cstyle>*{box-sizing:border-box}body{background:var(--paper);color:var(--ink);margin:0;font:16px/1.8 system-ui,sans-serif;overflow-wrap:anywhere}a{color:inherit;text-underline-offset:5px}header,footer,section{padding:5vw 6vw}header,footer,nav{display:flex;justify-content:space-between;align-items:center;gap:1em;flex-wrap:wrap}header,footer{padding-block:20px;border-bottom:1px solid #80808070;font-size:14px}footer{border-top:1px solid #80808070}header strong{font:800 1.35rem system-ui;letter-spacing:-.04em}h1,h2,h3,p,figure{margin:0}h1,h2{line-height:1.13;text-wrap:balance;letter-spacing:-.04em}h1{font-size:clamp(36px,6vw,110px);margin:.32em 0}h2{font-size:clamp(26px,3.6vw,64px);margin-bottom:.7em}h3{font-size:1.3rem}p{max-width:46em}img{width:100%;display:block;object-fit:cover}.cap{font:700 12px/1.5 system-ui;letter-spacing:.14em}.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:2vw}#visit{border-top:1px solid #80808070}article{padding:22px 0;border-top:1px solid}article p{margin-top:10px}@media(max-width:670px){.grid{grid-template-columns:1fr;gap:22px}section{padding-block:40px}header,footer{font-size:13px}}\n\n:root{--paper:#faf8f1;--ink:#163e33}.lead{padding-block:10vw;background:linear-gradient(130deg,transparent 53%,#a1b98666),radial-gradient(ellipse at 94% 40%,#e6bd9690,transparent 38%)}.lead img{margin-top:24px;max-height:65vh}.lead img:not([src]){display:none}#detail{border-top:1px solid #8886}#visit{background:var(--ink);color:var(--paper)}\n\u003c/style>\u003c/head>\u003cbody id=\"top\">\u003cheader>\u003cstrong>サイト名\u003c/strong>\u003cnav>\u003ca href=\"#detail\">紹介\u003c/a>\u003ca href=\"#visit\">ご案内\u003c/a>\u003c/nav>\u003c/header>\u003cmain>\u003csection class=\"lead\">\u003ch1>ここに見出しを入力\u003c/h1>\u003cp>誰に、どんなものを届けるかを紹介します。\u003c/p>\u003cimg alt=\"\">\u003c/section>\u003csection id=\"detail\">\u003ch2>私たちについて\u003c/h2>\u003cp>活動内容や、サービスの特徴を紹介します。\u003c/p>\u003c/section>\u003csection id=\"visit\">\u003ch2>お問い合わせ\u003c/h2>\u003cp>受付時間や連絡方法を入力してください。\u003c/p>\u003c/section>\u003c/main>\u003cfooter>\u003cstrong>サイト名\u003c/strong>\u003ca href=\"#top\">先頭へ ↑\u003c/a>\u003c/footer>\u003c/body>\u003c/html>\n","map":["トップ","紹介","ご案内"]}]};
'use strict';
const $=id=>document.getElementById(id);
const {mode,items}=bundle, single=mode==='single', lite=mode==='lite';
const products=items.filter(t=>t.id!=='blank'),lookup=id=>items.find(t=>t.id===id);
const node=(tag,txt,parent,attrs={})=>{
 const e=document.createElement(tag);
 if(txt!==null)e.textContent=txt;
 Object.assign(e,attrs); parent?.append(e);return e;
};
function btn(el,label,fn){return node('button',label,el,{onclick:fn})}
function picture(parent,t){return node('img',null,parent,{src:t.thumb,alt:t.name+' の完成イメージ'})}
const pressed=(b,on)=>b.setAttribute('aria-pressed',String(on));
let template,project,model,dirty=false,timer,paint,category='すべて',scrollYBefore=0,small=innerWidth<761;
const changed=()=>{dirty=true;clearTimeout(paint);paint=setTimeout(refresh,160)};
function toast(msg){$('message').textContent=msg;clearTimeout(timer);timer=setTimeout(()=>$('message').textContent='',4300)}
function dialog(title){
 const root=$('detail');root.replaceChildren();node('h2',title,root,{id:'dialogTitle'});$('modal').showModal();$('modal').scrollTop=0;return root;
}
$('help').onclick=()=>{
 const d=dialog('制作室の使い方');
 for(const line of [
 single?'この作品集を、自分の作品やプロフィールに差し替えられます。':'「自由に作る」から文章や写真を組み立てます。商品一覧では各デザインの構成も確認できます。',
 '① ページ構成の各項目を開き、見本の文章を変更。必要に応じて画像を差し替え、最後にお問い合わせ先を設定します。',
 '② PCとスマホのプレビューで内容を確認。画像は端末内で縮小します。端末をまたぐ自動同期や自動保存はありません。',
 '③ 続きを編集するには「下書き保存」のJSONをこの画面で開いてください。「HTML保存」は閲覧用です。公開・設置は別途必要です。',
 '入力や写真をサーバーに送信しません。ダウンロードを許可したブラウザで開いてください。保存したファイルには入力内容と画像が含まれます。'
 ])node('p',line,d);
};
$('badge').textContent=single?'Frame Index':'無料版';
$('info').textContent=lite?'自由制作は無料です。デザイン見本は架空の内容です。Frame Index の詳細は商品ページで確認できます。':'検討用の見本です。架空の名称・金額・連絡先は差し替えてください。決済・公開・外部AIの呼び出しはありません。';
$('new').onclick=()=>start(lookup('blank'));
function showProduct(t){
 const d=dialog(t.name);
 picture(d,t);node('p',t.genre+'　／　'+t.style,d);
 node('h3','ページ構成',d);node('p',t.map.join('　→　'),d);
 node('small','1ページ ｜ PC・スマホ対応 ｜ HTML形式',d);
 if(t.id==='folio'){
  node('a','Frame Index の機能・価格を見る →',d,{href:'/studio/frame-index/',className:'out'});
  node('small','購入手続きは始まりません。',d);return;
 }
 if(t.source)btn(d,'このデザインで作る　→',()=>{$('modal').close();start(t)}).className='primary';
 else if(t.listing){
  node('a','BOOTHで商品を見る　¥'+t.listing.yen.toLocaleString('ja-JP')+' ↗',d,{href:t.listing.url,target:'_blank',rel:'noopener noreferrer',className:'out'});
  node('p','購入とダウンロードはBOOTHで行います。購入前に商品ページの価格と利用条件をご確認ください。',d);
 }else {
  node('p','デザイン見本です。今は自由制作のみご利用いただけます。',d);
  btn(d,'自由制作を試す',()=>{$('modal').close();start(lookup('blank'))}).className='primary';
 }
}
function draw(){
 const q=$('search').value.normalize('NFKC').toLowerCase().trim().split(/\s+/);
 const result=products.filter(t=>(category==='すべて'||category===t.group)&&q.every(key=>[t.genre,t.name,t.group,t.style,...t.map].join(' ').normalize('NFKC').toLowerCase().includes(key)));
 $('num').textContent=result.length+' 件';$('grid').replaceChildren();$('empty').hidden=!!result.length;
 for(const t of result){
  const card=btn($('grid'),null,()=>showProduct(t));card.className='card';picture(card,t).alt='';
  const box=node('div',null,card,{className:'flex spread'}),intro=node('div',null,box);
  node('b',t.name,intro);node('span',t.genre+'　/　'+(t.id==='folio'?'商品詳細':lite?(t.listing?'¥'+t.listing.yen.toLocaleString('ja-JP'):'見本'):t.style),intro);node('em','↗',box);
 }
 for(const b of $('filters').children)pressed(b,b.textContent===category);
}
if(!single){
 for(const id of ['studio','pulse','folio'])picture($('fan'),lookup(id));
 for(const key of new Set(['すべて',...products.map(t=>t.group)]))btn($('filters'),key,()=>{category=key;draw()});
 $('search').oninput=draw;$('clear').onclick=()=>{$('search').value='';category='すべて';draw()};draw();
}
function newModel(t){
 // All markup comes from bundled templates. The file importer accepts data only.
 const doc=new DOMParser().parseFromString(t.source,'text/html');
 const groups=[],values=[],pics=[],indices=[],put=(e,name)=>groups.push({name,entries:[],el:e});
 put(doc.querySelector('header'),'サイト名・メニュー');
 const parts=[...doc.querySelectorAll('main>section')];
 parts.forEach((el,i)=>put(el,el.id==='detail'?t.map[1]:el.id==='visit'?t.map[2]:i?'見出し':'トップ'));
 for(const g of groups){
  for(const el of g.el.querySelectorAll('strong,h1,h2,h3,p,b,span,summary,a,img')){
   if(el.matches('img')){
    g.entries.push({photo:pics.length});pics.push({el,alt:el.alt});continue;
   }
   const val=[...el.childNodes].map(n=>n.nodeName==='BR'?'\n':n.textContent).join('');
   const key=val===values[0]?0:values.length;
   indices.push(key);if(key===0&&values.length)continue;
   g.entries.push({index:key,label:key===0?'サイト名':({H1:'メイン見出し',H2:'見出し',H3:'項目名',SUMMARY:'質問',A:'リンク名',B:'項目名',SPAN:'補足',STRONG:'強調文'})[el.tagName]||'文章'});
   values.push(val);
  }
 }
 return {doc,groups,pics,indices,defaults:{format:'joshu-gallery-1',id:t.id,values,photos:pics.map(p=>({src:'',alt:p.alt})),extra:[],link:'',cta:'お問い合わせ',theme:'original',font:'original'}};
}
function validURL(url){
 if(!url)return true;
 try{const u=new URL(url);return /^https:\/\//i.test(url)&&u.protocol==='https:'&&!u.username&&!u.password&&!!u.hostname}catch{return false}
}
function checked(raw,m){
 const d=m.defaults,txt=(v,n=4000)=>typeof v==='string'&&v.length<=n;
 const img=p=>p&&txt(p.alt,240)&&typeof p.src==='string'&&(!p.src||(p.src.length<=4000000&&/^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/]+=*$/.test(p.src)));
 if(raw.format!==d.format||!Array.isArray(raw.values)||raw.values.length!==d.values.length||!raw.values.every(v=>txt(v))||
 !Array.isArray(raw.photos)||raw.photos.length!==d.photos.length||!raw.photos.every(img)||!Array.isArray(raw.extra)||raw.extra.length>12||
 !raw.extra.every(o=>o&&txt(o.title)&&txt(o.body)&&img(o.photo))||!txt(raw.link,2048)||!txt(raw.cta,100)||
 !['original','ivory','night','mint'].includes(raw.theme)||!['original','gothic','serif'].includes(raw.font))throw Error('形式が異なります');
 return raw;
}
function render(){
 const d=model.doc.cloneNode(true),v=project.values;
 d.title=v[0]||'ホームページ';
 const els=[...d.querySelectorAll('header,main>section')].flatMap(e=>[...e.querySelectorAll('strong,h1,h2,h3,p,b,span,summary,a')]);
 els.forEach((el,i)=>{el.textContent=v[model.indices[i]];el.style.whiteSpace='pre-line'});
 d.querySelector('footer strong').textContent=v[0];
 const color={ivory:['#fff7e9','#362923'],night:['#181b26','#f6f2e8'],mint:['#e4f6ed','#083b2e']}[project.theme];
 const family={gothic:'system-ui,sans-serif',serif:'serif'}[project.font];
 const css=d.createElement('style');
 css.textContent='nav,.row{flex-wrap:wrap}header,footer,section,article,figure,nav>*{min-width:0}img:not([src]){display:none}.userblock{border-top:1px solid #8886}.userblock p{white-space:pre-line;margin-top:1em}.userblock img{max-height:75vh;width:100%;height:auto;object-fit:contain;margin:1.5em 0}.userlink{display:inline-block;padding:.7em 1.3em;border:1px solid;border-radius:50px;text-decoration:none;font-weight:700;margin-top:1.5em}'+
 (color?':root{--paper:'+color[0]+';--ink:'+color[1]+'}body>main>section:not(.hero,.poster),body #detail,body #visit,body .lesson a,body main h1,body main h2{background-color:var(--paper);color:var(--ink)}body .hero h1,body .poster h1{background:none;color:white}':'')+
 (family?'body,body :is(h1,h2,h3,p,b,strong,span,a){font-family:'+family+'!important}':'');
 d.head.append(css);
 const attach=(el,p)=>{el.alt=p.alt;if(p.src)el.src=p.src};
 d.querySelectorAll('main img').forEach((el,i)=>attach(el,project.photos[i]));
 const end=d.getElementById('visit');
 for(const extra of project.extra){
  const section=d.createElement('section');section.className='userblock';end.before(section);
  node('h2',extra.title,section);
  if(extra.photo.src)attach(node('img',null,section),extra.photo);
  node('p',extra.body,section);
 }
 if(project.link&&validURL(project.link))node('a',project.cta||'お問い合わせ',end,{className:'userlink',href:project.link,rel:'noreferrer noopener',target:'_blank'});
 const policy=d.createElement('meta');policy.httpEquiv='Content-Security-Policy';policy.content="default-src 'none';img-src data:;style-src 'unsafe-inline';base-uri 'none';form-action 'none'";d.head.prepend(policy);
 return '<!doctype html>\n'+d.documentElement.outerHTML;
}
function refresh(){
 if($('editor').hidden)return;
 $('stage').querySelector('iframe').srcdoc=render();
}
function size(){
 const stage=$('stage'),frame=stage.firstElementChild;
 if(!stage.clientWidth)return;
 const w=small?390:1280,k=Math.min(1,stage.clientWidth/w);
 stage.style.maxWidth=w+'px';frame.style.width=w+'px';frame.style.height=Math.ceil(stage.clientHeight/k)+'px';frame.style.transform='scale('+k+')';
}
new ResizeObserver(size).observe($('stage'));
function width(flag){small=flag;pressed($('pc'),!flag);pressed($('mobile'),flag);$('stage').style.maxWidth='none';size()}
$('pc').onclick=()=>width(false);$('mobile').onclick=()=>width(true);
function preview(flag){$('message').textContent='';$('editor').classList.toggle('showSite',flag);pressed($('previewTab'),flag);pressed($('editTab'),!flag);if(flag){refresh();scrollTo({top:0,behavior:'instant'})}}
$('editTab').onclick=()=>preview(false);$('previewTab').onclick=()=>preview(true);
$('full').onclick=()=>{$('full').textContent=document.body.classList.toggle('expanded')?'元に戻す':'拡大 ↗'};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('expanded')&&!$('modal').open)$('full').click()});
function field(parent,label,obj,key,lines=1,limit=4000){
 const l=node('label',label,parent),input=node(lines===1?'input':'textarea',null,l,{value:obj[key],maxLength:limit});
 if(lines>1)input.rows=lines;
 input.oninput=()=>{obj[key]=input.value;changed()};return input;
}
function option(parent,label,key,values){
 const s=node('select',null,node('label',label,parent));
 for(const [value,name] of Object.entries(values))node('option',name,s,{value});
 s.value=project[key];s.onchange=()=>{project[key]=s.value;changed()};
}
function block(parent,title,open=false){
 const b=node('details',null,parent,{open});node('summary',title,b);return b;
}
function photo(parent,p){
 const wrap=node('div',null,parent);
 const input=node('input',null,node('label','写真を選択（JPEG・PNG・WebP）',wrap),{type:'file',accept:'image/jpeg,image/png,image/webp'});
 const clear=btn(wrap,'元に戻す',()=>{p.src='';input.value='';clear.hidden=true;changed()});clear.hidden=!p.src;
 field(wrap,'画像の説明',p,'alt',1,240);
 input.onchange=async()=>{
  const file=input.files[0];if(!file)return;
  if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>16000000)return toast('16MB以内のJPEG・PNG・WebPを選んでください。');
  input.disabled=true;$('save').disabled=$('export').disabled=true;
  try{
   const image=await createImageBitmap(file);
   const ratio=Math.min(1,1600/Math.max(image.width,image.height)),canvas=document.createElement('canvas');
   canvas.width=Math.max(1,Math.round(image.width*ratio));canvas.height=Math.max(1,Math.round(image.height*ratio));
   canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);image.close();
   const src=canvas.toDataURL('image/webp',.86);
   if(src.length>4000000)throw Error();
   if(!wrap.isConnected)return;
   p.src=src;clear.hidden=false;changed();toast('画像を差し替えました');
  }catch{toast('この画像は読み込めません。別の画像をお試しください。')}
  finally{input.disabled=false;$('save').disabled=$('export').disabled=!!document.querySelector('#fields input[type=file]:disabled')}
 };
}
function addFields(active=-1,preserve=false){
 const area=$('map');area.replaceChildren();
 const pending=active!==-1||preserve?$('brief').querySelector('textarea')?.value:'';
 $('brief').replaceChildren();
 if(template.id==='blank'){
  const draft=block($('brief'),'原稿から組み立てる',active===-1&&!dirty&&project.values[0]==='サイト名');
  const source=node('textarea',null,node('label','1行目はサイト名、2行目は見出し、続きは紹介文。空行で区切ると、段落ごとにセクションを追加します。',draft),{rows:6,maxLength:12000,placeholder:'例）風の工房\n木の道具を、暮らしのそばに。\n一つずつ手仕事で作っています。\n\n展示会\n土曜日の午後に開きます。'});
  source.value=pending||'';source.oninput=()=>{dirty=true};
  btn(draft,'記入例を入れる',()=>{
   if(source.value.trim()&&!confirm('原稿欄を記入例に入れ替えますか？'))return;
   source.value='風の工房\n木を削って、暮らしの道具に。\n山のふもとの小さな工房で、器やカトラリーを作っています。\n\n今月の展示\n週末の小さな展示室で、桜の木を使った器をご覧いただけます。';dirty=true;
  });
  btn(draft,'原稿を反映',()=>{
   const [intro,...parts]=source.value.trim().split(/\n[ \t　]*\n+/);
   const [name,headline,...lead]=intro.split('\n');
   if(!name.trim()||!headline?.trim()||parts.length>12||[intro,...parts].some(x=>x.length>4000))return toast('サイト名と見出しは必須、段落は各4,000字以内、追加は12件までです。');
   if((project.values[0]!=='サイト名'||project.extra.length||project.values[3]!=='ここに見出しを入力'||project.values[4]!=='誰に、どんなものを届けるかを紹介します。')&&!confirm('サイト名・見出し・紹介文と追加セクションを入れ替えます。続けますか？'))return;
   project.values[0]=name.trim();project.values[3]=headline.trim();project.values[4]=lead.join('\n').trim();

   project.extra=parts.map(part=>{const [title,...body]=part.split('\n');return {title,body:body.join('\n'),photo:{src:'',alt:''}}});
   changed();addFields();preview(true);toast('原稿を反映しました。紹介とご案内も編集してください。');
  });
 }

 const theme=block(area,'配色・書体');
 option(theme,'配色','theme',{original:'元の配色',ivory:'アイボリー',night:'ミッドナイト',mint:'ミント'});
 option(theme,'書体','font',{original:'元の書体',gothic:'ゴシック',serif:'明朝'});
 function group(g,i){
  const b=block(area,g.name,i===0&&active===-1);
  for(const f of g.entries){
   if(f.photo!==undefined)photo(b,project.photos[f.photo]);
   else field(b,f.label,project.values,f.index,f.index===0?1:Math.min(6,Math.max(2,Math.ceil(project.values[f.index].length/20))));
  }
 }
 model.groups.slice(0,-1).forEach(group);
 project.extra.forEach((x,i)=>{
  const b=block(area,'追加セクション '+(i+1),active===i);
  field(b,'見出し',x,'title');field(b,'本文',x,'body',4);photo(b,x.photo);
  const row=node('div',null,b,{className:'flex'});
  for(const step of [-1,1])btn(row,step<0?'↑ 上へ':'↓ 下へ',()=>{
   const a=project.extra;a.splice(i,1);a.splice(i+step,0,x);changed();addFields(i+step)
  }).disabled=!project.extra[i+step];
  btn(row,'削除',()=>{if(confirm('この追加セクションを削除しますか？')){project.extra.splice(i,1);changed();addFields(-1,true)}});
  if(active===i)requestAnimationFrame(()=>b.scrollIntoView({block:'nearest'}));
 });
 group(model.groups.at(-1),model.groups.length-1);
 $('plus').disabled=project.extra.length>=12;
 $('contact').replaceChildren();
 const link=block($('contact'),'お問い合わせ・予約ボタン',true);
 field(link,'ボタンの文言',project,'cta',1,100);
 const url=field(link,'リンク先（空欄なら非表示）',project,'link',1,2048);url.placeholder='https://…';
 const warn=node('small','',link);const validate=()=>warn.textContent=validURL(project.link)?'':'https:// から始まるURLを指定してください。';
 url.addEventListener('input',validate);validate();
}
$('plus').onclick=()=>{project.extra.push({title:'新しい見出し',body:'',photo:{src:'',alt:''}});changed();addFields(project.extra.length-1)};
function start(t,raw){
 const m=newModel(t),data=raw?checked(raw,m):m.defaults;
 if(dirty&&!confirm('未保存の変更を破棄して切り替えますか？'))return;
 if(!$('lobby').hidden)scrollYBefore=window.scrollY;
 template=t;model=m;project=data;dirty=false;
 $('name').textContent=t.name;$('lobby').hidden=true;$('editor').hidden=false;$('back').hidden=single;
 $('note').textContent='下書きは再編集用、HTMLは閲覧用です。プレビューでは外部リンクを開けません。';
 preview(false);addFields();refresh();width(small);$('fields').parentElement.scrollTop=0;scrollTo({top:0,behavior:'instant'});
}
$('back').onclick=()=>{
 if(dirty&&!confirm('保存していない変更を破棄して一覧に戻りますか？'))return;
 dirty=false;$('editor').hidden=true;$('lobby').hidden=false;scrollTo({top:scrollYBefore,behavior:'instant'});
};
$('home').onclick=()=>{if(single)return $('help').click();if(!$('editor').hidden)$('back').click();else scrollTo(0,0)};
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true}});
function download(name,type,bytes){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes],{type}));a.download=name;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
$('save').onclick=()=>{
 if($('brief').querySelector('textarea')?.value.trim())return toast('原稿を反映してから保存してください。');
 const data=JSON.stringify(project);
 if(new Blob([data]).size>64000000)return toast('下書きが64MBを超えました。写真を減らしてください。');
 download(template.id+'.joshu.json','application/json',data);dirty=false;toast('下書きの保存先を確認してください');
};
$('export').onclick=()=>{
 if(!validURL(project.link))return toast('リンク先を https:// から始めるか、空欄にしてください。');
 if($('brief').querySelector('textarea')?.value.trim())return toast('未反映の原稿があります。原稿を反映するか、入力欄を空にしてください。');
 if(!project.values[0].trim())return toast('サイト名を入力してください。');
 download('index.html','text/html;charset=utf-8',render());toast('閲覧用HTMLです。再編集には下書きも保存してください。');
};
$('read').onclick=()=>$('load').click();
$('load').onchange=async()=>{
 const f=$('load').files[0];$('load').value='';if(!f)return;
 try{
  if(f.size>64000000)throw Error();
  const raw=JSON.parse(await f.text()),t=lookup(raw.id);
  if(!t?.source)return toast('この下書きは作成元の制作室で開いてください。');
  start(t,raw);
 }catch{toast('下書きを読み込めません。制作室で保存したJSONを選んでください。')}
};
if(single)start(products[0]);
