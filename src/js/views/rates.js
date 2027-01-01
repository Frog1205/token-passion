// 度量衡：各家的 token 是不同的尺子。先按分词器换数量，再按官方价换钱。数据在 data/prices.json。
import data from '../data.js';
import { esc, $, $$, store, ignite } from '../ui.js';
import { totals } from '../state.js';
import { workCost, swap } from '../calc.js';
import { tr, fmt, money, unit, isZh, toCash } from '../i18n.js';
import { balance, beam } from '../fx/glyphs.js';
import { roll } from '../fx/motion.js';

const jobs = [['编码智能体', { hit: 0.95, out: 0.015 }], ['聊天', { hit: 0.3, out: 0.2 }], ['长文写作', { hit: 0, out: 0.7 }]];
const texts = [['zh', '中文'], ['en', '英文'], ['code', '代码']];
const rate = (v) => `${isZh() ? '¥' : '$'}${+toCash(v).toPrecision(3)}`;

export default function (root) {
  const P = data.prices, ids = Object.keys(P.models), M = P.models;
  const s = { from: 'claude-opus', to: 'deepseek-flash', n: Math.min(1e12, totals().tokens || 1e8), ...jobs[0][1], text: 'code', off: false, ...store.get('rates', {}) };
  if (!M[s.from]) s.from = ids[0]; if (!M[s.to]) s.to = ids[1];
  const pick = (id, v) => `<select id="${id}">${Object.entries(P.makers).map(([k, m]) => `<optgroup label="${esc(m.name)}">${ids.filter((i) => M[i].maker === k).map((i) => `<option value="${i}" ${i === v ? 'selected' : ''}>${esc(M[i].name)}</option>`).join('')}</optgroup>`).join('')}</select>`;
  root.innerHTML = `
  <section class="band head ars tall"><canvas id="flip" aria-hidden="true"></canvas><div><h1>${ignite(tr('度量衡'))}</h1><p class="lead">${tr('各家的 token 不等价')}</p></div></section>
  <section class="band" style="padding-top:0"><div class="swap">
      <label>${tr(isZh() ? '数量（万 token）' : '数量（百万 token）')}<input id="r-n" type="number" min="0" step="any" inputmode="decimal" value="${+(s.n / unit()).toFixed(2)}"></label>
      <label>${tr('从')}${pick('r-from', s.from)}</label><button type="button" id="r-flip" aria-label="${tr('对调')}">⇄</button><label>${tr('换成')}${pick('r-to', s.to)}</label></div>
    <div class="swapset"><div class="seg" role="group" aria-label="${tr('做什么')}">${jobs.map(([n], i) => `<button type="button" data-job="${i}">${tr(n)}</button>`).join('')}</div>
      <div class="seg" role="group" aria-label="${tr('内容')}">${texts.map(([k, n]) => `<button type="button" data-text="${k}">${tr(n)}</button>`).join('')}</div></div>
    <div class="sum" id="out"><div><b></b><span id="o-a"></span></div><div><b></b><span id="o-b"></span></div><div><b></b><span id="o-c"></span></div><div><b></b><span>${tr('价格相差')}</span></div></div>
    <p class="note" id="r-note" style="margin-top:20px"></p>
    <div class="form two" style="margin-top:26px;max-width:820px"><label for="r-hit">${tr('输入里的缓存命中')}<output id="ro-hit"></output><input type="range" id="r-hit" min="0" max="0.99" step="0.01"></label><label for="r-out">${tr('输出占比')}<output id="ro-out"></output><input type="range" id="r-out" min="0" max="0.95" step="0.005"></label></div></section>
  <section class="band tint"><div class="bar-head"><h2 class="up">${tr('同一份活，各家要多少钱')}</h2><label class="check"><input type="checkbox" id="r-off" ${s.off ? 'checked' : ''}> ${tr('DeepSeek 按闲时价')}</label></div><div id="rank"></div></section>
  <section class="band"><h2 class="up">${tr('同一段文字，各家切成几个 token')}</h2><p class="note" style="margin-top:14px" id="tk-n"></p><div id="tk"></div></section>
  <section class="band tint"><h2 class="up">${tr('官方价格')}</h2><p class="note" style="margin-top:14px">${tr('每百万 token，{0} 从各家官网核对。', P.asOf)}</p>
    <div class="scroll"><table class="stack prices"><thead><tr>${['模型', '普通输入', '缓存命中', '缓存写入', '输出', '特殊规则', '出处'].map((n) => `<th>${tr(n)}</th>`).join('')}</tr></thead><tbody>${ids.map((i) => { const m = M[i], k = P.makers[m.maker]; return `<tr><td><b>${esc(m.name)}</b></td>${[m.miss, m.hit, m.write, m.out].map((v) => `<td>${rate(v)}</td>`).join('')}<td>${m.rule ? esc(tr(m.rule)) : ''}</td><td><a href="${esc(k.src)}" target="_blank" rel="noopener">${esc(k.name)}</a></td></tr>`; }).join('')}</tbody></table></div></section>`;

  const heads = $$('.prices th', root).map((h) => h.textContent);
  $$('.prices tbody tr', root).forEach((r) => [...r.cells].forEach((c, i) => { c.dataset.l = heads[i]; }));
  const pans = { a: 1, b: 1, an: '', bn: '' }, scale = balance($('#flip', root), () => pans);
  function out() {
    const A = M[s.from], B = M[s.to], x = swap(A, B, s.n, s.text), ca = workCost(A, s.n, s, s.off), cb = workCost(B, x.tokens, s, s.off), b = $$('#out b', root);
    roll(b[0], ca, money, 600); roll(b[1], x.tokens, fmt, 600); roll(b[2], cb, money, 600);
    Object.assign(pans, { a: ca, b: cb, an: A.name, bn: B.name }); scale.kick();
    const k = ca >= cb ? ca / cb : cb / ca; roll(b[3], isFinite(k) ? k : 0, (v) => tr('{0} 倍', v >= 10 ? Math.round(v) : v.toFixed(1)), 600);
    $('#o-a', root).textContent = tr('{0} 花费', A.name); $('#o-b', root).textContent = tr('{0} 的 token 数', B.name); $('#o-c', root).textContent = tr('{0} 花费', B.name);
    $('#r-note', root).textContent = x.known ? tr('假设两家读写的内容一样多。模型能力、思考长度和返工次数不同，实际会有出入。') : tr('其中一家没有公开分词器，token 数按 1:1 算。');
    $('#ro-hit', root).textContent = Math.round(s.hit * 100) + '%'; $('#ro-out', root).textContent = +(s.out * 100).toFixed(1) + '%'; $('#r-hit', root).value = s.hit; $('#r-out', root).value = s.out;
    $$('[data-job]', root).forEach((e) => { const j = jobs[e.dataset.job][1]; e.setAttribute('aria-pressed', j.hit === s.hit && j.out === s.out); });
    $$('[data-text]', root).forEach((e) => e.setAttribute('aria-pressed', e.dataset.text === s.text));
    const list = ids.map((i) => { const y = swap(A, M[i], s.n, s.text); return { i, name: M[i].name, known: y.known, v: workCost(M[i], y.tokens, s, s.off) }; }).sort((p, q) => q.v - p.v), top = list[0].v || 1;
    $('#rank', root).innerHTML = list.map((l, n) => `<div class="row big ${l.i === s.from || l.i === s.to ? 'on' : ''}"><span>${esc(l.name)}${l.known ? '' : ' *'}</span>${beam(l.v / top, n + 70)}<em>${money(l.v)}</em></div>`).join('') + (list.some((l) => !l.known) ? `<p class="note">${tr('* 分词器未公开，token 数按 1:1 算。')}</p>` : '');
    const seen = Object.keys(P.makers).map((k) => [k, Object.values(M).find((m) => m.maker === k)]).filter(([, m]) => m.tok).map(([k, m]) => ({ name: P.makers[k].name, by: m.tokBy, v: m.tok[s.text] * P.chars[s.text] })).sort((p, q) => q.v - p.v);
    $('#tk', root).innerHTML = seen.map((t, n) => `<div class="row big"><span>${esc(t.name)}</span>${beam(t.v / seen[0].v, n + 90)}<em>${Math.round(t.v)}</em></div>`).join('');
    $('#tk-n', root).textContent = tr('每 1,000 个字符的 token 数，内容为{0}。DeepSeek、Qwen、Google 用公开分词器实测，MiniMax 用接口计数；Anthropic 没有公开分词器，是从一次真实会话的用量估出来的。xAI、Kimi、Z.ai 未测。', tr(texts.find(([k]) => k === s.text)[1]));
    store.set('rates', s);
  }
  $('#r-n', root).oninput = (e) => { s.n = Math.max(0, +e.target.value || 0) * unit(); out(); };
  $('#r-from', root).onchange = (e) => { s.from = e.target.value; out(); }; $('#r-to', root).onchange = (e) => { s.to = e.target.value; out(); };
  $('#r-flip', root).onclick = () => { const n = swap(M[s.from], M[s.to], s.n, s.text).tokens; [s.from, s.to] = [s.to, s.from]; s.n = n; $('#r-from', root).value = s.from; $('#r-to', root).value = s.to; $('#r-n', root).value = +(n / unit()).toFixed(2); out(); };
  $$('[data-job]', root).forEach((e) => { e.onclick = () => { Object.assign(s, jobs[e.dataset.job][1]); out(); }; });
  $$('[data-text]', root).forEach((e) => { e.onclick = () => { s.text = e.dataset.text; out(); }; });
  $('#r-hit', root).oninput = (e) => { s.hit = +e.target.value; out(); }; $('#r-out', root).oninput = (e) => { s.out = +e.target.value; out(); };
  $('#r-off', root).onchange = (e) => { s.off = e.target.checked; out(); };
  out();
  return [scale];
}
