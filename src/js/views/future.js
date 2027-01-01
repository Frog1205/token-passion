import data from '../data.js';
import { esc, $, $$, store, ignite } from '../ui.js';
import { futureOf, forecast } from '../calc.js';
import { tr, loc, fmt, money, money0, trillion } from '../i18n.js';
import { area, beam } from '../fx/glyphs.js';
import { roll } from '../fx/motion.js';

const dials = [
  ['budget', '每月预算', 0, 1000, 10, (v) => money0(v)], ['price', '综合单价', 0.05, 10, 0.05, (v) => tr('{0} / 百万', money(v))],
  ['cut', '降价幅度', 0, 95, 5, (v) => v + '%'], ['local', '本地占比', 0, 95, 5, (v) => v + '%'],
  ['tasks', '每天几件活', 1, 50, 1, (v) => tr('{0} 件', v)], ['per', '每件活用量', 0.1, 50, 0.1, (v) => fmt(v * 1e6)],
];

export default function (root) {
  let pick = null;
  try { pick = sessionStorage.getItem('tp.scene'); sessionStorage.removeItem('tp.scene'); } catch { /* 忽略 */ }
  const S = data.scenarios.map(loc), find = (id) => S.find((x) => x.id === id);
  let st = store.get('future.v2', null);
  if (pick && find(pick)) st = { id: pick, p: { ...find(pick).params } };
  if (!st || !find(st.id)) st = { id: S[0].id, p: { ...S[0].params } };
  const votes = S.map((s) => data.members.filter((m) => m.bet === s.id).length), total = votes.reduce((a, b) => a + b, 0);
  root.innerHTML = `
  <section class="band fc"><h1>${ignite(tr('2027 预测'))}</h1><p class="lead">${tr('到年底，一天烧多少 token')}</p>
    <div class="seg" role="group" aria-label="${tr('看哪里')}" style="margin-top:22px"><button type="button" data-w="world">${tr('全球')}</button><button type="button" data-w="china">${tr('中国')}</button></div>
    <div class="sum"><div><b id="fin"></b><span>${tr('token / 天，2027 年 12 月')}</span></div><div><b id="per"></b><span id="per-n"></span></div><div><b id="tim"></b><span id="tim-n"></span></div></div>
    <canvas id="area" role="img"></canvas>
    <div class="double"><label for="dbl">${tr('每几个月翻一倍')}<output id="o-dbl"></output><input type="range" id="dbl" min="3" max="24" step="1"></label></div>
    <p class="note" id="fc-n"></p></section>
  <section class="band hot"><h2 class="up">${tr('钱先不够，还是活先不够？')}</h2>
    <div class="seg" style="margin-top:26px" role="group" aria-label="${tr('选择场景')}">${S.map((s) => `<button type="button" data-s="${esc(s.id)}">${esc(s.title)}</button>`).join('')}</div>
    <div class="duel"><div id="duel"><div class="lay a"><span>${tr('每月买得起')}</span><em></em>${beam(0.5, 41, 'solid')}</div><div class="lay b"><span>${tr('每月用得完')}</span><em></em>${beam(0.5, 42, 'solid')}</div></div><div id="verdict" aria-live="polite"></div></div></section>
  <section class="band cols"><div><h2>${tr('你的 2027')}</h2><div class="form dials">${dials.map(([k, n, a, b, step]) => `<label for="d-${k}">${tr(n)}<output id="o-${k}"></output><input type="range" id="d-${k}" data-k="${k}" min="${a}" max="${b}" step="${step}"></label>`).join('')}</div>
      <p class="note">${tr('数值为假设，未计本地显卡和电费。')}</p></div>
    <div id="talk"></div></section>
  <section class="band tint"><h2 class="up">${tr('你押哪一个')}</h2>${total ? `<div class="parts">${S.map((x, i) => `<div class="row"><span>${esc(x.title)}</span>${beam(votes[i] / Math.max(...votes), i + 30)}<em>${tr('{0} 人', votes[i])}</em></div>`).join('')}</div>` : `<p class="lead">${tr('还没有人下注')}</p>`}
    <div class="acts"><a class="btn" href="#level">${tr('去下注')}</a></div></section>`;

  function out() {
    const r = futureOf(st.p), m = Math.max(r.afford, r.need, 1);
    $$('[data-s]', root).forEach((b) => b.setAttribute('aria-pressed', b.dataset.s === st.id));
    dials.forEach(([k, , , , , f]) => { $('#o-' + k, root).textContent = f(st.p[k]); $('#d-' + k, root).value = st.p[k]; });
    const w = [r.afford, r.need].map((v) => `${Math.max(1.5, (v / m) * 100)}%`);
    $$('#duel .beam>div', root).forEach((e, i) => { e.style.width = w[i]; });
    $$('#duel em', root).forEach((e, i) => roll(e, [r.afford, r.need][i], fmt, 600));
    const x = r.ratio, big = !isFinite(x) ? [tr('没有预算'), ''] : x > 1.1 ? [tr('钱先不够'), tr('需要 {0} 倍预算', x.toFixed(1))] : x > 0.7 ? [tr('刚刚好'), tr('用掉额度的 {0}%', Math.round(x * 100))] : [tr('活先不够'), tr('只用掉额度的 {0}%', Math.round(x * 100))];
    $('#verdict', root).innerHTML = `<b>${big[0]}</b><p>${big[1]}</p>`;
    store.set('future.v2', st);
  }
  function talk() {
    const s = find(st.id);
    $('#talk', root).innerHTML = `<h2>${esc(s.title)}</h2><p class="lead" style="margin-top:0">${esc(s.claim)}</p>${s.evidence.length ? `<ul class="ev">${s.evidence.map((e) => `<li><b>${esc(tr(e.side))}</b><p>${esc(e.text)} <a href="${esc(e.src)}" target="_blank" rel="noopener">${tr('出处')}</a></p></li>`).join('')}</ul>` : ''}`;
  }
  $$('[data-s]', root).forEach((b) => { b.onclick = () => { st = { id: b.dataset.s, p: { ...find(b.dataset.s).params } }; out(); talk(); }; });
  $('.dials', root).oninput = (e) => { st.p[e.target.dataset.k] = +e.target.value; out(); };
  out(); talk();

  const F = data.facts, W = F.world;
  let dbl = store.get('doubling', 6), where = store.get('where', 'world'), fc;
  const cv = $('#area', root), dial = $('#dbl', root);
  dial.value = dbl;
  const cast = () => {
    const world = where !== 'china', people = world ? W.people : F.china.people, label = world ? tr('2026 年 12 月') : tr('2026 年 11 月');
    const f = forecast(world ? [W] : F.daily, dbl, people);
    fc = { ...f, show: trillion, label, ...(world
      ? { start: f.last.x, band: [W.low / W.v, W.high / W.v], ticks: [['2026.12', f.last.x], ['2027.6', f.last.x + 6], ['2027.12', f.end]] }
      : { start: 0, band: null, ticks: [['2024', 0], ['2025', 12], ['2026', 24], ['2027', 36]] }) };
    $$('[data-w]', root).forEach((b) => b.setAttribute('aria-pressed', b.dataset.w === (world ? 'world' : 'china')));
    $('#o-dbl', root).textContent = tr('{0} 个月', dbl);
    $('#per-n', root).textContent = tr('人均每天（按 {0}人）', fmt(people)); $('#tim-n', root).textContent = tr('相比 {0}', label);
    $('#fc-n', root).innerHTML = world
      ? tr('起点为第三方估算（{0}），虚线为它的误差范围，到年底是 {1} 到 {2}。', `<a href="${esc(W.src)}" target="_blank" rel="noopener">${esc(W.srcName)}</a>`, trillion(f.final * fc.band[0]), trillion(f.final * fc.band[1]))
      : tr('蓝色为实际，红色为推算。2026 年 6 月到 11 月，约 4 个月翻一倍。');
    roll($('#fin', root), f.final, trillion, 700); roll($('#per', root), f.perHead, fmt, 700); roll($('#tim', root), f.times, (v) => tr('{0} 倍', v.toFixed(1)), 700);
    cv.setAttribute('aria-label', tr('{0}日均 token：{1} {2}，若每 {3} 个月翻一倍，2027 年 12 月约 {4}', world ? tr('全球') : tr('中国'), label, trillion(f.last.v), dbl, trillion(f.final)));
  };
  cast();
  const pic = area(cv, () => fc);
  dial.oninput = () => { dbl = +dial.value; store.set('doubling', dbl); cast(); pic.kick(); };
  $$('[data-w]', root).forEach((b) => { b.onclick = () => { where = b.dataset.w; store.set('where', where); cast(); pic.kick(); }; });
  return [pic];
}
