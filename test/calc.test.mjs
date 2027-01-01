import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fmt, fmtEn, levelOf, heatOf, cacheRate, parseCcusage, stageCost, agentCost, futureOf, forecast, rankArms, videoTokens, videoOf, workCost, swap } from '../src/js/calc.js';
import { load, schemas } from '../scripts/build.mjs';

const { data, errors } = load();
const L = data.levels.levels;

test('仓库里的内容都合格', () => assert.deepEqual(errors, []));

test('数字单位', () => {
  assert.equal(fmt(950), '950'); assert.equal(fmt(3e7), '3000 万'); assert.equal(fmt(2e8), '2 亿');
  assert.equal(fmt(99999999), '1 亿'); assert.equal(fmt(1.2e15), '1200 万亿');
});

test('等级：门槛、进度和封顶', () => {
  assert.equal(levelOf(0, L).level.name, '火星');
  assert.equal(levelOf(1e8 - 1, L).level.name, '灶火');
  assert.equal(levelOf(1e8, L).level.name, '炉火');
  assert.equal(levelOf(1e8, L).progress, 0);
  assert.equal(levelOf(1e12, L).next, null);
  for (let i = 1; i < L.length; i++) assert.ok(L[i].min > L[i - 1].min);
});

test('火候', () => {
  assert.equal(heatOf(100, 100, data.levels.heat).score, 100);
  assert.equal(heatOf(0, 0, data.levels.heat).grade.name, '夹生');
});

test('导入 ccusage：只取最近 30 天，按模型合并', () => {
  const day = (period, n) => ({ period, modelBreakdowns: [{ modelName: 'a', inputTokens: n, outputTokens: 0, cacheReadTokens: 3 * n, cacheCreationTokens: 0, cost: 1 }] });
  const r = parseCcusage('npm 的提示\n' + JSON.stringify({ daily: [day('2026-11-01', 999), day('2026-12-30', 10), day('2027-01-01', 10)] }));
  assert.equal(r.rows.length, 1); assert.equal(r.rows[0].tokens, 80); assert.equal(r.rows[0].usd, 2);
  assert.equal(r.from, '2026-12-30'); assert.equal(cacheRate(r.rows), 0.75);
  assert.throws(() => parseCcusage('{"x":1}'), /daily/); assert.throws(() => parseCcusage('你好'), /JSON/);
});

test('智能体用量和逐轮相加一致', () => {
  const s = { model: 'claude-opus', parallel: 3, rounds: 7, base: 1000, inc: 200, out: 50 }, t = data.prices.models;
  let input = 0, hit = 0;
  for (let r = 1; r <= 7; r++) { input += 1000 + 200 * (r - 1); if (r > 1) hit += 1000 + 200 * (r - 2); }
  const c = stageCost(s, t);
  assert.equal(c.input, input * 3); assert.equal(c.hit, hit * 3); assert.equal(c.out, 1050);
  assert.ok(agentCost([s], t, true).cost < agentCost([s], t, false).cost);
});

test('「一事一炉诀」里写的数字是对的', () => {
  const read = (rounds) => stageCost({ model: 'claude-opus', parallel: 1, rounds, base: 20000, inc: 3000, out: 0 }, data.prices.models).input;
  assert.equal(read(20), 970000); assert.equal(read(5) * 4, 520000);
});

test('四个场景的结论各不相同', () => {
  const r = data.scenarios.map((s) => futureOf(s.params).ratio);
  assert.ok(r[0] > 2); assert.ok(r[1] > 0.7 && r[1] < 1.1); assert.ok(r[2] < 1); assert.ok(r[3] < 0.7);
});

test('校验会拦住坏内容', () => {
  const f = data.fenjue[0];
  assert.notEqual(schemas.fenjue({ ...f, goal: '乱写' }), true);
  assert.notEqual(schemas.fenjue({ ...f, extra: 1 }), true);
  assert.notEqual(schemas.scenarios({ ...data.scenarios[2], evidence: [{ side: '支持', text: 'x', src: 'javascript:alert(1)' }] }), true);
});

test('表单的选项和校验规则一致', () => {
  const src = readFileSync(new URL('../src/js/views/fenjue.js', import.meta.url), 'utf8');
  for (const g of ['省火', '旺火', '找柴']) assert.ok(src.includes(`'${g}'`));
});

test('2027 外推：过实测点，翻倍正确', () => {
  const f = forecast(data.facts.daily, 6);
  data.facts.daily.forEach((d, i) => assert.ok(Math.abs(f.at(f.pts[i].x) - d.v) < 1e-6));
  assert.ok(Math.abs(f.at(f.last.x + 6) - 2400) < 1e-6);
  assert.ok(Math.abs(f.final - 1200 * 2 ** (13 / 6)) < 1e-6);
  const m = (5 * Math.log(2)) / Math.log(1200 / 500); // 页面上写的「约 4 个月翻一倍」
  assert.equal(Math.round(m), 4);
});

test('全球外推：只有一个起点也能算，折算数对得上', () => {
  const w = data.facts.world, f = forecast([w], 6, w.people);
  assert.equal(f.at(f.last.x), w.v); assert.ok(Math.abs(f.final - w.v * 4) < 1e-6);
  assert.ok(w.low < w.v && w.v < w.high && w.alt.v < w.high);
  assert.deepEqual([9.7, 480, 1300, 3200].map((m) => { const d = m / 30.4; return d < 1 ? +d.toFixed(1) : Math.round(d); }), data.facts.google.map((g) => g.v));
  assert.equal(Math.round(250 / 7), data.facts.now.find((x) => x.name === 'OpenRouter').v);
  assert.equal(Math.round(3200 / 9.7), 330);
});

test('兵器名号', () => {
  const r = rankArms([{ name: 'B', tokens: 30 }, { name: 'A', tokens: 40 }, { name: 'C', tokens: 2 }]);
  assert.deepEqual(r.map((x) => x.title), ['主兵器', '副兵器', '暗器']);
  assert.deepEqual(rankArms([]), []);
});

test('英文数字单位', () => {
  assert.deepEqual([950, 3e3, 3e7, 2e8, 999999999, 1.2e15, 2.17e9].map(fmtEn), ['950', '3K', '30M', '200M', '1B', '1,200T', '2.17B']);
});

test('每句界面文案、每条内容都有英文', async () => {
  const en = (await import('../src/js/lang/en.js')).default, miss = new Set();
  const need = (s) => { if (/[\u4e00-\u9fff]/.test(s) && !(s in en)) miss.add(s); };
  const { globSync } = await import('node:fs');
  for (const f of globSync('src/js/**/*.js').filter((f) => !/data\.js|lang/.test(f))) {
    const src = readFileSync(f, 'utf8');
    for (const m of src.matchAll(/\btr\('((?:[^'\\]|\\.)*)'/g)) need(m[1].replaceAll('\\n', '\n'));
  }
  for (const m of readFileSync('src/index.html', 'utf8').matchAll(/data-tr(?:-label="([^"]+)"|>([^<]+)<)/g)) need(m[1] ?? m[2]);
  // 经变量传给 tr 的词
  const src = ['state', 'views/arsenal', 'views/fenjue', 'views/future', 'views/ledger', 'views/studio', 'views/rates', 'calc'].map((f) => readFileSync(`src/js/${f}.js`, 'utf8').replace(/\/\/.*$/gm, '').replace(/(【[^`]*】)/g, '')).join('\n');
  for (const m of src.matchAll(/'([^'\n`$<]*[\u4e00-\u9fff][^'\n`$<]*)'/g)) if (!/^ ?(万|亿|万亿)$|本地$/.test(m[1].trim())) need(m[1].replaceAll('\\n', '\n'));
  data.tools.forEach((t) => { need(t.name); t.plans.forEach(([n]) => need(n)); }); Object.values(data.prices.models).forEach((m) => { need(m.name); if (m.rule) need(m.rule); }); data.video.models.forEach((m) => m.rule && need(m.rule)); data.adoption.forEach((a) => { need(a.name); need(a.note); need(a.tail); });
  assert.deepEqual([...miss], []);
  for (const [k, l] of [['levels', L], ['grades', data.levels.heat.grades], ['facts', [...data.facts.daily, ...data.facts.now, ...data.facts.google]], ['fenjue', data.fenjue], ['agents', data.agents], ['scenarios', data.scenarios], ['video', data.video.facts.filter((f) => /[一-龥]/.test(f.text))]])
    l.filter((x) => x.author === undefined || x.author === 'Token Passion').forEach((x) => assert.ok(x.en, `${k} ${x.id ?? x.name ?? x.when} 缺英文`));
});

test('调研数据自洽', () => {
  const names = new Set(data.tools.map((t) => t.name));
  for (const a of data.adoption) { assert.match(a.src, /^https:/); a.rows.forEach(([, v], i) => i && assert.ok(v <= a.rows[i - 1][1], a.id + ' 要从大到小')); }
  for (const n of ['Claude Code', 'Codex', 'Antigravity', 'Grok Build']) assert.ok(names.has(n));
  for (const s of data.scenarios) assert.ok(s.evidence.length >= 2 && ['支持', '反对'].every((k) => s.evidence.some((e) => e.side === k)), s.id + ' 正反都要有');
  const { week, month } = data.facts.median;
  assert.ok(Math.abs((week * 52) / 12 / month - 1) < 0.02);
  assert.equal(levelOf(month, L).level.name, '炉火'); // 等级文案写着「中位数在这一级」
  for (const m of Object.values(data.prices.models)) assert.ok(m.hit <= m.miss && m.miss <= m.out, m.name);
});

test('视频 token：公式和页面上的数字一致', () => {
  assert.equal(videoTokens(1920, 1080, 24, 5), 243000); assert.equal(videoTokens(1280, 720, 24, 5), 108000);
  const dim = { w: 1280, h: 720, fps: 24 }, at = (m, sec, size = '720p') => videoOf(m, size, dim, sec); // 样例价格，不用实时数据
  const d = at({ by: 'token', price: { '720p': 7 } }, 60 * 90 * 3);
  assert.equal(Math.round(d.tokens / 1e7), 35); assert.ok(d.cost / 60 > 15 && d.cost / 60 < 80); // 公开估算每集 15 到 80 美元
  const g = { by: 'token', perSec: { '720p': 5792 }, price: { '720p': 12 } };
  assert.ok(Math.abs(at(g, 10).cost - 0.7) < 0.01); assert.equal(at(g, 10, '480p'), null); // 官网写 10 秒约 0.70 美元
  const w = at({ by: 'sec', price: { '720p': 0.1 } }, 10); assert.ok(Math.abs(w.cost - 1) < 1e-9 && w.real === false);
  for (const m of data.video.models) { assert.match(m.src, /^https:/); assert.ok(m.by === 'token' || m.by === 'sec'); }
  assert.ok(Math.abs(videoTokens(1280, 720, 24, 60) / 1.3e6 - 1) < 0.01); // 账本里「720p 每分钟约 130 万」
  const q = videoTokens(1920, 1080, 24, 1) / videoTokens(854, 480, 24, 1); assert.ok(q > 4.9 && q < 5.2); // 焚诀里「五分之一」
  assert.ok(Math.abs((243000 / 1e6) * 7.7 - 1.87) < 0.01);
  for (const k of ['code', 'office', 'video']) assert.ok(data.adoption.some((a) => a.group === k) && data.tools.some((t) => t.kind === k));
});

test('度量衡：换算可逆，成本和手算一致', () => {
  // 用固定的样例价格：真实价格会自动更新，不能写进测试
  const o = { miss: 4, hit: 0.2, write: 5, out: 20, tok: { zh: 1.4 } }, d = { miss: 0.3, hit: 0.006, write: 0.3, out: 1.2, off: 0.5, tok: { zh: 0.86 } };
  assert.ok(Math.abs(workCost(o, 1e6, { hit: 0.5, out: 0.1 }) - (0.45 * 0.2 + 0.45 * 5 + 0.1 * 20)) < 1e-9);
  assert.ok(Math.abs(workCost(o, 1e6, { hit: 0, out: 0.7 }) - (0.3 * 4 + 0.7 * 20)) < 1e-9);
  assert.equal(workCost(d, 1e6, { hit: 0, out: 0 }, true), 0.15); assert.equal(workCost(o, 1e6, { hit: 0, out: 0 }, true), 4);
  const x = swap(o, d, 1e6, 'zh'); assert.ok(x.known && Math.abs(swap(d, o, x.tokens, 'zh').tokens - 1e6) < 1e-6);
  assert.deepEqual(swap(o, {}, 5, 'zh'), { tokens: 5, known: false });
  for (const m of Object.values(data.prices.models)) assert.match(data.prices.makers[m.maker].src, /^https:/);
});

test('价格和版本变了，测试也不该失败', () => {
  // 防止有人把实时价格写死进测试，那样自动更新会被卡住
  const src = readFileSync(new URL(import.meta.url), 'utf8'), uses = [...src.matchAll(/data\.(prices|video)\.models\[['"]/g)];
  assert.equal(uses.length, 0);
});
