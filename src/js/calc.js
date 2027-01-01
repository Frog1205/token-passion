// 纯计算，不碰页面。改公式请同时改 test/calc.test.mjs。

export function fmt(n) {
  n = +n || 0;
  const f = (v) => (v >= 100 ? Math.round(v) : +v.toFixed(v >= 10 ? 1 : 2)).toString();
  // 阈值略低于整数单位，避免四舍五入后出现「10000万」
  if (n >= 9999.5e8) return f(n / 1e12) + ' 万亿';
  if (n >= 9999.5e4) return f(n / 1e8) + ' 亿';
  if (n >= 1e4) return f(n / 1e4) + ' 万';
  return Math.round(n).toString();
}
export function fmtEn(n) {
  n = +n || 0;
  const f = (v) => (v >= 100 ? Math.round(v).toLocaleString('en-US') : (+v.toFixed(v >= 10 ? 1 : 2)).toString());
  for (const [k, u] of [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']]) if (n >= k * 0.9995) return f(n / k) + u;
  return Math.round(n).toString();
}
export const yuan = (n) => '¥' + (n >= 100 ? Math.round(n).toLocaleString('en-US') : +(+n || 0).toFixed(n < 1 ? 3 : 2));
export const pct = (x) => (x > 0 && x < 0.01 ? '<1%' : Math.round(x * 100) + '%');

export function levelOf(tokens, levels) {
  let i = 0;
  levels.forEach((l, k) => { if (tokens >= l.min) i = k; });
  const cur = levels[i], next = levels[i + 1] || null;
  const lo = Math.max(cur.min, 1e5);
  const raw = next ? Math.log(Math.max(tokens, lo) / lo) / Math.log(next.min / lo) : 1;
  return { index: i, level: cur, next, gap: next ? next.min - tokens : 0, progress: Math.min(1, Math.max(0, raw)) };
}

export function heatOf(cache, used, heat) {
  const score = Math.round(cache * heat.cacheWeight + used * heat.usedWeight);
  return { score, grade: heat.grades.filter((g) => score >= g.min).at(-1) };
}

export function sumBy(rows, key, val) {
  const m = new Map();
  for (const r of rows) m.set(r[key], (m.get(r[key]) || 0) + (+r[val] || 0));
  return [...m].map(([name, v]) => ({ name, v })).sort((a, b) => b.v - a.v);
}

// 缓存命中率 = 缓存读取 ÷ 全部输入。没有明细时返回 null。
export function cacheRate(rows) {
  let read = 0, all = 0;
  for (const r of rows) if (r.parts) { read += r.parts.read; all += r.parts.read + r.parts.write + r.parts.input; }
  return all ? read / all : null;
}

// 读 `npx ccusage daily --json`（取最近 30 天）或 `monthly --json`（取最近一个月）
export function parseCcusage(text) {
  let j;
  try { j = JSON.parse(text.slice(text.indexOf('{'))); } catch { throw new Error('这不是完整的 JSON，请从第一个 { 复制到最后一个 }。'); }
  const kind = ['daily', 'monthly'].find((k) => Array.isArray(j?.[k]));
  if (!kind) throw new Error('没找到 daily 或 monthly 数据，请用 npx ccusage daily --json 导出。');
  const when = (d) => String(d.period ?? d.date ?? d.month ?? '');
  const list = [...j[kind]].sort((a, b) => when(a).localeCompare(when(b)));
  if (!list.length) throw new Error('导出里没有用量记录。');
  let use = list.slice(-1);
  if (kind === 'daily') {
    const end = Date.parse(when(list.at(-1)));
    use = isNaN(end) ? list.slice(-30) : list.filter((d) => end - Date.parse(when(d)) < 30 * 864e5);
  }
  const by = new Map();
  for (const d of use) {
    const items = d.modelBreakdowns?.length ? d.modelBreakdowns : [{ ...d, modelName: '未标明模型', cost: d.totalCost }];
    for (const m of items) {
      const k = String(m.modelName || '未标明模型').slice(0, 60);
      const a = by.get(k) || { read: 0, write: 0, input: 0, output: 0, cost: 0 };
      a.read += +m.cacheReadTokens || 0; a.write += +m.cacheCreationTokens || 0;
      a.input += +m.inputTokens || 0; a.output += +m.outputTokens || 0; a.cost += +m.cost || 0;
      by.set(k, a);
    }
  }
  return {
    from: when(use[0]), to: when(use.at(-1)),
    rows: [...by].map(([tool, { cost, ...parts }]) => ({
      tool, purpose: '写功能', kind: 'API', usd: +cost.toFixed(2),
      tokens: parts.read + parts.write + parts.input + parts.output, parts, imported: true,
    })).filter((r) => r.tokens > 0),
  };
}

// 智能体一个阶段的用量：每轮都要把之前的上下文重读一遍。
// 第 r 轮输入 = base + inc × (r-1)，其中上一轮已有的部分可命中缓存。
export function stageCost(s, tiers, cacheOn = true) {
  const R = s.rounds, t = tiers[s.model];
  const input = R * s.base + (s.inc * R * (R - 1)) / 2;
  const fresh = s.base + s.inc * (R - 1);
  const hit = cacheOn ? input - fresh : 0;
  const out = R * s.out, n = s.parallel;
  return {
    input: input * n, hit: hit * n, out: out * n, total: (input + out) * n,
    cost: (n * (hit * t.hit + (input - hit) * (cacheOn ? t.write : t.miss) + out * t.out)) / 1e6,
  };
}
export function agentCost(stages, tiers, cacheOn = true) {
  const list = stages.map((s) => stageCost(s, tiers, cacheOn));
  const add = (k) => list.reduce((a, b) => a + b[k], 0);
  return { list, total: add('total'), input: add('input'), hit: add('hit'), out: add('out'), cost: add('cost') };
}

// 买得起 vs 用得完。
export function futureOf(p) {
  const price = p.price * (1 - p.cut / 100);
  const afford = (p.budget / price) * 1e6;
  const need = p.tasks * 22 * p.per * 1e6; // 每月按 22 个工作日
  return { price, afford, need, ratio: need / afford };
}

// 2027 外推：从最后一个已知点出发，按「每 m 个月翻一倍」推到年底。
export const monthIndex = (ym) => { const [y, m] = ym.split('-').map(Number); return (y - 2024) * 12 + m - 1; };
export function forecast(daily, doubling, people = 1.4e9, endYm = '2027-12') {
  const pts = daily.map((d) => ({ x: monthIndex(d.month), v: d.v })), last = pts.at(-1), end = monthIndex(endYm);
  const at = (x) => {
    if (x >= last.x) return last.v * 2 ** ((x - last.x) / doubling);
    const i = Math.max(1, pts.findIndex((p) => p.x >= x)), a = pts[i - 1], b = pts[i];
    return a.v * (b.v / a.v) ** ((x - a.x) / (b.x - a.x)); // 两个实测点之间按固定增速相连
  };
  return { pts, last, end, at, final: at(end), times: at(end) / last.v, perHead: (at(end) * 1e12) / people };
}

// 兵器名号：用得最多的是主兵器，占比不到一成的算暗器
export function rankArms(arms) {
  const sum = arms.reduce((a, b) => a + b.tokens, 0) || 1;
  let n = 0;
  return [...arms].sort((a, b) => b.tokens - a.tokens).map((a) => {
    const share = a.tokens / sum;
    return { ...a, share, title: n++ === 0 ? '主兵器' : share < 0.1 ? '暗器' : '副兵器' };
  });
}

// 视频 token = 宽 × 高 × 帧率 × 秒 ÷ 1024（Seedance 的公开算法），Seedance 官方计费用的就是它
export const videoTokens = (w, h, fps, sec) => (w * h * fps * sec) / 1024;
// 各家规则不同：Seedance 按公式、Gemini 按每秒固定 token，都再乘单价；其余直接按秒收钱。
// 按秒收钱的没有 token 数，用上面的公式折算一个，方便比较。该清晰度没有就返回 null。
export function videoOf(m, size, { w, h, fps }, sec) {
  const price = m.price[size];
  if (price === undefined) return null;
  const tokens = m.perSec ? m.perSec[size] * sec : videoTokens(w, h, fps, sec);
  return { tokens, cost: m.by === 'sec' ? price * sec : (tokens / 1e6) * price, real: m.by === 'token' };
}

// 一份工作量：总 token 里输出占 out，其余是输入；输入里 hit 命中缓存。有缓存时没命中的按写入价。
export function workCost(m, tokens, { hit, out }, off = false) {
  const inn = tokens * (1 - out), h = inn * hit, rest = inn - h;
  return ((h * m.hit + rest * (hit > 0 ? m.write : m.miss) + tokens * out * m.out) / 1e6) * (off && m.off ? m.off : 1);
}
// 同一份内容换一家分词器，token 数怎么变。没测过的按 1:1，并标明。
export function swap(from, to, tokens, kind) {
  const known = !!(from.tok && to.tok);
  return { tokens: known ? (tokens * to.tok[kind]) / from.tok[kind] : tokens, known };
}
