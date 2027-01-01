// 入口：按地址栏 #名字 切换页面。加新页面 = 在 views/ 加一个文件，再登记到这里和 index.html 的导航。
// 每个页面返回一个数组，里面是离开时要停掉的动画。
import data from './data.js';
import { tr, lang, setLang, isZh } from './i18n.js';
import { $, $$, toast } from './ui.js';
import { still } from './fx/motion.js';
import { sparks } from './fx/glyphs.js';
import home from './views/home.js';
import ledger from './views/ledger.js';
import level from './views/level.js';
import fenjue from './views/fenjue.js';
import arsenal from './views/arsenal.js';
import rates from './views/rates.js';
import studio from './views/studio.js';
import future from './views/future.js';

const views = { home, ledger, level, fenjue, arsenal, studio, rates, future };
const { repo } = data.config;
let first = true, live = [], current = '';

function show(force) {
  const id = location.hash.slice(1), key = Object.hasOwn(views, id) ? id : 'home';
  const again = key === current;
  if (again && force !== true) return;
  const swap = () => {
    live.forEach((f) => f?.stop?.());
    current = key;
    const main = $('#main');
    main.innerHTML = ''; main.className = 'v-' + key;
    live = views[key](main) ?? [];
    $$('.top nav a').forEach((a) => {
      const on = a.hash === '#' + key;
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      if (on) a.parentNode.scrollLeft = a.offsetLeft - a.parentNode.clientWidth / 2 + a.offsetWidth / 2;
    });
    if (!first && !again) { scrollTo(0, 0); main.focus({ preventScroll: true }); }
    first = false;
  };
  if (first || still() || !document.startViewTransition) swap();
  else document.startViewTransition(swap).finished.catch(() => {});
}
// index.html 里的固定文字：data-tr 翻译正文，data-tr-label 翻译 aria-label
function shell() {
  document.documentElement.lang = isZh() ? 'zh-CN' : lang;
  $$('[data-tr]').forEach((e) => { e.dataset.tr ||= e.textContent; e.textContent = tr(e.dataset.tr); });
  $$('[data-tr-label]').forEach((e) => e.setAttribute('aria-label', tr(e.dataset.trLabel)));
  $('#lang').textContent = isZh() ? 'EN' : '中文';
  $('#lang').lang = isZh() ? 'en' : 'zh-CN';
  document.documentElement.dataset.ready = '';
}
$('#lang').onclick = () => { setLang(isZh() ? 'en' : 'zh'); shell(); show(true); };
addEventListener('hashchange', show);
shell();
show();

// GitHub 入口：仓库地址有了就直达，没有就如实说
if (repo) $$('[data-gh]').forEach((a) => { a.href = 'https://github.com/' + repo; a.target = '_blank'; a.rel = 'noopener'; });
addEventListener('click', (e) => {
  const gh = e.target.closest('[data-gh]');
  if (gh && repo && gh.hash) { gh.href = 'https://github.com/' + repo; gh.target = '_blank'; gh.rel = 'noopener'; }
  if (gh && !repo) { e.preventDefault(); toast(tr('GitHub 仓库即将开放')); }
  if (e.detail && e.target.closest('button,.btn,.gh')) sparks(e.clientX, e.clientY);
}, true);
