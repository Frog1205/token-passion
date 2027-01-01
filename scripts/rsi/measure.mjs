// 体检：给网站打一个客观的分。改之前量一次，改之后再量一次，变好才算数。
// 用法：node scripts/rsi/measure.mjs 输出文件.json（需要 playwright 和 axe-core，只在 CI 里装）
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from '../build.mjs';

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
const server = createServer((q, r) => { const u = new URL(q.url, 'http://x').pathname, f = join(dist, u === '/' ? 'index.html' : u); try { if (!f.startsWith(dist)) throw 0; const b = readFileSync(f); r.setHeader('content-type', types[extname(f)] || 'application/octet-stream'); r.end(b); } catch { r.statusCode = 404; r.end(); } });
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
    const m = await page.evaluate(() => ({ h1: document.querySelector('main h1')?.innerText.trim() ?? '', text: document.querySelector('main').innerText.length, controls: document.querySelectorAll('main a,main button,main input,main select,main textarea').length, canvas: document.querySelectorAll('main canvas').length, height: document.querySelector('main').scrollHeight, wide: document.documentElement.scrollWidth - document.documentElement.clientWidth, han: document.documentElement.lang === 'en' ? [...document.querySelectorAll('main h1,main h2,main h3,main p,main label,main button')].filter((e) => !e.closest('[aria-hidden=true]') && ![...e.querySelectorAll('[aria-hidden=true]')].length && /[\u4e00-\u9fff]/.test(e.innerText)).length : 0 }));
    if (!m.h1) broken.push(`${at}: 没有标题`); if (m.wide > 1) broken.push(`${at}: 横向溢出 ${m.wide}px`); if (m.han) broken.push(`${at}: 英文版里有 ${m.han} 处中文`);
    size[at] = { text: m.text, controls: m.controls, canvas: m.canvas, height: m.height };
    await page.evaluate(axe);
    const r = await page.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'], resultTypes: ['violations'], rules: { 'skip-link': { enabled: false } } })); // 导航用 #页面名，会被误认成跳转链接
    r.violations.push(...await page.evaluate(own, width < 800));
    for (const v of r.violations) { const o = (problems[v.id] ??= { help: v.help, impact: v.impact, count: 0, where: new Set(), samples: new Set() }); o.count += v.nodes.length; o.where.add(at); v.nodes.slice(0, 3).forEach((n) => o.samples.size < 6 && o.samples.add(`${n.target.join(' ')} → ${n.html.slice(0, 180)} | ${(n.any[0] ?? n.all[0] ?? n.none[0])?.message?.slice(0, 160) ?? ''}`)); }
  }
}));
await browser.close(); server.close();

const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
const kb = +(walk(dist).filter((f) => /\.(js|css|html)$/.test(f) && !/data\.js$/.test(f)).reduce((a, f) => a + statSync(f).size, 0) / 1024).toFixed(1);
const weight = { critical: 5, serious: 3, moderate: 2, minor: 1 }, list = Object.entries(problems).map(([id, o]) => ({ id, ...o, where: [...o.where], samples: [...o.samples] })).sort((a, b) => b.count * weight[b.impact] - a.count * weight[a.impact]);
const out = { score: list.reduce((a, o) => a + o.count * (weight[o.impact] ?? 1), 0), kb, broken, size, problems: list };
writeFileSync(process.argv[2] ?? 'measure.json', JSON.stringify(out, null, 2));
console.log(`问题分 ${out.score}（越低越好），代码 ${kb} KB，硬伤 ${broken.length}`); list.forEach((o) => console.log(`- ${o.id} [${o.impact}] ×${o.count}：${o.help}`)); broken.slice(0, 10).forEach((b) => console.log('! ' + b));
