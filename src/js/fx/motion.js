// 动效公用：减少动态、逐帧循环、数字滚动。
const mq = matchMedia('(prefers-reduced-motion: reduce)');
const subs = new Set();
export const still = () => mq.matches;
const mark = () => document.documentElement.classList.toggle('still', still());
mq.addEventListener('change', () => { mark(); subs.forEach((f) => f()); });
mark();

// 只在元素露出来、页面在前台时才画。静止模式下只画一帧。
export function loop(el, draw) {
  let raf = 0, seen = false, last = 0, t = 0, dead = false;
  const tick = (now) => {
    raf = 0;
    const dt = Math.min(0.1, last ? (now - last) / 1000 : 0.016);
    last = now; t += dt;
    draw(t, dt);
    if (seen && !still() && !dead) raf = requestAnimationFrame(tick);
  };
  const kick = () => { if (dead) return; last = 0; if (still()) draw(Math.max(t, 6), 0); else if (seen && !raf) raf = requestAnimationFrame(tick); };
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) kick(); }, { rootMargin: '80px' });
  const ro = new ResizeObserver(() => kick());
  io.observe(el); ro.observe(el); subs.add(kick);
  return { kick, stop() { dead = true; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); subs.delete(kick); } };
}

const ease = (x) => 1 - (1 - x) ** 4;
const running = new WeakMap();
// 数字从旧值滚到新值
export function roll(el, to, show, ms = 900) {
  const from = running.get(el)?.v ?? 0;
  cancelAnimationFrame(running.get(el)?.raf);
  const st = { v: to, raf: 0 };
  running.set(el, st);
  if (still() || from === to || !isFinite(to)) { el.textContent = show(to); return; }
  const t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / ms);
    st.v = k === 1 ? to : from + (to - from) * ease(Math.max(0, k));
    el.textContent = show(st.v);
    if (k < 1) st.raf = requestAnimationFrame(step);
  };
  el.textContent = show(from);
  st.raf = requestAnimationFrame(step);
}
export const isDark = () => getComputedStyle(document.documentElement).colorScheme.includes('dark')
  && (document.documentElement.dataset.theme === 'dark' || (document.documentElement.dataset.theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches));
export const css = (name, el = document.body) => getComputedStyle(el).getPropertyValue(name).trim();

// 把任意 CSS 颜色转成 [r,g,b]
const px = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
export function rgb(c) { px.clearRect(0, 0, 1, 1); px.fillStyle = c; px.fillRect(0, 0, 1, 1); return [...px.getImageData(0, 0, 1, 1).data].slice(0, 3); }
