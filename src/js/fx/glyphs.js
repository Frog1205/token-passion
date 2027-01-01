// 2D 字粒子：首页字堆、各页小动画、账本流向、2027 面积图。
import { loop, still, rgb, css } from './motion.js';
import { chars } from './chars.js';
import { onLang } from '../i18n.js';

let CH = chars();
onLang(() => { CH = chars(); sheets = new Map(); });
const FONT = '900 {}px "Noto Serif SC","Songti SC","SimSun",serif';
const STEPS = 10;
export const hash = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

// 预先把字按颜色印好，之后只贴图，几千个字也不卡
let sheets = new Map();
document.fonts.ready.then(() => document.fonts.load(FONT.replace('{}', 20), CH)).then(() => { sheets = new Map(); }).catch(() => {});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { sheets = new Map(); });
new MutationObserver(() => { sheets = new Map(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
function sheet(px, mono, el) {
  const s = Math.min(devicePixelRatio || 1, 2), g = Math.max(4, Math.ceil(px * s)), stops = mono ? [mono, mono] : ['--f0', '--f1', '--f2', '--f3'].map((v) => css(v, el));
  const key = g + stops.join();
  if (sheets.has(key)) return sheets.get(key);
  const c = document.createElement('canvas'), x = c.getContext('2d'), N = CH.length, col = stops.map(rgb);
  c.width = g * N; c.height = g * STEPS;
  x.font = FONT.replace('{}', g * 0.9); x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let j = 0; j < STEPS; j++) {
    const t = (j / (STEPS - 1)) * (col.length - 1), i = Math.min(col.length - 2, Math.floor(t)), f = t - i;
    x.fillStyle = `rgb(${col[i].map((v, k) => Math.round(v + (col[i + 1][k] - v) * f)).join()})`;
    for (let k = 0; k < N; k++) x.fillText(CH[k], (k + 0.5) * g, (j + 0.54) * g);
  }
  const o = { draw(ctx, n, t, X, Y, size, a = 1) { if (a <= 0.01) return; ctx.globalAlpha = Math.min(1, a); ctx.drawImage(c, (Math.abs(n) % N) * g, Math.round(Math.min(1, Math.max(0, t)) * (STEPS - 1)) * g, g, g, X - size / 2, Y - size / 2, size, size); } };
  sheets.set(key, o);
  return o;
}

export function stage(cv, fn) {
  const ctx = cv.getContext('2d');
  return loop(cv, (t, dt) => {
    const w = cv.clientWidth, h = cv.clientHeight, s = Math.min(devicePixelRatio || 1, 2);
    if (!w || !h) return;
    if (cv.width !== Math.round(w * s) || cv.height !== Math.round(h * s)) { cv.width = Math.round(w * s); cv.height = Math.round(h * s); }
    ctx.setTransform(s, 0, 0, s, 0, 0); ctx.clearRect(0, 0, w, h); ctx.globalAlpha = 1;
    fn(ctx, w, h, t, dt);
  });
}
const pointer = (cv) => { const p = { x: -999, y: -999 }; cv.addEventListener('pointermove', (e) => { const b = cv.getBoundingClientRect(); p.x = e.clientX - b.left; p.y = e.clientY - b.top; }); cv.addEventListener('pointerleave', () => { p.x = p.y = -999; }); return p; };
const out = (x) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;

// 字堆：一个字 = 1 万亿 token
export function piles(cv, values, COLS = 20) {
  const p = pointer(cv);
  return stage(cv, (c, w, h, t) => {
    const slot = w / values.length, max = Math.ceil(Math.max(...values) / COLS) + 2, s = Math.min((slot * 0.86) / COLS, h / max), sh = sheet(s * 1.05, null, cv);
    values.forEach((v, k) => {
      const n = Math.max(1, Math.round(v)), x0 = slot * (k + 0.5) - (COLS * s) / 2, rows = Math.ceil(n / COLS);
      for (let i = 0; i < n; i++) {
        const r = Math.floor(i / COLS), q = v < 1 ? COLS / 2 : i % COLS, R = hash(i + k * 999);
        const fall = out((t - 0.15 - r * 0.022 - R * 0.35) / 0.9);
        if (fall <= 0) continue;
        let X = x0 + (q + 0.5) * s, Y = h - (r + 0.5) * s - (1 - fall) * h * 0.5;
        const top = r / max, wob = Math.sin(t * 1.6 + q * 0.5 + r * 0.16 + k);
        X += wob * s * 0.5 * top * top; let size = s * (0.92 + 0.14 * Math.sin(t * 2 + R * 9)), a = fall;
        const dx = X - p.x, dy = Y - p.y, d = Math.hypot(dx, dy);
        if (d < 70) { const f = (1 - d / 70) ** 2; X += (dx / (d || 1)) * f * 34; Y += (dy / (d || 1)) * f * 34; size *= 1 + f; }
        if (r >= rows - 3 && v > 50) a *= 0.55 + 0.45 * Math.sin(t * 3 + R * 20);
        sh.draw(c, Math.floor(R * 500 + Math.floor(t * 0.5 + R * 7)), top * 1.05 + (R - 0.5) * 0.16, X, Y, v < 1 ? s * 1.6 : size, a);
      }
    });
  });
}

// 首页入口的小动画，都由同一批字摆成不同队形
const forms = {
  ledger(i, n, t, w, h) { const b = i % 4, u = (hash(i) + t * (0.1 + hash(i + 5) * 0.05)) % 1, e = u * u * (3 - 2 * u), end = h * (0.16 + b * 0.225); return [u * w, h / 2 + (end - h / 2) * e + (hash(i + 9) - 0.5) * h * (0.3 - e * 0.2), u, 0.35 + 0.65 * Math.sin(Math.PI * u)]; },
  level(i, n, t, w, h) { const k = i % 7, m = Math.floor(i / 7), top = ((k + 1) / 7) ** 1.3, r = (m / (n / 7)) * top; return [w * (k + 0.5) / 7 + (hash(i) - 0.5) * w * 0.085, h * 0.97 - r * h * 0.9 * (0.94 + 0.06 * Math.sin(t * 2.2 + k)), 1 - k / 6, 0.95]; },
  fenjue(i, n, t, w, h) { const c = 20, r = Math.floor(i / c), q = i % c, rows = Math.ceil(n / c), scan = (t * 0.28) % 1.3, y = (r + 0.5) / rows, d = Math.abs(y + q / c * 0.12 - scan); return [(q + 0.5) * w / c, h * y, d < 0.16 ? 0.9 : 0.05, r % 4 === 3 && q > 11 ? 0 : d < 0.16 ? 1 : 0.5, d < 0.16 ? 1.35 : 1]; },
  arsenal(i, n, t, w, h) { const k = i % 3, m = Math.floor(i / 3), a = (m / (n / 3)) * Math.PI * 2 + t * (0.55 - k * 0.16) * (k === 1 ? -1 : 1), R = h * (0.18 + k * 0.135), z = Math.sin(a); return [w / 2 + Math.cos(a) * R * 1.75, h / 2 + z * R * 0.95, 0.1 + k * 0.42, 0.45 + 0.55 * (z * 0.5 + 0.5), 0.8 + 0.4 * (z * 0.5 + 0.5)]; },
  future(i, n, t, w, h) { const u = (i % 34) / 33, curve = 0.06 + 0.9 * u ** 3.2, r = hash(i * 3.1), y = r * curve; return [u * w * 0.96 + w * 0.02, h * 0.98 - y * h * (0.95 + 0.05 * Math.sin(t * 2 + u * 7)), u * 0.9 + y * 0.2, 0.5 + 0.5 * Math.sin(t * 1.6 + r * 9) ** 2]; },
  rates(i, n, t, w, h) { const tilt = 0.2 * Math.sin(t * 0.8), k = i % 10, cx = w / 2, top = h * 0.2, L = w * 0.33; if (k < 2) { const u = hash(i); return [cx, top + u * h * 0.7, 0.45, 0.6, 0.7]; } if (k < 4) { const u = hash(i) * 2 - 1; return [cx + u * L * Math.cos(tilt), top + u * L * Math.sin(tilt), (u + 1) / 2, 1, 0.8]; } const sd = k < 7 ? -1 : 1, r = Math.sqrt(hash(i + 3)), a = hash(i + 6) * 3.14; return [cx + sd * L * Math.cos(tilt) + Math.cos(a) * r * w * 0.11, top + sd * L * Math.sin(tilt) + h * 0.42 - Math.sin(a) * r * h * 0.17, sd < 0 ? 0.03 : 0.95, 0.9, 1]; },
  studio(i, n, t, w, h) { const c = 20, r = Math.floor(i / c), q = i % c, rows = Math.ceil(n / c), f = Math.floor(q / 5), x = ((q + 0.5 + Math.floor(q / 5) * 0.6) / (c + 2.2) + t * 0.05) % 1, mid = Math.abs((q % 5) - 2) < 1.2 && r > 1 && r < rows - 2; return [x * w * 1.06 - w * 0.03, h * (0.1 + 0.8 * (r + 0.5) / rows), 0.05 + x * 0.9, (mid ? 1 : 0.35) * Math.min(1, Math.sin(Math.PI * x) * 4), mid ? 1.15 : 0.85]; },
  rain(i, n, t, w, h) { const x = (Math.floor(hash(i) * (w / 26)) + 0.5) * 26, u = (hash(i + 3) + t * (0.02 + hash(i + 8) * 0.045)) % 1; return [x, h * (1.05 - u * 1.1), 0, 0.5 * Math.sin(Math.PI * u), 0.6 + hash(i + 4)]; },
};
export function mini(cv, form, { n = 260, size = 12, mono = null } = {}) {
  const p = pointer(cv);
  return stage(cv, (c, w, h, t) => {
    const sh = sheet(size * 1.3, mono, cv);
    for (let i = 0; i < n; i++) {
      let [x, y, k, a, z = 1] = forms[form](i, n, t, w, h);
      const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
      if (d < 50) { const f = (1 - d / 50) ** 2; x += (dx / (d || 1)) * f * 26; y += (dy / (d || 1)) * f * 26; }
      sh.draw(c, Math.floor(hash(i + 2) * 400), k, x, y, size * z * (1 + 0.1 * Math.sin(t * 2 + i)), a);
    }
  });
}

// 阵法：每个并行分身一圈，绕一圈就是一轮
export function ring(cv, get) {
  return stage(cv, (c, w, h, t) => {
    const { parallel, weight } = get(), k = Math.min(parallel, 9), cols = Math.ceil(Math.sqrt(k * (w / h))), rows = Math.ceil(k / cols), R = Math.min(w / cols, h / rows) * 0.43, s = Math.max(10, Math.min(21, R * 0.36)), sh = sheet(s * 1.2, null, cv);
    for (let j = 0; j < k; j++) {
      const r = Math.floor(j / cols), inRow = r === rows - 1 ? k - r * cols : cols, cx = w / 2 + (j % cols - (inRow - 1) / 2) * (w / cols), cy = (h * (r + 0.5)) / rows, n = Math.max(7, Math.round((R * 6.28) / (s * 1.15))), fill = 0.55 + 0.45 * weight;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + t * (0.7 + 0.3 * hash(j)) + j, head = ((i / n + 1) % 1);
        sh.draw(c, i * 7 + j * 3, 1 - head, cx + Math.cos(a) * R, cy + Math.sin(a) * R, s * (0.6 + head * 0.6), head < 1 - fill ? 0.16 : 0.45 + head * 0.55);
      }
    }
  });
}

// 天平：两边的字堆代表两家的花费，贵的一边往下沉
export function balance(cv, get) {
  let tilt = 0, na = 0, nb = 0;
  return stage(cv, (c, w, h, t, dt) => {
    const { a, b, an, bn } = get(), f = still() ? 1 : Math.min(1, dt * 3.5), top = Math.max(a, b) || 1, lg = a && b ? Math.log10(b / a) : 0;
    tilt += (Math.max(-0.3, Math.min(0.3, lg * 0.2)) - tilt) * f;
    const MAX = 170; na += (MAX * Math.sqrt(a / top) - na) * f; nb += (MAX * Math.sqrt(b / top) - nb) * f;
    const s = w < 420 ? 12 : 16, sh = sheet(s * 1.15, null, cv), cx = w / 2, py = h * 0.24, L = Math.min(w * 0.275, 210), sway = still() ? 0 : Math.sin(t * 1.3) * 0.012, q = tilt + sway, drop = h * 0.37;
    for (let i = 0, n = Math.round((h * 0.66) / (s * 0.8)); i < n; i++) sh.draw(c, i * 3 + Math.floor(t * 0.5 + hash(i) * 5), 0.5, cx, py + i * s * 0.8, s * 0.95, 0.85); // 立柱
    for (let i = -7; i <= 7; i++) sh.draw(c, i + 40, 0.5, cx + i * s * 0.75, py + h * 0.68, s, 0.9); // 底座
    for (let i = 0, n = Math.round((L * 2) / (s * 0.72)); i <= n; i++) { const u = (i / n) * 2 - 1; sh.draw(c, i * 5 + Math.floor(t * 0.6 + hash(i) * 4), (u + 1) / 2, cx + u * L * Math.cos(q), py + u * L * Math.sin(q), s, 1); } // 横梁
    const ink = css('--ink', cv), body = getComputedStyle(document.body).fontFamily;
    for (const [sd, N, name] of [[-1, na, an], [1, nb, bn]]) {
      const x = cx + sd * L * Math.cos(q), y = py + sd * L * Math.sin(q), pw = Math.min(L * 0.74, w * 0.2), base = y + drop;
      c.strokeStyle = ink; c.globalAlpha = 0.35; c.lineWidth = 1; c.beginPath(); c.moveTo(x - pw, base); c.lineTo(x, y); c.lineTo(x + pw, base); c.stroke(); c.globalAlpha = 1;
      for (let i = -8; i <= 8; i++) sh.draw(c, i * 2 + 31, sd < 0 ? 0 : 1, x + (i / 8) * pw, base + (1 - (i / 8) ** 2) * s * 0.7, s * 0.9, 1); // 托盘
      let left = Math.max(1, Math.round(N)), row = 0;
      for (let k = Math.floor((pw * 1.7) / (s * 0.82)); left > 0 && k > 0; k--, row++) for (let i = 0; i < k && left > 0; i++, left--) { const R = hash(i + row * 41 + (sd > 0 ? 700 : 0)); sh.draw(c, Math.floor(R * 300 + Math.floor(t * 0.7 + R * 6)), sd < 0 ? R * 0.22 : 0.78 + R * 0.22, x + (i - (k - 1) / 2) * s * 0.82, base - (row + 0.55) * s * 0.84 + Math.sin(t * 2 + R * 9) * 0.6, s * (0.9 + R * 0.25), 0.95); }
      c.globalAlpha = 1; c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'top'; c.font = `600 ${w < 420 ? 12 : 14}px ${body}`; c.fillText(name, x, base + s * 1.7);
    }
  });
}

// 账本流向：左边工具，右边用途，字沿着河道流
export function rivers(cv, get) {
  let shown = null;
  return stage(cv, (c, w, h, t, dt) => {
    const g = get(w, h); if (!g) return;
    const sh = sheet(15, null, cv), ink = css('--ink', cv), soft = css('--soft', cv), f = still() ? 1 : Math.min(1, dt * 7);
    if (!shown || shown.length !== g.links.length) shown = g.links.map((l) => ({ ...l }));
    shown.forEach((s, i) => { const l = g.links[i]; for (const k of ['y0', 'y1', 'th']) s[k] += (l[k] - s[k]) * f; });
    const X0 = g.x0, X1 = g.x1, mid = (X0 + X1) / 2, grad = c.createLinearGradient(X0, 0, X1, 0);
    grad.addColorStop(0, css('--f0', cv)); grad.addColorStop(1, css('--f3', cv));
    const bez = (u, a, b) => { const v = 1 - u; return [v * v * v * X0 + 3 * v * v * u * mid + 3 * v * u * u * mid + u * u * u * X1, v * v * v * a + 3 * v * v * u * a + 3 * v * u * u * b + u * u * u * b]; };
    c.fillStyle = grad;
    for (const l of shown) {
      c.globalAlpha = 0.1; c.beginPath(); c.moveTo(X0, l.y0); c.bezierCurveTo(mid, l.y0, mid, l.y1, X1, l.y1); c.lineTo(X1, l.y1 + l.th); c.bezierCurveTo(mid, l.y1 + l.th, mid, l.y0 + l.th, X0, l.y0 + l.th); c.fill();
    }
    shown.forEach((l, k) => {
      const len = X1 - X0, n = Math.min(260, Math.max(3, Math.round((l.th * len) / 300)));
      for (let i = 0; i < n; i++) {
        const R = hash(i * 1.7 + k * 57), u = (R + t * (0.045 + hash(i + k) * 0.05)) % 1, lane = hash(i * 3.3 + k), s = Math.min(15, Math.max(8, l.th * 0.8)) * (0.75 + lane * 0.5), pad = Math.min(l.th / 2, s / 2);
        const [x, y] = bez(u, l.y0, l.y1);
        sh.draw(c, i * 5 + k, u, x, y + pad + lane * (l.th - pad * 2), s, Math.min(1, Math.sin(Math.PI * u) * 3));
      }
    });
    c.globalAlpha = 1; c.textBaseline = 'middle';
    const body = getComputedStyle(document.body).fontFamily, fs = w < 560 ? 13 : 15;
    for (const nd of g.nodes) {
      const L = nd.side === 0, x = L ? X0 - 12 : X1 + 12, max = (L ? X0 : w - X1) - 14;
      c.fillStyle = css(L ? '--f0' : '--f3', cv); c.fillRect(L ? X0 - 4 : X1, nd.y, 4, Math.max(2, nd.hh));
      c.textAlign = L ? 'right' : 'left'; c.fillStyle = ink; c.font = `600 ${fs}px ${body}`;
      let s = nd.name; while (s.length > 1 && c.measureText(s).width > max) s = s.slice(0, -2) + '…';
      c.fillText(s, x, nd.ly - 9); c.fillStyle = soft; c.font = `400 ${fs - 1}px ${body}`; c.fillText(nd.text, x, nd.ly + 10);
    }
  });
}

// 造梦：每条胶片是一次生成。第一条留下，其余废片边走边烧掉
export function reel(cv, get) {
  return stage(cv, (c, w, h, t) => {
    const { takes, grid } = get(), rows = Math.min(6, Math.max(1, Math.round(takes))), rh = Math.min(h / rows, h * 0.62), fh = rh * 0.74, fw = fh * 1.5, gap = fh * 0.14, ink = css('--ink', cv), y0 = (h - rh * rows) / 2;
    const s = fh / grid, cols = Math.floor(fw / s), sh = sheet(s * 1.1, null, cv), step = fw + gap;
    for (let r = 0; r < rows; r++) {
      const y = y0 + rh * r + (rh - fh) / 2, keep = r === 0, off = (t * (26 + r * 7)) % step, n0 = Math.floor((t * (26 + r * 7)) / step);
      for (let k = -1; k < w / step + 1; k++) {
        const x = k * step - off + step, id = k + n0 + r * 91, burn = keep ? 0 : Math.max(0, 1 - x / (w * (0.5 + 0.3 * hash(id))));
        c.globalAlpha = keep ? 0.9 : 0.5 * (1 - burn); c.fillStyle = ink;
        for (let q = 0; q < 6; q++) { c.fillRect(x + (q + 0.25) * (fw / 6), y - fh * 0.1, fw / 14, fh * 0.055); c.fillRect(x + (q + 0.25) * (fw / 6), y + fh * 1.045, fw / 14, fh * 0.055); }
        const cx = 0.3 + 0.4 * hash(id + 3), R = 0.2 + 0.12 * hash(id + 5); // 画面里的人影
        for (let j = 0; j < grid; j++) for (let i = 0; i < cols; i++) {
          const u = (i + 0.5) / cols, v = (j + 0.5) / grid, head = Math.hypot((u - cx) * 1.5, v - 0.38) < R * 0.72, body = v > 0.5 && Math.abs(u - cx) * 1.5 < R * (0.7 + (v - 0.5) * 1.6), on = head || body, z = hash(i * 7 + j * 131 + id * 17);
          if (burn > z * 1.1) continue;
          const lift = burn > 0.05 ? burn * burn * 26 * z : 0;
          sh.draw(c, Math.floor(z * 400 + Math.floor(t * 1.5 + z * 6)), keep ? (on ? 0 : 0.2) : 0.68 + 0.32 * burn, x + (i + 0.5) * s, y + (j + 0.5) * s - lift, s * (on ? 1.05 : 0.8), on ? 1 : 0.28);
        }
      }
    }
    c.globalAlpha = 1;
  });
}

// 2027：曲线下面全是字。横轴是真实时间，纵轴线性
export function area(cv, get) {
  let top = 0;
  return stage(cv, (c, w, h, t, dt) => {
    const { at, last, end, pts, show, label, start = 0, ticks, band } = get(), B = h - 34, Lm = 4, Rm = 4, W = w - Lm - Rm, X = (m) => Lm + ((m - start) / (end - start)) * W;
    const aim = at(end) * (band ? band[1] * 1.06 : 1.18); top = top && !still() ? top + (aim - top) * Math.min(1, dt * 4) : aim;
    const Y = (v) => B - (v / top) * (B - 20), s = w < 600 ? 9 : 13, sh = sheet(s, null, cv), ink = css('--ink', cv), soft = css('--soft', cv), line = css('--line', cv), body = getComputedStyle(document.body).fontFamily;
    c.font = `400 13px ${body}`; c.textBaseline = 'alphabetic';
    const raw = top / 3, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].map((k) => k * mag).find((k) => k >= raw) ?? raw;
    for (let v = step; v < top * 0.98; v += step) { c.globalAlpha = 1; c.fillStyle = line; c.fillRect(0, Y(v), w, 1); c.fillStyle = soft; c.textAlign = 'left'; c.fillText(show(v), 4, Y(v) - 6); }
    const cols = Math.floor(W / s), intro = out(t / 2.2) * 1.05;
    for (let i = 0; i < cols; i++) {
      const m = start + ((i + 0.5) / cols) * (end - start); if (i / cols > intro) break;
      const v = at(m), rows = Math.ceil((B - Y(v)) / s), fut = m > last.x;
      for (let r = 0; r < rows; r++) {
        const R = hash(i * 61 + r * 7), edge = rows - r, flick = edge < 4 ? 0.5 + 0.5 * Math.sin(t * 3 + R * 20) : 1;
        sh.draw(c, Math.floor(R * 400 + Math.floor(t * 0.6 + R * 5)), fut ? 0.66 + 0.34 * (r / Math.max(rows, 1)) : 0.02 + R * 0.2, Lm + (i + 0.5) * s, B - (r + 0.5) * s - (fut ? ((t * 9 + R * 4) % s) * 0.25 : 0), s * 0.96, (fut ? 0.86 : 1) * flick);
      }
    }
    c.globalAlpha = 1; c.fillStyle = ink; c.fillRect(0, B, w, 1.5); c.fillStyle = soft;
    for (const [y, m] of ticks) { c.textAlign = m >= end ? 'right' : 'left'; c.fillText(y, X(m), B + 22); }
    // 估算范围：上下两条细线
    if (band) for (const k of band) {
      c.beginPath(); for (let i = 0; i <= 60; i++) { const m = start + (i / 60) * (end - start); c.lineTo(X(m), Y(at(m) * k)); }
      c.strokeStyle = ink; c.globalAlpha = 0.55; c.lineWidth = 1.2; c.setLineDash([4, 5]); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
    }
    const p = pts.at(-1), px = X(p.x), py = Y(p.v);
    c.fillStyle = ink; c.fillRect(px, py - 46, 1.5, Math.max(0, B - py + 46)); const side = px < 130 ? 1 : -1; c.textAlign = side > 0 ? 'left' : 'right'; c.font = `600 14px ${body}`; c.fillText(show(p.v), px + side * 8, py - 34); c.fillStyle = soft; c.font = `400 13px ${body}`; c.fillText(label, px + side * 8, py - 16);
  });
}

// 点按钮时迸出几个字
export function sparks(x, y) {
  if (still()) return;
  for (let i = 0; i < 9; i++) {
    const e = document.createElement('i'), a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6, d = 50 + Math.random() * 80;
    e.className = 'spark'; e.textContent = CH[Math.floor(Math.random() * CH.length)]; e.style.cssText = `left:${x}px;top:${y}px;color:var(--f${i % 2 ? 3 : 0})`;
    document.body.append(e);
    e.animate([{ transform: 'translate(-50%,-50%) scale(1.1)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * d}px),calc(-50% + ${Math.sin(a) * d}px)) scale(.3) rotate(${(Math.random() - 0.5) * 160}deg)`, opacity: 0 }], { duration: 650 + Math.random() * 350, easing: 'cubic-bezier(.1,.7,.3,1)' }).onfinish = () => e.remove();
  }
}
// 横向字流条
const text = (seed) => Array.from({ length: 90 }, (_, i) => CH[Math.floor(hash(seed * 31 + i) * CH.length)]).join('');
export const beam = (share, seed = 1, tone = '') => `<div class="beam ${tone}"><div style="width:${Math.max(1.5, share * 100).toFixed(2)}%"><span aria-hidden="true">${text(seed)}${text(seed)}</span></div></div>`;
