// 片场：短剧和视频要烧多少 token。算法在 calc.js 的 dramaOf，数据在 data/video.json。
import data from '../data.js';
import { esc, $, $$, store, ignite, toast } from '../ui.js';
import { ledger, levels } from '../state.js';
import { dramaOf, levelOf } from '../calc.js';
import { tr, loc, fmt, money } from '../i18n.js';
import { reel } from '../fx/glyphs.js';
import { roll } from '../fx/motion.js';

const dials = [
  ['episodes', '集数', 1, 120, 1, (v) => tr('{0} 集', v)], ['seconds', '每集时长', 5, 600, 5, (v) => (v < 60 ? tr('{0} 秒', v) : tr('{0} 分钟', +(v / 60).toFixed(1)))],
  ['takes', '每条平均生成几次', 1, 10, 0.5, (v) => tr('{0} 次', v)], ['price', '单价', 0.5, 15, 0.1, (v) => tr('{0} / 百万', money(v))],
];
const presets = [['一部短剧', { episodes: 60, seconds: 90, takes: 3 }], ['一条短片', { episodes: 1, seconds: 180, takes: 4 }], ['一条广告', { episodes: 1, seconds: 30, takes: 6 }], ['日更一个月', { episodes: 30, seconds: 30, takes: 2 }]];

export default function (root) {
  const V = data.video, base = { ...presets[0][1], price: V.models[0][1], model: V.models[0][0], size: '720p' }, med = data.facts.median;
  const s = { ...base, ...store.get('studio.v2', {}) };
  const tools = data.tools.filter((x) => x.kind === 'video');
  root.innerHTML = `
  <section class="band head"><h1>${ignite(tr('片场'))}</h1><p class="lead">${tr('一部短剧烧多少 token')}</p></section>
  <canvas id="reel" aria-hidden="true"></canvas>
  <section class="band" style="padding-top:36px"><div class="seg" role="group" aria-label="${tr('拍什么')}">${presets.map(([n], i) => `<button type="button" data-pre="${i}">${tr(n)}</button>`).join('')}</div>
    <div class="sum" id="out">${['token', '生成成本', '每集成本', '等级', '相当于编码用户'].map((n) => `<div><b></b><span>${tr(n)}</span></div>`).join('')}</div>
    <div class="cols" style="margin-top:48px"><div class="form dials">${dials.map(([k, n, a, b, st]) => `<label for="v-${k}">${tr(n)}<output id="vo-${k}"></output><input type="range" id="v-${k}" data-k="${k}" min="${a}" max="${b}" step="${st}"></label>`).join('')}
      <div><p class="note" style="margin:0 0 8px">${tr('模型')}</p><div class="seg" role="group" aria-label="${tr('模型')}">${V.models.map(([n]) => `<button type="button" data-model="${n}">${n}</button>`).join('')}</div></div>
      <div><p class="note" style="margin:0 0 8px">${tr('清晰度')}</p><div class="seg" role="group" aria-label="${tr('清晰度')}">${V.sizes.map(([n]) => `<button type="button" data-size="${n}">${n}</button>`).join('')}</div></div></div>
      <div><p>${tr('token = 宽 × 高 × 帧率 × 秒 ÷ 1024 × 生成次数')}</p><p class="note">${tr('价格来自 {0} 官网，{1} 帧，无参考视频。其他平台按同一算法折算，实付以平台为准。不含剧本、配音和人工。', `<a href="${esc(V.priceSrc)}" target="_blank" rel="noopener">${esc(V.priceName)}</a>`, V.fps)}</p>
        <div class="acts"><button class="btn" type="button" id="v-add">${tr('加入账本')}</button></div></div></div></section>
  <section class="band tint"><h2 class="up">${tr('token 不多，钱不少')}</h2><div class="facts">${V.facts.map(loc).map((f) => `<div><b>${esc(f.big)}</b><p>${esc(f.text)} <a href="${esc(f.src)}" target="_blank" rel="noopener">${tr('出处')}</a></p></div>`).join('')}</div></section>
  <section class="band"><h2 class="up">${tr('去哪拍')}</h2><ul class="places">${tools.map((x) => `<li><b>${esc(tr(x.name))}</b><span>${x.plans.length ? x.plans.map(([n, v]) => `${esc(tr(n))} ${money(v)}`).join(tr('、')) : tr('价格见官网')}</span></li>`).join('')}</ul><p class="note" style="margin-top:20px">${tr('月付价，查于 2026 年 12 月，以官网为准。')}</p></section>`;

  let R;
  const out = () => {
    const [, w, h] = V.sizes.find(([n]) => n === s.size) ?? V.sizes[1];
    R = dramaOf({ ...s, w, h, fps: V.fps });
    dials.forEach(([k, , , , , f]) => { $('#vo-' + k, root).textContent = f(s[k]); $('#v-' + k, root).value = s[k]; });
    $$('[data-size]', root).forEach((b) => b.setAttribute('aria-pressed', b.dataset.size === s.size));
    $$('[data-model]', root).forEach((b) => b.setAttribute('aria-pressed', b.dataset.model === s.model));
    $$('[data-pre]', root).forEach((b) => b.setAttribute('aria-pressed', Object.entries(presets[b.dataset.pre][1]).every(([k, v]) => s[k] === v)));
    const b = $$('#out b', root);
    roll(b[0], R.total, fmt, 600); roll(b[1], R.cost, money, 600); roll(b[2], R.perEpisode, money, 600); b[3].textContent = levelOf(R.total, levels).level.name;
    roll(b[4], R.total / med.month, (v) => tr('{0} 个月', v >= 10 ? Math.round(v) : +v.toFixed(v < 1 ? 2 : 1)), 600);
    store.set('studio.v2', s);
  };
  $('.dials', root).oninput = (e) => { const k = e.target.dataset.k; if (k) { s[k] = +e.target.value; out(); film.kick(); } };
  $$('[data-size]', root).forEach((b) => { b.onclick = () => { s.size = b.dataset.size; tag(); out(); film.kick(); }; });
  $$('[data-pre]', root).forEach((b) => { b.onclick = () => { Object.assign(s, presets[b.dataset.pre][1]); out(); film.kick(); }; });
  const tag = () => { const m = V.models.find(([n]) => n === s.model) ?? V.models[0]; s.price = m[s.size === '1080p' ? 2 : 1]; }; // 官方价按清晰度分档
  $$('[data-model]', root).forEach((b) => { b.onclick = () => { s.model = b.dataset.model; tag(); out(); }; });
  $('#v-add', root).onclick = () => {
    ledger.save([...(ledger.isSample ? [] : ledger.rows), { tool: 'LibTV', purpose: '短剧和短片', kind: 'API', usd: +R.cost.toFixed(2), tokens: Math.round(R.total) }]);
    toast(tr('已加入账本'), tr('去看看'), () => { location.hash = 'ledger'; });
  };
  const film = reel($('#reel', root), () => ({ takes: s.takes, grid: { '480p': 8, '720p': 12, '1080p': 16 }[s.size] ?? 12 }));
  out();
  return [film];
}
