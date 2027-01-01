import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse, parseVideo, apply, dated, newer } from '../scripts/update.mjs';

const json = (f) => JSON.parse(readFileSync(`data/${f}.json`, 'utf8'));
const claude = (name, a = '$4', b = '$5', c = '$0.20', d = '$20') => `| ${name} | ${a} / MTok | ${b} / MTok | $8 / MTok | ${c} / MTok<sup>2</sup> | ${d} / MTok |`;
const state = () => { const prices = json('prices'); prices.models = { 'claude-opus': { name: 'Claude Opus 5.6', maker: 'anthropic', miss: 4, hit: 0.2, write: 5, out: 20 } }; return { prices, video: { ...json('video'), models: [] } }; };
const run = (md, today = '2027-02-01') => { const s = state(); return apply(s.prices, s.video, { anthropic: md }, today); };

test('价格没变：不动', () => { const r = run(claude('Claude Opus 5.6')); assert.deepEqual(r.changes, []); });
test('降价：自动改', () => { const r = run(claude('Claude Opus 5.6', '$3', '$3.75', '$0.15', '$15')); assert.equal(r.prices.models['claude-opus'].miss, 3); assert.equal(r.changes.length, 4); });
test('出新版本：同一个位置换上去，旧版和预览版不算', () => {
  const r = run([claude('Claude Opus 5.6'), claude('Claude Opus 6'), claude('Claude Opus 5.5'), claude('Claude Opus 7 Preview')].join('\n')), m = r.prices.models['claude-opus'];
  assert.equal(m.name, 'Claude Opus 6'); assert.deepEqual(r.changes, ['Claude Opus 5.6 → Claude Opus 6']);
});
test('变化离谱或数字不合理：不采用，交给人', () => {
  for (const md of [claude('Claude Opus 5.6', '$40', '$50', '$2', '$200'), claude('Claude Opus 5.6', '$4', '$5', '$9', '$20'), claude('Claude Opus 5.6', '$4', 'n/a')]) {
    const r = run(md); assert.deepEqual(r.changes, []); assert.equal(r.prices.models['claude-opus'].miss, 4); assert.ok(r.review.some((x) => x.includes('Opus 5.6')));
  }
});
test('读不到官网或找不到模型：保留原值，也不更新核对日期', () => {
  for (const md of [null, '<html>blocked</html>', claude('Claude Sonnet 9')]) { const r = run(md), s = state(); assert.deepEqual(r.prices.models, s.prices.models); assert.equal(r.prices.asOf, s.prices.asOf); assert.ok(r.review.length); }
});
test('到期规则会清掉', () => { const s = state(); Object.assign(s.prices.models['claude-opus'], { rule: 'x', ruleUntil: '2027-01-12' }); const r = apply(s.prices, s.video, { anthropic: claude('Claude Opus 5.6') }, '2027-01-12'); assert.equal(r.prices.models['claude-opus'].rule, undefined); });
test('写着生效日期的价格', () => {
  const t = '$0.75 through December 31, 2026. $1.50 starting January 1, 2027. $1.00 / 1,000,000 tokens per hour (storage price) starting January 1, 2027.';
  assert.equal(dated(t, '2026-12-31'), 0.75); assert.equal(dated(t, '2027-01-01'), 1.5);
});
test('版本比较', () => { assert.ok(newer('GPT-6.10 Sol', 'GPT-6.9 Sol') > 0); assert.ok(newer('Qwen4 Max', 'Qwen3.8 Max') > 0); assert.equal(newer('Grok 5', 'Grok 5.0'), 0); });
test('各家样例', () => {
  assert.deepEqual(parse.openai('### Standard pricing data\n| Model | a | b | c | d | e |\n| gpt-6.2-sol | $2.00 | $10.00 | $0.10 | $2.50 | $5.00 |\n### Fast\n| gpt-6.2-sol | $4 | $20 | $0.2 | $5 | $10 |'), [{ name: 'GPT-6.2 Sol', miss: 2, out: 10, hit: 0.1, write: 2.5 }]);
  assert.equal(parse.xai('| grok-5 (< 200k prompt tokens) | 1M | $1.00 (list price $2.00) | $0.10 | $3.00 |\n| grok-6-beta (Beta) | 1M | $1 | $1 | $1 |').length, 1);
  assert.deepEqual(parse.minimax('| **MiniMax-M4** | \\$0.80 | \\$3.10 | \\$0.05 |\n| **MiniMax-M4-Highspeed** | \\$1.60 | \\$6.20 | \\$0.10 |'), [{ name: 'MiniMax M4', miss: 0.8, out: 3.1, hit: 0.05, write: 0.8 }]);
  assert.deepEqual(parseVideo.kling('| Kling 4.0 | No Input Video (x) | y | - | 1.0 Unit ($0.157) /s | 1.5 Units ($0.235) /s | z |')[0].price, { '480p': undefined, '720p': 0.157, '1080p': 0.235 });
});
