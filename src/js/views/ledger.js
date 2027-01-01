import data from '../data.js';
import { esc, $, $$, toast, copy, store, ignite } from '../ui.js';
import { tr, fmt, money, pct, toCash, fromCash, unit, comma, isZh } from '../i18n.js';
import { rivers, beam } from '../fx/glyphs.js';
import { roll } from '../fx/motion.js';
import { ledger, totals, purposes, kinds, levels } from '../state.js';
import { sumBy, parseCcusage, levelOf } from '../calc.js';

const CMD = 'npx ccusage daily --json';
// 以 Jellyfish 的中位数（每月约 2.5 亿）为基准
const sizes = [['轻度', 5e7], ['中位数', 2.5e8], ['重度', 1e9], ['并行不停', 1e10]];
// 视频按生成的素材时长算，720p 每分钟约 130 万
const reels = [['10 分钟素材', 1.3e7], ['60 分钟素材', 7.8e7], ['一部 60 集短剧', 3.5e8]];
const domains = [['code', '编程'], ['office', '办公'], ['video', '视频创作'], ['chat', '聊天和接口']];
const opts = (a, v) => (a.includes(v) ? a : [...a, v]).map((x) => `<option value="${esc(x)}" ${x === v ? 'selected' : ''}>${esc(tr(x))}</option>`).join('');

export default function (root) {
  let rows = ledger.rows;
  const med = data.facts.median;
  const view = store.get('ledgerView', { val: 'tokens' });
  if (view.val !== 'usd') view.val = 'tokens';
  root.innerHTML = `
  <section class="band head"><h1>${ignite(tr('token 去哪了'))}</h1><div id="sum" class="sum"></div></section>
  <section class="band river"><div class="bar-head"><div class="seg" role="group" aria-label="${tr('看什么')}">${[['tokens', '看 token'], ['usd', '看钱']].map(([k, n]) => `<button type="button" data-val="${k}">${tr(n)}</button>`).join('')}</div></div>
    <canvas id="river" role="img"></canvas><p class="empty" id="dry" hidden></p><div id="parts" class="parts"></div><ul id="tips" class="tips"></ul></section>
  <section class="band tint"><div class="bar-head"><h2>${tr('我的账本')}</h2><p id="sample" class="note"></p></div>
    <div id="rows"></div>
    <div class="acts"><button class="btn" id="add" type="button">${tr('加一笔')}</button><button class="btn ghost" id="clear" type="button">${tr('清空')}</button><button class="btn ghost" id="demo" type="button">${tr('换回示例')}</button></div></section>
  <section class="band cols"><div><h2>${tr('添加工具')}</h2>
      <div class="form two"><label>${tr('工具')}<select id="q-tool">${domains.map(([k, n]) => `<optgroup label="${tr(n)}">${data.tools.filter((x) => x.kind === k).map((x) => `<option value="${esc(x.name)}">${esc(tr(x.name))}</option>`).join('')}</optgroup>`).join('')}</select></label>
      <label>${tr('套餐')}<select id="q-plan"></select></label>
      <label>${tr('用途')}<select id="q-use">${opts(purposes, purposes[0])}</select></label>
      <label>${tr('每月用量')}<select id="q-size"></select></label></div>
      <div class="acts"><button class="btn" id="q-add" type="button">${tr('加入账本')}</button></div>
      <p class="note" style="margin-top:16px">${tr('套餐价格查于 2026 年 12 月，以官网为准。用量中位数来自 {0}。', `<a href="${esc(med.src)}" target="_blank" rel="noopener">${esc(med.srcName)}</a>`)}</p></div>
    <div><h2>${tr('导入用量')}</h2><p>${tr('支持 Claude Code、Codex、Gemini CLI、Qwen、Kimi 等。在终端运行：')}</p>
      <div class="cmd"><code>${CMD}</code><button type="button" id="cmd-copy">${tr('复制')}</button></div>
      <label class="full">${tr('粘贴输出')}<textarea id="imp" rows="4" spellcheck="false" placeholder='{ "daily": [ … ] }'></textarea></label>
      <div class="acts"><button class="btn" id="imp-go" type="button">${tr('导入最近 30 天')}</button><label class="btn ghost file">${tr('选文件')}<input type="file" id="imp-file" accept=".json,application/json,text/plain"></label></div>
      <p class="note">${tr('不上传。金额按 API 单价折算，1 美元 = {0} 元。', data.prices.usdCny)}</p></div></section>`;

  let net = null, river = null;
  const save = () => { ledger.save(rows); out(); };
  function out() {
    const t = totals(rows), L = levelOf(t.tokens, levels);
    const S = $('#sum', root);
    if (!S.children.length) S.innerHTML = ['本月 token', '本月花费', '每百万 token 均价', '当前等级'].map((n) => `<div><b></b><span>${tr(n)}</span></div>`).join('');
    const B = $$('b', S);
    roll(B[0], t.tokens, fmt); roll(B[1], t.usd, money); roll(B[2], t.tokens ? t.usd / (t.tokens / 1e6) : 0, money); B[3].textContent = L.level.name;
    $('#sample', root).textContent = ledger.isSample ? tr('示例数据') : tr('只保存在你的浏览器里');
    $$('[data-val]', root).forEach((b) => b.setAttribute('aria-pressed', b.dataset.val === view.val));
    net = flow(rows, view.val);
    const cv = $('#river', root), dry = $('#dry', root);
    cv.hidden = !net; dry.hidden = !!net; cv.style.height = net ? net.height + 'px' : '';
    if (net) cv.setAttribute('aria-label', tr('流向：') + net.list.map((l) => tr('{0} 到 {1} {2}', l.a, l.b, view.val === 'usd' ? money(l.v) : fmt(l.v))).join(comma()));
    else dry.textContent = tr('暂无数据');
    river?.kick();
    const p = { read: 0, write: 0, input: 0, output: 0 };
    rows.forEach((r) => r.parts && Object.keys(p).forEach((k) => { p[k] += r.parts[k]; }));
    const ps = p.read + p.write + p.input + p.output;
    $('#parts', root).innerHTML = ps ? `<h3>${tr('导入明细')}</h3>${[['重读缓存', p.read], ['写入缓存', p.write], ['新输入', p.input], ['模型产出', p.output]].map(([n, v], i) => `<div class="row"><span>${tr(n)}</span>${beam(v / ps, i + 1)}<em>${fmt(v)}${comma()}${pct(v / ps)}</em></div>`).join('')}` : '';
    $('#tips', root).innerHTML = tips(rows, t, p, ps).map((x) => `<li>${x}</li>`).join('');
  }
  function table() {
    $('#rows', root).innerHTML = rows.map((r, i) => `<div class="entry" data-i="${i}">
      <label>${tr('工具')}<input id="t${i}" data-k="tool" maxlength="60" value="${esc(tr(r.tool))}"></label>
      <label>${tr('用途')}<select id="p${i}" data-k="purpose">${opts(purposes, r.purpose)}</select></label>
      <label>${tr('来源')}<select id="k${i}" data-k="kind">${opts(kinds, r.kind)}</select></label>
      <label>${tr('每月花费（元）')}<input id="c${i}" data-k="usd" type="number" min="0" step="any" inputmode="decimal" value="${toCash(r.usd)}"></label>
      <label>${tr('每月 token（万）')}<input id="n${i}" data-k="tokens" type="number" min="0" step="any" inputmode="decimal" value="${+(r.tokens / unit()).toFixed(isZh() ? 2 : 4)}"></label>
      <button type="button" class="del" aria-label="${esc(tr('删除 {0}', r.tool || tr('这一笔')))}">${tr('删除')}</button></div>`).join('');
  }
  $('#rows', root).addEventListener('input', (e) => {
    const k = e.target.dataset.k; if (!k) return;
    const r = rows[e.target.closest('.entry').dataset.i];
    if (k === 'tokens') { r.tokens = Math.max(0, +e.target.value || 0) * unit(); delete r.parts; } else r[k] = k === 'usd' ? fromCash(Math.max(0, +e.target.value || 0)) : e.target.value;
    save();
  });
  const swap = (next, msg) => { const old = rows, was = ledger.isSample; rows = next; save(); table(); toast(msg, tr('撤销'), () => { rows = old; if (was) ledger.reset(); else ledger.save(old); out(); table(); }); };
  $('#rows', root).addEventListener('click', (e) => {
    if (!e.target.matches('.del')) return;
    const i = +e.target.closest('.entry').dataset.i;
    swap(rows.filter((_, k) => k !== i), tr('已删除一笔'));
  });
  const push = (r) => { rows = [...rows, r]; save(); table(); };
  $('#add', root).onclick = () => { push({ tool: '', purpose: '写功能', kind: '订阅', usd: 0, tokens: 0 }); $(`#t${rows.length - 1}`, root).focus(); };
  $('#clear', root).onclick = () => swap([], tr('账本已清空'));
  $('#demo', root).onclick = () => { const old = rows, was = ledger.isSample; ledger.reset(); rows = ledger.rows; out(); table(); if (!was) toast(tr('已换回示例'), tr('撤销'), () => { rows = old; save(); table(); }); };
  $$('[data-val]', root).forEach((b) => { b.onclick = () => { view.val = b.dataset.val; store.set('ledgerView', view); out(); }; });

  // 选工具 → 列出它的套餐
  const plans = () => { const x = data.tools.find((y) => y.name === $('#q-tool', root).value); $('#q-plan', root).innerHTML = [...x.plans.map(([n, v], i) => `<option value="${i}">${esc(tr(n))}${comma()}${money(v)}</option>`), `<option value="">${x.name === '本地模型' ? tr('免费') : tr('按 API 计费')}</option>`].join('');
    const vid = x.kind === 'video';
    $('#q-size', root).innerHTML = (vid ? reels : sizes).map(([n, v], i) => `<option value="${v}" ${i === 1 ? 'selected' : ''}>${tr('{0}，约 {1}', tr(n), fmt(v))}</option>`).join('');
    $('#q-use', root).value = vid ? '短剧和短片' : x.kind === 'office' ? '办公和写作' : '写功能'; };
  $('#q-tool', root).onchange = plans; plans();
  $('#q-add', root).onclick = () => {
    const x = data.tools.find((y) => y.name === $('#q-tool', root).value), i = $('#q-plan', root).value, plan = i === '' ? null : x.plans[+i];
    const r = { tool: x.name, purpose: $('#q-use', root).value, kind: plan ? '订阅' : x.name === '本地模型' ? '本地模型' : 'API', usd: plan?.[1] ?? 0, tokens: +$('#q-size', root).value };
    if (ledger.isSample) rows = []; // 第一次添加，先放下示例
    push(r); toast(tr('已加入账本')); scrollTo({ top: 0, behavior: 'smooth' });
  };

  $('#cmd-copy', root).onclick = () => copy(CMD, tr('命令已复制'));
  const load = (text) => {
    try {
      const r = parseCcusage(text);
      swap([...(ledger.isSample ? [] : rows.filter((x) => !x.imported)), ...r.rows], tr('已导入 {0} 到 {1}，共 {2} 个模型', r.from, r.to, r.rows.length));
      $('#imp', root).value = ''; scrollTo({ top: 0 });
    } catch (e) { toast(tr(e.message)); }
  };
  $('#imp-go', root).onclick = () => { const v = $('#imp', root).value.trim(); if (v) load(v); else toast(tr('先把命令的输出贴进来。')); };
  $('#imp-file', root).onchange = async (e) => { const f = e.target.files[0]; if (f) load(await f.text()); e.target.value = ''; };
  out(); table();
  river = rivers($('#river', root), (w) => net?.fit(w));
  return [river];
}

// 把账本排成两列节点和连线。太小的归到「其余」。
function flow(rows, val) {
  const use = rows.filter((r) => r[val] > 0).map((r) => ({ ...r, tool: r.tool ? tr(r.tool) : tr('未命名'), purpose: tr(r.purpose) })), rest = tr('其余'), total = use.reduce((a, r) => a + r[val], 0);
  if (!total) return null;
  const side = (key) => { const l = sumBy(use, key, val); return new Set((l.length > 8 ? l.slice(0, 7) : l).map((x) => x.name)); };
  const A = side('tool'), P = side('purpose'), m = new Map();
  for (const r of use) { const a = A.has(r.tool) ? r.tool : rest, b = P.has(r.purpose) ? r.purpose : rest, k = a + '\n' + b; m.set(k, { a, b, v: (m.get(k)?.v || 0) + r[val] }); }
  const list = [...m.values()], BODY = 330, GAP = 16, SLOT = 44;
  const pile = (key) => { const l = sumBy(list, key, 'v'); let y = 6; const o = new Map(); l.forEach((n) => { const hh = (n.v / total) * BODY, slot = Math.max(hh, SLOT); o.set(n.name, { ...n, hh, y: y + (slot - hh) / 2, ly: y + slot / 2, at: y + (slot - hh) / 2 }); y += slot + GAP; }); return { o, h: y - GAP + 6 }; };
  const L = pile('a'), R = pile('b'), height = Math.round(Math.max(L.h, R.h)), dl = (height - L.h) / 2, dr = (height - R.h) / 2;
  for (const [x, dy] of [[L, dl], [R, dr]]) for (const n of x.o.values()) { n.y += dy; n.ly += dy; n.at += dy; }
  const order = [...R.o.keys()], lo = [...L.o.keys()], links = [];
  for (const l of [...list].sort((x, y) => lo.indexOf(x.a) - lo.indexOf(y.a) || order.indexOf(x.b) - order.indexOf(y.b))) links.push({ ...l, th: (l.v / total) * BODY, y0: L.o.get(l.a).at, y1: 0 }), L.o.get(l.a).at += (l.v / total) * BODY;
  for (const l of [...links].sort((x, y) => lo.indexOf(x.a) - lo.indexOf(y.a))) { const n = R.o.get(l.b); l.y1 = n.at; n.at += l.th; }
  const txt = (v) => `${val === 'usd' ? money(v) : fmt(v)} · ${pct(v / total)}`;
  const nodes = [[L, 0], [R, 1]].flatMap(([x, s]) => [...x.o.values()].map((n) => ({ side: s, name: n.name, y: n.y, hh: n.hh, ly: n.ly, text: txt(n.v) })));
  return { height, list, fit: (w) => ({ links, nodes, x0: w < 560 ? 112 : 168, x1: w - (w < 560 ? 112 : 168) }) };
}

const B = (s) => `<b>${esc(s)}</b>`, book = (n) => `<a href="#fenjue">${tr(n)}</a>`;
function tips(rows, t, p, ps) {
  if (!t.tokens) return [tr('还没有 token 数据')];
  const o = [], by = sumBy(rows, 'purpose', 'tokens'), share = (f) => rows.filter(f).reduce((a, r) => a + r.tokens, 0) / t.tokens;
  o.push(tr('{0}最多，占 {1}', B(tr(by[0].name)), pct(by[0].v / t.tokens)));
  const redo = share((r) => r.purpose === '返工');
  if (redo > 0.05) o.push(tr('{0}占 {1}，看{2}', B(tr('返工')), pct(redo), book('先图纸后点火诀')));
  const paid = rows.filter((r) => r.usd > 0 && r.tokens > 0).map((r) => ({ ...r, u: r.usd / (r.tokens / 1e6) })).sort((a, b) => b.u - a.u);
  if (paid.length > 1 && paid[0].u > paid.at(-1).u * 1.5) o.push(tr('{0}单价最高，{1} / 百万 token，是最低的 {2} 倍', B(tr(paid[0].tool)), money(paid[0].u), (paid[0].u / paid.at(-1).u).toFixed(1)));
  const local = share((r) => r.kind === '本地模型');
  o.push(local ? tr('{0}占 {1}', B(tr('本地模型')), pct(local)) : tr('{0}还没用上', B(tr('本地模型'))));
  if (ps && t.cache !== null) o.push(t.cache < 0.6 ? tr('{0}{1}，看{2}', B(tr('缓存命中')), pct(t.cache), book('前缀别动诀')) : tr('{0}{1}', B(tr('缓存命中')), pct(t.cache)));
  return o;
}
