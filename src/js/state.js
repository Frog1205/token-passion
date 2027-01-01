// 账本：所有页面共用，只存在浏览器本地。金额单位是美元。
import data from './data.js';
import { store } from './ui.js';
import { cacheRate } from './calc.js';
import { loc, onLang } from './i18n.js';

export const purposes = ['写功能', '修 bug', '重构', '测试和审查', '读代码和调研', '自动化任务', '办公和写作', '短剧和短片', '剪辑和素材', '返工'];
export const kinds = ['订阅', 'API', '免费额度', '本地模型'];

const sample = [
  ['Claude Code', '写功能', '订阅', 75, 3.6e8], ['Claude Code', '返工', '订阅', 25, 1.2e8],
  ['Codex', '修 bug', '订阅', 60, 2.1e8], ['Codex', '测试和审查', '订阅', 40, 1.4e8],
  ['Antigravity', '读代码和调研', '订阅', 20, 9e7],
  ['Grok Build', '自动化任务', '订阅', 30, 8e7],
  ['WorkBuddy', '办公和写作', '订阅', 10, 6e7],
  ['LibTV', '短剧和短片', '订阅', 95.57, 3.6e7],
  ['Higgsfield', '剪辑和素材', '订阅', 59, 1e7],
].map(([tool, purpose, kind, usd, tokens]) => ({ tool, purpose, kind, usd, tokens }));

export const ledger = {
  // 早期版本存的是人民币 cny，读到时换算
  get rows() { const r = store.get('ledger', null); return r ? r.map(({ cny, ...x }) => ({ ...x, usd: x.usd ?? +((cny || 0) / data.prices.usdCny).toFixed(2) })) : structuredClone(sample); },
  get isSample() { return store.get('ledger', null) === null; },
  save(rows) { store.set('ledger', rows); },
  reset() { store.set('ledger', null); },
};
export const totals = (rows = ledger.rows) => ({
  tokens: rows.reduce((a, r) => a + (+r.tokens || 0), 0),
  usd: rows.reduce((a, r) => a + (+r.usd || 0), 0),
  cache: cacheRate(rows),
});
export let levels, heat;
const relabel = () => { levels = data.levels.levels.map(loc); heat = { ...data.levels.heat, grades: data.levels.heat.grades.map(loc) }; };
relabel(); onLang(relabel);
