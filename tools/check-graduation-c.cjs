#!/usr/bin/env node
/*
 * 方案 C 毕业实验数值验收（M2）。
 * 期望基准来自 python3 实跑生成的 tools/fixtures/planc-params.json
 * （生成：node tools/build-planc-fixture.cjs）。
 * 这里用 JS 真实前向复算，不读预存分数；λ 区间等只在本测试锁定，
 * 不写进读者可见主线文案。
 */
'use strict';
const path = require('path');
const fs = require('fs');
const P = require('./fixtures/planc-params.json');
const core = require('../js/graduation-c-core.js');

let failures = 0;
function ok(name, cond, extra) {
  if (cond) {
    console.log('  ok - ' + name);
  } else {
    failures++;
    console.error('  FAIL - ' + name + (extra ? '\n' + extra : ''));
  }
}
function approx(a, b, tol) { return Math.abs(a - b) <= tol; }
const SIS = 17, XM = 2;
const src = P.model.sourceIds;
const swp = core.swapPositions(src, P.constants.swapPositions);
const fit = k => P.calib[k].fit;

console.log('[结构与维度]');
ok('词表 28', P.model.vocab.length === 28);
ok('源句 31', src.length === 31);
ok('E 28×4', P.model.E.length === 28 && P.model.E[0].length === 4);
ok('WOut 4×28', P.model.WOut.length === 4 && P.model.WOut[0].length === 28);
ok('W_inA 5×4 且无 bias', P.inA.W.length === 5 && P.inA.W[0].length === 4 && P.inA.bias === null);
ok('前缀 [27,12,13,14]', JSON.stringify(P.constants.prefix) === '[27,12,13,14]');

console.log('[B 相加：λ=1 校准点]');
{
  const a = core.firstStep(src, { entry: 'B', lambda: 1, fit: fit('B') });
  const b = core.firstStep(swp, { entry: 'B', lambda: 1, fit: fit('B') });
  ok('原句 妹妹≈2', approx(a.z[SIS], 2.0, 1e-3), a.z[SIS]);
  ok('原句 小明≈0', approx(a.z[XM], 0.0, 1e-3), a.z[XM]);
  ok('交换句 妹妹≈0', approx(b.z[SIS], 0.0, 1e-3), b.z[SIS]);
  ok('交换句 小明≈2', approx(b.z[XM], 2.0, 1e-3), b.z[XM]);
  ok('原句选妹妹', a.best === SIS, 'best=' + a.best);
  ok('交换句选小明', b.best === XM, 'best=' + b.best);
  const d = core.vectorNorm(core.vectorDiff(a.y, b.y));
  ok('首步距离≈0.004804', approx(d, 0.004804, 2e-5), d);
}

console.log('[B 相加：λ=0 清零回归第18篇]');
{
  const a = core.firstStep(src, { entry: 'B', lambda: 0, fit: fit('B') });
  const b = core.firstStep(swp, { entry: 'B', lambda: 0, fit: fit('B') });
  ok('妹妹 13.6162', approx(a.z[SIS], 13.6162, 1e-2), a.z[SIS]);
  ok('小明 -11.3892', approx(a.z[XM], -11.3892, 1e-2), a.z[XM]);
  ok('两句首步距离为0', core.maxAbsDiff(a.y, b.y) < 1e-9);
  ok('两句都选妹妹', a.best === SIS && b.best === SIS);
}

console.log('[λ 41 档：开放区间内部锁定，勿写入 UI 剧透]');
{
  let lo = null, hi = null, firstCorrect = null, firstOrigFlip = null;
  for (let k = 0; k <= 40; k++) {
    const lam = k * 0.05;
    const a = core.firstStep(src, { entry: 'B', lambda: lam, fit: fit('B') });
    const b = core.firstStep(swp, { entry: 'B', lambda: lam, fit: fit('B') });
    const correct = a.best === SIS && b.best === XM;
    if (correct) { if (lo === null) { lo = lam; firstCorrect = lam; } hi = lam; }
    if (firstCorrect !== null && firstOrigFlip === null && a.best !== SIS) firstOrigFlip = lam;
    if (lam === 0.85) ok('0.85 交换句仍选妹妹', b.best === SIS, 'b=' + b.best);
    if (lam === 0.90) ok('0.90 首次正确对调', a.best === SIS && b.best === XM);
    if (lam === 1.20) ok('1.20 原句反向翻成小明', a.best === XM && b.best === XM);
  }
  ok('正确离散区间 [0.90,1.15]', approx(lo, 0.9, 1e-9) && approx(hi, 1.15, 1e-9), `[${lo},${hi}]`);
  ok('首次正确 0.90 / 原句首次翻错 1.20',
    approx(firstCorrect, 0.9, 1e-9) && approx(firstOrigFlip, 1.2, 1e-9),
    `${firstCorrect}/${firstOrigFlip}`);
}

console.log('[C 无位置：置换不变、秩3、残差2、并列]');
{
  const meta = P.calib.C;
  ok('rank=3', meta.rank === 3, String(meta.rank));
  ok('残差范数=2.0', approx(meta.residualNorm, 2.0, 1e-6), meta.residualNorm);
  ok('最大权重≈5.995 / 偏置≈2.978',
    approx(meta.maxW, 5.995, 5e-3) && approx(meta.maxB, 2.978, 5e-3),
    `${meta.maxW}/${meta.maxB}`);
  const a = core.firstStep(src, { entry: 'C', fit: fit('C') });
  const b = core.firstStep(swp, { entry: 'C', fit: fit('C') });
  ok('原/交 y 相同 (<1e-10)', core.maxAbsDiff(a.y, b.y) < 1e-10);
  ok('原/交 logits 相同', core.maxAbsDiff(a.z, b.z) < 1e-8);
  ok('妹妹≈1 小明≈1', approx(a.z[SIS], 1, 1e-3) && approx(a.z[XM], 1, 1e-3),
    `${a.z[SIS]}/${a.z[XM]}`);
  ok('并列组含妹妹和小明', a.tied.includes(SIS) && a.tied.includes(XM), JSON.stringify(a.tied));
  ok('确定性选词取较小 id=小明(2)', a.best === XM, 'best=' + a.best);
  const pred = meta.prefixPred;
  ok('Python 第1/3行首步拟合均为 (妹1,明1)',
    approx(pred[0][0], 1, 1e-4) && approx(pred[0][1], 1, 1e-4) &&
    approx(pred[1][0], 1, 1e-4) && approx(pred[1][1], 1, 1e-4),
    JSON.stringify(pred));
  const gen = core.generate(src, { entry: 'C', fit: fit('C') });
  ok('贪心生成首词为小明(并列规则)', gen.steps[0].id === XM);
}

console.log('[A 拼接：可分、秩4、残差≈0]');
{
  const meta = P.calib.A;
  ok('rank=4', meta.rank === 4);
  ok('残差≈0 (<1e-8)', meta.residualNorm < 1e-8, String(meta.residualNorm));
  ok('系数 575.997/751.816',
    approx(meta.maxW, 575.997, 5e-3) && approx(meta.maxB, 751.816, 5e-3));
  const a = core.firstStep(src, { entry: 'A', fit: fit('A') });
  const b = core.firstStep(swp, { entry: 'A', fit: fit('A') });
  ok('原句妹妹 / 交换句小明', a.best === SIS && b.best === XM, `${a.best}/${b.best}`);
  const d = core.vectorNorm(core.vectorDiff(a.y, b.y));
  ok('首步距离≈0.002916', approx(d, 0.002916, 2e-5), d);
  ok('第1/3行不再相同 (rowDiff>1e-4)', meta.prefixRowDiff > 1e-4, String(meta.prefixRowDiff));
}

console.log('[A0 公平对照：拿掉位置项后恢复等变]');
{
  const meta = P.calib.A0;
  ok('A0 rank=3 / 残差2', meta.rank === 3 && approx(meta.residualNorm, 2, 1e-6));
  const a = core.firstStep(src, { entry: 'A0', fit: fit('A0') });
  const b = core.firstStep(swp, { entry: 'A0', fit: fit('A0') });
  ok('A0 原/交 y 相同 (<1e-8)', core.maxAbsDiff(a.y, b.y) < 1e-8,
    String(core.maxAbsDiff(a.y, b.y)));
}

console.log('[集合任务：计数器 + C 二分类头 + 换序不变]');
{
  const ids = P.presence.sentenceIds;
  const labels = P.presence.labels;
  const scores = ids.map(s => core.presenceScore(s));
  scores.forEach((r, i) => {
    ok(`句${i + 1} 标签${labels[i] > 0 ? '有' : '无'}`, r.label === labels[i],
      `score=${r.score.toFixed(3)}`);
  });
  ok('有句分数为正、无句为负',
    scores[0].score > 0 && scores[1].score > 0 && scores[2].score < 0 && scores[3].score < 0);
  ok('S1/S2 表示相同', core.maxAbsDiff(scores[0].y, scores[1].y) < 1e-9);
  ok('S3/S4 表示相同', core.maxAbsDiff(scores[2].y, scores[3].y) < 1e-9);
  const perm = [4, 0, 5, 2, 1, 3];
  const shuffled = ids[0].map((_, i) => ids[0][perm[i]]);
  const r0 = core.presenceScore(ids[0]);
  const rs = core.presenceScore(shuffled);
  ok('任意换序分类不变', approx(r0.score, rs.score, 1e-6) && rs.label === 1);
  ok('计数器：有=1 / 无=0',
    core.countToken(ids[0], SIS) === 1 && core.countToken(ids[2], SIS) === 0);
  ok('二分类头 rank=2、精确拟合', P.presence.rank === 2 &&
    P.presence.pred.every((v, i) => approx(v, labels[i], 1e-4)));
}

console.log('[集合泛化反例：锁定参数下的已知失败，禁止换种子/加样本消灭]');
{
  // “X 把书借给了 Y”；孩子 id=23，不在四个校准句的人物里。
  const role = (x, y) => [x, 3, 12, 13, 14, y];
  const score = (x, y) => core.presenceScore(role(x, y)).score;
  // 这些是真实前向结果。正确答案：含妹妹(17)为有，否则无。
  ok('妈妈→妹妹 +0.450（有，正确）', approx(score(4, 17), 0.449567, 5e-3));
  ok('妹妹→孩子 +5.051（有，正确）', approx(score(17, 23), 5.05099, 5e-3));
  ok('小明→孩子 +3.732（实际误判为有）', approx(score(2, 23), 3.731888, 5e-3) && score(2, 23) > 0);
  ok('妈妈→孩子 +3.085（实际误判为有）', approx(score(4, 23), 3.084952, 5e-3) && score(4, 23) > 0);
  // 交换人物（多重集不变）分数完全相同：稳定地对，也稳定地错。
  const a = score(2, 23), b = score(23, 2);
  ok('小明/孩子 交换后分数相同', approx(a, b, 1e-6), `${a}/${b}`);
  // 简单计数器对全部新组合都正确，包括机器翻车的孩子句。
  const cases = [[2, 17, 1], [17, 2, 1], [2, 4, 0], [4, 2, 0], [4, 17, 1],
    [2, 23, 0], [4, 23, 0], [17, 23, 1]];
  ok('计数器对 8 个组合全部正确', cases.every(([x, y, want]) =>
    core.countToken(role(x, y), SIS) === want));
}

console.log('[原始座位尺度]');
{
  const raw = core.entryRowNorms('A', true);
  const norm = core.entryRowNorms('A', false);
  ok('原始 p 均值≈5.31/最大≈10.37',
    approx(raw.mean, 5.308, 5e-2) && approx(raw.max, 10.366, 5e-2),
    `${raw.mean}/${raw.max}`);
  ok('归一 p 均值≈0.342/最大≈0.574',
    approx(norm.mean, 0.342, 2e-2) && approx(norm.max, 0.574, 2e-2),
    `${norm.mean}/${norm.max}`);
}

console.log('[浏览器参数文件]');
{
  const js = fs.readFileSync(path.join(__dirname, '..', 'js', 'graduation-params.js'), 'utf8');
  ok('graduation-params.js 挂载 window.PLANC_PARAMS', js.includes('window.PLANC_PARAMS'));
  ok('参数文件含 W_inA 与集合头', js.includes('"W"') && js.includes('wBin'));
}

if (failures) {
  console.error('\ncheck-graduation-c: ' + failures + ' 项失败');
  process.exit(1);
}
console.log('\ncheck-graduation-c: 全部通过（JS 真实前向 vs Python fixture）');
