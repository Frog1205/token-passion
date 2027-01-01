// 多语言 / i18n. 中文原文就是 key；译文在 lang/en.js。加一种语言：新建 lang/xx.js，再登记到 dicts。
// Chinese source text is the key. To add a language, create lang/xx.js and register it in dicts.
import data from './data.js';
import en from './lang/en.js';
import { fmt as fmtZh, fmtEn, pct, yuan } from './calc.js';

const dicts = { zh: null, en };
const rate = data.prices.usdCny;
const subs = [];
const detect = () => {
  const q = new URLSearchParams(location.search).get('lang');
  if (q in dicts) return q;
  try { const s = localStorage.getItem('tp.lang'); if (s in dicts) return s; } catch { /* 忽略 */ }
  return (navigator.languages?.[0] || navigator.language || 'en').toLowerCase().startsWith('zh') ? 'zh' : 'en';
};
export let lang = detect();
export const isZh = () => lang === 'zh';
export const onLang = (f) => { subs.push(f); };
export function setLang(l) {
  lang = l;
  try { localStorage.setItem('tp.lang', l); } catch { /* 忽略 */ }
  subs.forEach((f) => f());
}

// tr('还差 {0}', x)：查译文并填空，查不到就用原文
export const tr = (s, ...a) => (dicts[lang]?.[s] ?? s).replace(/\{(\d)\}/g, (_, i) => a[i]);

// data/ 里的内容可带 en / zh 字段，有就盖上去，没有就显示原文
export const loc = (o) => {
  const e = o[lang];
  if (!e) return o;
  const r = { ...o };
  for (const k of Object.keys(e)) r[k] = Array.isArray(e[k]) && typeof o[k]?.[0] === 'object' ? o[k].map((x, i) => ({ ...x, ...e[k][i] })) : e[k];
  return r;
};

// 数字和钱：中文用万/亿和人民币，其他语言用 K/M/B/T 和美元。内部一律存美元。
export const fmt = (n) => (isZh() ? fmtZh(n) : fmtEn(n));
export const money = (usd) => (isZh() ? yuan(usd * rate) : yuan(usd).replace('¥', '$'));
export const money0 = (usd) => (isZh() ? '¥' : '$') + Math.round(isZh() ? usd * rate : usd).toLocaleString('en-US');
export const usd = (m) => (isZh() ? `${m / 100} 亿美元` : m >= 1000 ? `$${m / 1000}B` : `$${m}M`); // 参数单位：百万美元
export const toCash = (usd) => +(isZh() ? usd * rate : usd).toFixed(4);
export const fromCash = (v) => (isZh() ? v / rate : v);
export const unit = () => (isZh() ? 1e4 : 1e6); // 表单里 token 的单位：万 或 百万
export const trillion = (v) => { const s = v >= 10 ? Math.round(v).toLocaleString('en-US') : +v.toFixed(1); return isZh() ? `${s} 万亿` : `${s}T`; };
export const comma = () => (isZh() ? '，' : ', ');
export { pct };
