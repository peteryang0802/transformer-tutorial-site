#!/usr/bin/env node
/*
 * 方案 C 毕业实验参数固化（M2）。
 *
 * 单一模型来源是线上 js/ch18-playground.js：
 *   - P：内联固定参数（E/P/R/enc/dec/W/v/x/cols）
 *   - base：同源 Python 模型（rng7）
 * 本脚本把 tools/planc_compute_snippet.py 拼到 base 后真实运行 python3，
 * 得到 W_inA、三入口 fit、集合二分类头等“参数”，再与 P 中的前向参数合并：
 *   - tools/fixtures/planc-params.json（node 测试与审查）
 *   - js/graduation-params.js（浏览器 window.PLANC_PARAMS）
 *
 * 注意：fixture 不存 λ 扫描分数/选词等“最终展示答案”；那些由
 * graduation-c-core.js 在浏览器里用这里的参数真实前向计算。
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const CH18_JS = path.join(ROOT, 'js', 'ch18-playground.js');
const SNIPPET = path.join(ROOT, 'tools', 'planc_compute_snippet.py');
const OUT_JSON = path.join(ROOT, 'tools', 'fixtures', 'planc-params.json');
const OUT_JS = path.join(ROOT, 'js', 'graduation-params.js');

const src = fs.readFileSync(CH18_JS, 'utf8');

function extractStringLiteral(key) {
  const m = src.match(new RegExp(key + '\\s*=\\s*("(?:[^"\\\\]|\\\\.)*")'));
  if (!m) throw new Error('找不到字符串字面量 ' + key);
  return vm.runInNewContext(m[1]);
}

function extractP() {
  const m = src.match(/\bP=(\{[\s\S]*?\})\s*,\s*base\s*=/);
  if (!m) throw new Error('找不到 P 对象');
  return vm.runInNewContext('(' + m[1] + ')');
}

const P = extractP();
const base = extractStringLiteral('base');
const snippet = fs.readFileSync(SNIPPET, 'utf8');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'planc-build-'));
const pyFile = path.join(tmpDir, 'combined.py');
fs.writeFileSync(pyFile, base + '\n\n' + snippet, 'utf8');
const r = spawnSync('python3', [pyFile], {
  encoding: 'utf8',
  timeout: 120000,
  env: Object.assign({}, process.env, { PYTHONIOENCODING: 'utf-8' }),
});
if (r.status !== 0) {
  console.error(r.stdout);
  console.error(r.stderr);
  throw new Error('python3 运行失败 exit=' + r.status);
}
const line = (r.stdout || '').split('\n').find(l => l.startsWith('PLANC_FIXTURE_JSON='));
if (!line) throw new Error('Python 未输出 PLANC_FIXTURE_JSON');
const computed = JSON.parse(line.slice('PLANC_FIXTURE_JSON='.length));

// 与第18篇内联 B 校准交叉核对（同源 rng7，应一致）。
function maxAbsDiff(a, b) {
  let m = 0;
  for (let i = 0; i < a.length; i++)
    for (let j = 0; j < a[i].length; j++)
      m = Math.max(m, Math.abs(a[i][j] - b[i][j]));
  return m;
}
const fitDiffB = maxAbsDiff(P.fit, computed.calib.B.fit);
if (fitDiffB > 1e-6) {
  throw new Error('B fit 与 ch18 内联不一致 maxdiff=' + fitDiffB);
}

const fixture = {
  schema: 'planc-params/v1',
  note: '自动生成，勿手改；来源 js/ch18-playground.js + tools/planc_compute_snippet.py（python3 实跑）。浏览器用这些参数真实前向，不存 λ 扫描答案。',
  constants: {
    prefix: [27, 12, 13, 14],
    prefixTokens: ['<起>', '书', '借给', '了'],
    swapPositions: [2, 19],
    target: [[2, 0, 0], [0, 0, 2], [0, 2, 0], [0, 0, 2]],
    cols: [17, 2, 26],
    tieEps: 1e-8,
  },
  model: {
    vocab: P.v,
    sourceIds: P.x,
    E: P.E,
    PSource: P.P,
    PTarget: P.R,
    enc: P.enc,
    dec: P.dec,
    WOut: P.W,
  },
  inA: computed.inA,
  calib: computed.calib,
  presence: computed.presence,
  scale: computed.scale,
};

fs.mkdirSync(path.dirname(OUT_JSON), { recursive: true });
fs.writeFileSync(OUT_JSON, JSON.stringify(fixture, null, 2) + '\n', 'utf8');

const banner = '/* 自动生成 by tools/build-planc-fixture.cjs，勿手改。\n' +
  ' * 模型来源 js/ch18-playground.js（rng7），毕业参数由 python3 实跑固化。\n' +
  ' * 浏览器加载后由 graduation-c-core.js 真实前向计算。 */\n';
fs.writeFileSync(OUT_JS, banner + 'window.PLANC_PARAMS = ' + JSON.stringify(fixture, null, 2) + ';\n', 'utf8');

console.log('fixture written:', path.relative(ROOT, OUT_JSON));
console.log('browser params:', path.relative(ROOT, OUT_JS));
for (const k of ['A', 'B', 'C', 'A0']) {
  const c = computed.calib[k];
  console.log(`  ${k}: rank=${c.rank} res=${c.residualNorm.toExponential(3)} maxW=${c.maxW.toFixed(3)} maxB=${c.maxB.toFixed(3)}`);
}
console.log('  presence rank=', computed.presence.rank, 'pred=', computed.presence.pred.map(x => x.toFixed(3)).join(','));
console.log('  scale raw', computed.scale.rawMean.toFixed(3), computed.scale.rawMax.toFixed(3),
  'norm', computed.scale.normMean.toFixed(3), computed.scale.normMax.toFixed(3));
console.log('  B fit vs ch18 maxdiff', fitDiffB.toExponential(3));
