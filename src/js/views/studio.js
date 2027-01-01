// 片场：短剧和视频要烧多少 token。算法在 calc.js 的 videoOf，数据在 data/video.json。
import data from '../data.js';
import { esc, $, $$, store, ignite, toast } from '../ui.js';
import { ledger, levels } from '../state.js';
import { videoOf, levelOf } from '../calc.js';
import { tr, loc, fmt, money, isZh } from '../i18n.js';
import { reel, beam } from '../fx/glyphs.js';
import { roll } from '../fx/motion.js';

const dials = [
  ['episodes', '集数', 1, 120, 1, (v) => tr('{0} 集', v)], ['seconds', '每集时长', 5, 600, 5, (v) => (v < 60 ? tr('{0} 秒', v) : tr('{0} 分钟', +(v / 60).toFixed(1)))],
  ['takes', '每条平均生成几次', 1, 10, 0.5, (v) => tr('{0} 次', v)],
];
const presets = [['一部短剧', { episodes: 60, seconds: 90, takes: 3 }], ['一条短片', { episodes: 1, seconds: 180, takes: 4 }], ['一条广告', { episodes: 1, seconds: 30, takes: 6 }], ['日更一个月', { episodes: 30, seconds: 30, takes: 2 }]];

export default function (root) {
  const V = data.video, base = { ...presets[0][1], model: V.models[0].id, size: '720p' }, med = data.facts.median;
  const s = { ...base, ...store.get('studio.v3', {}) };
  const tools = data.tools.filter((x) => x.kind === 'video');
  root.innerHTML = `
  <section class="band head"><h1>${ignite(tr('片场'))}</h1><p class="lead">${tr('一部短剧烧多少 token')}</p></section>
  <canvas id="reel" aria-hidden="true"></canvas>
  <section class="band" style="padding-top:36px"><div class="seg" role="group" aria-label="${tr('拍什么')}">${presets.map(([n], i) => `<button type="button" data-pre="${i}">${tr(n)}</button>`).join('')}</div>
    <div class="sum" id="out">${['token', '生成成本', '每集成本', '等级', '相当于编码用户'].map((n) => `<div><b></b><span>${tr(n)}</span></div>`).join('')}</div>
    <div class="cols" style="margin-top:48px"><div class="form dials"><label>${tr('模型')}<select id="v-model">${V.models.map((m) => `<option value="${m.id}">${esc(m.name)}</option>`).join('')}</select></label>${dials.map(([k, n, a, b, st]) => `<label for="v-${k}">${tr(n)}<output id="vo-${k}"></output><input type="range" id="v-${k}" data-k="${k}" min="${a}" max="${b}" step="${st}"></label>`).join('')}
      <div><p class="note" style="margin:0 0 8px">${tr('清晰度')}</p><div class="seg" role="group" aria-label="${tr('清晰度')}">${V.sizes.map(([n]) => `<button type="button" data-size="${n}">${n}</button>`).join('')}</div></div></div>
      <div><p id="v-rule"></p><p class="note">${tr('{0} 帧，无参考视频，不含剧本、配音和人工。价格从各家官网核对。', V.fps)}</p>
        <div class="acts"><button class="btn" type="button" id="v-add">${tr('加入账本')}</button></div></div></div></section>
  <section class="band tint"><h2 class="up">${tr('同一部片，各家要多少钱')}</h2><div id="v-rank" style="margin-top:26px"></div><p class="note" id="v-rank-n"></p></section>
  <section class="band"><h2 class="up">${tr('token 不多，钱不少')}</h2><div class="facts">${V.facts.map(loc).map((f) => `<div><b>${esc(f.big)}</b><p>${esc(f.text)} <a href="${esc(f.src)}" target="_blank" rel="noopener">${tr('出处')}</a></p></div>`).join('')}</div></section>
  <section class="band tint"><h2 class="up">${tr('去哪拍')}</h2><ul class="places">${tools.map((x) => `<li><b>${esc(tr(x.name))}</b><span>${x.plans.length ? x.plans.map(([n, v]) => `${esc(tr(n))} ${money(v)}`).join(tr('、')) : tr('价格见官网')}</span></li>`).join('')}</ul><p class="note" style="margin-top:20px">${tr('月付价，查于 2026 年 12 月，以官网为准。')}</p></section>`;

  let R;
  const out = () => {
    const m = V.models.find((x) => x.id === s.model) ?? V.models[0];
    s.model = m.id;
    if (m.price[s.size] === undefined) s.size = Object.keys(m.price)[0]; // 这家没有这个清晰度
    const [, w, h] = V.sizes.find(([n]) => n === s.size), dim = { w, h, fps: V.fps }, sec = s.episodes * s.seconds * s.takes;
    const one = videoOf(m, s.size, dim, sec);
    R = { total: one.tokens, cost: one.cost, perEpisode: one.cost / s.episodes };
    $('#v-model', root).value = m.id;
    $$('[data-size]', root).forEach((b) => { b.disabled = m.price[b.dataset.size] === undefined; });
    const p = m.price[s.size], link = `<a href="${esc(m.src)}" target="_blank" rel="noopener">${esc(m.maker)}</a>`;
    $('#v-rule', root).innerHTML = (m.by === 'sec' ? tr('{0} 按秒收费，{1} 每秒 {2}。token 数为折算。', link, s.size, money(p)) : m.perSec ? tr('{0} 按 token 收费，{1} 每秒 {2} token，每百万 {3}。', link, s.size, fmt(m.perSec[s.size]), money(p)) : tr('{0} 按 token 收费：宽 × 高 × 帧率 × 秒 ÷ 1024，每百万 {1}。', link, money(p))) + (m.rule ? ` ${tr(m.rule)}${isZh() ? '。' : '.'}` : '');
    const list = V.models.map((x) => ({ x, y: videoOf(x, s.size, dim, sec) })).filter((z) => z.y).sort((i, j) => j.y.cost - i.y.cost);
    $('#v-rank', root).innerHTML = list.map(({ x, y }, i) => `<div class="row big ${x.id === m.id ? 'on' : ''}"><span>${esc(x.name)}</span>${beam(y.cost / list[0].y.cost, i + 110)}<em>${money(y.cost)}<small>${y.real ? `${fmt(y.tokens)} token` : tr('按秒收费')}</small></em></div>`).join('');
    $('#v-rank-n', root).textContent = tr('按 {0} 比较。Runway 等按积分收费的没有列入。', s.size);
    dials.forEach(([k, , , , , f]) => { $('#vo-' + k, root).textContent = f(s[k]); $('#v-' + k, root).value = s[k]; });
    $$('[data-size]', root).forEach((b) => b.setAttribute('aria-pressed', b.dataset.size === s.size));
    $$('[data-model]', root).forEach((b) => b.setAttribute('aria-pressed', b.dataset.model === s.model));
    $$('[data-pre]', root).forEach((b) => b.setAttribute('aria-pressed', Object.entries(presets[b.dataset.pre][1]).every(([k, v]) => s[k] === v)));
    const b = $$('#out b', root);
    roll(b[0], R.total, fmt, 600); roll(b[1], R.cost, money, 600); roll(b[2], R.perEpisode, money, 600); b[3].textContent = levelOf(R.total, levels).level.name;
    roll(b[4], R.total / med.month, (v) => tr('{0} 个月', v >= 10 ? Math.round(v) : +v.toFixed(v < 1 ? 2 : 1)), 600);
    store.set('studio.v3', s);
  };
  $('.dials', root).oninput = (e) => { const k = e.target.dataset.k; if (k) { s[k] = +e.target.value; out(); film.kick(); } };
  $$('[data-size]', root).forEach((b) => { b.onclick = () => { s.size = b.dataset.size; out(); film.kick(); }; });
  $$('[data-pre]', root).forEach((b) => { b.onclick = () => { Object.assign(s, presets[b.dataset.pre][1]); out(); film.kick(); }; });
  $('#v-model', root).onchange = (e) => { s.model = e.target.value; out(); film.kick(); };
  $('#v-add', root).onclick = () => {
    ledger.save([...(ledger.isSample ? [] : ledger.rows), { tool: V.models.find((x) => x.id === s.model).name, purpose: '短剧和短片', kind: 'API', usd: +R.cost.toFixed(2), tokens: Math.round(R.total) }]);
    toast(tr('已加入账本'), tr('去看看'), () => { location.hash = 'ledger'; });
  };
  const film = reel($('#reel', root), () => ({ takes: s.takes, grid: { '480p': 8, '720p': 12, '1080p': 16 }[s.size] ?? 12 }));
  out();
  return [film];
}
