import data from '../data.js';
import { esc, $, $$, ignite } from '../ui.js';
import { tr, loc, isZh, trillion } from '../i18n.js';
import { flame } from '../fx/flame.js';
import { piles, mini } from '../fx/glyphs.js';
import { css, isDark, loop } from '../fx/motion.js';

const opened = performance.now();
const link = (i) => `<a href="${esc(i.src)}" target="_blank" rel="noopener">${esc(i.srcName)}</a>`;

export default function (root) {
  const F = data.facts, world = F.world;
  // 三组堆：全球现状、中国走势、Google 走势
  const sets = {
    world: { tab: tr('全球'), title: tr('全世界一天烧掉约 {0} token', trillion(world.v)), items: F.now.map(loc), cols: 30,
      note: tr('全球没有官方统计，此为第三方估算，范围 {0} 到 {1}。另一家 {2} 估为 {3}。Google、OpenRouter 由公布的月、周用量折算。各项口径和日期不同，不能相加减。', trillion(world.low), trillion(world.high), link(world.alt), trillion(world.alt.v)) },
    china: { tab: tr('中国'), title: tr('八个月，从 140 万亿烧到 1200 万亿'), items: F.daily.map(loc), cols: 20, note: tr('国家数据局口径。') },
    google: { tab: 'Google', title: tr('Google 两年涨了 330 倍'), items: F.google.map(loc), cols: 20, note: tr('由公布的月用量折算。') },
  };
  const doors = [
    ['ledger', tr('token 去哪了'), tr('钱和 token 的流向')],
    ['level', tr('等级'), tr('从火星到恒星，七级')],
    ['fenjue', tr('焚诀'), tr('{0} 条，复制就能用', data.fenjue.length)],
    ['arsenal', tr('兵器谱'), tr('全世界在用什么')],
    ['studio', tr('造梦'), tr('一部短剧烧多少 token')],
    ['rates', tr('度量衡'), tr('各家 token 互相换算')],
    ['future', tr('2027 预测'), tr('年底一天烧多少')],
  ];
  root.innerHTML = `
  <section class="hero"><canvas id="fire" aria-hidden="true"></canvas>
    <div><h1>${ignite([tr('2027'), tr('会是 token'), tr('爆发元年吗？')])}</h1></div>
    <div class="burn"><p>${tr('你打开页面后，全世界烧了')}</p><b id="count"></b><p>${tr('token')}</p>
      <div class="acts"><a class="btn" href="#ledger">${tr('我的 token 去哪了')}</a><a class="btn ghost" href="#future">${tr('看 2027 预测')}</a></div></div></section>
  <section class="band pile"><div class="seg" role="group" aria-label="${tr('看哪里')}">${Object.entries(sets).map(([k, x]) => `<button type="button" data-p="${k}">${x.tab}</button>`).join('')}</div>
    <h2 id="p-title"></h2><p class="lead">${tr('一个字 = 每天 1 万亿 token')}</p>
    <canvas id="pile" role="img"></canvas><div class="five" id="five"></div><p class="note" id="p-note"></p></section>
  <nav class="doors" aria-label="${tr('功能')}">${doors.map(([k, n, t]) => `<a href="#${k}"><h2>${n}</h2><p>${t}</p><canvas data-m="${k}" aria-hidden="true"></canvas></a>`).join('')}</nav>
  <section class="band"><h2 class="up">${tr('2027，五个问题')}</h2>
    <div class="says">${data.scenarios.map(loc).map((s) => `<a href="#future" data-s="${esc(s.id)}"><h3>${esc(s.title)}</h3><p>${esc(s.claim)}</p></a>`).join('')}</div></section>
  <section class="band blue"><canvas id="rain" aria-hidden="true"></canvas><h2 class="up">${tr('一起来写')}</h2>
    <div class="acts"><a class="btn" data-gh href="#home">GitHub</a></div></section>`;
  $$('[data-s]', root).forEach((a) => a.addEventListener('click', () => { try { sessionStorage.setItem('tp.scene', a.dataset.s); } catch { /* 忽略 */ } }));
  const burn = $('.burn', root), t0 = opened, count = $('#count', root), perSec = (world.v * 1e12) / 86400;
  let heap = null;
  const pick = (k) => {
    const x = sets[k], cv = $('#pile', root), src = new Map(x.items.map((i) => [i.src, i]));
    $$('[data-p]', root).forEach((b) => b.setAttribute('aria-pressed', b.dataset.p === k));
    $('#p-title', root).textContent = x.title;
    $('#five', root).style.gridTemplateColumns = `repeat(${x.items.length}, minmax(0, 1fr))`;
    $('#five', root).innerHTML = x.items.map((i) => `<div><b>${i.approx ? '~' : ''}${i.v.toLocaleString('en-US')}${i.over ? '+' : ''}</b>${k === 'world' ? `<strong>${esc(i.name)}</strong>` : ''}<span>${esc(i.when)}</span></div>`).join('');
    $('#p-note', root).innerHTML = `${tr('单位：万亿 token / 天。来源：{0}。', [...src.values()].map(link).join(tr('、')))}${x.note}`;
    cv.setAttribute('aria-label', x.items.map((i) => tr('{0} {1}：每天 {2} token', i.name, i.when, trillion(i.v))).join(tr('；')));
    heap?.stop(); heap = piles(cv, x.items.map((i) => i.v), x.cols);
  };
  $$('[data-p]', root).forEach((b) => { b.onclick = () => pick(b.dataset.p); });
  pick('world');
  return [
    flame($('#fire', root), { colors: () => ['--f0', '--f1', '--f2', '--f3'].map((v) => css(v)), dark: isDark, cell: innerWidth < 800 ? 11 : 15,
      place: (w, h) => (w < 800 ? { x: w * 0.5, y: 4, w: Math.min(w * 0.6, 300), h: Math.max(190, h - burn.offsetTop - burn.offsetHeight + 24) } : { x: w * 0.71, y: 4, w: Math.min(w * 0.29, h * 0.52), h: h * 0.96 }) }),
    loop(count, () => { const n = ((performance.now() - t0) / 1000) * perSec; count.textContent = isZh() ? Math.floor(n / 1e8).toLocaleString('en-US') + ' 亿' : (n / 1e9).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + 'B'; }),
    { stop: () => heap?.stop() },
    ...$$('[data-m]', root).map((c) => mini(c, c.dataset.m, { n: { fenjue: 180, level: 210 }[c.dataset.m] ?? 260, size: 12 })),
    mini($('#rain', root), 'rain', { n: 240, size: 22, mono: '#ffffff' }),
  ];
}
