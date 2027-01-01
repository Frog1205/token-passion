// 兵器谱：你用哪些 AI 烧 token，以及怎么摆阵（多个智能体怎么配合）。
import data from '../data.js';
import { esc, $, $$, store, submission, newId, toast, ignite } from '../ui.js';
import { ledger } from '../state.js';
import { agentCost, rankArms, sumBy } from '../calc.js';
import { tr, loc, fmt, money, pct, toCash, fromCash, trillion, usd, comma } from '../i18n.js';
import { mini, ring, beam } from '../fx/glyphs.js';
import { roll } from '../fx/motion.js';

const use = [[2.5e7, '偶尔，约 2500 万'], [2.5e8, '每天，约 2.5 亿'], [1e9, '重度，约 10 亿'], [1e10, '并行不停，约 100 亿']];
// 没亲手挑过，就用账本里的工具
export const arms = {
  get mine() { return store.get('arms', null) !== null || !ledger.isSample; },
  get list() { return store.get('arms', null) ?? sumBy(ledger.rows.filter((r) => r.tool), 'tool', 'tokens').slice(0, 8).map((x) => ({ name: x.name, tokens: x.v })); },
  save(l) { store.set('arms', l); },
};
const groups = [['code', '编程'], ['office', '办公'], ['video', '视频创作']], kinds = [...groups, ['chat', '聊天和接口']];
const limits = { parallel: [1, 50], rounds: [1, 500], base: [0, 1e6], inc: [0, 1e5], out: [0, 1e5] };
const clamp = (k, v) => Math.min(limits[k][1], Math.max(limits[k][0], Math.round(+v || 0)));

export default function (root) {
  const all = data.agents.map(loc), get = (id) => all.find((a) => a.id === id);
  let s = store.get('agent.v3', null), list = arms.list, rings = [];
  if (!s || !get(s.id)) s = { id: get('fanout') ? 'fanout' : all[0].id, cache: true };
  s.stages ??= structuredClone(get(s.id).stages);
  s.stages = s.stages.map((x, i) => ({ ...x, name: get(s.id).stages[i]?.name ?? x.name, does: get(s.id).stages[i]?.does ?? x.does })); // 名字跟随当前语言
  // 价格表更新后，浏览器里存的旧价格和已下架的模型要换掉
  if (s.asOf !== data.prices.asOf) { s.models = structuredClone(data.prices.models); s.asOf = data.prices.asOf; }
  if (s.stages.some((x) => !s.models[x.model])) s.stages = structuredClone(get(s.id).stages);
  const T = s.models, board = new Map();
  data.members.forEach((m) => (m.arms || []).forEach((a) => board.set(a, (board.get(a) || 0) + 1)));
  const rank = [...board].sort((a, b) => b[1] - a[1]).slice(0, 10);
  root.innerHTML = `
  <section class="band head ars"><canvas id="orbit" aria-hidden="true"></canvas><div><h1>${ignite(tr('兵器谱'))}</h1><p class="lead">${tr('全世界在用什么烧 token')}</p></div></section>
  <section class="band" style="padding-top:0"><div class="seg" role="group" aria-label="${tr('领域')}">${groups.map(([k, n]) => `<button type="button" data-gr="${k}">${tr(n)}</button>`).join('')}</div>
    <div class="seg small" id="sets" role="group" aria-label="${tr('排行依据')}"></div>
    <div class="parts" id="board" style="margin-top:28px"></div><p class="note" id="board-n"></p></section>
  <section class="band tint"><h2 class="up">${tr('你的兵器')}</h2><div class="chips" role="group" aria-label="${tr('挑你用的 AI')}" style="margin-top:26px"></div>
    <form class="own" id="own"><input id="own-name" maxlength="30" placeholder="${tr('其他')}" aria-label="${tr('其他 AI 名字')}"><button class="btn">${tr('加上')}</button></form>
    <div class="arms" id="arms"></div><p class="note" id="arms-note"></p>
    <div class="acts"><a class="btn" href="#level">${tr('上火墙')}</a></div>
    ${rank.length ? `<h2 style="margin-top:64px">${tr('本站用户在用')}</h2><div class="parts">${rank.map(([n, v], i) => `<div class="row"><span>${esc(tr(n))}</span>${beam(v / rank[0][1], i + 20)}<em>${tr('{0} 人', v)}</em></div>`).join('')}</div>` : ''}</section>
  <section class="band night"><h2 class="up">${tr('阵法')}</h2><p class="note" style="margin-top:14px">${tr('一圈 = 一个智能体')}</p>
    <div class="seg" style="margin-top:26px" role="group" aria-label="${tr('选择阵法')}">${all.map((a) => `<button type="button" data-a="${esc(a.id)}">${esc(a.name)}</button>`).join('')}</div>
    <div id="info"></div><div id="flow" class="zhen"></div>
    <div id="res" class="sum">${['单次用量', '花费', '不开缓存', '输入占比'].map((n) => `<div><b></b><span>${tr(n)}</span></div>`).join('')}</div>
    <label class="check" style="margin-top:20px"><input type="checkbox" id="cache" ${s.cache ? 'checked' : ''}> ${tr('开启提示词缓存')}</label></section>
  <section class="band tint"><div class="bar-head"><h2>${tr('调阵')}</h2><button class="btn ghost" type="button" id="reset">${tr('恢复原样')}</button></div><div id="knobs"></div>
    <details><summary>${tr('模型单价（每百万 token）')}</summary><p class="note">${tr('{0} 从各家官网核对，见{1}。', data.prices.asOf, `<a href="#rates">${tr('度量衡')}</a>`)}</p><div id="prices"></div></details>
    <details><summary>${tr('算法')}</summary><p>${tr('输入 =（轮数 × 初始上下文 + 每轮新增 × 轮数 ×（轮数 − 1）÷ 2）× 并行数。上一轮读过的部分按缓存命中价，其余按缓存写入价。未计缓存过期。')}</p></details></section>
  <section class="band cols"><div><h2 class="up">${tr('献一个阵法')}</h2></div>
    <div><form class="form two" id="f"><label>${tr('阵名')}<input id="a-name" name="name" maxlength="40" required></label><label>${tr('署名')}<input id="a-author" name="author" maxlength="30" required placeholder="${tr('昵称')}"></label>
      <label>${tr('一句话说明')}<input id="a-line" name="line" maxlength="140" required></label><label>${tr('适合什么活')}<input id="a-fit" name="fit" maxlength="140" required></label>
      <label class="full">${tr('注意什么')}<input id="a-risk" name="risk" maxlength="140" required></label><div class="acts full"><button class="btn">${tr('下一步')}</button></div></form><div id="sub"></div></div></section>`;

  // 排行：三份公开数据，口径不同，分开看
  const show = (id) => {
    const x = data.adoption.find((y) => y.id === id), top = x.rows[0][1], sets = data.adoption.filter((y) => y.group === x.group);
    const unit = (v) => (x.unit === 'T' ? trillion(v) : x.unit === 'K' ? fmt(v * 1e3) : x.unit === '$M' ? usd(v) : v + '%');
    $$('[data-gr]', root).forEach((b) => b.setAttribute('aria-pressed', b.dataset.gr === x.group));
    $('#sets', root).innerHTML = sets.map((y) => `<button type="button" data-ad="${y.id}" aria-pressed="${y.id === id}">${tr(y.name)}</button>`).join('');
    $('#board', root).innerHTML = x.rows.map(([n, v], i) => `<div class="row big"><span>${esc(tr(n))}</span>${beam(v / top, i + 50)}<em>${unit(v)}</em></div>`).join('');
    $('#board-n', root).innerHTML = `${tr(x.note)} ${tr('来源：{0}', [[x.src, x.srcName], ...(x.more ?? [])].map(([u, n]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join(tr('、')))}${comma() === ', ' ? '. ' : '。'}${tr(x.tail)}`;
  };
  $('#sets', root).onclick = (e) => { const b = e.target.closest('[data-ad]'); if (b) show(b.dataset.ad); };
  $$('[data-gr]', root).forEach((b) => { b.onclick = () => show(data.adoption.find((y) => y.group === b.dataset.gr).id); });
  show('so');

  // 兵器
  function rack() {
    const known = new Set(data.tools.map((x) => x.name)), mine = list.map((a) => a.name).filter((n) => !known.has(n));
    const chip = (n) => `<button type="button" data-n="${esc(n)}" aria-pressed="${list.some((a) => a.name === n)}">${esc(tr(n))}</button>`;
    $('.chips', root).innerHTML = kinds.map(([k, n]) => `<h3>${tr(n)}</h3><div>${data.tools.filter((x) => x.kind === k).map((x) => chip(x.name)).join('')}${k === 'chat' ? mine.map(chip).join('') : ''}</div>`).join('');
    $('#arms', root).innerHTML = rankArms(list).map((a, i, l) => `<div class="arm"><div><span class="t">${tr('{0}，占 {1}', tr(a.title), pct(a.share))}</span><h3>${esc(tr(a.name))}</h3></div>${beam(a.share / l.reduce((m, x) => Math.max(m, x.share), 0.01), i + 1)}
      <select data-u="${esc(a.name)}" id="u${i}" aria-label="${esc(tr('{0} 用得多不多', tr(a.name)))}">${use.some(([v]) => v === a.tokens) ? '' : `<option selected value="${a.tokens}">${tr('账本：{0}', fmt(a.tokens))}</option>`}${use.map(([v, n]) => `<option value="${v}" ${v === a.tokens ? 'selected' : ''}>${tr(n)}</option>`).join('')}</select>
      <button type="button" class="del" data-x="${esc(a.name)}" aria-label="${esc(tr('收起 {0}', tr(a.name)))}">${tr('收起')}</button></div>`).join('') || `<p class="empty">${tr('还没选')}</p>`;
    $('#arms-note', root).textContent = arms.mine ? tr('每月 token') : tr('假想的重度玩家');
  }
  const arm = (next) => { list = next; arms.save(list); rack(); };
  const toggle = (n) => {
    if (!arms.mine) return arm([{ name: n, tokens: 2.5e8 }]); // 第一次挑，先清掉假想的
    if (list.some((a) => a.name === n)) return arm(list.filter((a) => a.name !== n));
    if (list.length >= 12) return toast(tr('最多 12 件'));
    arm([...list, { name: n, tokens: 2.5e8 }]);
  };
  $('.chips', root).onclick = (e) => { const b = e.target.closest('[data-n]'); if (!b) return; const n = b.dataset.n; toggle(n); $$('.chips button', root).find((x) => x.dataset.n === n)?.focus({ preventScroll: true }); };
  $('#arms', root).onclick = (e) => { const b = e.target.closest('[data-x]'); if (b) arm(list.filter((a) => a.name !== b.dataset.x)); };
  $('#arms', root).onchange = (e) => { const n = e.target.dataset.u; if (n) arm(list.map((a) => (a.name === n ? { ...a, tokens: +e.target.value } : a))); };
  $('#own', root).onsubmit = (e) => { e.preventDefault(); const i = $('#own-name', root), n = i.value.trim(); if (n && !(arms.mine && list.some((a) => a.name === n))) toggle(n); i.value = ''; };

  // 阵法
  let calc;
  function out() {
    calc = agentCost(s.stages, T, s.cache);
    const off = agentCost(s.stages, T, false), b = $$('#res b', root);
    s.stages.forEach((x, i) => { const el = $(`[data-st="${i}"]`, root); $('h3', el).textContent = x.name + (x.parallel > 1 ? ` × ${x.parallel}` : ''); $('.meta', el).textContent = tr('{0}，{1} 轮，{2}', tr(T[x.model].name), x.rounds, money(calc.list[i].cost)); roll($('.n', el), calc.list[i].total, fmt, 600); });
    roll(b[0], calc.total, fmt, 600); roll(b[1], calc.cost, money, 600); roll(b[2], off.cost, money, 600); roll(b[3], calc.total ? calc.input / calc.total : 0, pct, 600);
    rings.forEach((r) => r.kick()); store.set('agent.v3', s);
  }
  function build() {
    const a = get(s.id);
    $$('[data-a]', root).forEach((b) => b.setAttribute('aria-pressed', b.dataset.a === s.id));
    $('#info', root).innerHTML = `<p class="lead">${esc(a.line)}</p><p class="note">${tr('适合：{0}', esc(a.fit))}<br>${tr('注意：{0}', esc(a.risk))}</p>`;
    rings.forEach((r) => r.stop());
    $('#flow', root).innerHTML = s.stages.map((x, i) => `<div class="stage" data-st="${i}"><canvas aria-hidden="true"></canvas><h3></h3><p>${esc(x.does)}</p><p class="note meta"></p><p class="n"></p></div>`).join('');
    rings = $$('#flow canvas', root).map((c, i) => ring(c, () => ({ parallel: s.stages[i].parallel, weight: calc.list[i].total / Math.max(...calc.list.map((l) => l.total), 1) })));
    $('#knobs', root).innerHTML = s.stages.map((x, i) => `<fieldset class="knob" data-i="${i}"><legend>${esc(x.name)}</legend>
      <label>${tr('模型')}<select id="kt${i}" data-k="model">${Object.entries(T).map(([k, t]) => `<option value="${k}" ${k === x.model ? 'selected' : ''}>${esc(tr(t.name))}</option>`).join('')}</select></label>
      ${[['parallel', '并行数', 1], ['rounds', '轮数', 1], ['base', '初始上下文', 1000], ['inc', '每轮新增', 500], ['out', '每轮产出', 100]].map(([k, n, st]) => `<label>${tr(n)}<input id="k${k}${i}" data-k="${k}" type="number" inputmode="numeric" min="${limits[k][0]}" max="${limits[k][1]}" step="${st}" value="${x[k]}"></label>`).join('')}</fieldset>`).join('');
    $('#prices', root).innerHTML = Object.entries(T).map(([k, t]) => `<fieldset class="knob" data-t="${k}"><legend>${esc(tr(t.name))}</legend>${[['hit', '缓存命中'], ['write', '缓存写入'], ['miss', '普通输入'], ['out', '输出']].map(([f, n]) => `<label>${tr(n)}<input id="pr${k}${f}" data-f="${f}" type="number" min="0" max="10000" step="any" inputmode="decimal" value="${toCash(t[f])}"></label>`).join('')}</fieldset>`).join('');
    out();
  }
  $$('[data-a]', root).forEach((b) => { b.onclick = () => { s.id = b.dataset.a; s.stages = structuredClone(get(s.id).stages); build(); }; });
  const box = $('#knobs', root);
  box.oninput = (e) => { const k = e.target.dataset.k; if (!k) return; s.stages[e.target.closest('[data-i]').dataset.i][k] = k === 'model' ? e.target.value : clamp(k, e.target.value); out(); };
  box.onchange = (e) => { const k = e.target.dataset.k; if (k && k !== 'model') e.target.value = clamp(k, e.target.value); };
  $('#prices', root).oninput = (e) => { T[e.target.closest('[data-t]').dataset.t][e.target.dataset.f] = fromCash(Math.max(0, +e.target.value || 0)); out(); };
  $('#cache', root).onchange = (e) => { s.cache = e.target.checked; out(); };
  $('#reset', root).onclick = () => { s.stages = structuredClone(get(s.id).stages); Object.assign(T, structuredClone(data.prices.models)); build(); };
  $('#f', root).onsubmit = (e) => { e.preventDefault(); const v = Object.fromEntries([...new FormData(e.target)].map(([k, x]) => [k, x.trim()])); submission($('#sub', root), 'agents', { id: newId('ag'), ...v, stages: s.stages }); };
  rack(); build();
  return [mini($('#orbit', root), 'arsenal', { n: 330, size: 19 }), { stop: () => rings.forEach((r) => r.stop()) }];
}
