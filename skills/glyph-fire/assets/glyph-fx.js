// glyph-fx: moving images made entirely of characters. No dependencies. MIT License.
// WebGL: field() draws fire, sea, star or your own shape. Canvas 2D: swarm(), heap(). DOM: ignite(), beam(), sparks(), roll().
// Every function that animates returns { stop, kick }. Call stop() when the element goes away.

const web = typeof window !== 'undefined';
const opts = {
  chars: '词元火焚烧炉光热字句问答想写码算推理图文声意言语思学习记忆读行走看听说做改查找试错对成为你我他们何时今明日月天地人心手口',
  font: '"Noto Serif SC","Songti SC","SimSun",Georgia,serif', // heavy weights read best at 10-20px
  weight: 900,
};
/** Call once before drawing. chars: the letters that burn. 40 to 64 distinct ones look best. */
export function config(o) { Object.assign(opts, o); sheets.clear(); }

// ---------- motion basics ----------
const mq = web ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false, addEventListener() {} };
const subs = new Set();
export const still = () => mq.matches;
const mark = () => document.documentElement.classList.toggle('gfx-still', still());
mq.addEventListener('change', () => { mark(); subs.forEach((f) => f()); });
if (web) mark();

/** Runs draw(t, dt) only while el is on screen. With reduced motion it draws a single settled frame. */
export function loop(el, draw) {
  let raf = 0, seen = false, last = 0, t = 0, dead = false;
  const tick = (now) => {
    raf = 0;
    const dt = Math.min(0.1, last ? (now - last) / 1000 : 0.016);
    last = now; t += dt; draw(t, dt);
    if (seen && !still() && !dead) raf = requestAnimationFrame(tick);
  };
  const kick = () => { if (dead) return; if (still()) { last = 0; draw(Math.max(t, 6), 0); } else if (seen && !raf) { last = 0; raf = requestAnimationFrame(tick); } };
  const io = new IntersectionObserver((es) => { seen = es.at(-1).isIntersecting; if (seen) kick(); }, { rootMargin: '80px' });
  const ro = new ResizeObserver(kick);
  io.observe(el); ro.observe(el); subs.add(kick);
  return { kick, stop() { dead = true; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); subs.delete(kick); } };
}

// ---------- colour ----------
const css = (name, el) => getComputedStyle(el).getPropertyValue(name).trim();
let px;
/** Any CSS colour to [r, g, b, a], 0-255. */
function rgb(c) {
  px ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  px.clearRect(0, 0, 1, 1); px.fillStyle = '#000'; px.fillStyle = c; px.fillRect(0, 0, 1, 1);
  return [...px.getImageData(0, 0, 1, 1).data];
}
const FALL = ['#1230ff', '#2c5bff', '#ff6a3c', '#f0321e'];
const ramp4 = (el) => FALL.map((d, i) => css('--f' + i, el) || d);
// Is the surface behind el dark? The glow needs to know.
function onDark(el) {
  for (let e = el; e; e = e.parentElement) { const [r, g, b, a] = rgb(getComputedStyle(e).backgroundColor); if (a > 128) return r * 0.3 + g * 0.59 + b * 0.11 < 110; }
  return false;
}
export const hash = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const fontAt = (size) => `${opts.weight} ${size}px ${opts.font}`;
const loadFont = (s) => Promise.race([document.fonts.load(fontAt(20), s), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});
// Accept a <canvas>, or any element to put one in.
function canvasIn(el) {
  if (el.tagName === 'CANVAS') return [el, false];
  const c = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true'); c.style.cssText = 'display:block;width:100%;height:100%'; el.append(c);
  return [c, true];
}

// ---------- WebGL field ----------
const HEAD = `precision highp float;
uniform vec2 O,M;uniform float T,K,H,W,C,Dk,V,Ash;uniform vec3 c0,c1,c2,c3;uniform sampler2D A;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n2(p);p=p*2.03+17.1;a*=.5;}return s;}
float smax(float a,float b){float k=.22,h=clamp(.5+.5*(a-b)/k,0.,1.);return mix(b,a,h)+k*h*(1.-h);}
`;
// A shape is GLSL for: vec2 field(vec2 p). p = pixels from the origin, y up.
// Return x = strength 0..1, y = colour 0 (--f0) .. 1 (--f3).
// Available: T time, K power 0..1, W H size, M pointer from the origin, h1 n2 fbm smax.
export const shapes = {
  fire: { v: 1, ash: 1,
    place: (w, h) => (w < 800 ? { x: w * 0.5, y: 4, w: Math.min(w * 0.6, 300), h: h * 0.5 } : { x: w * 0.71, y: 4, w: Math.min(w * 0.29, h * 0.52), h: h * 0.96 }),
    glsl: `float tongue(vec2 q,float x0,float h,float w,float ph){
  float y=q.y/h;if(y<-.05||y>1.)return -3.;
  float yy=clamp(y,0.,1.);
  float cx=x0*(1.-yy*.35)+(sin(yy*3.4-T*1.5+ph)*.2+sin(yy*6.3-T*2.3+ph*2.)*.07)*yy*(.55+yy)+(fbm(vec2(yy*1.4-T*.5,ph))-.47)*.55*yy*yy;
  float pr=pow(yy+.012,.46)*pow(1.-yy,1.08)*1.92;
  return (1.-abs(q.x-cx)/max(w*pr,.03));
}
vec2 field(vec2 p){
  vec2 q=p/vec2(W,H),m=(p-M)/W;q.x+=m.x*exp(-dot(m,m)*2.4)*.6*K;
  q.x+=(fbm(vec2(q.x*2.2+3.,q.y*3.-T*1.1))-.47)*(.1+.3*max(q.y,0.));
  float fl=.94+.06*sin(T*2.1)+.05*sin(T*3.7+1.);
  float d=tongue(q,.0,fl,.6,0.);
  d=smax(d,tongue(q+vec2(0,.02),-.4,.56+.08*sin(T*1.7),.36,2.1)-.02);
  d=smax(d,tongue(q+vec2(0,.02),.42,.72+.09*sin(T*1.3+2.),.33,4.4)-.02);
  float yy=max(q.y,0.);
  d+=(fbm(vec2(q.x*4.,q.y*4.5-T*1.5))-.5)*(.12+.7*yy)*step(-1.,d);
  d*=smoothstep(-.03,.05,q.y)*K;d=clamp(d,0.,1.);
  float heart=exp(-(q.x*q.x*7.+pow(yy-.17,2.)*18.));
  return vec2(d,clamp(yy*1.12+.2-heart*.34+(fbm(q*3.-vec2(0,T*.8))-.5)*.34-(d-.4)*.4,0.,1.));
}` },
  sea: { v: 0.16, ash: 0,
    place: (w, h) => ({ x: w * 0.5, y: 0, w: w * 0.5, h: h * (w < 800 ? 0.48 : 0.56) }),
    glsl: `vec2 field(vec2 p){
  float a=W/H;vec2 q=vec2(p.x/H,p.y/H);float mx=(p.x-M.x)/H,b=0.,t=1.;
  for(int i=0;i<4;i++){
    float z=float(i)/3.,ph=z*5.3;
    float s=(.3+.5*z)*(.55+.45*K)+(.1+.05*z)*sin(q.x*(2.1+z*1.3)+T*(.55-.12*z)+ph)+.045*sin(q.x*5.7-T*.8+ph*2.)+(fbm(vec2(q.x*1.8-T*.22,ph))-.47)*.26;
    s+=exp(-mx*mx*14.)*.07*sin(T*2.4-abs(mx)*9.)+exp(-mx*mx*9.)*.06;
    float d=s-q.y;if(d<0.)continue;
    float crest=exp(-d*26.),body=exp(-d*(3.4+z*3.))*(.46-.12*z);
    float v=max(crest,body)*smoothstep(0.,.012,d);
    if(v>b){b=v;t=mix(.12+.34*z,1.,crest*.85);}
  }
  return vec2(b*K*smoothstep(-.02,.03,q.y),clamp(t+(fbm(q*4.+T*.15)-.5)*.3,0.,1.));
}` },
  star: { v: 0.1, ash: 0,
    place: (w, h) => (w < 800 ? { x: w * 0.5, y: h * 0.27, w: Math.min(w * 0.34, h * 0.2), h: 1 } : { x: w * 0.72, y: h * 0.5, w: Math.min(w * 0.2, h * 0.34), h: 1 }),
    glsl: `vec2 field(vec2 p){
  vec2 q=p/W,m=(p-M)/W;q-=m*exp(-dot(m,m)*3.)*.22;
  float r=length(q),an=atan(q.y,q.x);
  if(r<1.){
    float z=sqrt(1.-r*r);vec3 s=vec3(q,z);float c=cos(T*.22),n=sin(T*.22);s.xz=mat2(c,-n,n,c)*s.xz;
    float f=fbm(s.xy*2.6+s.z*1.7+T*.05),g=fbm(s.yz*3.4-f*1.6+T*.07);
    float l=clamp(dot(vec3(q,z),normalize(vec3(-.5,.6,.75))),0.,1.);
    return vec2(clamp(.2+.75*l+(g-.47)*.8,.1,1.)*smoothstep(1.,.97,r)*K,clamp(.92-l*.9+(f-.5)*.8,0.,1.));
  }
  float e=r-1.,w=fbm(vec2(cos(an),sin(an))*2.2+vec2(T*.12,-T*.1)),y=fbm(vec2(cos(an),sin(an))*6.-e*3.+T*.3);
  return vec2(clamp(exp(-e*(13.-15.*w+6.*(1.-K)))*(y*1.15-.12),0.,.5)*K*smoothstep(.9,.25,e)*smoothstep(.03,.07,e),clamp(.55+e*.8,0.,1.));
}` },
};
const TAIL = `
vec3 ramp(float t){return t<.3?mix(c0,c1,t/.3):t<.62?mix(c1,c2,(t-.3)/.32):mix(c2,c3,(t-.62)/.38);}
void main(){
  vec2 f=gl_FragCoord.xy,g=f/C;float col=floor(g.x),sp=(.9+h1(vec2(col,7.))*1.5)*V;g.y-=T*sp;
  vec2 id=vec2(col,floor(g.y)),u=fract(g),ctr=vec2(col+.5,id.y+.5+T*sp)*C,q=ctr-O,F=field(q);
  float r=h1(id),r2=h1(id+31.7),yy=q.y/H;
  float ash=Ash*step(.965,r)*smoothstep(.25,.7,yy)*smoothstep(1.75,.8,yy)*smoothstep(1.25,.2,abs(q.x/W+sin(yy*3.+T*.3)*.25))*K*.8;
  float I=max(smoothstep(.0,.34,F.x)*(.5+.5*r2),ash),sz=mix(.3,1.2,pow(I,.8))*(ash>F.x?.75:1.);
  vec2 k=(u-.5)/sz+.5;float gi=floor(h1(id+floor(T*.7+r*9.)*.13)*64.),a=0.;
  if(k.x>0.&&k.x<1.&&k.y>0.&&k.y<1.)a=texture2D(A,(vec2(mod(gi,8.),floor(gi/8.))+vec2(.04+.92*k.x,.96-.92*k.y))/8.).a;
  float tc=ash>F.x?1.:F.y;vec3 ink=ramp(tc);
  vec2 S=field(f-O);float ga=pow(S.x,1.5)*mix(.13,.6,Dk),ta=a*smoothstep(.0,.25,I);
  ink=mix(ink,mix(ink,vec3(1),.55),Dk*smoothstep(.55,1.,F.x)*(1.-tc));
  ink=min(ink*(1.+.28*Dk),vec3(1));ta=mix(ta,sqrt(ta),Dk);
  gl_FragColor=vec4(ramp(S.y)*ga*(1.-ta)+ink*ta,ga*(1.-ta)+ta);
}`;

async function atlas(g, chars) {
  await loadFont(chars);
  const c = document.createElement('canvas'), x = c.getContext('2d'), list = [...chars];
  c.width = c.height = g * 8;
  x.font = fontAt(Math.round(g * 0.74)); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff';
  for (let i = 0; i < 64; i++) x.fillText(list[i % list.length], ((i % 8) + 0.5) * g, ((i >> 3) + 0.52) * g);
  return c;
}

/**
 * The hero. el: <canvas> or a positioned container.
 * shape: 'fire' | 'sea' | 'star' | { glsl, place, v, ash }
 * cell: character size in CSS px. place(w, h): { x, y, w, h } in CSS px, origin bottom left. power: 0..1.
 * colors: four CSS colours, or a function returning them. Default: --f0 .. --f3.
 */
export function field(el, { shape = 'fire', colors, place, cell, dark, power = 1, chars } = {}) {
  const [cv, own] = canvasIn(el), sp = typeof shape === 'string' ? shapes[shape] : shape;
  const gl = cv.getContext('webgl', { premultipliedAlpha: true, antialias: false });
  if (!gl) { const s = swarm(cv, 'rise', { n: 220, size: 18, chars }); return { ...s, set() {}, stop() { s.stop(); if (own) cv.remove(); } }; }
  const pick = () => (typeof colors === 'function' ? colors() : colors ?? ramp4(cv)).map((c) => rgb(c).slice(0, 3).map((v) => v / 255));
  const size = cell ?? (innerWidth < 800 ? 11 : 15), where = place ?? sp.place;
  let pr, tex, buf, L, ready = false, dead = false, want = pick(), now = want.map((c) => [...c]), dk = dark ?? onDark(cv), n = 0, K = 0, goal = power, P = [1e5, 1e5], PT = [1e5, 1e5];
  function init() {
    pr = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'], [gl.FRAGMENT_SHADER, HEAD + sp.glsl + TAIL]]) { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error('glyph-fx shader:', gl.getShaderInfoLog(o)); gl.attachShader(pr, o); }
    gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf = gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    L = Object.fromEntries(['O', 'M', 'T', 'K', 'H', 'W', 'C', 'Dk', 'V', 'Ash', 'c0', 'c1', 'c2', 'c3'].map((k) => [k, gl.getUniformLocation(pr, k)]));
    atlas(Math.round(size * Math.min(devicePixelRatio || 1, 2) * 1.5), chars ?? opts.chars).then((img) => {
      if (dead) return;
      gl.bindTexture(gl.TEXTURE_2D, tex = gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      for (const [k, v] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]);
      ready = true; live.kick();
    });
  }
  const move = (e) => { const b = cv.getBoundingClientRect(); PT = [e.clientX - b.left, b.bottom - e.clientY]; if (P[0] > 9e4) P = [...PT]; };
  const lost = (e) => { e.preventDefault(); ready = false; }, back = () => { if (!dead) init(); };
  addEventListener('pointermove', move, { passive: true }); cv.addEventListener('webglcontextlost', lost); cv.addEventListener('webglcontextrestored', back);
  const live = loop(cv, (t, dt) => {
    const w = cv.clientWidth, h = cv.clientHeight, s = Math.min(devicePixelRatio || 1, w > 900 ? 1.5 : 2); // the cap keeps large screens smooth
    if (!ready || !w || !h) return;
    if (cv.width !== Math.round(w * s) || cv.height !== Math.round(h * s)) { cv.width = Math.round(w * s); cv.height = Math.round(h * s); }
    gl.viewport(0, 0, cv.width, cv.height);
    if (n++ % 20 === 0 || still()) { want = pick(); dk = dark ?? onDark(cv); }
    const f = still() ? 1 : Math.min(1, dt * 2.2), g = where(w, h);
    now = now.map((c, i) => c.map((v, j) => v + (want[i][j] - v) * f));
    K += (goal - K) * (still() ? 1 : Math.min(1, dt * 1.6)); P = P.map((v, i) => v + (PT[i] - v) * Math.min(1, dt * 5));
    gl.uniform2f(L.O, g.x * s, g.y * s); gl.uniform2f(L.M, (P[0] - g.x) * s, (P[1] - g.y) * s);
    for (const [k, v] of Object.entries({ T: t + 20, K, H: g.h * s * (0.55 + 0.45 * Math.min(1, K)), W: g.w * s, C: Math.round(size * s), Dk: dk ? 1 : 0, V: sp.v ?? 1, Ash: sp.ash ?? 0 })) gl.uniform1f(L[k], v);
    now.forEach((c, i) => gl.uniform3fv(L['c' + i], c));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  });
  init();
  return { kick: live.kick, set(p) { goal = p; live.kick(); },
    stop() { if (dead) return; dead = true; live.stop(); removeEventListener('pointermove', move); cv.removeEventListener('webglcontextlost', lost); cv.removeEventListener('webglcontextrestored', back); gl.deleteProgram(pr); gl.deleteTexture(tex); gl.deleteBuffer(buf); if (own) { gl.getExtension('WEBGL_lose_context')?.loseContext(); cv.remove(); } } };
}

// ---------- 2D particles ----------
// Characters are printed once per size and colour, then copied. Thousands stay cheap.
const sheets = new Map(), asked = new Set(), STEPS = 10;
export function sheet(size, el, { mono, chars = opts.chars } = {}) {
  const s = Math.min(devicePixelRatio || 1, 2), g = Math.max(4, Math.ceil(size * s)), stops = mono ? [mono, mono] : ramp4(el), key = [g, chars, ...stops].join('|');
  if (sheets.has(key)) return sheets.get(key);
  if (!asked.has(chars + opts.font)) { asked.add(chars + opts.font); loadFont(chars).then(() => { sheets.clear(); subs.forEach((f) => f()); }); }
  if (sheets.size > 40) sheets.clear();
  const list = [...chars], N = list.length, c = document.createElement('canvas'), x = c.getContext('2d'), col = stops.map(rgb);
  c.width = g * N; c.height = g * STEPS; x.font = fontAt(g * 0.9); x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let j = 0; j < STEPS; j++) {
    const t = (j / (STEPS - 1)) * (col.length - 1), i = Math.min(col.length - 2, Math.floor(t)), f = t - i;
    x.fillStyle = `rgb(${[0, 1, 2].map((k) => Math.round(col[i][k] + (col[i + 1][k] - col[i][k]) * f)).join()})`;
    for (let k = 0; k < N; k++) x.fillText(list[k], (k + 0.5) * g, (j + 0.54) * g);
  }
  const o = { /** n: which character, t: colour 0..1 */ draw(ctx, n, t, X, Y, sz, a = 1) { if (a <= 0.01) return; ctx.globalAlpha = Math.min(1, a); ctx.drawImage(c, (Math.abs(Math.floor(n)) % N) * g, Math.round(Math.min(1, Math.max(0, t)) * (STEPS - 1)) * g, g, g, X - sz / 2, Y - sz / 2, sz, sz); } };
  sheets.set(key, o);
  return o;
}
/** A sized, cleared 2D canvas every frame: fn(ctx, w, h, t, dt). Base for your own effects. */
export function stage(el, fn) {
  const [cv, own] = canvasIn(el), ctx = cv.getContext('2d');
  const l = loop(cv, (t, dt) => {
    const w = cv.clientWidth, h = cv.clientHeight, s = Math.min(devicePixelRatio || 1, 2);
    if (!w || !h) return;
    if (cv.width !== Math.round(w * s) || cv.height !== Math.round(h * s)) { cv.width = Math.round(w * s); cv.height = Math.round(h * s); }
    ctx.setTransform(s, 0, 0, s, 0, 0); ctx.clearRect(0, 0, w, h); ctx.globalAlpha = 1; fn(ctx, w, h, t, dt);
  });
  return { canvas: cv, kick: l.kick, stop() { l.stop(); if (own) cv.remove(); } };
}
function pointer(cv) { const p = { x: -999, y: -999 }; cv.addEventListener('pointermove', (e) => { const b = cv.getBoundingClientRect(); p.x = e.clientX - b.left; p.y = e.clientY - b.top; }); cv.addEventListener('pointerleave', () => { p.x = p.y = -999; }); return p; }
const push = (x, y, p, R, F) => { const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy); if (d >= R) return [x, y, 0]; const f = (1 - d / R) ** 2; return [x + (dx / (d || 1)) * f * F, y + (dy / (d || 1)) * f * F, f]; };

// A formation maps one character to a place: (i, n, t, w, h) => [x, y, colour 0..1, alpha, scale = 1]
export const forms = {
  rise(i, n, t, w, h) { const x = (Math.floor(hash(i) * (w / 26)) + 0.5) * 26, u = (hash(i + 3) + t * (0.02 + hash(i + 8) * 0.045)) % 1; return [x, h * (1.05 - u * 1.1), u, 0.6 * Math.sin(Math.PI * u), 0.6 + hash(i + 4)]; },
  stream(i, n, t, w, h) { const b = i % 4, u = (hash(i) + t * (0.1 + hash(i + 5) * 0.05)) % 1, e = u * u * (3 - 2 * u), end = h * (0.16 + b * 0.225); return [u * w, h / 2 + (end - h / 2) * e + (hash(i + 9) - 0.5) * h * (0.3 - e * 0.2), u, 0.35 + 0.65 * Math.sin(Math.PI * u)]; },
  bars(i, n, t, w, h) { const k = i % 7, m = Math.floor(i / 7), top = ((k + 1) / 7) ** 1.3, r = (m / (n / 7)) * top; return [w * (k + 0.5) / 7 + (hash(i) - 0.5) * w * 0.085, h * 0.97 - r * h * 0.9 * (0.94 + 0.06 * Math.sin(t * 2.2 + k)), 1 - k / 6, 0.95]; },
  page(i, n, t, w, h) { const c = 20, r = Math.floor(i / c), q = i % c, rows = Math.ceil(n / c), scan = (t * 0.28) % 1.3, y = (r + 0.5) / rows, d = Math.abs(y + q / c * 0.12 - scan); return [(q + 0.5) * w / c, h * y, d < 0.16 ? 0.9 : 0.05, r % 4 === 3 && q > 11 ? 0 : d < 0.16 ? 1 : 0.5, d < 0.16 ? 1.35 : 1]; },
  orbit(i, n, t, w, h) { const k = i % 3, m = Math.floor(i / 3), a = (m / (n / 3)) * Math.PI * 2 + t * (0.55 - k * 0.16) * (k === 1 ? -1 : 1), R = Math.min(h, w / 1.75) * (0.18 + k * 0.135), z = Math.sin(a); return [w / 2 + Math.cos(a) * R * 1.75, h / 2 + z * R * 0.95, 0.1 + k * 0.42, 0.45 + 0.55 * (z * 0.5 + 0.5), 0.8 + 0.4 * (z * 0.5 + 0.5)]; },
  curve(i, n, t, w, h) { const u = (i % 34) / 33, c = 0.06 + 0.9 * u ** 3.2, r = hash(i * 3.1), y = r * c; return [u * w * 0.96 + w * 0.02, h * 0.98 - y * h * (0.95 + 0.05 * Math.sin(t * 2 + u * 7)), u * 0.9 + y * 0.2, 0.5 + 0.5 * Math.sin(t * 1.6 + r * 9) ** 2]; },
  scales(i, n, t, w, h) { const tilt = 0.2 * Math.sin(t * 0.8), k = i % 10, cx = w / 2, top = h * 0.2, L = w * 0.33; if (k < 2) return [cx, top + hash(i) * h * 0.7, 0.45, 0.6, 0.7]; if (k < 4) { const u = hash(i) * 2 - 1; return [cx + u * L * Math.cos(tilt), top + u * L * Math.sin(tilt), (u + 1) / 2, 1, 0.8]; } const sd = k < 7 ? -1 : 1, r = Math.sqrt(hash(i + 3)), a = hash(i + 6) * 3.14; return [cx + sd * L * Math.cos(tilt) + Math.cos(a) * r * w * 0.11, top + sd * L * Math.sin(tilt) + h * 0.42 - Math.sin(a) * r * h * 0.17, sd < 0 ? 0.03 : 0.95, 0.9, 1]; },
  film(i, n, t, w, h) { const c = 20, r = Math.floor(i / c), q = i % c, rows = Math.ceil(n / c), x = ((q + 0.5 + Math.floor(q / 5) * 0.6) / (c + 2.2) + t * 0.05) % 1, mid = Math.abs((q % 5) - 2) < 1.2 && r > 1 && r < rows - 2; return [x * w * 1.06 - w * 0.03, h * (0.1 + 0.8 * (r + 0.5) / rows), 0.05 + x * 0.9, (mid ? 1 : 0.35) * Math.min(1, Math.sin(Math.PI * x) * 4), mid ? 1.15 : 0.85]; },
};
/** n characters in formation. form: a name from forms, or your own function. mono: one colour instead of the ramp. */
export function swarm(el, form, { n = 260, size = 12, mono, chars } = {}) {
  const f = typeof form === 'function' ? form : forms[form]; let p;
  const s = stage(el, (c, w, h, t) => {
    const sh = sheet(size * 1.3, s.canvas, { mono, chars });
    for (let i = 0; i < n; i++) { const [x0, y0, k, a, z = 1] = f(i, n, t, w, h), [x, y] = push(x0, y0, p, 50, 26); sh.draw(c, hash(i + 2) * 400, k, x, y, size * z * (1 + 0.1 * Math.sin(t * 2 + i)), a); }
  });
  p = pointer(s.canvas);
  return s;
}
/** Real quantities as piles. One character = unit. Say so next to the chart. */
export function heap(el, values, { cols = 20, unit = 1, chars } = {}) {
  const vs = values.map((v) => v / unit), max = Math.ceil(Math.max(...vs) / cols) + 2, out = (x) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3; let p;
  const o = stage(el, (c, w, h, t) => {
    const slot = w / vs.length, s = Math.min((slot * 0.86) / cols, h / max), sh = sheet(s * 1.05, o.canvas, { chars });
    vs.forEach((v, k) => {
      const n = v > 0 ? Math.max(1, Math.round(v)) : 0, x0 = slot * (k + 0.5) - (cols * s) / 2, rows = Math.ceil(n / cols);
      for (let i = 0; i < n; i++) {
        const r = Math.floor(i / cols), q = n < cols ? i + (cols - n) / 2 : i % cols, R = hash(i + k * 999), fall = out((t - 0.15 - r * 0.022 - R * 0.35) / 0.9), top = r / max;
        if (fall <= 0) continue;
        const wob = Math.sin(t * 1.6 + q * 0.5 + r * 0.16 + k), [X, Y, f] = push(x0 + (q + 0.5) * s + wob * s * 0.5 * top * top, h - (r + 0.5) * s - (1 - fall) * h * 0.5, p, 70, 34);
        sh.draw(c, R * 500 + Math.floor(t * 0.5 + R * 7), top * 1.05 + (R - 0.5) * 0.16, X, Y, s * (0.92 + 0.14 * Math.sin(t * 2 + R * 9)) * (1 + f), fall * (r >= rows - 3 && n > 50 ? 0.55 + 0.45 * Math.sin(t * 3 + R * 20) : 1));
      }
    });
  });
  p = pointer(o.canvas);
  return o;
}

// ---------- DOM ----------
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** Lights a heading one character at a time. Screen readers still get the whole sentence. Keeps <br> line breaks. */
export function ignite(el, text) {
  const lines = text ? [].concat(text) : el.innerHTML.split(/<br\s*\/?>/i).map((h) => { const d = document.createElement('div'); d.innerHTML = h; return d.textContent.trim(); });
  let i = 0;
  const word = (w) => { const s = [...w].map((c) => `<span class="gfx-ch" style="--i:${i++}">${esc(c)}</span>`).join(''); return /^[\x21-\u024f]+$/.test(w) ? `<span class="gfx-word">${s}</span>` : s; };
  el.innerHTML = `<span class="gfx-sr">${esc(lines.join(' '))}</span><span aria-hidden="true">${lines.map((l) => l.split(' ').map(word).join(' ')).join('<br>')}</span>`;
}
/** A bar made of flowing characters, as an HTML string. share: 0..1. Put the number beside it as text. */
export function beam(share, seed = 1, chars = opts.chars) {
  const l = [...chars], s = esc(Array.from({ length: 90 }, (_, i) => l[Math.floor(hash(seed * 31 + i) * l.length)]).join(''));
  return `<div class="gfx-beam" aria-hidden="true"><div style="width:${Math.min(100, Math.max(1.5, share * 100)).toFixed(2)}%"><span>${s}${s}</span></div></div>`;
}
/** A few characters burst from a point. */
export function sparks(x, y, { n = 9, chars = opts.chars } = {}) {
  if (still()) return;
  const l = [...chars];
  for (let i = 0; i < n; i++) {
    const e = document.createElement('i'), a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6, d = 50 + Math.random() * 80;
    e.className = 'gfx-spark'; e.ariaHidden = 'true'; e.textContent = l[Math.floor(Math.random() * l.length)]; e.style.cssText = `left:${x}px;top:${y}px;color:var(--f${i % 2 ? 3 : 0})`;
    document.body.append(e);
    e.animate([{ transform: 'translate(-50%,-50%) scale(1.1)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * d}px),calc(-50% + ${Math.sin(a) * d}px)) scale(.3) rotate(${(Math.random() - 0.5) * 160}deg)`, opacity: 0 }], { duration: 650 + Math.random() * 350, easing: 'cubic-bezier(.1,.7,.3,1)' }).onfinish = () => e.remove();
  }
}
/** Sparks on every click of a matching element. Returns { stop }. */
export function sparkOn(sel = 'button,.gfx-btn') {
  const f = (e) => { if (e.detail && e.target.closest?.(sel)) sparks(e.clientX, e.clientY); };
  addEventListener('click', f, true);
  return { stop() { removeEventListener('click', f, true); } };
}
const running = new WeakMap();
/** Rolls a number from its last value to a new one. show(v) formats it. */
export function roll(el, to, show = (v) => Math.round(v).toLocaleString(), ms = 900) {
  const from = running.get(el)?.v ?? 0, st = { v: to, raf: 0 };
  cancelAnimationFrame(running.get(el)?.raf); running.set(el, st);
  if (still() || from === to || !isFinite(to)) { el.textContent = show(to); return; }
  const t0 = performance.now(), step = (now) => { const k = Math.min(1, Math.max(0, (now - t0) / ms)); st.v = k === 1 ? to : from + (to - from) * (1 - (1 - k) ** 4); el.textContent = show(st.v); if (k < 1) st.raf = requestAnimationFrame(step); };
  el.textContent = show(from); st.raf = requestAnimationFrame(step);
}
/** Changes the page inside a view transition: the new view burns up from the bottom. */
export function swap(change) {
  if (still() || !document.startViewTransition) { change(); return; }
  document.documentElement.classList.add('gfx-swap');
  document.startViewTransition(change).finished.catch(() => {}).finally(() => document.documentElement.classList.remove('gfx-swap'));
}
