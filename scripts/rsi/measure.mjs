// 体检：给网站打一个客观的分。改之前量一次，改之后再量一次，变好才算数。
// 用法：node scripts/rsi/measure.mjs 输出文件.json（需要 playwright 和 axe-core，只在 CI 里装）
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build } from '../build.mjs';
import { limits, over } from './loop.mjs';

const need = createRequire(process.env.RSI_MODULES || import.meta.url), { chromium } = need('playwright');
const axe = readFileSync(need.resolve('axe-core/axe.min.js'), 'utf8');
const dist = resolve(fileURLToPath(import.meta.url), '../../../dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const pages = ['home', 'ledger', 'level', 'fenjue', 'arsenal', 'studio', 'rates', 'future'];
const looks = [['zh-CN', 1280, 'light'], ['en-US', 390, 'light'], ['en-US', 1280, 'dark']];

// 自己的两条：手机上太小的按钮、太小的字
const own = (phone) => {
  const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && !e.closest('[aria-hidden=true]') && getComputedStyle(e).visibility === 'visible'; };
  const node = (e, message) => ({ target: [e.id ? '#' + e.id : e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).join('.') : '')], html: e.outerHTML, any: [{ message }], all: [], none: [] });
  const small = phone ? [...document.querySelectorAll('button,select,input:not([type=range]):not([type=file]),nav a,a.btn')].filter((e) => seen(e) && Math.max(e.getBoundingClientRect().height, e.closest('label')?.getBoundingClientRect().height ?? 0) < 36) : [];
  const tiny = [...document.querySelectorAll('body *')].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && seen(e) && parseFloat(getComputedStyle(e).fontSize) < 12);
  return [['tap-small', '手机上可点的东西至少 36px 高', small, (e) => `高 ${Math.round(e.getBoundingClientRect().height)}px`], ['text-small', '文字至少 12px', tiny, (e) => `字号 ${getComputedStyle(e).fontSize}`]].filter((x) => x[2].length).map(([id, help, l, f]) => ({ id, help, impact: 'moderate', nodes: l.map((e) => node(e, f(e))) }));
};

const errs = build(); if (errs.length) { console.error(errs.join('\n')); process.exit(1); }
const server = createServer((q, r) => { const u = new URL(q.url, 'http://x').pathname, f = join(dist, u === '/' ? 'index.html' : u); try { if (!f.startsWith(dist)) throw 0; let b = readFileSync(f); if (extname(f) !== '.woff2') { b = gzipSync(b); r.setHeader('content-encoding', 'gzip'); } r.setHeader('content-type', types[extname(f)] || 'application/octet-stream'); r.setHeader('content-length', b.length); r.end(b); } catch { r.statusCode = 404; r.end(); } });
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}/`, browser = await chromium.launch();
const problems = {}, broken = [], size = {};

await Promise.all(looks.map(async ([locale, width, colorScheme]) => {
  const ctx = await browser.newContext({ locale, viewport: { width, height: 800 }, colorScheme, reducedMotion: 'reduce' });
  await ctx.route('**/*', (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort())); // 不许连外网
  const page = await ctx.newPage(); let at = '';
  page.on('pageerror', (e) => broken.push(`${at}: ${String(e).slice(0, 200)}`));
  for (const p of pages) {
    at = `${p} ${locale} ${width} ${colorScheme}`;
    await page.goto(`${base}?${p}#${p}`); await page.waitForTimeout(500);
    const m = await page.evaluate(() => ({ h1: document.querySelector('main h1')?.innerText.trim() ?? '', text: document.querySelector('main').innerText.length, controls: document.querySelectorAll('main a,main button,main input,main select,main textarea').length, canvas: document.querySelectorAll('main canvas').length, height: document.querySelector('main').scrollHeight, serif: +(/Noto Serif SC/.test(getComputedStyle(document.querySelector('main h1')).fontFamily) && [...document.fonts].some((f) => f.status === 'loaded' && /Noto Serif SC/.test(f.family))), wide: document.documentElement.scrollWidth - document.documentElement.clientWidth, han: document.documentElement.lang === 'en' ? [...document.querySelectorAll('main h1,main h2,main h3,main p,main label,main button')].filter((e) => !e.closest('[aria-hidden=true]') && ![...e.querySelectorAll('[aria-hidden=true]')].length && /[\u4e00-\u9fff]/.test(e.innerText)).length : 0 }));
    if (!m.h1) broken.push(`${at}: 没有标题`); if (m.wide > 1) broken.push(`${at}: 横向溢出 ${m.wide}px`); if (m.han) broken.push(`${at}: 英文版里有 ${m.han} 处中文`);
    size[at] = { text: m.text, controls: m.controls, canvas: m.canvas, height: m.height, serif: m.serif, ink: (await page.screenshot()).length };
    await page.evaluate(axe);
    const r = await page.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'], resultTypes: ['violations'], rules: { 'skip-link': { enabled: false } } })); // 导航用 #页面名，会被误认成跳转链接
    r.violations.push(...await page.evaluate(own, width < 800));
    for (const v of r.violations) { const o = (problems[v.id] ??= { help: v.help, impact: v.impact, count: 0, where: new Set(), samples: new Set() }); o.count += v.nodes.length; o.where.add(at); v.nodes.slice(0, 3).forEach((n) => o.samples.size < 6 && o.samples.add(`${n.target.join(' ')} → ${n.html.slice(0, 180)} | ${(n.any[0] ?? n.all[0] ?? n.none[0])?.message?.slice(0, 160) ?? ''}`)); }
  }
}));

// ---- 打开速度：模拟慢速手机（1.6Mbps、150ms 延迟、CPU 慢 4 倍），第一次打开，不带缓存。一个一个量，取三次的中位数 ----
const speed = {}, mid = (a) => a.sort((x, y) => x - y)[a.length >> 1];
for (const [locale, p] of [['zh-CN', 'home'], ['en-US', 'home'], ['zh-CN', 'ledger'], ['en-US', 'level'], ['zh-CN', 'rates']]) {
  const runs = [];
  for (let i = 0; i < 3; i++) {
    const ctx = await browser.newContext({ locale, viewport: { width: 390, height: 800 } }), page = await ctx.newPage(), cdp = await ctx.newCDPSession(page); let bytes = 0;
    await ctx.route((u) => !String(u).startsWith(base), (r) => r.abort());
    await cdp.send('Network.enable'); cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; });
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 2e5, uploadThroughput: 94e3 }); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.addInitScript(() => { const o = (window.__speed = { lcp: 0, cls: 0, what: '', moved: [] }), name = (n) => (n?.nodeType === 1 ? n.tagName.toLowerCase() + (n.id ? '#' + n.id : n.classList.length ? '.' + n.classList[0] : '') : n?.nodeName ?? '?');
      new PerformanceObserver((l) => l.getEntries().forEach((e) => { o.lcp = e.startTime; o.what = name(e.element); })).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (e.hadRecentInput) return; o.cls += e.value; e.sources.forEach((s) => o.moved.push(`${Math.round(e.startTime)}ms ${name(s.node)} 从 y=${Math.round(s.previousRect.y)} 高${Math.round(s.previousRect.height)} 到 y=${Math.round(s.currentRect.y)} 高${Math.round(s.currentRect.height)}，占 ${e.value.toFixed(3)}`)); })).observe({ type: 'layout-shift', buffered: true }); });
    await page.goto(`${base}#${p}`, { waitUntil: 'networkidle' }); await page.waitForTimeout(300);
    runs.push({ ...(await page.evaluate(() => window.__speed)), kb: bytes / 1024 }); await ctx.close();
  }
  const r = { lcp: Math.round(mid(runs.map((x) => x.lcp))), cls: +mid(runs.map((x) => x.cls)).toFixed(3), kb: Math.round(mid(runs.map((x) => x.kb))) }, at = `${p} ${locale} 慢速手机`; speed[at] = r;
  for (const [k, id, help] of [['lcp', 'slow-lcp', '主要内容出现得太晚，应在 2.5 秒内'], ['cls', 'slow-shift', '加载时画面跳动，应不超过 0.1'], ['kb', 'slow-weight', `第一次打开下载太多，应在 ${limits.kb.max} KB 内`]]) {
    const n = over(k, r[k]); if (!n) continue;
    const o = (problems[id] ??= { help, impact: limits[k].impact, count: 0, where: new Set(), samples: new Set() }); o.count += n; o.where.add(at);
    const detail = k === 'cls' ? runs[0].moved : [`最大的元素：${runs[0].what}`]; [`${at}：${r[k]}`, ...detail].slice(0, 5).forEach((x) => o.samples.size < 10 && o.samples.add(x));
  }
}
await browser.close(); server.close();

const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
const kb = +(walk(dist).filter((f) => /\.(js|css|html)$/.test(f) && !/data\.js$/.test(f)).reduce((a, f) => a + statSync(f).size, 0) / 1024).toFixed(1);
const weight = { critical: 5, serious: 3, moderate: 2, minor: 1 }, list = Object.entries(problems).map(([id, o]) => ({ id, ...o, where: [...o.where], samples: [...o.samples] })).sort((a, b) => b.count * weight[b.impact] - a.count * weight[a.impact]);
const out = { score: list.reduce((a, o) => a + o.count * (weight[o.impact] ?? 1), 0), kb, broken, size, speed, problems: list };
writeFileSync(process.argv[2] ?? 'measure.json', JSON.stringify(out, null, 2));
console.log(`问题分 ${out.score}（越低越好），代码 ${kb} KB，硬伤 ${broken.length}`); for (const [k, r] of Object.entries(speed)) console.log(`  ${k}：主要内容 ${(r.lcp / 1000).toFixed(1)} 秒，跳动 ${r.cls}，下载 ${r.kb} KB`); list.forEach((o) => console.log(`- ${o.id} [${o.impact}] ×${o.count}：${o.help}`)); broken.slice(0, 10).forEach((b) => console.log('! ' + b));
