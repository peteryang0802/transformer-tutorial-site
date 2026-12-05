#!/usr/bin/env node
/* 第10篇扩大考题回归：
 * 1) 原81唯一解 W0=[[1,-1],[0,1]] 在完整"第6篇三选一"下，蓝色题与小明平局，不能严格最高；
 * 2) 第6篇三道三选一 + 第8篇三道互查合并后，±1/±2 无解、±3 恰有7解，报告例 [[1,-2],[0,3]] 在其中。
 * 判据与 js/demo-interact.js renderCandidateFilter 内的 sixRows/passFull 保持一致（行向量 [a,b]*W）。
 */
function k(W, v) {
  const [a, b] = v;
  return [a * W[0][0] + b * W[1][0], a * W[0][1] + b * W[1][1]];
}
const dot = (q, v) => q[0] * v[0] + q[1] * v[1];

const SIX_Q = [[-1, 0], [1, 0], [0, 1]];      // 他/她/蓝
const SIX_WIN = [0, 1, 2];                     // 小明/妹妹/封面
const SIX_CAND = [[-4, 0], [4, 0], [0, 4]];
const EIGHT_X = [[1, 0], [0, 1], [-1, -1]];

function sixRows(W) {
  const K6 = SIX_CAND.map(v => k(W, v));
  return SIX_Q.map((q, qi) => {
    const s = K6.map(x => dot(q, x));
    const wi = SIX_WIN[qi];
    const oth = [0, 1, 2].filter(i => i !== wi);
    return { s, strict: s[wi] > s[oth[0]] && s[wi] > s[oth[1]] };
  });
}
function passFull(W) {
  if (sixRows(W).some(r => !r.strict)) return false;
  const X = EIGHT_X.map(v => k(W, v));
  if (!(dot([1, 0], X[1]) > dot([1, 0], X[2]))) return false;
  if (!(dot([0, 1], X[2]) > dot([0, 1], X[0]))) return false;
  if (!(dot([-1, -1], X[0]) > dot([-1, -1], X[1]))) return false;
  return true;
}
function enumRange(m) {
  const sols = [];
  for (let a = -m; a <= m; a++)
    for (let b = -m; b <= m; b++)
      for (let c = -m; c <= m; c++)
        for (let d = -m; d <= m; d++) {
          const W = [[a, b], [c, d]];
          if (passFull(W)) sols.push(W);
        }
  return sols;
}

let fail = 0;
const ok = (cond, msg) => { if (!cond) { fail++; console.error('  [fail]', msg); } else console.log('  [ok]', msg); };

const W0 = [[1, -1], [0, 1]];
const blue = sixRows(W0)[2];
ok(blue.s[2] === 4 && blue.s[0] === 4, `W0 蓝色题 封面=小明=4（实际 ${blue.s.join('/')}）`);
ok(blue.strict === false, 'W0 蓝色题不是严格唯一最高（平局即不过）');
ok(passFull(W0) === false, 'W0 在完整第6篇三选一+第8篇三题下不全过');

const counts = [1, 2, 3].map(m => enumRange(m).length);
ok(counts[0] === 0 && counts[1] === 0 && counts[2] === 7,
  `±1/±2/±3 解数为 0/0/7（实际 ${counts.join('/')}）`);
const ex = [[1, -2], [0, 3]];
ok(passFull(ex), '报告例 [[1,-2],[0,3]] 满足全部6道严格关系');

if (fail) { console.error(`ch10 expanded: ${fail} failure(s)`); process.exit(1); }
console.log('ch10 expanded regression passed');
