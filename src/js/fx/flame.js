// 字做的火。整团火是一块着色器：先算火焰形状，再在每个格子里印一个字。
import { loop, still } from './motion.js';
import { chars } from './chars.js';

const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FS = `precision highp float;
uniform vec2 R,O,M;uniform float T,K,H,W,C,Dk;uniform vec3 c0,c1,c2,c3;uniform sampler2D A;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n2(p);p=p*2.03+17.1;a*=.5;}return s;}
// 一条火舌：下圆上尖，中线像绸子一样摆
float tongue(vec2 q,float x0,float h,float w,float ph){
  float y=q.y/h;if(y<-.05||y>1.)return -3.;
  float yy=clamp(y,0.,1.);
  float cx=x0*(1.-yy*.35)+(sin(yy*3.4-T*1.5+ph)*.2+sin(yy*6.3-T*2.3+ph*2.)*.07)*yy*(.55+yy)+(fbm(vec2(yy*1.4-T*.5,ph))-.47)*.55*yy*yy;
  float pr=pow(yy+.012,.46)*pow(1.-yy,1.08)*1.92;
  return (1.-abs(q.x-cx)/max(w*pr,.03));
}
float smax(float a,float b){float k=.22,h=clamp(.5+.5*(a-b)/k,0.,1.);return mix(b,a,h)+k*h*(1.-h);}
// 返回：x 强度 0~1，y 颜色位置 0(焰心)~1(焰尖)
vec2 flame(vec2 q0){
  vec2 q=q0/vec2(W,H);
  vec2 m=(q0-M)/W;q.x+=m.x*exp(-dot(m,m)*2.4)*.6*K;
  q.x+=(fbm(vec2(q.x*2.2+3.,q.y*3.-T*1.1))-.47)*(.1+.3*max(q.y,0.));
  float fl=.94+.06*sin(T*2.1)+.05*sin(T*3.7+1.);
  float d=tongue(q,.0,fl,.6,0.);
  d=smax(d,tongue(q+vec2(0,.02),-.4,.56+.08*sin(T*1.7),.36,2.1)-.02);
  d=smax(d,tongue(q+vec2(0,.02),.42,.72+.09*sin(T*1.3+2.),.33,4.4)-.02);
  float yy=max(q.y,0.);
  d+=(fbm(vec2(q.x*4.,q.y*4.5-T*1.5))-.5)*(.12+.7*yy)*step(-1.,d);
  d*=smoothstep(-.03,.05,q.y)*K;d=clamp(d,0.,1.);
  float heart=exp(-(q.x*q.x*7.+pow(yy-.17,2.)*18.));
  float t=clamp(yy*1.12+.2-heart*.34+(fbm(q*3.-vec2(0,T*.8))-.5)*.34-(d-.4)*.4,0.,1.);
  return vec2(d,t);
}
vec3 ramp(float t){return t<.3?mix(c0,c1,t/.3):t<.62?mix(c1,c2,(t-.3)/.32):mix(c2,c3,(t-.62)/.38);}
void main(){
  vec2 f=gl_FragCoord.xy;
  vec2 g=f/C;float col=floor(g.x);
  float sp=.9+h1(vec2(col,7.))*1.5;g.y-=T*sp;
  vec2 id=vec2(col,floor(g.y)),u=fract(g);
  vec2 ctr=vec2(col+.5,id.y+.5+T*sp)*C;
  vec2 F=flame(ctr-O);
  float r=h1(id),r2=h1(id+31.7);
  // 飞灰：火焰上方零星的字
  vec2 q=(ctr-O);float yy=q.y/H;
  float ash=step(.965,r)*smoothstep(.25,.7,yy)*smoothstep(1.75,.8,yy)*smoothstep(1.25,.2,abs(q.x/W+sin(yy*3.+T*.3)*.25))*K*.8;
  float I=max(smoothstep(.0,.34,F.x)*(.5+.5*r2),ash);
  float sz=mix(.3,1.2,pow(I,.8))*(ash>F.x?.75:1.);
  vec2 k=(u-.5)/sz+.5;
  float gi=floor(h1(id+floor(T*.7+r*9.)*.13)*64.);
  float a=0.;
  if(k.x>0.&&k.x<1.&&k.y>0.&&k.y<1.){vec2 uv=(vec2(mod(gi,8.),floor(gi/8.))+vec2(.04+.92*k.x,.96-.92*k.y))/8.;a=texture2D(A,uv).a;}
  float tc=ash>F.x?1.:F.y;
  vec3 ink=ramp(tc);
  vec2 S=flame(f-O);
  float glow=pow(S.x,1.5);vec3 gc=ramp(S.y);
  float ga=glow*mix(.13,.6,Dk),ta=a*smoothstep(.0,.25,I);
  // 焰心最亮
  ink=mix(ink,mix(ink,vec3(1),.55),Dk*smoothstep(.55,1.,F.x)*(1.-tc));
  ink=min(ink*(1.+.28*Dk),vec3(1));ta=mix(ta,sqrt(ta),Dk);
  vec3 o=gc*ga*(1.-ta)+ink*ta;float al=ga*(1.-ta)+ta;
  gl_FragColor=vec4(o,al);
}`;

async function makeAtlas(g) {
  const CHARS = chars();
  const font = `900 ${Math.round(g * 0.74)}px "Noto Serif SC","Songti SC","SimSun",serif`;
  try { await Promise.race([document.fonts.load(font, CHARS), new Promise((r) => setTimeout(r, 1500))]); } catch { /* 用系统宋体 */ }
  const c = document.createElement('canvas');
  c.width = c.height = g * 8;
  const x = c.getContext('2d');
  x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff';
  for (let i = 0; i < 64; i++) x.fillText(CHARS[i % CHARS.length], ((i % 8) + 0.5) * g, ((i >> 3) + 0.52) * g);
  return c;
}

// 七级火色：真实火焰越热越蓝。[焰心, 内焰, 外焰, 焰尖]
export const heats = [
  ['#ff8a4a', '#e8381a', '#b81c10', '#6e120c'], ['#ffc46b', '#ff7a2e', '#ef3d18', '#a81c10'],
  ['#ffe08a', '#ffa338', '#ff5a1f', '#d42a12'], ['#fff0c4', '#ffc65c', '#ff8430', '#f0431c'],
  ['#ffffff', '#ffe9cf', '#ffb27a', '#ff6a3c'], ['#f2f7ff', '#b9d2ff', '#ffd9c8', '#ff8a66'],
  ['#ffffff', '#a9c6ff', '#4f7dff', '#2a46ff'],
];

/** place(w,h) 返回火根位置和大小（CSS 像素，原点在左下角） */
export function flame(canvas, { colors, place, cell = 15, dark = () => false, power = 1 }) {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false });
  if (!gl) { canvas.classList.add('noflame'); return { set() {}, stop() {} }; }
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); gl.attachShader(pr, o); };
  const pr = gl.createProgram();
  sh(gl.VERTEX_SHADER, VS); sh(gl.FRAGMENT_SHADER, FS);
  gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0);
  const u = (n) => gl.getUniformLocation(pr, n), L = Object.fromEntries(['R', 'O', 'M', 'T', 'K', 'H', 'W', 'C', 'Dk', 'c0', 'c1', 'c2', 'c3'].map((n) => [n, u(n)]));
  const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
  let want = colors().map(hex), now = want.map((c) => [...c]), K = 0, goal = power, ready = false, P = [1e5, 1e5], PT = [1e5, 1e5], live = null;
  makeAtlas(Math.round(cell * Math.min(devicePixelRatio || 1, 2) * 1.5)).then((img) => {
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    for (const [k, v] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]);
    ready = true; live?.kick();
  });
  const move = (e) => { const b = canvas.getBoundingClientRect(); PT = [e.clientX - b.left, b.bottom - e.clientY]; if (P[0] > 9e4) P = [...PT]; };
  addEventListener('pointermove', move, { passive: true });
  live = loop(canvas, (t, dt) => {
    if (!ready) return;
    const w = canvas.clientWidth, h = canvas.clientHeight, s = Math.min(devicePixelRatio || 1, w > 900 ? 1.5 : 2);
    if (!w) return;
    if (canvas.width !== Math.round(w * s) || canvas.height !== Math.round(h * s)) { canvas.width = Math.round(w * s); canvas.height = Math.round(h * s); }
    gl.viewport(0, 0, canvas.width, canvas.height);
    const f = still() ? 1 : Math.min(1, dt * 2.2);
    want = colors().map(hex);
    now = now.map((c, i) => c.map((v, j) => v + (want[i][j] - v) * f));
    K += (goal - K) * (still() ? 1 : Math.min(1, dt * 1.6));
    P = P.map((v, i) => v + (PT[i] - v) * Math.min(1, dt * 5));
    const g = place(w, h);
    gl.uniform2f(L.R, canvas.width, canvas.height); gl.uniform2f(L.O, g.x * s, g.y * s); gl.uniform2f(L.M, (P[0] - g.x) * s, (P[1] - g.y) * s);
    gl.uniform1f(L.T, t + 20); gl.uniform1f(L.K, K); gl.uniform1f(L.H, g.h * s * (0.55 + 0.45 * Math.min(1, K))); gl.uniform1f(L.W, g.w * s);
    gl.uniform1f(L.C, Math.round(cell * s)); gl.uniform1f(L.Dk, dark() ? 1 : 0);
    now.forEach((c, i) => gl.uniform3fv(L['c' + i], c));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  });
  return {
    set(p) { goal = p; live.kick(); }, kick: live.kick,
    stop() { live.stop(); removeEventListener('pointermove', move); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
