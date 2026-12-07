#!/usr/bin/env node
'use strict';

const assert = require('assert');
const DATA = require('../js/foundation-data.js');
const lab = require('../js/chapter04-lab.js');
const ch03 = require('../js/chapter03-lab.js');

// —— 统一基础数据表 ——
assert.deepStrictEqual(DATA.card('xiaoMing'), [1, 0, 3]);
assert.deepStrictEqual(DATA.card('meiMei'), [1, 2, 20]);
assert.deepStrictEqual(DATA.card('jiang'), [2, 0, 28]);
assert.deepStrictEqual(DATA.card('du'), [0, 2, 28]);
assert.deepStrictEqual(DATA.card('zheGe'), [4, 0, 29]);
assert.deepStrictEqual(DATA.card('guShi'), [1, 1, 30]);

// 交换座位是假设场景：内容跟人走，座位号留在原地。
assert.deepStrictEqual([DATA.rows.xiaoMing.e[0], DATA.rows.xiaoMing.e[1], 20], [1, 0, 20]);
const swappedCatp = ch03.computePair({ method: 'catp', swapped: true, read: 'rows' });
assert.deepStrictEqual(swappedCatp.b.rows.map(r => r.row), [[1, 2, 3], [1, 0, 20]]);

// —— 发现一：三格一起平均，位置被加坏 ——
const allPass = lab.compute({ mode: 'all', word: 'jiang' });
assert.deepStrictEqual(allPass.meanContent, [3, 0]);
assert.strictEqual(allPass.meanPosition, 28.5);
assert.deepStrictEqual(allPass.delta, [3, 0, 28.5]);
assert.deepStrictEqual(allPass.result, [4, 1, 58.5]);
assert.strictEqual(allPass.positionKept, false);

// —— 默认只传内容，行号单独保留 ——
assert.strictEqual(lab.defaults().mode, 'content');
const content = lab.compute();
assert.deepStrictEqual(content.delta, [3, 0, 0]);
assert.deepStrictEqual(content.result, [4, 1, 30]);
assert.strictEqual(content.positionKept, true);

// —— 讲换成读 ——
const read = lab.compute({ mode: 'content', word: 'du' });
assert.deepStrictEqual(read.meanContent, [2, 1]);
assert.deepStrictEqual(read.result, [3, 2, 30]);

// —— 发现三：距离权重 70/30，交换后顺序重要 ——
const distOriginal = lab.compute({ mode: 'distance', wNear: 0.7, swapped: false });
assert.deepStrictEqual(distOriginal.far.token, '讲');
assert.deepStrictEqual(distOriginal.near.token, '这个');
assert.deepStrictEqual(distOriginal.meanContent, [3.4, 0]);
assert.deepStrictEqual(distOriginal.result, [4.4, 1, 30]);

const distSwapped = lab.compute({ mode: 'distance', wNear: 0.7, swapped: true });
assert.deepStrictEqual(distSwapped.far.token, '这个');
assert.deepStrictEqual(distSwapped.near.token, '讲');
assert.deepStrictEqual(distSwapped.meanContent, [2.6, 0]);
assert.deepStrictEqual(distSwapped.result, [3.6, 1, 30]);

// 等权时交换不改变内容平均。
const eqOriginal = lab.compute({ mode: 'content', swapped: false });
const eqSwapped = lab.compute({ mode: 'content', swapped: true });
assert.deepStrictEqual(eqOriginal.meanContent, [3, 0]);
assert.deepStrictEqual(eqSwapped.meanContent, [3, 0]);

// —— 座位牌留在原地：交换只换“谁坐在槽里”，座位/距离/权重不跟着词走 ——
for (const swapped of [false, true]) {
  for (let w = 0; w <= 1.0001; w += 0.05) {
    const r = lab.compute({ mode: 'distance', wNear: w, swapped });
    assert.strictEqual(r.farPosition, 28, '远槽座位恒为 28');
    assert.strictEqual(r.nearPosition, 29, '近槽座位恒为 29');
    assert.strictEqual(r.currentPosition, 30, '当前词座位恒为 30');
    assert.strictEqual(r.far.p, 28, '远邻显示座位必须是槽位 28');
    assert.strictEqual(r.near.p, 29, '近邻显示座位必须是槽位 29');
    // p_bar = 28(1-w) + 29w = 28 + w，与交换无关。
    const expectedP = Math.round((28 + w) * 100) / 100;
    assert.ok(Math.abs(r.meanPosition - expectedP) < 1e-9,
      `位置加权均值应为 ${expectedP}，实得 ${r.meanPosition}（swapped=${swapped}, w=${w}）`);
    // distance 模式位置格不传递，当前行第三格仍是 30。
    assert.strictEqual(r.result[2], 30);
  }
}

// 默认 70/30：交换前后座位都没动，位置加权均值都是 28*0.3+29*0.7=28.7。
assert.strictEqual(lab.compute({ mode: 'distance', wNear: 0.7, swapped: false }).meanPosition, 28.7);
assert.strictEqual(lab.compute({ mode: 'distance', wNear: 0.7, swapped: true }).meanPosition, 28.7);

// all 等权错误示范：交换前后被平均的座位都是 (28+29)/2=28.5，故事第三格都被加成 58.5。
const allOriginal = lab.compute({ mode: 'all', swapped: false });
const allSwapped = lab.compute({ mode: 'all', swapped: true });
assert.strictEqual(allOriginal.meanPosition, 28.5);
assert.strictEqual(allSwapped.meanPosition, 28.5);
assert.deepStrictEqual(allSwapped.result, [4, 1, 58.5]);

// 交换后“这个”坐到第 28 位、“讲”坐到第 29 位；homeP 记录它们在原句的座位。
const swappedSlots = lab.compute({ mode: 'distance', swapped: true });
assert.strictEqual(swappedSlots.far.token, '这个');
assert.strictEqual(swappedSlots.far.p, 28);
assert.strictEqual(swappedSlots.far.homeP, 29);
assert.strictEqual(swappedSlots.near.token, '讲');
assert.strictEqual(swappedSlots.near.p, 29);
assert.strictEqual(swappedSlots.near.homeP, 28);

// “讲/读”是同位置对照句，不参与两人交换；即便误传 swapped 也应被忽略。
const duForced = lab.compute({ word: 'du', swapped: true });
assert.strictEqual(duForced.far.token, '读');
assert.strictEqual(duForced.near.token, '这个');

// —— 自主发现的数学内核：交换前后内容差 X1-X2=(2w-1)(B-A) ——
// A=远邻内容 [2,0]，B=近邻内容 [4,0]。
// w=0.5 时差为 0（交换无差异）；A≠B 且 w≠0.5 时才有非零差异。
for (let w = 0; w <= 1.0001; w += 0.05) {
  const x1 = lab.compute({ mode: 'distance', wNear: w, swapped: false }).meanContent;
  const x2 = lab.compute({ mode: 'distance', wNear: w, swapped: true }).meanContent;
  const expectedDiff = (2 * w - 1) * (4 - 2); // 只有第一维非零
  assert.ok(Math.abs((x1[0] - x2[0]) - expectedDiff) < 0.011,
    `内容差公式不成立 w=${w}：实得 ${x1[0] - x2[0]}，期望 ${expectedDiff}`);
  assert.ok(Math.abs(x1[1] - x2[1]) < 0.011);
}

// —— 关闭邻居贡献：故事原样 ——
const closed = lab.compute({ mode: 'distance', enabled: false, wNear: 0.7 });
assert.deepStrictEqual(closed.delta, [0, 0, 0]);
assert.deepStrictEqual(closed.result, [1, 1, 30]);

// —— 属性不变量：当前教学模型第三格永久保存原始座位 ——
// 只要不进入“全格传递”的错误示范，无论讲/读、是否交换、权重多少、是否启用，
// 每次内容更新后 X'_{i,3} = X_{i,3} = 30。
for (const word of ['jiang', 'du']) {
  for (const swapped of [false, true]) {
    for (let w = 0; w <= 1.0001; w += 0.1) {
      for (const enabled of [true, false]) {
        const r = lab.compute({ mode: 'distance', word, swapped, wNear: w, enabled });
        assert.strictEqual(r.result[2], 30,
          `第三格必须恒为30：word=${word} swapped=${swapped} w=${w} enabled=${enabled} got=${r.result[2]}`);
      }
    }
    const c = lab.compute({ mode: 'content', word, swapped });
    assert.strictEqual(c.result[2], 30);
  }
}

// —— 动态解释铁律：结论必须来自当前计算，不能在等权时还写“跟着变” ——
function feedbackFor(w, swapped, word) {
  word = word || 'jiang';
  const before = lab.compute({ mode: 'distance', word, wNear: w, swapped: false });
  const after = lab.compute({ mode: 'distance', word, wNear: w, swapped: true });
  const current = swapped ? after : before;
  return lab.feedback({
    wNear: w, swapped, word, before, after,
    farToken: current.far.token, nearToken: current.near.token
  });
}

const fHalfSwapped = feedbackFor(0.5, true);
assert(/完全相同/.test(fHalfSwapped), 'w=0.5 应告诉读者结果相同：' + fHalfSwapped);
assert(!/跟着变|顺序重新变得重要/.test(fHalfSwapped), 'w=0.5 不得再说结果跟着变');
assert(/\[4, 1\]/.test(fHalfSwapped), 'w=0.5 应只显示实际的两格内容');

const fHalfOriginal = feedbackFor(0.5, false);
assert(/完全相同/.test(fHalfOriginal));

const f70Swapped = feedbackFor(0.7, true);
assert(/3\.6/.test(f70Swapped) && /4\.4/.test(f70Swapped), 'w=0.7 交换应同时出现 4.4 与 3.6');
const f70Original = feedbackFor(0.7, false);
assert(/4\.4/.test(f70Original) && /3\.6/.test(f70Original));

assert(/只有最近/.test(feedbackFor(1, false)), 'w=1 提示只有近邻');
assert(/只有最远/.test(feedbackFor(0, false)), 'w=0 提示只有远邻');
assert(/远邻比近邻更重要/.test(feedbackFor(0.3, false)), 'w<0.5 引导思考远邻更重要');
assert(/同一个位置|不做两人交换/.test(feedbackFor(0.7, false, 'du')), '读句切换不能再出现讲/这个交换文案');

console.log('chapter04-lab assertions passed');
