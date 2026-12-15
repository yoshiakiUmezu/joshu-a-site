// The IDs are also the only choices passed to the copy model.
export const sceneNames = {
  rain:'雨粒と水面の波紋', cup:'立ちのぼる湯気と珈琲', clock:'本と進む時計', window:'風の通る窓辺',
  petals:'花びらが開く一輪', orbit:'星空と公転する惑星', sound:'回るレコードと音の波', film:'映写機のリールと光',
  weave:'糸を織り上げる布', build:'組み上がる建築模型', tide:'波間を進む帆船', light:'舞台を照らす光',
  loaf:'切れ目から湯気ののぼる焼きたてのパン',
  pages:'見開きの本とめくれるページ',
};

const repeat = (n, draw) => Array.from({length:n}, (_, i) => draw(i)).join('');
const paper = color => `<path fill="#${color}" d="M0 0H500V540H0Z"/>`;
const reel = (x,y,r) => `<g transform="translate(${x} ${y}) scale(${r})"><circle r="86" fill="#ffce8a"/>
  <circle r="77" fill="#19343e"/><g class="sc-wheel">${repeat(6,i=>`<circle transform="rotate(${60*i})" cy="-49" r="19" fill="#f6ad65"/>`)}
  <path d="M0 0V-76" stroke="#f6ad65" stroke-width="2" transform="rotate(30)"/></g><circle r="11" fill="#ffce8a"/></g>`;
const flowers = (n, angle, color) => repeat(n, i => `<path transform="rotate(${angle+360*i/n})" d="M0 0Q-90-91 0-165Q90-91 0 0" fill="#${color}" stroke="#9d413f" stroke-width="2"/>`);
const buildings = (x,y,color,delay) => `<g transform="translate(${x} ${y})">
  <g class="sc-rise" style="animation-delay:${delay}s">
    <path d="M0 0l76 38-76 38-76-38Z" fill="#ffe6b4"/>
    <path d="M0 76l76-38v227L0 303" fill="#143e45"/>
    <path d="M0 76l-76-38v227L0 303" fill="#${color}"/>
    <path d="M14 89l49-24m-49 62 49-24m-49 62 49-24m-49 62 49-24" fill="none" stroke="#87b9b3" stroke-width="9"/>
    <path d="M-60 64v199m21-188v199m21-188v199" stroke="#6b3429" stroke-width="5" opacity=".55"/>
  </g></g>`;

const drawings = {
  pages: `${paper('19373f')}
    <circle cx="250" cy="253" r="182" fill="#27535a"/>
    <circle cx="250" cy="253" r="187" fill="none" stroke="#d9aa69" stroke-dasharray="1 6"/>
    <g fill="#ffd5a2">${repeat(9,i=>`<path transform="translate(250 264) rotate(${i*34-137}) translate(0 -173)" d="M-6 0Q0-1 0-11Q1-1 6 0Q0 1 0 11Q0 1-6 0"/>`)}</g>
    <path d="M52 205Q164 172 250 215Q336 172 448 205V400Q330 376 250 420Q170 376 52 400Z" fill="#0c2028"/>
    <path d="M52 193Q164 161 250 202Q336 161 448 193V386Q330 360 250 408Q170 360 52 386Z" fill="#c57647"/>
    ${repeat(2,i=>`<g transform="translate(250 0) scale(${i?-1:1} 1)">
      ${repeat(3,j=>`<path d="M0 388Q87 344 180 365V182Q90 144 0 205Z" transform="translate(0 ${-9*j})" fill="${['#d3b581','#f2d7a8','#ffeed0'][j]}" stroke="#aa8e67"/>`)}
      <path d="M0 187Q12 177 38 173Q12 211 18 362L0 370Z" fill="#dfc598"/>
      <g stroke="#ad754a" stroke-width="2" fill="none">${repeat(8,k=>`<path transform="translate(0 ${15*k})" d="M27 211Q82 184 ${k===7?'115 190':'156 197'}"/>`)}</g>
    </g>`)}
    <path d="M131 156Q136 245 124 395L147 372L164 396V157Z" fill="#a33737"/>
    <g class="sc-page">
      <path d="M250 370Q302 288 411 313V124Q301 99 250 187Z" fill="#fff5dc" stroke="#deb783" stroke-width="2"/>
      <g stroke="#ac794b" stroke-width="2" fill="none">${repeat(7,i=>`<path transform="translate(0 ${17*i})" d="M274 188Q311 143 388 151"/>`)}</g>
    </g>`,
  loaf: `${paper('38272d')}
    <circle cx="250" cy="250" r="187" fill="#de7843"/>
    <ellipse cx="250" cy="395" rx="185" ry="25" fill="#231c23"/>
    <g fill="none" stroke="#ffecd1" stroke-width="4" stroke-linecap="round">
      ${repeat(3,i=>`<path class="sc-steam" transform="translate(${170+80*i} 221)" style="animation-delay:${-i*.8}s" d="M0 0C55-42-55-89 0-154"/>`)}
    </g>
    <path fill="#b64e2e" d="M70 345Q58 201 250 187Q442 195 430 345Q430 405 250 405Q70 405 70 345"/>
    <path fill="#edaa56" d="M70 334Q68 180 250 179Q432 180 430 334Q382 369 250 367Q118 369 70 334"/>
    ${repeat(3,i=>`<path transform="translate(${160+91*i} ${i===1?194:209})" fill="#fff1bd" stroke="#ce6934" stroke-width="6" d="M28 0Q-44 9-34 94Q15 75 28 0"/>`)}
    ${repeat(17,i=>`<circle cx="${105+i*18}" cy="${330+8*Math.sin(i*1.7)}" r="${1+i%3}" fill="#fff4c1"/>`)}`,
  rain: `${paper('143941')}
    <pattern id="sc-rain" patternUnits="userSpaceOnUse" width="69" height="132" patternTransform="rotate(19)">
      <path stroke="#96c4bf" stroke-width="2" stroke-linecap="round" d="M1 4v46m32 30v48M17 30v8m35 10v15"/>
    </pattern>
    <circle cx="302" cy="184" r="115" fill="#ffc877"/>
    <path d="M0 319Q138 147 279 292Q404 155 520 227V374H0" fill="#467e78"/>
    <path d="M0 231Q122 270 198 319Q361 299 500 220V389H0" fill="#23585a"/>
    <rect class="sc-rain" x="-100" y="-250" width="760" height="720" fill="url(#sc-rain)"/>
    <path d="M0 339Q235 305 500 339V540H0" fill="#0b3037"/>
    <g fill="none" stroke="#ffca85" transform="translate(247 403) scale(1 .235)">
      ${repeat(3,i=>`<circle vector-effect="non-scaling-stroke" class="sc-ring" r="184" style="animation-delay:${-i*.9}s"/>`)}
    </g>
    <path class="sc-drop" d="M247 333C244 353 228 367 228 381a19 19 0 0038 0c0-14-16-28-19-48" fill="#ffd088"/>`,
  cup: `${paper('c85f3b')}
    <circle r="214" cy="250" cx="245" fill="#f9b764"/>
    <ellipse cx="263" cy="421" rx="190" ry="40" fill="#622928"/>
    <ellipse cx="235" cy="409" rx="184" ry="40" fill="#efdebd"/>
    <ellipse cx="235" cy="409" rx="132" ry="27" fill="#d09157"/>
    <path d="M361 272C467 232 452 368 350 355" fill="none" stroke="#fff3df" stroke-width="23"/>
    <path fill="#fff3df" d="M99 252Q104 370 161 402Q235 435 309 402Q366 370 371 252"/>
    <ellipse cx="235" cy="252" rx="136" ry="37" fill="#f9d9b1"/>
    <ellipse cx="235" cy="255" rx="126" ry="30" fill="#55282a"/>
    <g transform="translate(235 255) scale(1 .23)"><path class="sc-wheel" fill="none" stroke="#f1aa68" stroke-width="8" d="M80 54A98 98 0 1 1 88-40C109 20 34 61 9 11Q-1-19 30-14M-50 57C-104-9-26-75 26-62"/></g>
    <g stroke="#fff5dc" stroke-width="12" stroke-linecap="round" fill="none">
      <path class="sc-steam" d="M193 241c21-54-51-66 5-140"/>
      <path class="sc-steam" style="animation-delay:-.9s" d="M238 241c34-58-47-74 10-180"/>
      <path class="sc-steam" style="animation-delay:-1.8s" d="M283 241c30-56-50-65 6-132"/>
    </g>`,
  clock: `${paper('efd8ae')}
    <path d="M0 230L500 467V560H0" fill="#cc714b"/>
    <path d="M0 180L500 407V426L0 199M183 0l-20 0-163 401v42" fill="#fff1c5"/>
    <circle cx="276" cy="281" r="178" fill="#8d4936"/>
    <g transform="translate(239 238)"><circle r="180" fill="#11393e"/>
      <circle r="148" stroke="#d8c699" stroke-width="20" stroke-dasharray="2 75.49" transform="rotate(-.4)" fill="none"/>
      <circle r="122" stroke="#5c8580" fill="none"/>
      <g class="sc-wheel" style="animation-duration:84s"><path d="M0 9V-85" stroke="#faedc8" stroke-width="13" stroke-linecap="round" transform="rotate(102)"/></g>
      <g class="sc-wheel" style="animation-duration:7s"><path d="M0 16V-124" stroke="#ffd17d" stroke-width="7" stroke-linecap="round" transform="rotate(-36)"/></g><circle fill="#dd683c" r="13"/>
    </g>
    <g transform="translate(46 421) rotate(-9)"><path d="M7 0h164v49H7A24.5 24.5 0 0 1 7 0" fill="#14373d"/><path d="M172 9H8A15 15 0 0 0 8 40h164" fill="#f4dbb5"/><path d="M53 26v46l12-7 12 7V26" fill="#df6937"/></g>`,
  window: `${paper('1a464a')}
    <clipPath id="sc-win"><path d="M60 413V242A190 190 0 0 1 440 242V413"/></clipPath>
    <g clip-path="url(#sc-win)">${paper('85b4ae')}<circle cx="273" cy="207" r="116" fill="#ffcf7c"/>
      <path class="sc-wind" fill="#ffefd2" d="M180 186h258q-30-28-87-23-68-57-105 2-28-2-66 21M15 248h183q-43-17-59-12-54-35-76-4-38 2-48 16"/>
      <path d="M0 327Q90 181 273 315Q336 233 500 267V455H0" fill="#497872"/>
      <path d="M0 270Q37 265 240 356Q431 270 500 307V460H0" fill="#103537"/>
      <path stroke="#1a464a" stroke-width="13" d="M232 0V450M0 280H500"/>
      <path class="sc-curtain" d="M320 0H499V463Q364 452 283 411Q418 302 320 0" fill="#ffefcb" opacity=".87"/>
    </g>
    <path d="M40 413H460V432H40" fill="#d78a52"/><path d="M108 356Q108 391 125 413H194Q210 394 210 356" fill="#fff0d2"/>
    <ellipse cx="159" cy="356" rx="51" ry="11" fill="#78462c" stroke="#fff0d2" stroke-width="3"/>
    <path d="M207 368q43-16 21 18-9 11-29 10" fill="none" stroke="#fff0d2" stroke-width="7"/>
    <path class="sc-steam" d="M158 348c28-41-24-48 8-97" fill="none" stroke="#faebd6" stroke-width="6"/>`,
  petals: `${paper('123e38')}
    <path d="M0 270Q163 265 184 451Q42 435 0 270M245 455Q293 262 465 237Q424 431 245 455" fill="#47836a"/>
    <path d="M31 310Q151 386 203 476M416 298Q283 373 239 466M207 473Q229 385 219 205" stroke="#a9bf76" stroke-width="5" fill="none"/>
    <path d="M99 409Q24 546 215 556T347 409" fill="#e8ac69"/>
    <path d="M94 421H355M87 446H365" stroke="#b86443" stroke-width="6"/>
    <g transform="translate(218 217)">
      <g class="sc-bloom">${flowers(7,0,'f48068')}</g>
      <g class="sc-bloom" style="animation-delay:-.45s"><g transform="scale(.65)">${flowers(7,26,'ffb88a')}</g></g>
      <circle r="35" fill="#f9d472"/><circle r="22" fill="none" stroke="#a75d32" stroke-dasharray="3 11" stroke-width="10"/>
    </g>
    <path class="sc-petal" fill="#f49c7b" d="M362 198Q351 146 408 150Q396 196 362 198"/>`,
  orbit: `${paper('152444')}
    <pattern id="sc-stars" width="171" height="133" patternUnits="userSpaceOnUse">
      <path d="M30 12v18m-9-9h18" stroke="#efcf8f" stroke-width="2"/>
      <path stroke="#f8e9ce" stroke-width="4" stroke-linecap="round" d="M102 76h.1M60 99h.1M133 22h.1"/>
    </pattern>
    <rect width="500" height="540" fill="url(#sc-stars)"/>
    <g transform="translate(239 249) rotate(-31)">
      <circle r="194" fill="none" stroke="#86b2b5"/><circle r="155" fill="none" stroke="#86b2b5" stroke-dasharray="5 8"/>
      <g class="sc-wheel"><circle r="23" cx="194" fill="#fde2a4"/><circle r="14" cx="-155" fill="#83c8c8"/></g>
      <circle r="113" fill="#ffb568"/>
      <path d="M-109-28Q-38 5 102-48L111-18Q15 29-111 9M-106 41Q-22 62 112 12A113 113 0 0 1-106 41" fill="#d9674e"/>
      <path d="M-112-27C-372-18-100 90 117 44Q345 3 112-25" fill="none" stroke="#ffe7b6" stroke-width="9"/>
    </g>
    <path class="sc-comet" stroke="#fff3db" stroke-width="4" stroke-linecap="round" d="M502 289L212 459"/>`,
  sound: `${paper('bc4b3a')}
    <rect x="39" y="125" width="422" height="318" rx="19" fill="#eaa757"/>
    <rect x="39" y="104" width="422" height="318" rx="19" fill="#ffde9e"/>
    <g transform="translate(216 260)">
      <circle r="143" fill="#132e38"/><circle r="93" fill="none" stroke="#427276" stroke-width="74" stroke-dasharray="2 2" opacity=".55"/>
      <g class="sc-wheel" style="animation-duration:4.2s">
        <path d="M0 0L-123-65Q-95-124-52-128L65 123Q97 105 120 69Z" fill="#f4eac7" opacity=".25"/>
        <circle r="55" fill="#d65b4a"/><path d="M-32 0A32 32 0 0 1 32 0" fill="#fdc86d"/>
      </g><circle r="7" fill="#fff0cf"/>
    </g>
    <circle cx="394" cy="174" r="29" fill="#c8844e"/>
    <path d="M394 174V290L311 353" fill="none" stroke="#143844" stroke-width="12" stroke-linejoin="round"/>
    <path d="M331 337L294 366" stroke="#437170" stroke-width="28"/>
    <g transform="translate(250 474)" stroke="#ffe2af" stroke-width="7" stroke-linecap="round">
      ${repeat(17,i=>`<path class="sc-wave" style="animation-delay:-${(i*97)%730}ms" d="M${(i-8)*19}-19v38"/>`)}
    </g>`,
  film: `${paper('112e38')}
    <path class="sc-light" fill="#f8e5a1" d="M367 258L500 132V460L367 319Z"/>
    <path d="M367 268L500 213V356L367 310Z" fill="#fff2ba" opacity=".66"/>
    <path d="M0 418H500V540H0Z" fill="#19555b"/>
    <path d="M179 347L99 476M223 352L274 476" stroke="#eeac69" stroke-width="19"/>
    <path d="M119 130L314 117L288 267M53 171V291" fill="none" stroke="#da623f" stroke-width="8"/>
    ${reel(146,169,.95)}${reel(301,147,.81)}
    <path d="M261 268H333L375 240V336L333 311H261" fill="#d0763c"/>
    <rect x="61" y="233" width="244" height="137" rx="21" fill="#ed9461"/>
    <path d="M61 281H305V338H61" fill="#c35237"/>
    <path stroke="#153943" stroke-width="12" d="M103 301h94M103 321h94"/>
    <circle cx="254" cy="308" r="24" fill="#19343e"/><circle cx="254" cy="308" r="11" fill="#ffc980"/>`,
  weave: `${paper('20484d')}
    <pattern id="sc-check" width="98" height="98" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <path d="M0 0H98V98H0Z" fill="#f7c989"/>
      <path d="M0 0H49V98H0Z" fill="#e87846"/>
      <path d="M0 0H98V49H0Z" fill="#853c40" opacity=".58"/>
      <path d="M0 7H98M7 0V98" stroke="#f6e5c1" stroke-width="3"/>
    </pattern>
    <path d="M58 61H91V463H58M409 61H442V463H409" fill="#b15e3b"/>
    <path fill="none" stroke="#f8ce92" stroke-width="5" stroke-dasharray="5 7" d="M94 245V455H406V245" opacity=".3"/>
    <path d="M250 87v352" stroke="#ffcf93" stroke-width="314" stroke-dasharray="4 9" transform="rotate(90 250 263)"/>
    <rect class="sc-loom" x="94" y="125" width="312" height="263" fill="url(#sc-check)"/>
    <path d="M32 99H468V128H32M32 424H468V453H32" fill="#eeac69"/>
    <g class="sc-shuttle"><path d="M18 397Q91 340 164 397Q91 449 18 397" fill="#e7a668" stroke="#753c33" stroke-width="6"/>
      <rect x="62" y="383" width="57" height="27" rx="7" fill="#943e41"/>
      <path d="M71 396H111" stroke="#f4c087" stroke-width="21" stroke-dasharray="3 4"/>
    </g>`,
  build: `${paper('80b7b7')}
    <circle cx="324" cy="163" r="101" fill="#ffdf92"/>
    <path class="sc-wind" d="M-51 159H287Q212 147 180 150Q123 78 60 139Q-12 133-51 159" fill="#fcf2d8"/>
    <path d="M0 270L500 297V540H0" fill="#f7be75"/>
    <path d="M0 340L226 226L500 364V432L291 540H128L0 476" fill="#b35842"/>
    ${buildings(167,115,'ea8645',-1.7)}
    ${buildings(322,154,'e86a43',-.85)}
    ${buildings(239,239,'de9964',0)}
    <path d="M-80 482L211 336L542 502V540H0" fill="#22595b"/>
    <path d="M-18 458L196 351V389L-18 496M216 341L500 481V515L216 375" fill="#ffdfac"/>`,
  tide: `${paper('f5c474')}
    <circle cx="192" cy="208" r="131" fill="#fff1c2"/>
    <path class="sc-wind" stroke="#244652" stroke-width="5" fill="none" d="M309 145q28-6 43 13 12-27 47-25M102 194q17-7 32 9 7-21 34-22"/>
    <path d="M0 328H500V540H0" fill="#487f80"/>
    <g class="sc-boat"><path d="M269 104V379" stroke="#1b3e48" stroke-width="7"/>
      <path d="M255 132L105 316Q162 286 255 322" fill="#d7583c"/>
      <path d="M279 157L399 314L279 325Q331 233 279 157" fill="#fff6d6"/>
      <path d="M270 104L327 119L270 137" fill="#e26738"/>
      <path d="M80 337H408L353 399H132" fill="#692f2d"/>
      <path d="M87 347H400" stroke="#ffd394" stroke-width="8"/>
    </g>
    ${['2c6a72','1b5058','11343c'].map((color,i)=>`<path class="sc-sea" style="animation-delay:-${i*1.3}s" fill="#${color}" d="M-210 ${368+i*47}q56-41 112 0t112 0t112 0t112 0t112 0t112 0t112 0t112 0V550H-210"/>`).join('')}`,
  light: `${paper('212338')}
    <path d="M0 0H500V218Q250 101 0 218" fill="#842e39"/>
    <path d="M0 0H500V90Q258 229 0 90" fill="#b14443"/>
    <path d="M0 409Q250 358 500 409V540H0" fill="#713242"/>
    <ellipse cx="250" cy="419" rx="168" ry="38" fill="#e48850"/>
    ${[88,412].map((x,i)=>`<g transform="translate(${x} 146) rotate(${i?31:-31})">
      <g class="sc-beam" style="animation-delay:-${i*2700}ms">
        <path d="M-16 0L-95 321Q0 349 95 321L16 0" fill="#ffe5ad" opacity=".42"/>
        <rect x="-29" y="-36" width="58" height="56" rx="6" fill="#101627"/><ellipse rx="28" ry="8" cy="20" fill="#ffe4aa"/>
      </g></g>`).join('')}
    <path class="sc-star" fill="#fff8d0" d="M250 203Q252 291 328 299Q253 303 250 394Q244 305 174 299Q243 293 250 203"/>
    <path fill="#be3e37" d="M0 0Q160 256 62 339L105 540H0M500 0Q334 256 438 339L395 540H500"/>
    <path stroke="#f3b662" stroke-width="12" d="M0 351L67 334M500 351L433 334"/>`,
};

export function scene(id, index) {
  if (!Object.hasOwn(drawings, id) || !Number.isInteger(index)) throw new Error('Unknown scene');
  const body = drawings[id].replaceAll(/(id="|#)sc-/g, `$1sc-${index}-`);
  return `<svg aria-hidden="true" viewBox="0 0 500 540">${body}</svg>`;
}

export const sceneCSS = `
@keyframes sc-turn{to{transform:rotate(360deg)}}
@keyframes sc-turn-page{0%,16%{transform:perspective(800px) rotateY(-12deg)}75%,100%{transform:perspective(800px) rotateY(-168deg)}}
.move .scene.is-current .sc-page{transform-origin:250px 270px;animation:sc-turn-page 3.3s ease-in-out infinite alternate}
@keyframes sc-rain{to{transform:translate(-43px,124.8px)}}
@keyframes sc-drop{0%{transform:translateY(-313px);opacity:0}16%,97%{opacity:1}100%{transform:translateY(10px);opacity:0}}
@keyframes sc-ring{0%{opacity:.95;transform:scale(.05)}to{opacity:0;transform:scale(1.24)}}
@keyframes sc-steam{from{stroke-dashoffset:90;opacity:0}45%{opacity:.88}to{stroke-dashoffset:-200;opacity:0}}
@keyframes sc-wind{from{transform:translateX(-22%)}to{transform:translateX(17%)}}
@keyframes sc-curtain{0%{transform:skewX(3deg)}46%{transform:skewX(-6deg)}70%{transform:skewX(-2deg)}100%{transform:skewX(-10deg)}}
@keyframes sc-bloom{0%{transform:scale(.37) rotate(-44deg)}45%,69%{transform:scale(1) rotate(0)}100%{transform:scale(.37) rotate(-44deg)}}
@keyframes sc-petal{0%{opacity:0;transform:translate(-32px,-25px)}20%,78%{opacity:1}to{opacity:0;transform:translate(-102px,239px) rotate(210deg)}}
@keyframes sc-comet{0%,40%{stroke-dashoffset:125}80%,100%{stroke-dashoffset:-340}}
@keyframes sc-wave{to{transform:scaleY(.11)}}
@keyframes sc-light{to{opacity:.42}}
@keyframes sc-loom{from{transform:scaleY(.38)}to{transform:scaleY(1)}}
@keyframes sc-shuttle{from{transform:translate(0,-161px)}25%{transform:translate(301px,-125px)}50%{transform:translate(0,-81px)}75%{transform:translate(301px,-40px)}to{transform:translate(0,0)}}
@keyframes sc-rise{0%,100%{transform:translateY(92px)}42%,68%{transform:translateY(0)}}
@keyframes sc-boat{from{transform:translate(-27px,-13px) rotate(-5deg)}to{transform:translate(27px,7px) rotate(5deg)}}
@keyframes sc-sea{to{transform:translateX(-224px)}}
@keyframes sc-beam{from{transform:rotate(-22deg)}to{transform:rotate(21deg)}}
@keyframes sc-star{from{transform:scale(.5) rotate(-35deg)}to{transform:scale(1.1) rotate(35deg)}}
.move .scene.is-current .sc-wheel{animation:sc-turn 7s linear infinite}
.move .scene.is-current .sc-rain{animation:sc-rain .96s linear infinite}
.move .scene.is-current .sc-drop{animation:sc-drop 1.8s ease-in infinite}
.move .scene.is-current .sc-ring{animation:sc-ring 2.7s linear infinite}
.move .scene.is-current .sc-steam{stroke-dasharray:89 220;animation:sc-steam 2.9s linear infinite}
.move .scene.is-current .sc-wind{animation:sc-wind 10s ease-in-out infinite alternate}
.move .scene.is-current .sc-curtain{transform-origin:78% 10%;animation:sc-curtain 5s ease-in-out infinite alternate}
.move .scene.is-current .sc-bloom{animation:sc-bloom 5s ease-in-out infinite}
.move .scene.is-current .sc-petal{transform-origin:380px 177px;animation:sc-petal 4s ease-in-out infinite}
.move .scene.is-current .sc-comet{stroke-dasharray:120 360;animation:sc-comet 3s ease-in infinite}
.move .scene.is-current .sc-wave{animation:sc-wave .54s ease-in-out infinite alternate}
.move .scene.is-current .sc-light{animation:sc-light .83s ease-in-out infinite alternate}
.move .scene.is-current .sc-loom{transform-origin:0 125px;animation:sc-loom 4s linear infinite alternate}
.move .scene.is-current .sc-shuttle{animation:sc-shuttle 4s linear infinite alternate}
.move .scene.is-current .sc-rise{animation:sc-rise 5s ease-in-out infinite}
.move .scene.is-current .sc-boat{transform-origin:250px 356px;animation:sc-boat 3s ease-in-out infinite alternate}
.move .scene.is-current .sc-sea{animation:sc-sea 4s linear infinite}
.move .scene.is-current .sc-beam{animation:sc-beam 3s ease-in-out infinite alternate}
.move .scene.is-current .sc-star{transform-origin:250px 300px;animation:sc-star 2s ease-in-out infinite alternate}
`;
