// 校验 data/ 并生成 dist/。没有任何第三方依赖。
import { readFileSync, readdirSync, rmSync, cpSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, join } from 'node:path';

const root = resolve(fileURLToPath(import.meta.url), '../..');
const errors = [];

const text = (max) => (v) => (typeof v === 'string' && v.trim() && v.length <= max) || `应为 1 到 ${max} 个字的文字 (text, 1-${max} characters)`;
const num = (lo, hi) => (v) => (typeof v === 'number' && v >= lo && v <= hi) || `应为 ${lo} 到 ${hi} 之间的数字 (number, ${lo}-${hi})`;
const int = (lo, hi) => (v) => (Number.isInteger(v) && v >= lo && v <= hi) || `应为 ${lo} 到 ${hi} 之间的整数 (integer, ${lo}-${hi})`;
const oneOf = (...a) => (v) => a.includes(v) || `只能是 (must be one of)：${a.join(', ')}`;
const opt = (f) => (v) => v === undefined || v === '' || f(v);
const https = (v) => (typeof v === 'string' && /^https:\/\/[^\s"'<>]+$/.test(v)) || '应为 https:// 开头的链接 (https link)';
const list = (lo, hi, f) => (v) => {
  if (!Array.isArray(v) || v.length < lo || v.length > hi) return `应为 ${lo} 到 ${hi} 项的列表 (list, ${lo}-${hi} items)`;
  for (const x of v) { const r = f(x); if (r !== true) return r; }
  return true;
};
const shape = (s) => (v) => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return '格式不对 (wrong shape)';
  for (const k of Object.keys(v)) if (!s[k]) return `多了不认识的字段 (unknown field) ${k}`;
  for (const k of Object.keys(s)) { const r = s[k](v[k]); if (r !== true) return `${k}：${r}`; }
  return true;
};
const id = (v) => (typeof v === 'string' && /^[a-z0-9-]{2,60}$/.test(v)) || '只能用小写字母、数字和短横线 (lowercase letters, digits, hyphens)';

const json = (p) => {
  try { return JSON.parse(readFileSync(join(root, p), 'utf8')); } catch (e) { errors.push(`${p}：不是合法的 JSON (invalid JSON)（${e.message}）`); return null; }
};
// 译文字段可选：en 或 zh，只写要翻译的部分 / optional translations, only the parts you translate
const both = (fields, rest) => { const part = opt(shape(Object.fromEntries(Object.entries(fields).map(([k, f]) => [k, opt(f)])))); return shape({ ...fields, ...rest, en: part, zh: part }); };
const stage = { name: text(30), does: text(60) };

export const schemas = {
  fenjue: both({ name: text(40), motto: text(100), why: text(500), steps: list(1, 8, text(200)), prompt: text(3000) }, { id, goal: oneOf('省火', '旺火', '找柴'), author: text(30) }),
  agents: (v) => {
    const words = { name: text(40), line: text(140), fit: text(140), risk: text(140) };
    const part = opt(shape({ ...Object.fromEntries(Object.entries(words).map(([k, f]) => [k, opt(f)])), stages: opt(list(1, 6, shape(stage))) }));
    return shape({ ...words, id, author: text(30), en: part, zh: part, stages: list(1, 6, shape({
      ...stage, model: oneOf(...Object.keys(json('data/prices.json')?.models ?? {})), parallel: int(1, 50), rounds: int(1, 500), base: int(0, 1e6), inc: int(0, 1e5), out: int(0, 1e5),
    })) })(v);
  },
  scenarios: (v) => {
    const part = opt(shape({ title: opt(text(50)), claim: opt(text(400)), evidence: opt(list(0, 8, shape({ text: text(400) }))) }));
    return shape({
      id, title: text(50), claim: text(400), en: part, zh: part,
      params: shape({ budget: num(0, 1000), price: num(0.05, 20), cut: num(0, 95), local: num(0, 95), tasks: num(1, 50), per: num(0.1, 50) }),
      evidence: list(0, 8, shape({ side: oneOf('支持', '反对'), text: text(400), src: https })),
    })(v);
  },
  members: shape({ id, name: text(20), tokens: num(0, 1e15), month: (v) => /^20\d\d-(0[1-9]|1[0-2])$/.test(v) || '应为 2027-01 这样的月份 (YYYY-MM)', bet: opt(oneOf('s1', 's2', 's3', 's4', 's5')), flag: opt(text(60)), arms: opt(list(0, 8, text(30))) }),
};

const folder = (name) => readdirSync(join(root, 'data', name)).filter((f) => f.endsWith('.json')).sort().flatMap((f) => {
  const p = `data/${name}/${f}`, o = json(p);
  if (!o) return [];
  const r = schemas[name](o);
  if (r !== true) errors.push(`${p} → ${r}`);
  else if (o.id + '.json' !== f) errors.push(`${p} → id 要和文件名一致 (id must match the file name)`);
  return [o];
});

export function load() {
  errors.length = 0;
  const data = { config: json('site.config.json') };
  for (const k of ['levels', 'prices', 'facts', 'tools', 'adoption', 'video']) data[k] = json(`data/${k}.json`);
  for (const k of Object.keys(schemas)) data[k] = folder(k);
  data.agents.sort((a, b) => (a.stages?.length ?? 0) - (b.stages?.length ?? 0)); // 简单的搭法排前面
  // 在 GitHub Actions 里自动认出仓库，本地可在 site.config.json 手填
  if (data.config) data.config.repo ||= process.env.GITHUB_REPOSITORY || '';
  return { data, errors: [...errors] };
}

export function build() {
  const { data, errors: errs } = load();
  if (errs.length) return errs;
  const dist = join(root, 'dist');
  rmSync(dist, { recursive: true, force: true });
  cpSync(join(root, 'src'), dist, { recursive: true });
  writeFileSync(join(dist, 'js/data.js'), 'export default ' + JSON.stringify(data, null, 1) + ';\n');
  return [];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const errs = process.argv.includes('--check') ? load().errors : build();
  if (errs.length) { console.error('有内容没通过检查 / Some content failed the check:\n- ' + errs.join('\n- ')); process.exit(1); }
  console.log(process.argv.includes('--check') ? '内容检查通过 / Content OK' : '已生成 / Built dist/');
}
