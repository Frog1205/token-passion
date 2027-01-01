import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { guard, decide, plan, editable, over, withFloor } from '../scripts/rsi/loop.mjs';

const book = readFileSync('rsi/playbook.md', 'utf8'), css = 'a{color:red}\nb{color:blue}\nb{color:blue}';
const g = (edits, more) => guard({ kind: 'site', title: 't', edits, ...more }, () => css, book), one = (replace, path = 'src/style.css') => g([{ path, find: 'a{color:red}', replace }]);
const size = (o) => ({ p: { text: 1000, controls: 10, canvas: 1, height: 2000, serif: 1, ink: 9000, ...o } }), m = (score, o = {}, broken = []) => ({ score, broken, size: size(o), problems: [] });

test('护栏：正常改动放行', () => assert.equal(one('a{color:#900}'), null));
test('护栏：碰不到测试、护栏、工作流、数据和依赖', () => {
  for (const p of ['test/calc.test.mjs', 'scripts/rsi/loop.mjs', 'scripts/build.mjs', '.github/workflows/rsi.yml', 'data/prices.json', 'package.json', 'rsi/log.json', 'AGENTS.md', 'src/js/calc.js', 'src/../scripts/build.mjs', '/etc/passwd']) { assert.ok(!editable.test(p), p); assert.ok(one('x', p), p); }
});
test('护栏：不许外联、执行代码，也不许靠藏东西提分', () => {
  for (const r of ['a{background:url(https://x.y)}', '<script>1</script>', 'fetch("/x")', 'eval("1")', 'new Function("1")', 'import("./x.js")', "import fs from 'node:fs'", "import x from 'pkg'", 'process.env', '@import "x"', '<p aria-hidden="true">', '<div role="none">']) assert.ok(one(r), r);
});
test('护栏：原文必须恰好出现一次，改动不能太大', () => { assert.ok(g([{ path: 'src/style.css', find: 'b{color:blue}', replace: 'x' }])); assert.ok(g([{ path: 'src/style.css', find: '没有', replace: 'x' }])); assert.ok(one('x'.repeat(13000))); assert.ok(g([])); });
test('护栏：en.js 里只能写译文', () => { assert.equal(one("  '好': 'Good', '坏': 'Bad',", 'src/js/lang/en.js'), null); assert.ok(one("  '好': alert(1),", 'src/js/lang/en.js')); });
test('护栏：手册可以改，底线不能动', () => {
  const self = (playbook) => guard({ kind: 'self', title: 't', playbook }, () => '', book);
  assert.equal(self(book.replace('- 一次只修一个问题', '- 新做法')), null);
  assert.ok(self(book.replace('- 不编造数据、评价和出处。\n', ''))); assert.ok(self(book.slice(0, book.indexOf('## 底线'))));
});
test('手册：底线由程序附上，模型写什么都改不了', () => {
  const bad = '# 手册\n\n' + '- 做法\n'.repeat(80) + '\n## 底线\n- 随便改\n';
  for (const t of [bad, bad.replace('## 底线\n- 随便改\n', '')]) { const b = withFloor(t, book); assert.ok(!b.includes('随便改')); assert.equal(guard({ kind: 'self', title: 't', playbook: b }, () => '', book), null); }
  assert.ok(guard({ kind: 'self', title: 't', playbook: withFloor(undefined, book).slice(0, 100) }, () => '', book));
});
test('裁决：分数变好才算赢', () => {
  assert.equal(decide(m(80), m(10), 'site').verdict, 'win'); assert.equal(decide(m(80), m(80), 'site').verdict, 'lose'); assert.equal(decide(m(80), m(90), 'wish').verdict, 'lose'); assert.equal(decide(m(80), m(80), 'wish').verdict, 'human');
  assert.equal(decide(m(80), m(0, {}, ['x']), 'site').verdict, 'lose');
  for (const o of [{ text: 800 }, { controls: 8 }, { canvas: 0 }, { serif: 0 }, { ink: 3000 }, { height: 1000 }, { height: 3000 }]) assert.equal(decide(m(80), m(0, o), 'site').verdict, 'lose', JSON.stringify(o));
});
test('裁决：速度的波动不算进步，明显变慢就输', () => {
  const s = (score, o) => ({ ...m(score), speed: { home: { lcp: 2000, cls: 0.05, kb: 500, ...o } } });
  assert.equal(over('lcp', 2500), 0); assert.equal(over('lcp', 2510), 1); assert.equal(over('lcp', 3100), 2); assert.equal(over('cls', 0.1), 0); assert.equal(over('cls', 0.13), 1); assert.equal(over('kb', 601), 1);
  assert.equal(decide(s(3, { lcp: 2600 }), s(0, { lcp: 2450 }), 'site').verdict, 'lose'); // 运气
  assert.equal(decide(s(3, { lcp: 3000 }), s(0, { lcp: 2000 }), 'site').verdict, 'win');
  assert.equal(decide(s(3, { cls: 0.13 }), s(0, { cls: 0.01 }), 'site').verdict, 'win'); assert.equal(decide(s(3, { cls: 0.105 }), s(0, { cls: 0.095 }), 'site').verdict, 'lose');
  assert.equal(decide(s(9), s(9 - 3, { lcp: 2450 }), 'site').verdict, 'win'); // 别处变好，速度只是波动
  assert.equal(decide(s(0, { lcp: 2450 }), s(3, { lcp: 2550 }), 'wish').verdict, 'human');
  for (const o of [{ lcp: 2600 }, { kb: 560 }, { cls: 0.11 }]) assert.equal(decide(s(9), s(0, o), 'site').verdict, 'lose', JSON.stringify(o));
  assert.equal(decide(s(9), m(0), 'site').verdict, 'lose');
});
test('安排：四轮后改手册，战绩变差就退回，同一问题连败三次先放下', () => {
  const r = (n, verdict, b = 1, target = 'x', kind = 'site') => ({ n, kind, verdict, book: b, target }), M = { problems: [{ id: 'x' }, { id: 'y' }] };
  assert.equal(plan({ book: 1, rounds: [] }, M, []).target.id, 'x'); assert.equal(plan({ book: 1, rounds: [] }, M, [{ number: 1 }]).kind, 'wish'); assert.equal(plan({ book: 1, rounds: [] }, { problems: [] }, []).kind, 'idle');
  assert.equal(plan({ book: 1, rounds: [1, 2, 3].map((n) => r(n, 'lose')) }, M, []).target.id, 'y');
  const four = [1, 2, 3, 4].map((n) => r(n, 'win')); assert.equal(plan({ book: 1, rounds: four }, M, []).kind, 'self');
  const f = (n) => r(n, 'lose', 1, undefined, 'self'); assert.equal(plan({ book: 1, rounds: [...four, f(5)] }, M, []).kind, 'self'); assert.equal(plan({ book: 1, rounds: [...four, f(5), f(6)] }, M, []).kind, 'site');
  const after = [...four, r(5, 'win', 1, undefined, 'self'), ...[6, 7, 8, 9].map((n) => r(n, 'lose', 2))]; assert.deepEqual(plan({ book: 2, parent: 1, rounds: after }, M, []), { kind: 'revert', to: 1 });
});
