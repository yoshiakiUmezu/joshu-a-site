export { RAD, TAU, clamp, mod, screenPoint, geographic, makeAtlas, createWebGL, createCPU, drawSpace };
// The projection used here, in hit testing and for the HTML callout is the
// same perspective view. The camera is D globe radii away from the origin.
const D = 5.2,
  F = Math.sqrt(D * D - 1),
  RAD = Math.PI / 180,
  TAU = Math.PI * 2;
const clamp = (a, low, high) => Math.max(low, Math.min(a, high));
const mod = (x, m) => ((x % m) + m) % m;
function screenPoint(lon, lat, v) {
  const a = lon - v.lon,
    cos = Math.cos(lat),
    x = Math.sin(a) * cos,
    z = Math.cos(a) * cos,
    y = Math.sin(lat),
    ct = Math.cos(v.lat),
    st = Math.sin(v.lat),
    depth = y * st + z * ct,
    k = (F * v.radius) / (D - depth);
  return { x: v.cx + x * k, y: v.cy - (y * ct - z * st) * k, visible: depth > 1 / D };
}
function geographic(px, py, v) {
  const x = (px - v.cx) / v.radius,
    y = (v.cy - py) / v.radius,
    r = x * x + y * y;
  if (r > 1) return;
  const depth = (r * D + F * F * Math.sqrt(1 - r)) / (F * F + r),
    s = (D - depth) / F;
  const st = Math.sin(v.lat),
    ct = Math.cos(v.lat);
  return {
    lat: Math.asin(clamp(y * s * ct + depth * st, -1, 1)),
    lon: Math.atan2(x * s, depth * ct - y * s * st) + v.lon,
  };
}
function makeAtlas(bitmap) {
  const map = document.createElement('canvas');
  const w = (map.width = bitmap.width),
    h = (map.height = bitmap.height);
  const ctx = map.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0);
  let pixels = ctx.getImageData(0, 0, w, h).data;
  map.width = map.height = 1;
  // Only the red channel is needed for hit testing once the texture is on the GPU.
  let lookup;
  function compact() {
    lookup = new Uint8Array(w * h);
    for (let i = 0; i < lookup.length; i++) lookup[i] = pixels[i * 4];
    this.pixels = pixels = null;
  }
  function at(lon, lat) {
    const x = Math.floor(mod(lon / TAU + 0.5, 1) * w),
      y = clamp(Math.floor((0.5 - lat / Math.PI) * h), 0, h - 1);
    return lookup ? lookup[y * w + x] : pixels[(y * w + x) * 4];
  }
  return { pixels, w, h, at, compact };
}
function createWebGL(canvas, atlas) {
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    alpha: true,
    powerPreference: 'low-power',
    depth: false,
    stencil: false,
    preserveDrawingBuffer: false,
  });
  if (!gl || gl.getParameter(gl.MAX_TEXTURE_SIZE) < atlas.w) return null;
  const vert = `#version 300 es
  void main(){
    vec2 p=vec2(gl_VertexID==1?3.0:-1.0,gl_VertexID==2?3.0:-1.0);
    gl_Position=vec4(p,0.0,1.0);
  }`;
  const frag = `#version 300 es
  precision highp float;
  precision highp sampler2D;
  uniform sampler2D earth;
  uniform vec4 geometry;
  uniform vec4 camera;
  uniform float selected;
  out vec4 color;
  const float pi=3.14159265359;
  const float D=${D}, F=sqrt(D*D-1.0);
  const vec2 mapSize=vec2(4096.0,2048.0);
  vec3 hash3(vec2 p) {
    vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    q+=dot(q,q.yxz+33.33);
    return fract((q.xxy+q.yzz)*q.zyx);
  }
  float isSelected(vec2 p) {
    float id=texelFetch(earth,ivec2(fract(p)*mapSize),0).r*255.0;
    return 1.0-step(0.45,abs(id-selected));
  }
  // Jittered particles are attached to the globe. Their spacing contracts toward the poles.
  float points(vec2 angles,float bands,float seed,float width){
    float row=angles.y*bands/pi;
    float count=floor(2.0*bands*cos((floor(row)+0.5)*pi/bands)+0.5);
    vec2 tile=vec2(angles.x*count/(2.0*pi)+seed*floor(row),row);
    vec3 h=hash3(floor(tile)+seed);
    vec2 r=fract(tile)-0.5+(h.xy-0.5)*0.63;
    float radius=dot(r,r);
    float spots=exp(-radius/width)*(0.25+1.15*h.z*h.z);
    return spots;
  }
  void main(){
    vec2 p=(gl_FragCoord.xy-geometry.xy)/geometry.z;
    float r2=dot(p,p);
    if(r2>=1.0){color=vec4(0);return;}
    float edge=sqrt(1.0-r2);
    float z=(D*r2+F*F*edge)/(F*F+r2);
    vec2 local=p*(D-z)/F;
    vec2 a=vec2(atan(local.x,z*camera.y-local.y*camera.z)+camera.x,
                asin(clamp(local.y*camera.y+z*camera.z,-1.0,1.0)));
    vec2 uv=a*vec2(0.5,-1.0)/pi+0.5;
    uv.x=fract(uv.x); uv.y=clamp(uv.y,0.00025,0.99975);
    vec2 d=texture(earth,uv).gb*(255.0/8.0);
    float id=texelFetch(earth,ivec2(uv*mapSize),0).r*255.0;
    float land=step(.5,id);
    float highlight=1.0-step(.45,abs(id-selected));
    float rim=1.0-edge;
    float soft=rim*rim;
    float zoom=camera.w;
    float scale=clamp(1.0/sqrt(zoom),.44,1.1);
    // A hairline graticule, derived directly from longitude/latitude.
    vec2 gridCoord=a*(12.0/pi);
    vec2 gridDist=abs(fract(gridCoord+.5)-.5)*vec2(max(.12,cos(a.y)),1.0);
    float grid=min(gridDist.x,gridDist.y)*geometry.z*.265;
    float lines=exp(-grid*grid/.62)*(.74-.53*land);
    vec3 ocean=vec3(.000,.034,.085)+vec3(0.,.037,.087)*(1.0-p.y)*.5;
    ocean+=vec3(0.,.11,.25)*soft;
    vec3 ink=mix(ocean,vec3(.002,.099,.213)+vec3(0.,.11,.23)*soft,land);
    ink+=vec3(.014,.238,.442)*lines;
    // Thin cyan outlines and the lower frequency scattering around a coastline.
    float border=d.x/scale, coast=d.y/scale;
    float boundary=exp(-1.35*border*border);
    float shore=exp(-1.14*coast*coast);
    float bleed=exp(-1.14*coast);
    ink+=vec3(.067,.43,.68)*boundary+vec3(.13,.34,.40)*shore;
    ink+=vec3(0.,.165,.38)*bleed+vec3(0.,.072,.173)*exp(-.56*border);
    float dust=0.0;
    if(land>.5){
      dust=points(a,335.0,.817,.033)+points(a,679.0,.253,.023)*.44;
      dust+=points(a,1034.0,4.728,.017)*.23;
      dust*=1.23+2.45*soft+bleed*.55;
      ink+=vec3(.20,.61,1.04)*dust;
    }
    if(selected>0.0 && d.x<7.99){
      float glow=0.;
      for(int i=0;i<8;i++){
        float t=float(i)*.785398;
        glow+=isSelected(uv+vec2(cos(t),sin(t))*min(d.x+1.2,7.65)/mapSize);
      }
      ink+=vec3(.015,.78,.92)*min(1.0,glow*.36)*exp(-d.x*.32);
    }
    if(highlight>.5) {
      ink=vec3(.025,.80,.85)+vec3(.83,.53,.45)*dust+vec3(.76,.39,.39)*exp(-border*.87);
    }
    // Directional atmospheric scattering at two tangent points.
    float light=pow(abs(dot(p,vec2(-.704,.7102))),14.);
    float rimDist=(1.-sqrt(r2))*min(geometry.z,710.);
    ink+=vec3(.008,.175,.46)*soft*soft;
    ink+=vec3(.025,.30,.54)*exp(-rimDist*.086)*(.38+1.5*light);
    ink+=vec3(.14,.51,.85)*exp(-rimDist*.64);
    ink+=vec3(.83,.92,1.)*exp(-rimDist*.215)*light;
    float alpha=smoothstep(0.,1.0,(1.-r2)*geometry.z*.58);
    color=vec4(min(vec3(1.),ink)*alpha,alpha);
  }`;
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vert],
    [gl.FRAGMENT_SHADER, frag],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, atlas.w, atlas.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, atlas.pixels);
  if (gl.getError() !== gl.NO_ERROR) return null;
  const loc = (name) => gl.getUniformLocation(program, name);
  const geom = loc('geometry'),
    cam = loc('camera'),
    chosen = loc('selected');
  return function draw(v, fast) {
    const res = fast ? Math.min(1.6, v.dpr, 790 / Math.min(v.w, v.h)) : v.dpr;
    const w = Math.round(v.w * res),
      h = Math.round(v.h * res);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    gl.uniform4f(geom, w * 0.5, h * 0.5, v.radius * res, res);
    gl.uniform4f(cam, v.lon, Math.cos(v.lat), Math.sin(v.lat), v.zoom);
    gl.uniform1f(chosen, v.id || -1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

// CPU rasterizer for browsers without WebGL2. The same ID atlas and camera
// keep taps, selection and the marker in sync across both renderers.
function createCPU(canvas, atlas) {
  const ctx = canvas.getContext('2d', { alpha: true });
  const { pixels, w: mw, h: mh } = atlas,
    noise = new Uint8Array(1024 * 1024);
  let seed = 12345;
  for (let i = 0; i < noise.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    noise[i] = Math.pow(seed / 4294967296, 4) * 255;
  }
  return function draw(v, fast) {
    const resolution = Math.min(v.dpr, (fast ? 370 : 1070) / Math.max(v.w, v.h));
    const w = Math.round(v.w * resolution),
      h = Math.round(v.h * resolution);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const image = ctx.createImageData(w, h),
      data = image.data;
    const st = Math.sin(v.lat),
      ct = Math.cos(v.lat),
      radius = v.radius * resolution;
    for (let j = 0; j < h; j++) {
      const y = (h * 0.5 - j - 0.5) / radius;
      if (Math.abs(y) > 1) continue;
      const edge = Math.sqrt(1 - y * y) * radius,
        end = Math.min(w, Math.floor(w / 2 + edge));
      for (let i = Math.max(0, Math.ceil(w / 2 - edge)); i < end; i++) {
        const x = (i + 0.5 - w / 2) / radius,
          rr = x * x + y * y;
        const e = Math.sqrt(1 - rr),
          z = (D * rr + F * F * e) / (F * F + rr),
          s = (D - z) / F;
        const lon = Math.atan2(x * s, z * ct - y * s * st) + v.lon,
          lat = Math.asin(y * s * ct + z * st);
        const px = (lon / TAU + 0.5) * mw,
          py = (0.5 - lat / Math.PI) * mh;
        const a = (Math.min(mh - 1, py | 0) * mw + (Math.floor(px) & (mw - 1))) * 4;
        const id = pixels[a],
          la = (lat * 12) / Math.PI,
          lo = (lon * 12) / Math.PI;
        const grid = Math.min(Math.abs(lo - Math.round(lo)) * Math.cos(lat), Math.abs(la - Math.round(la)));
        const line = Math.max(0, 1 - grid * radius * 0.2) * (id ? 0.31 : 0.74);
        const rim = (1 - e) * (1 - e);
        const border = Math.exp(-pixels[a + 1] * 0.145),
          coast = Math.exp(-pixels[a + 2] * 0.145);
        const u = (px * 0.205) | 0,
          t = (py * 0.205) | 0;
        const dot = (id ? noise[(u & 1023) + (t & 1023) * 1024] / 270 : 0) * (1 + rim);
        const light = Math.pow(Math.abs(x * 0.704 - y * 0.71), 12);
        const flare = Math.exp(-(1 - rr) * radius * 0.088) * (0.45 + 1.5 * light);
        const k = (j * w + i) * 4;
        data[k] = 50 * dot + 52 * coast + 114 * flare;
        data[k + 1] =
          12 + (id ? 16 : 0) + 60 * line + 97 * border + 108 * coast + 146 * dot + 65 * rim + 144 * flare;
        data[k + 2] =
          30 +
          (id ? 28 : 0) +
          105 * line +
          152 * border +
          143 * coast +
          224 * dot +
          142 * rim +
          240 * flare;
        if (id && id === v.id) {
          data[k] = 39 + 219 * dot + 185 * border;
          data[k + 1] = 214 + 145 * dot;
          data[k + 2] = 245;
        }
        data[k + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
  };
}
function drawSpace(canvas, v) {
  const w = v.w * 1.12,
    h = v.h * 1.12,
    R = v.base;
  const ctx = canvas.getContext('2d');
  canvas.width = Math.round(w * v.dpr);
  canvas.height = Math.round(h * v.dpr);
  ctx.scale(v.dpr, v.dpr);
  ctx.translate(w / 2, h / 2);
  let state = 17295;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  for (let i = 0; i < 260; i++) {
    const x = (random() - 0.5) * w,
      y = (random() - 0.5) * h;
    ctx.fillStyle = 'rgba(26,156,255,' + (0.1 + 0.83 * random()) + ')';
    ctx.beginPath();
    ctx.arc(x, y, ((0.18 + 0.66 * random()) * R) / 370, 0, TAU);
    ctx.fill();
  }
  const gradient = (x, y, r, stops) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    for (const [offset, c] of stops) g.addColorStop(offset, c);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  };
  gradient(0, 0, R * 1.16, [
    [0, '#0000'],
    [0.857, '#0088ffcd'],
    [0.87, '#007aff6b'],
    [0.91, '#006adb24'],
    [1, '#00358000'],
  ]);
  ctx.save();
  ctx.rotate(-0.69);
  ctx.strokeStyle = '#3ca3e0b5';
  ctx.lineWidth = Math.max(0.55, R * 0.0018);
  ctx.beginPath();
  ctx.ellipse(0, 0, R * 1.225, R * 0.395, 0, 0, TAU);
  ctx.stroke();
  for (const sign of [-1, 1]) {
    const x = sign * R * 1.19,
      y = -sign * R * 0.095;
    gradient(x, y, R * 0.055, [
      [0, '#b5faff'],
      [0.14, '#12b9ffb0'],
      [0.5, '#0087ff32'],
      [1, '#0087ff00'],
    ]);
    ctx.beginPath();
    ctx.arc(x, y, R * 0.0075, 0, TAU);
    ctx.fillStyle = '#b6faff';
    ctx.fill();
  }
  ctx.restore();
  for (let i = 0; i < 2; i++) {
    const a = i * Math.PI - 2.36;
    ctx.save();
    ctx.rotate(a);
    ctx.scale(1, 2.9);
    gradient(R * 0.975, 0, R * 0.15, [
      [0, '#b7ffff'],
      [0.18, '#3be6ffaa'],
      [0.49, '#057fff44'],
      [1, '#0038ff00'],
    ]);
    ctx.restore();
  }
}
