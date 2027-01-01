import data from '../data.js';
import { esc, $, $$, copy, store, submission, newId, ignite } from '../ui.js';
import { ledger, totals, levels, heat } from '../state.js';
import { arms } from './arsenal.js';
import { levelOf, heatOf } from '../calc.js';
import { tr, loc, fmt, money, unit, comma, isZh } from '../i18n.js';
import { flame, heats } from '../fx/flame.js';
import { roll } from '../fx/motion.js';

const range = (i) => (i === 0 ? tr('不到 {0}', fmt(levels[1].min)) : tr('{0} 起', fmt(levels[i].min)));

export default function (root) {
  const t = totals(), L = levelOf(t.tokens, levels), real = t.cache !== null, M = [...data.members].sort((a, b) => b.tokens - a.tokens);
  const h = store.get('heat', { cache: 90, used: 60 }), d = store.get('wallDraft', {});
  if (real) h.cache = Math.round(t.cache * 100);
  const now = new Date(), month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  let at = L.index;
  root.innerHTML = `
  <section class="kiln night"><canvas id="fire" aria-hidden="true"></canvas>
    <div class="say" aria-live="polite"><p id="who"></p><h1 id="name"></h1><p class="lead" id="line"></p><p id="gap"></p>
      <div class="acts"><a class="btn" href="#ledger">${ledger.isSample ? tr('换成我的账本') : tr('更新账本')}</a><button class="btn ghost" id="brag" type="button">${tr('复制战报')}</button></div></div>
    <div class="base"><div class="scale" role="group" aria-label="${tr('七级火，点一下看看')}">${levels.map((l, i) => `<button type="button" data-i="${i}" style="--a:${heats[i][2]};--b:${heats[i][1]}"><i></i><b>${esc(l.name)}</b><span>${range(i)}</span></button>`).join('')}</div><p class="note ref">${tr('编码智能体用户中位数：每月约 {0} token，{1}', fmt(data.facts.median.month), `<a href="${esc(data.facts.median.src)}" target="_blank" rel="noopener">${esc(data.facts.median.srcName)}</a>`)}${isZh() ? '。' : '. '}<a href="#rates">${tr('各家 token 不等价，去换算')}</a></p></div></section>
  <section class="band fire"><div><h2 class="up">${tr('火候')}</h2>
      <p class="note">${tr('缓存命中 {0}% + 有用产出 {1}%', heat.cacheWeight * 100, heat.usedWeight * 100)}</p>
      <div class="form"><label for="h-c">${tr('缓存命中率')} <output id="o-c"></output><input id="h-c" type="range" min="0" max="100" value="${h.cache}" ${real ? 'disabled' : ''}></label>
      <label for="h-u">${tr('有用产出')} <output id="o-u"></output><input id="h-u" type="range" min="0" max="100" value="${h.used}"></label></div></div>
    <div class="grade"><b id="score"></b><h3 id="g-name"></h3><p id="g-line"></p></div></section>
  <section class="band tint cols"><div><h2 class="up">${tr('火墙')}</h2>${M.length ? `<ol class="wall">${M.map((m) => `<li><b style="color:${heats[levelOf(m.tokens, levels).index][2]}">${esc(levelOf(m.tokens, levels).level.name)}</b><b>${esc(m.name)}</b><span>${fmt(m.tokens)}${comma()}${esc(m.month)}</span>${m.flag ? `<p>${esc(m.flag)}</p>` : ''}</li>`).join('')}</ol>` : `<p class="lead">${tr('还没有人')}</p>`}</div>
    <div><h2>${tr('上墙')}</h2><p class="note">${tr('提交后公开可见')}</p>
    <form class="form two" id="f"><label>${tr('昵称')}<input id="m-name" name="name" maxlength="20" required value="${esc(d.name)}"></label>
      <label>${tr('本月 token（万）')}<input id="m-tokens" name="tokens" type="number" min="0" max="100000000000" step="any" inputmode="decimal" required value="${d.n != null ? +(d.n / unit()).toFixed(4) : ledger.isSample ? '' : +(t.tokens / unit()).toFixed(isZh() ? 2 : 3)}"></label>
      <label>${tr('押哪个 2027')}<select id="m-bet" name="bet"><option value="">${tr('先不押')}</option>${data.scenarios.map(loc).map((s) => `<option value="${esc(s.id)}" ${d.bet === s.id ? 'selected' : ''}>${esc(s.title)}</option>`).join('')}</select></label>
      <label>${tr('常用 AI，用顿号隔开')}<input id="m-arms" name="arms" maxlength="200" value="${esc(d.arms ?? (arms.mine ? arms.list.map((a) => tr(a.name)).slice(0, 8).join(tr('、')) : ''))}" placeholder="${tr('Claude Code、Codex')}"></label>
      <label class="full">${tr('flag（选填）')}<input id="m-flag" name="flag" maxlength="60" value="${esc(d.flag)}"></label>
      <div class="acts full"><button class="btn">${tr('下一步')}</button></div></form><div id="sub"></div></div></section>`;
  const score = () => heatOf(h.cache, h.used, heat), size = (i) => 0.5 + i * 0.083;
  const sc = $('.base', root);
  const fire = flame($('#fire', root), { colors: () => heats[at], dark: () => true, cell: innerWidth < 800 ? 11 : 15,
    place: (w, hh) => { const k = size(at); cur += (k - cur) * 0.06; return w < 800 ? { x: w * 0.55, y: sc.offsetHeight + 44, w: Math.min(w * 0.62, 320) * cur, h: Math.max(180, hh - sc.offsetHeight - 380) * (0.35 + 0.65 * cur) } : { x: w * 0.72, y: sc.offsetHeight + 40, w: Math.min(w * 0.3, hh * 0.55) * cur, h: (hh - sc.offsetHeight - 40) * cur }; } });
  let cur = size(at);
  function pick() {
    const l = levels[at], mine = at === L.index;
    $('#who', root).textContent = mine ? (ledger.isSample ? tr('假想的重度玩家，本月 {0} token', fmt(t.tokens)) : tr('你，本月 {0} token', fmt(t.tokens))) : tr('每月 {0}', range(at));
    $('#name', root).innerHTML = ignite(l.name);
    $('#line', root).textContent = l.line;
    $('#gap', root).textContent = mine ? (L.next ? tr('距「{0}」还差 {1}', L.next.name, fmt(L.gap)) : tr('最高一级')) : at > L.index ? tr('还差 {0}', fmt(l.min - t.tokens)) : tr('已达到');
    $$('.scale button', root).forEach((b, i) => b.setAttribute('aria-pressed', i === at));
    fire.kick?.();
  }
  $('.scale', root).onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) { at = +b.dataset.i; pick(); } };
  const draw = () => {
    const s = score();
    $('#o-c', root).textContent = h.cache + '%'; $('#o-u', root).textContent = h.used + '%';
    roll($('#score', root), s.score, (v) => String(Math.round(v)), 500);
    $('#g-name', root).textContent = s.grade.name; $('#g-line', root).textContent = s.grade.line;
  };
  for (const [id, k] of [['#h-c', 'cache'], ['#h-u', 'used']]) $(id, root).oninput = (e) => { h[k] = +e.target.value; store.set('heat', h); draw(); };
  $('#brag', root).onclick = () => { const s = score(); copy(tr('【Token Passion 战报】\n等级：{0}\n本月：{1} token，花费 {2}\n火候：{3} 分，{4}\n{5}', L.level.name, fmt(t.tokens), money(t.usd), s.score, s.grade.name, L.next ? tr('距「{0}」还差 {1}', L.next.name, fmt(L.gap)) : tr('最高一级')), tr('战报已复制')); };
  const f = $('#f', root), read = () => Object.fromEntries(new FormData(f));
  f.oninput = () => store.set('wallDraft', { ...read(), n: f.elements.tokens.value === '' ? null : +f.elements.tokens.value * unit() });
  f.onsubmit = (e) => {
    e.preventDefault();
    const v = read(), a = [...new Set(v.arms.split(/[、,，]/).map((x) => x.trim().slice(0, 30)).filter(Boolean).map((x) => data.tools.map((y) => y.name).find((n) => tr(n) === x) ?? x))].slice(0, 8);
    submission($('#sub', root), 'members', { id: newId('m'), name: v.name.trim(), tokens: Math.round(+v.tokens * unit()), month, ...(v.bet && { bet: v.bet }), ...(a.length && { arms: a }), ...(v.flag.trim() && { flag: v.flag.trim() }) });
  };
  pick(); draw();
  return [fire];
}
