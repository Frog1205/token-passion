// 公用小工具：转义、提示条、本地存档、提交内容。
import data from './data.js';
import { tr } from './i18n.js';
import { still } from './fx/motion.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export const store = {
  get(k, fallback) { try { return JSON.parse(localStorage.getItem('tp.' + k)) ?? fallback; } catch { return fallback; } },
  set(k, v) { try { localStorage.setItem('tp.' + k, JSON.stringify(v)); } catch { /* 隐私模式下不存 */ } },
};

let timer;
export function toast(msg, action, fn) {
  const t = $('#toast');
  t.textContent = msg;
  if (action) { const b = document.createElement('button'); b.textContent = action; b.onclick = () => { t.className = ''; fn(); }; t.append(b); }
  t.className = 'on';
  clearTimeout(timer);
  timer = setTimeout(() => { t.className = ''; }, action ? 7000 : 2600);
}
export async function copy(text, done = tr('已复制')) {
  try { await navigator.clipboard.writeText(text); toast(done); } catch {
    const a = document.createElement('textarea');
    a.value = text; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select();
    const ok = document.execCommand('copy'); a.remove();
    toast(ok ? done : tr('浏览器不让自动复制，请手动选中文字。'));
  }
}

export const newId = (p) => p + '-' + Date.now().toString(36);

// 展示一份待提交的 JSON：能直达 GitHub 就给按钮，否则先让人复制保存。
export function submission(box, folder, obj) {
  const text = JSON.stringify(obj, null, 2) + '\n', { repo, branch } = data.config;
  const url = repo && `https://github.com/${repo}/new/${branch}?filename=${encodeURIComponent(`data/${folder}/${obj.id}.json`)}&value=${encodeURIComponent(text)}`;
  box.innerHTML = `<div class="ready"><h2>${tr('提交')}</h2>
    <p>${repo ? tr('提交后会经过自动检查和人工审核。') : tr('GitHub 开放后即可提交，先复制保存。')}</p>
    <div class="acts">${repo ? `<a class="btn" href="${esc(url)}" target="_blank" rel="noopener">${tr('去 GitHub 提交')}</a>` : ''}<button class="btn ${repo ? 'ghost' : ''}" id="sub-copy" type="button">${tr('复制内容')}</button></div>
    <pre tabindex="0">${esc(text)}</pre></div>`;
  $('#sub-copy', box).onclick = () => copy(`data/${folder}/${obj.id}.json\n\n${text}`);
  box.scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' });
}

// 标题逐字点燃。读屏软件仍读整句。
export const ignite = (lines) => {
  let i = 0;
  const word = (w) => { const s = [...w].map((c) => `<span class="ch" aria-hidden="true" style="--i:${i++}">${esc(c)}</span>`).join(''); return /^[\x21-\x7e]+$/.test(w) ? `<span class="wd">${s}</span>` : s; };
  return [].concat(lines).map((l) => `<span role="text" aria-label="${esc(l)}">${l.split(' ').map(word).join(' ')}</span>`).join('');
};
