// 自动更新模型和价格 / Refresh models and prices from each vendor's own site.
// 只读官网，不用 AI 和密钥。由 .github/workflows/update.yml 定时运行，也可以手动：npm run update
//
// 每个模型是一个「位置」，比如 claude-opus。官网出了同系列的新版本，就把这个位置换成新版本。
// 变化太大、读不到、或出现没见过的系列时不动数据，写进报告让人看。
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, join } from 'node:path';

const root = resolve(fileURLToPath(import.meta.url), '../..');
const num = (s) => { const m = /\$\s*([\d.]+)/.exec(String(s ?? '').replace(/\\/g, '')); return m ? +m[1] : undefined; };
const cells = (line) => line.split('|').slice(1, -1).map((c) => c.replace(/<[^>]+>/g, '').replace(/\\|\*\*/g, '').trim());
const table = (md) => md.split('\n').filter((l) => /^\s*\|/.test(l)).map(cells);
export const plain = (html) => html.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/g, '').replace(/<\/t[dh]>/g, ' | ').replace(/<\/(tr|h\d|li|p|div)>/g, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/[ \t]+/g, ' ');
const ver = (s) => (s.match(/\d+(\.\d+)?/)?.[0] ?? '0').split('.').map(Number);
export const newer = (a, b) => { const x = ver(a), y = ver(b); return x[0] - y[0] || (x[1] ?? 0) - (y[1] ?? 0); };
const cap = (s) => s[0].toUpperCase() + s.slice(1);

// 官网有时同时写着旧价和新价：「$0.75 through … $1.50 starting January 1, 2027」
export function dated(text, today) {
  text = text.replace(/\$[\d.]+ \/ 1,000,000 tokens per hour/g, ''); // 缓存存储费不是命中价
  let v = num(text);
  for (const m of text.matchAll(/\$\s*([\d.]+)[^$]*?starting ([A-Z][a-z]+ \d{1,2}, \d{4})/g)) if (Date.parse(m[2] + ' UTC') <= Date.parse(today)) v = +m[1];
  return v;
}

// ---- 各家解析：官网原文 → [{ name, miss, hit, write, out }] ----
export const parse = {
  anthropic: (md) => table(md).filter((r) => /^Claude /.test(r[0]) && r.length === 6).map((r) => ({ name: r[0].replace(/\s*\(.*/, ''), miss: num(r[1]), write: num(r[2]), hit: num(r[4]), out: num(r[5]) })),
  openai: (md) => table(md.split('### Standard pricing data')[1]?.split('\n###')[0] ?? '').filter((r) => /^gpt-/.test(r[0]) && r.length >= 6).map((r) => ({ name: r[0].split(' ')[0].replace(/^gpt-([\d.]+)-?(.*)$/, (_, v, w) => `GPT-${v}${w ? ' ' + cap(w) : ''}`), miss: num(r[1]), out: num(r[2]), hit: num(r[3]), write: num(r[4]) ?? num(r[1]) })),
  xai: (md) => table(md).filter((r) => /^grok-[\d.]+ /.test(r[0]) && r.length === 5).map((r) => ({ name: 'Grok ' + r[0].match(/[\d.]+/)[0], miss: num(r[2]), hit: num(r[3]), write: num(r[2]), out: num(r[4]) })),
  zai: (md) => table(md).filter((r) => /^GLM-/.test(r[0]) && r.length === 5).map((r) => ({ name: r[0], miss: num(r[1]), hit: num(r[2]), write: num(r[1]), out: num(r[4]) })),
  minimax: (md) => table(md).filter((r) => /^MiniMax-M[\d.]+$/.test(r[0]) && r.length === 4).map((r) => ({ name: r[0].replace('-', ' '), miss: num(r[1]), out: num(r[2]), hit: num(r[3]), write: num(r[1]) })),
  kimi: (html) => [...html.matchAll(/children:`(kimi-k[\w.-]+)`\}\),`(\$[\d.]+)[^`]*`,`(\$[\d.]+)[^`]*`,`(\$[\d.]+)[^`]*`,`(\$[\d.]+)[^`]*`/g)].map((m) => ({ name: m[1].split('-').map(cap).join(' '), miss: num(m[2]), out: num(m[3]), hit: num(m[4]), write: num(m[5]) })),
  deepseek: (html) => {
    const t = plain(html), row = (re) => t.match(re)?.[1].split('|').map((x) => x.trim()).filter(Boolean) ?? [];
    const names = row(/MODEL VERSION \|([^\n]+)/), peak = (label) => row(new RegExp(label + '[^]*?PEAK \\|[^]*?\\n\\s*PEAK \\|([^\\n]+)')).map(num);
    const hit = peak('\\(CACHE HIT\\)'), miss = peak('\\(CACHE MISS\\)'), out = peak('OUTPUT TOKENS');
    return names.map((n, i) => ({ name: n.replace(/-\d{4}$/, '').replace(/-/g, ' '), miss: miss[i], hit: hit[i], write: miss[i], out: out[i] }));
  },
  qwen: (html) => { // 新加坡区；缓存命中按官方通则 10%，显式写入 125%
    const t = plain(html).replace(/\s+/g, ' '), seen = new Set();
    return [...t.matchAll(/(qwen[\d.]+-max) [^|$]*\| International \|[^$]{0,120}\$([\d.]+) \| \$([\d.]+)/g)].filter((m) => !seen.has(m[1]) && seen.add(m[1])).map((m) => ({ name: cap(m[1]).replace('-max', ' Max'), miss: +m[2], out: +m[3], hit: +(m[2] * 0.1).toFixed(4), write: +(m[2] * 1.25).toFixed(4) }));
  },
  google: (html, today) => {
    const t = plain(html), on = t.match(/Starting ([A-Z][a-z]+ \d+, \d{4}), cache writes on all Gemini (\d+) models cost ([\d.]+)x/);
    return t.split(/\n\s*## /).flatMap((sec) => {
      const id = sec.match(/\{#(gemini-[\d.]+-(?:carbon|neon|hydrogen|flash))\}/)?.[1]; if (!id) return [];
      const part = (a, b) => sec.split(a)[1]?.split(b)[0] ?? '';
      const miss = dated(part('Input price', 'Output price'), today), out = dated(part('Output price', 'Context caching'), today), hit = dated(part('Context caching price', 'Grounding'), today);
      const x = on && id.startsWith(`gemini-${on[2]}-`) && Date.parse(on[1] + ' UTC') <= Date.parse(today) ? +on[3] : null;
      return [{ name: id.split('-').map(cap).join(' '), miss, hit, out, write: x ? +(miss * x).toFixed(4) : null }]; // null：官网没说，沿用原来的倍数
    });
  },
};

// ---- 视频：→ [{ name, price: { '720p': … }, perSec? }] ----
export const parseVideo = {
  kling: (md) => table(md).filter((r) => /^Kling [\d.]+( Flash| Preview)?$/.test(r[0]) && /^(No Input Video|With Native Audio$)/.test(r[1])).map((r) => ({ name: r[0], price: { '480p': num(r[3]), '720p': num(r[4]), '1080p': num(r[5]) } })),
  xai: (md) => table(md).filter((r) => /^grok-imagine-video-[\d.]+$/.test(r[0])).map((r) => ({ name: 'Grok Imagine Video ' + r[0].match(/[\d.]+$/)[0], price: { '480p': num(r[1]), '720p': num(r[1]), '1080p': num(r[1]) } })),
  alibaba: (html) => {
    const t = plain(html).replace(/\s+/g, ' ');
    return [['happywan-prime', 'HappyWan Prime'], ['happywan', 'HappyWan']].flatMap(([id, name]) => {
      const m = t.match(new RegExp(`\\| ${id} \\| International \\|(.*?)(?:4K|China|happywan)`)); // 每行：清晰度 | 输入单价 | 输出单价
      return m ? [{ name, price: Object.fromEntries([...m[1].matchAll(/(480|720|1080)P \| \$[\d.]+\/s \| \$([\d.]+)/g)].map((x) => [x[1] + 'p', +x[2]])) }] : [];
    });
  },
  minimax: (md) => { const o = {}; let name = ''; for (const tr of md.split(/<tr>/)) { const n = tr.match(/\*\*MiniMax-(H[\d.]+)(-Lite)?\*\*/), s = tr.match(/<td>(480P|768P|2K)<\/td>\s*<td>\\?\$([\d.]+)/); if (/\*\*MiniMax-H[\d.]+-Highspeed/.test(tr)) name = ''; else if (n) name = `MiniMax ${n[1]}${n[2] ? ' Lite' : ''}`; if (name && s) { const k = { '480P': '480p', '768P': '720p', '2K': '1080p' }[s[1]]; (o[name] ??= { name, price: {} }).price[k] ??= +s[2]; } if (/<\/table>/.test(tr)) name = ''; } return Object.values(o); },
  google: (html) => plain(html).split(/\n\s*## /).flatMap((s) => { const v = s.match(/\{#gemini-omni-([\d.]+)-flash\}/)?.[1], p = s.match(/\$([\d.]+) \(video\)/), a = s.match(/([\d,]+)\s+tokens per second of 720p/), b = s.match(/1080p[^]{0,40}?at\s+([\d,]+)\s+tokens\/s/); const n = (x) => +x[1].replace(',', ''); return v && p && a && b ? [{ name: `Gemini Omni ${v} Flash`, price: { '720p': +p[1], '1080p': +p[1] }, perSec: { '720p': n(a), '1080p': n(b) } }] : []; }),
};

// 位置 → 系列。只认正式版，beta、preview 和带日期的快照不换上去
const slots = {
  anthropic: { 'claude-fable': /^Claude Fable [\d.]+$/, 'claude-opus': /^Claude Opus [\d.]+$/, 'claude-sonnet': /^Claude Sonnet [\d.]+$/, 'claude-haiku': /^Claude Haiku [\d.]+$/ },
  openai: { 'gpt-astra': /^GPT-[\d.]+ Astra$/, 'gpt-sol': /^GPT-[\d.]+ Sol$/, 'gpt-luna': /^GPT-[\d.]+ Luna$/ },
  google: { 'gemini-carbon': /^Gemini [\d.]+ Carbon$/, 'gemini-hydrogen': /^Gemini [\d.]+ Hydrogen$/, 'gemini-flash': /^Gemini [\d.]+ Flash$/ },
  xai: { grok: /^Grok [\d.]+$/ },
  deepseek: { 'deepseek-flash': /^DeepSeek V[\d.]+ Flash$/, 'deepseek-pro': /^DeepSeek V[\d.]+ Pro$/ },
  kimi: { 'kimi-pro': /^Kimi K[\d.]+ Pro$/, 'kimi-flash': /^Kimi K[\d.]+ Flash$/ },
  zai: { glm: /^GLM-[\d.]+$/ }, minimax: { minimax: /^MiniMax M[\d.]+$/ }, qwen: { 'qwen-max': /^Qwen[\d.]+ Max$/ },
};
const videoSlots = {
  kling: { kling: /^Kling [\d.]+$/, 'kling-flash': /^Kling [\d.]+ Flash$/, 'kling-preview': /^Kling [\d.]+ Preview$/, 'kling-3-0': /^Kling 3\.0$/ },
  xai: { 'grok-video': /^Grok Imagine Video [\d.]+$/ }, alibaba: { 'happywan-prime': /^HappyWan Prime$/, happywan: /^HappyWan$/ },
  minimax: { 'minimax-h': /^MiniMax H[\d.]+$/, 'minimax-h-lite': /^MiniMax H[\d.]+ Lite$/ }, google: { 'gemini-omni': /^Gemini Omni [\d.]+ Flash$/ },
};
export const urls = {
  anthropic: 'https://platform.claude.com/docs/en/about-claude/pricing.md', openai: 'https://developers.openai.com/api/docs/pricing.md', google: 'https://aistudio.google.com/docs/pricing', xai: 'https://docs.grok.com/developers/models.md',
  deepseek: 'https://api-docs.deepseek.com/quick_start/pricing/', kimi: 'https://platform.kimi.ai/docs/pricing/chat', zai: 'https://docs.z.ai/guides/overview/pricing.md', minimax: 'https://platform.minimax.io/docs/pricing/overview.md', qwen: 'https://www.alibabacloud.com/help/en/model-studio/model-pricing',
  kling: 'https://kling.ai/document-api/pricing/base/video.md', byteplus: 'https://docs.byteplus.com/en/docs/modelark/model-pricing',
};
const same = (a, b) => Math.abs(a - b) < 1e-9;
const jump = (a, b, k) => a > 0 && b > 0 && Math.max(a / b, b / a) > k; // 变化超过 k 倍

// 纯函数：旧数据 + 官网原文 → 新数据 + 报告。pages[key] 是原文，读不到就是 null
export function apply(prices, video, pages, today) {
  const P = structuredClone(prices), V = structuredClone(video), changes = [], review = [];
  const best = (rows, re) => rows.filter((r) => re.test(r.name)).sort((a, b) => newer(b.name, a.name))[0];
  const read = (key, fn) => { if (!pages[key]) { review.push(`${key}: 官网没读到，保留原值 / page not available, kept as is`); return null; } try { const r = fn(pages[key], today); if (r.length) return r; } catch { /* 下面统一报告 */ } review.push(`${key}: 官网格式变了，没解析出来 / could not parse the page`); return null; };

  for (const [maker, group] of Object.entries(slots)) {
    const rows = read(maker, parse[maker]); if (!rows) continue;
    for (const [id, re] of Object.entries(group)) {
      const m = P.models[id], r = best(rows, re);
      if (!m) continue;
      if (!r) { review.push(`${m.name}: 官网已找不到，可能下架 / no longer listed`); continue; }
      if (newer(r.name, m.name) < 0) { review.push(`${m.name}: 官网只列出更旧的 ${r.name} / only an older version is listed`); continue; }
      const n = { miss: r.miss, hit: r.hit, write: r.write === null ? +(r.miss * (m.write / m.miss)).toFixed(4) : r.write, out: r.out }, up = r.name !== m.name;
      if (Object.values(n).some((v) => !(v > 0)) || n.hit > n.miss || n.miss > n.out) { review.push(`${r.name}: 读到的价格不合理，没有采用 / implausible prices, skipped`); continue; }
      if (Object.keys(n).some((k) => jump(n[k], m[k], up ? 6 : 3))) { review.push(`${r.name}: 价格变化太大，需要人确认 / large change, please confirm (${Object.keys(n).filter((k) => !same(n[k], m[k])).map((k) => `${k} ${m[k]} → ${n[k]}`).join(', ')})`); continue; }
      if (up) { changes.push(`${m.name} → ${r.name}`); if (m.rule) review.push(`${r.name}: 换了新版本，请核对特殊规则是否还适用 / new version, check its special rules`); m.name = r.name; }
      for (const k of Object.keys(n)) if (!same(n[k], m[k])) { changes.push(`${r.name} ${k}: $${m[k]} → $${n[k]}`); m[k] = n[k]; }
    }
  }
  for (const m of Object.values(P.models)) if (m.ruleUntil && m.ruleUntil <= today) { changes.push(`${m.name}: 规则到期，已移除 / expired note removed`); delete m.rule; delete m.ruleUntil; }

  for (const [src, group] of Object.entries(videoSlots)) {
    const rows = read(src === 'alibaba' ? 'qwen' : src, parseVideo[src]); if (!rows) continue;
    for (const [id, re] of Object.entries(group)) {
      const m = V.models.find((x) => x.id === id), r = best(rows, re);
      if (!m) continue;
      if (!r) { review.push(`${m.name}: 官网已找不到，可能下架 / no longer listed`); continue; }
      if (newer(r.name, m.name) < 0) continue;
      const price = Object.fromEntries(Object.entries(r.price).filter(([, v]) => v > 0)), up = r.name !== m.name;
      if (!Object.keys(price).length || Object.keys(price).some((k) => jump(price[k], m.price[k], up ? 6 : 3))) { review.push(`${r.name}: 价格变化太大或读不到，需要人确认 / large or missing change, please confirm`); continue; }
      if (up) { changes.push(`${m.name} → ${r.name}`); m.name = r.name; if (m.rule) review.push(`${r.name}: 换了新版本，请核对特殊规则 / check its special rules`); }
      if (JSON.stringify(Object.entries(price).sort()) !== JSON.stringify(Object.entries(m.price).sort())) { changes.push(`${r.name}: ${JSON.stringify(m.price)} → ${JSON.stringify(price)}`); m.price = price; }
      if (r.perSec && JSON.stringify(r.perSec) !== JSON.stringify(m.perSec)) { changes.push(`${r.name}: token/s ${JSON.stringify(m.perSec)} → ${JSON.stringify(r.perSec)}`); m.perSec = r.perSec; }
    }
  }
  // Seedance 的表格藏在页面脚本里，列的含义不稳定：只核对，不自动改
  if (pages.byteplus) {
    const found = [...new Set([...pages.byteplus.matchAll(/seedance-(\d+)-(\d+)-\d{6}/g)].map((m) => `Seedance ${m[1]}.${m[2]}`))], known = V.models.filter((m) => m.name.startsWith('Seedance')).map((m) => m.name);
    const top = known.sort((a, b) => newer(b, a))[0];
    found.filter((n) => newer(n, top) > 0).forEach((n) => review.push(`${n}: 出了新版本，请手动加 / new version, add it by hand`));
    for (const m of V.models.filter((x) => x.name.startsWith('Seedance'))) for (const v of new Set(Object.values(m.price))) if (!pages.byteplus.includes(`$${v.toFixed(2)}`)) review.push(`${m.name}: 官网已找不到 $${v.toFixed(2)}，可能调价 / price not found on the page`);
  } else review.push('byteplus: 官网没读到，保留原值 / page not available, kept as is');
  if (!Object.keys(slots).some((k) => !pages[k])) P.asOf = today; // 文字模型全部读到才更新「核对日期」
  return { prices: P, video: V, changes, review };
}

async function get(url) {
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; price-check)', 'accept-language': 'en' }, signal: AbortSignal.timeout(40000) }); if (r.ok) return await r.text(); } catch { /* 重试 */ }
    await new Promise((r) => setTimeout(r, 3000 * (i + 1)));
  }
  return null;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const load = (f) => JSON.parse(readFileSync(join(root, 'data', f), 'utf8')), save = (f, o) => writeFileSync(join(root, 'data', f), JSON.stringify(o, null, 2) + '\n');
  const pages = Object.fromEntries(await Promise.all(Object.entries(urls).map(async ([k, u]) => [k, await get(u)])));
  const r = apply(load('prices.json'), load('video.json'), pages, new Date().toISOString().slice(0, 10));
  const list = (a) => a.map((x) => `- ${x}`).join('\n');
  const report = `## 自动更新 / Auto-update ${new Date().toISOString().slice(0, 10)}\n\n${r.changes.length ? `### 已更新 / Updated\n${list(r.changes)}\n\n` : '没有变化 / No changes\n\n'}${r.review.length ? `### 需要人看 / Needs a look\n${list(r.review)}\n` : ''}`;
  console.log(report);
  if (!process.argv.includes('--dry')) { save('prices.json', r.prices); save('video.json', r.video); }
  if (process.env.REPORT) writeFileSync(process.env.REPORT, report);
  if (process.env.GITHUB_OUTPUT) writeFileSync(process.env.GITHUB_OUTPUT, `review=${r.review.length}\nchanges=${r.changes.length}\n`, { flag: 'a' });
}
