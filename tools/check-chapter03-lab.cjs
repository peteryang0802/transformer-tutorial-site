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

console.log('chapter03-lab assertions passed');
