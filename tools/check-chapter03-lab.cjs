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

// 简化位置向量 1/2 只影响相加和拼向量；乘法用的真实座位 3/20 不被 P 改写。
const unit = { posMode: 'unit', p30: 0, p31: 1, p200: 0, p201: 2 };
assert.strictEqual(value({ ...unit, method: 'mul', read: 'secondAdd' }), 40);
assert.strictEqual(swappedValue({ ...unit, method: 'mul', read: 'secondAdd' }), 6);
assert.strictEqual(value({ ...unit, method: 'add', read: 'secondAdd' }), 5);
assert.strictEqual(swappedValue({ ...unit, method: 'add', read: 'secondAdd' }), 5);
assert.strictEqual(value({ ...unit, method: 'add', read: 'secondSquare' }), 17);
assert.strictEqual(swappedValue({ ...unit, method: 'add', read: 'secondSquare' }), 13);

// 拼接方案读取自己的位置格：第二格内容 × 最后一格位置。
assert.strictEqual(value({ method: 'catp', read: 'epProduct' }), 40);
assert.strictEqual(swappedValue({ method: 'catp', read: 'epProduct' }), 6);
// 回归串扰：P20 被改成自定义 [1,1]，拼座位号仍拼真实 20；同一组 P 对相加生效。
assert.strictEqual(value({ method: 'catp', read: 'epProduct', posMode: 'custom', p30: 0, p31: 0, p200: 1, p201: 1 }), 40);
assert.strictEqual(value({ method: 'add', read: 'secondAdd', posMode: 'custom', p30: 0, p31: 0, p200: 1, p201: 1 }), 3);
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

// 数值打包编码挑战：X1 = a + Kp，内容 a∈[0,A) 整数，p 从 1 开始。
assert.strictEqual(lab.packValue(1, 50, 2), 101);
assert.strictEqual(lab.packValue(51, 50, 1), 101);
assert.strictEqual(lab.isPackCollision(1, 2, 51, 1, 50), true);
assert.strictEqual(lab.isPackCollision(1, 2, 1, 2, 50), false); // 同一输入不算碰撞
assert.strictEqual(lab.isPackCollision(1, 2, 2, 1, 100), false);

// A=100、K=50：电脑应能构造 (1,2)=101=(51,1)。
const ceBad = lab.findPackingCounterexample(100, 50, 20);
assert.strictEqual(ceBad.found, true);
assert.strictEqual(
  lab.packValue(ceBad.left.a, 50, ceBad.left.p),
  lab.packValue(ceBad.right.a, 50, ceBad.right.p));
assert.ok(ceBad.left.a !== ceBad.right.a || ceBad.left.p !== ceBad.right.p);

// K=A-1 时只能用 aLow=0：(0,2)=2K=(K,1)。
const ceEdge = lab.findPackingCounterexample(100, 99, 2);
assert.strictEqual(ceEdge.found, true);
assert.deepStrictEqual(ceEdge.left, { a: 0, p: 2 });
assert.deepStrictEqual(ceEdge.right, { a: 99, p: 1 });

// K>=A：数学保证，找不到跨座位反例。
const ceOk = lab.findPackingCounterexample(100, 100, 20);
assert.strictEqual(ceOk.found, false);
assert.strictEqual(ceOk.guaranteed, true);
assert.strictEqual(lab.packingGuarantee(100, 100).guaranteed, true);
assert.strictEqual(lab.packingGuarantee(100, 99).guaranteed, false);

// 只有一个座位且 K<A：不构造，但也不能谎称一般保证成立。
const ceOneSeat = lab.findPackingCounterexample(100, 50, 1);
assert.strictEqual(ceOneSeat.found, false);
assert.strictEqual(ceOneSeat.guaranteed, false);
assert.strictEqual(ceOneSeat.reason, 'too-few-seats');

// 反推：a<K、整数座位、精确运算时 p=floor(X/K)、a=X-Kp。
assert.deepStrictEqual(lab.decodePacked(201, 100), { p: 2, a: 1 });
assert.deepStrictEqual(lab.decodePacked(101, 100), { p: 1, a: 1 });

// 枚举：K=50 有重复；K=100 时 100*20 个组合全部不同。
const enumBad = lab.enumeratePacking(100, 50, 20);
assert.ok(enumBad.collisionInputs > 0);
assert.strictEqual(enumBad.total, 2000);
const enumOk = lab.enumeratePacking(100, 100, 20);
assert.strictEqual(enumOk.collisionInputs, 0);
assert.strictEqual(enumOk.distinct, enumOk.total);
assert.strictEqual(enumOk.total, 2000);

console.log('chapter03-lab assertions passed');
