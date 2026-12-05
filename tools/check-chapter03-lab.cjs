#!/usr/bin/env node
'use strict';

const assert = require('assert');
const lab = require('../js/chapter03-lab.js');

function value(opts) {
  return lab.computePair(opts).a.value;
}
function swappedValue(opts) {
  return lab.computePair(opts).b.value;
}

// 课文默认位置：人物交换，座位 3/20 不交换。
assert.deepStrictEqual(value({ method: 'mul', read: 'sum' }), [23, 40]);
assert.deepStrictEqual(swappedValue({ method: 'mul', read: 'sum' }), [23, 6]);

assert.deepStrictEqual(value({ method: 'add', read: 'sum' }), [2, 3]);
assert.deepStrictEqual(swappedValue({ method: 'add', read: 'sum' }), [2, 3]);
assert.strictEqual(value({ method: 'add', read: 'secondSquare' }), 9);
assert.strictEqual(swappedValue({ method: 'add', read: 'secondSquare' }), 5);

// P20 变体：[0,0] 无区别；[0,2] 差异扩大。
assert.strictEqual(value({ method: 'add', read: 'secondSquare', p201: 0 }), 4);
assert.strictEqual(swappedValue({ method: 'add', read: 'secondSquare', p201: 0 }), 4);
assert.strictEqual(value({ method: 'add', read: 'secondSquare', p201: 2 }), 16);
assert.strictEqual(swappedValue({ method: 'add', read: 'secondSquare', p201: 2 }), 8);

// 统一简化位置 1/2，控制变量。
const unit = { posMode: 'unit', p30: 0, p31: 1, p200: 0, p201: 2 };
assert.strictEqual(value({ ...unit, method: 'mul', read: 'secondAdd' }), 4);
assert.strictEqual(swappedValue({ ...unit, method: 'mul', read: 'secondAdd' }), 2);
assert.strictEqual(value({ ...unit, method: 'add', read: 'secondAdd' }), 5);
assert.strictEqual(swappedValue({ ...unit, method: 'add', read: 'secondAdd' }), 5);
assert.strictEqual(value({ ...unit, method: 'add', read: 'secondSquare' }), 17);
assert.strictEqual(swappedValue({ ...unit, method: 'add', read: 'secondSquare' }), 13);

// 拼接方案读取自己的位置格：第二格内容 × 最后一格位置。
assert.strictEqual(value({ method: 'catp', read: 'epProduct' }), 40);
assert.strictEqual(swappedValue({ method: 'catp', read: 'epProduct' }), 6);
assert.strictEqual(value({ ...unit, method: 'catv', read: 'epProduct' }), 4);
assert.strictEqual(swappedValue({ ...unit, method: 'catv', read: 'epProduct' }), 2);

// 交换后仍然是妹妹坐第3位、小明坐第20位。
const pair = lab.computePair({ swapped: true });
assert.deepStrictEqual(pair.b.rows.map(r => [r.name, r.seat]), [['妹妹', 3], ['小明', 20]]);

// 写入视图不做汇总；默认方法下两个人换位置后都应改变。
const writeA = lab.computePair({ read: 'rows' });
assert.strictEqual(writeA.a.rows[0].name, '小明');
assert.deepStrictEqual(writeA.a.rows[0].row, [1, 0]);
assert.deepStrictEqual(writeA.a.rows[1].row, [1, 3]);

// 碰撞实验：[0,1] 有两组重复；改成 0.5 后六种组合全部错开。
const collisionBefore = lab.computeCollisions([0, 0], [0, 1]);
assert.strictEqual(collisionBefore.total, 6);
assert.strictEqual(collisionBefore.distinct, 4);
assert.strictEqual(collisionBefore.collisionGroups, 2);
const collisionFixed = lab.computeCollisions([0, 0], [0, 0.5]);
assert.strictEqual(collisionFixed.distinct, 6);
assert.strictEqual(collisionFixed.collisionGroups, 0);
assert.strictEqual(collisionFixed.minDistance, 0.5);

const collisionFirstAxis = lab.computeCollisions([0, 0], [1, 0]);
assert.strictEqual(collisionFirstAxis.distinct, 6);
assert.strictEqual(collisionFirstAxis.collisionGroups, 0);
assert.strictEqual(collisionFirstAxis.minDistance, 1);
assert.deepStrictEqual(collisionFirstAxis.rows[0].at20, [2, 0]);

[
  { p31: -0.9, p201: 0.1, distinct: 4, groups: 2 },
  { p31: -0.8, p201: 0.2, distinct: 4, groups: 2 },
  { p31: 0, p201: 0, distinct: 3, groups: 3 }
].forEach(({ p31, p201, distinct, groups }) => {
  const result = lab.computeCollisions([0, p31], [0, p201]);
  assert.strictEqual(result.distinct, distinct, `distinct for ${p31}/${p201}`);
  assert.strictEqual(result.collisionGroups, groups, `groups for ${p31}/${p201}`);
});

// P0 回归：自定义位置下逐格求和，加法交换律应成立。
// 两个位置的第二格各取 0..1、步长 0.1，共 121 组；
// 浮点累加可能得到 2.8000000000000003 与 2.8，页面必须按容差判为相同。
let stringFalseMismatch = 0;
for (let i = 0; i <= 10; i++) {
  for (let j = 0; j <= 10; j++) {
    const p31 = i / 10, p201 = j / 10;
    const opts = {
      method: 'add', read: 'sum', posMode: 'free',
      p30: 0, p31, p200: 0, p201
    };
    const pair = lab.computePair(opts);
    assert.ok(pair.same === true,
      `add/sum P3=[0,${p31}] P20=[0,${p201}] 应判相同：${JSON.stringify(pair.a.value)} vs ${JSON.stringify(pair.b.value)}`);
    pair.a.value.forEach((x, k) => {
      assert.ok(Math.abs(x - pair.b.value[k]) < 1e-9, `第 ${k} 格超容差`);
    });
    // 旧的字符串完全相等判据在这些组合上确实会误判，证明本回归有效。
    const sig = v => v.map(String).join(',');
    if (sig(pair.a.value) !== sig(pair.b.value)) stringFalseMismatch++;
  }
}
assert.ok(stringFalseMismatch > 0, '这组数据本应能复现旧字符串判等的浮点误判');

// 正对照：真正不同的汇总不能被容差误判为相同。
assert.strictEqual(lab.computePair({ method: 'mul', read: 'sum' }).same, false);
assert.strictEqual(lab.computePair({ method: 'add', read: 'secondSquare' }).same, false);
assert.strictEqual(
  lab.computePair({ method: 'add', read: 'secondSquare', p201: 0 }).same, true);

console.log('chapter03-lab assertions passed');
