#!/usr/bin/env node
/* 枚举研究台参数状态，实跑生成的 Python，并守住容易讲错的数学口径。 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const os = require('os');
const cp = require('child_process');

const root = path.resolve(__dirname, '..');
const sandbox = { window: {}, console, navigator: {}, setTimeout, clearTimeout };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
for (const file of ['js/research-lab.js', 'js/research-lab-defs.js', 'js/research-lab-defs-2.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), sandbox, { filename: file });
}
const defs = sandbox.window.ResearchLabDefs;
const runPython = !process.argv.includes('--no-python');
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'research-defs-'));
let states = 0;
const failures = [];

function defaults(def) {
  const state = { params: {}, abl: {}, custom: {} };
  for (const p of def.params || []) state.params[p.key] = p.value;
  for (const a of def.ablations || []) state.abl[a.key] = !!a.value;
  for (const f of (def.research && def.research.fields) || []) state.custom[f.key] = f.value;
  return state;
}

function variants(def) {
  const base = defaults(def);
  const list = [['default', base]];
  const clone = s => JSON.parse(JSON.stringify(s));
  for (const p of def.params || []) {
    if (p.options) {
      for (const o of p.options) {
        const value = typeof o === 'object' ? o.value : o;
        if (String(value) === String(p.value)) continue;
        const s = clone(base);
        s.params[p.key] = value;
        list.push([`param-${p.key}-${String(value).replace(/\W+/g, '_')}`, s]);
      }
    }
    for (const [label, value] of [['min', p.min], ['max', p.max]]) {
      if (value === undefined || value === p.value) continue;
      const s = clone(base);
      s.params[p.key] = value;
      list.push([`param-${p.key}-${label}`, s]);
    }
  }
  for (const a of def.ablations || []) {
    const s = clone(base);
    s.abl[a.key] = !s.abl[a.key];
    list.push([`abl-${a.key}`, s]);
  }
  return list;
}

function obsNumber(result, label) {
  const item = (result.obs || []).find(x => x.label === label);
  return item ? parseFloat(String(item.value).replace('%', '')) : NaN;
}
function obsVector(result, label) {
  const item = (result.obs || []).find(x => x.label === label);
  if (!item) return [];
  return String(item.value).match(/-?\d+(?:\.\d+)?/g).map(Number);
}

for (const [id, def] of Object.entries(defs)) {
  for (const [name, state] of variants(def)) {
    states++;
    let result, code;
    try {
      result = def.compute ? def.compute(state) : {};
      code = def.code ? def.code(state, result) : "print('no code')";
    } catch (err) {
      failures.push({ id, name, phase: 'js', error: err.message });
      continue;
    }
    if (!runPython) continue;
    const file = path.join(outDir, `${id}__${name}.py`);
    fs.writeFileSync(file, code);
    const run = cp.spawnSync('python3', [file], { encoding: 'utf8', timeout: 10000 });
    if (run.status !== 0 || !run.stdout.trim()) {
      failures.push({ id, name, phase: 'python', error: (run.stderr || run.stdout || 'no output').slice(-1000) });
    }
  }
}

let invariantCount = 0;
function check(name, cond, extra) {
  invariantCount++;
  if (!cond) failures.push({ id: 'invariant', name, phase: 'assert', error: extra || 'failed' });
}

function compute(id, patch) {
  const def = defs[id];
  const state = defaults(def);
  Object.assign(state.params, patch.params || {});
  Object.assign(state.abl, patch.abl || {});
  const result = def.compute(state);
  return { state, result, code: def.code(state, result) };
}

let r = compute('chapter-12', { params: { mode: 'attention', m1: 4, b1: 0, m2: 0, b2: 4 } });
check('ch12 A head1 follows mother', Math.abs(obsNumber(r.result, '第一头妈妈权重') - 0.9442) < 0.01);
check('ch12 A head2 follows blue via low mother weight', Math.abs(obsNumber(r.result, '第二头妈妈权重') - 0.0558) < 0.01);
check('ch12 A uses shared V coordinates', r.code.includes('v2_mother, v2_blue = [1, 0], [0, 1]'));

r = compute('chapter-12', { params: { mode: 'value', m1: 4, b1: 0, m2: 4, b2: 0 } });
check('ch12 B both heads attend mother', Math.abs(obsNumber(r.result, '第一头妈妈权重') - 0.9442) < 0.01 && Math.abs(obsNumber(r.result, '第二头妈妈权重') - 0.9442) < 0.01);
check('ch12 B swaps V coordinates', r.code.includes('v2_mother, v2_blue = [0, 1], [1, 0]'));

r = compute('chapter-16', { params: { future: 100, maskMode: 'correct' } });
check('ch16 -inf masks future', obsNumber(r.result, '未来答案权重') === 0);
check('ch16 legal 0/2 weights 11.92/88.08', Math.abs(obsNumber(r.result, '〈起〉权重') - 11.92) < 0.05 && Math.abs(obsNumber(r.result, '书权重') - 88.08) < 0.05);
r = compute('chapter-16', { params: { future: 100, maskMode: 'zero' } });
check('ch16 zero fill gets 10.65% when legal scores are 0 and 2', Math.abs(obsNumber(r.result, '未来答案权重') - 10.65) < 0.05);
r = compute('chapter-16', { params: { future: 100, maskMode: 'off' } });
check('ch16 off lets future dominate', obsNumber(r.result, '未来答案权重') > 99.9);

// 第 15 篇：任意常数行经减均值都塌成 0，γ·0+β=β；有起伏的 [1,1,1,0] 不塌
for (const c of [0, 1, 2, 100]) {
  const cr = compute('chapter-15', { params: { x1: c, x2: c, x3: c, x4: c, gamma: 1, beta: 0.5 } });
  check('ch15 constant row ' + c + ' has zero variance', obsNumber(cr.result, '方差') === 0);
  const finalVec = obsVector(cr.result, 'γβ 之后');
  check('ch15 constant row ' + c + ' final all equals beta',
    finalVec.length === 4 && finalVec.every(v => Math.abs(v - 0.5) < 1e-6));
}
const uneven = compute('chapter-15', { params: { x1: 1, x2: 1, x3: 1, x4: 0, gamma: 1, beta: 0 } });
check('ch15 [1,1,1,0] keeps nonzero variance', obsNumber(uneven.result, '方差') > 0);

// 第 17 篇：断开交叉注意力后 C=D=固定前缀；关掉位置后两种词序回答相同（机制不同）
const noCross = compute('chapter-17', { abl: { noCross: true } });
check('ch17 noCross makes answer A/B equal prefix',
  noCross.result.answerA.every((v, i) => Math.abs(v - [0.1, 0.1][i]) < 1e-9) &&
  noCross.result.answerB.every((v, i) => Math.abs(v - [0.1, 0.1][i]) < 1e-9));
const posOff = compute('chapter-17', { params: { p: 0 }, abl: { positionOff: true, noCross: false } });
check('ch17 position-off aligns swapped answers at second cell',
  Math.abs(posOff.result.answerA[1] - posOff.result.answerB[1]) < 1e-6);

r = compute('preface', { params: { ming: 0.00001, jie: 0, mei: 0 } });
check('preface code preserves 1e-5', r.code.includes('0.00001'), r.code.split('\n')[0]);
r = compute('chapter-07', { params: { a: 0.004, b: 0, t: 0.1 } });
check('ch07 code preserves 0.004 and T=0.1', r.code.includes('0.004') && r.code.includes('0.1'), r.code.split('\n').slice(0, 4).join('\n'));

r = compute('chapter-09', { params: { mode: 'cancel', ceW1: 0.8, ceW2: 0.2, ceV1: 1, ceV2: 6 } });
check('ch09 cancellation starts at 2', Math.abs(r.result.scalarY - 2) < 1e-9);
r = compute('chapter-09', { params: { mode: 'cancel', ceW1: 0.8, ceW2: 0.2, ceV1: 2, ceV2: 2 } });
check('ch09 changed V can keep output 2', Math.abs(r.result.scalarY - 2) < 1e-9);
let threwZeroWeights = false;
try { compute('chapter-09', { params: { mode: 'cancel', ceW1: 0, ceW2: 0 } }); }
catch (e) { threwZeroWeights = true; }
check('ch09 rejects zero total weight', threwZeroWeights);
r = compute('chapter-09', { params: { mode: 'cancel', ceW1: 1, ceW2: 1, ceV1: 1, ceV2: 3 } });
let ch09ChangedWeight = defs['chapter-09'].research.validate(r.state, r.result);
check('ch09 changed weights are not accepted as same baseline', ch09ChangedWeight.ok === false);

r = compute('chapter-10', { params: { searchRange: '3' } });
check('ch10 finds unique default sixth solution in [-3,3]', r.result.custom.count6 === 1 &&
  JSON.stringify(r.result.custom.solutions[0]) === '[1,-3,0,-1]', JSON.stringify(r.result.custom));
check('ch10 exports selected search range', r.code.includes('search_n = 3'));
{
  const d10 = defs['chapter-10'];
  const s10 = defaults(d10);
  Object.assign(s10.custom, { q0: 1, q1: 0, a0: 4, a1: 0, b0: 0, b1: 4, pref: 'B' });
  const out10 = d10.compute(s10);
  check('ch10 detects direct contradictory sixth constraint', !!out10.custom.directConflict && out10.custom.count6 === 0);
}

{
  const d12 = defs['chapter-12'];
  const s12 = defaults(d12);
  Object.assign(s12.params, { mode: 'attention', m1: 4, b1: 0, m2: 0, b2: 4, infer: 'no' });
  const a12 = d12.compute(s12);
  check('ch12 marks canonical A trajectory', a12.visit.ch12A === true);
  s12.flags = { ch12A: true };
  Object.assign(s12.params, { mode: 'value', m1: 4, b1: 0, m2: 4, b2: 0, infer: 'no' });
  const b12 = d12.compute(s12);
  check('ch12 accepts B final state after persisted A visit', b12.visit.ch12B === true &&
    d12.goal.check(s12, b12).ok === true);
}

{
  const offPreset = defs['chapter-12'].presets.find(p => p.label === '关掉第二头');
  check('ch12 head2-off preset keeps head1 score at 4', offPreset && offPreset.set.m1 === 4);
  const off = compute('chapter-12', { params: offPreset.set, abl: offPreset.abl });
  check('ch12 head2-off preserves 94.4% first-head weight', Math.abs(obsNumber(off.result, '第一头妈妈权重') - 0.9442) < 0.01);
  check('ch12 head2-off zeros second output', obsNumber(off.result, '第二头妈妈权重') === 0);
}

{
  const d5 = defs['chapter-05'];
  for (const [w, expected] of [[.7, false], [.75, true], [.8, false]]) {
    const s5 = defaults(d5);
    s5.params.w = w;
    check(`ch05 checks maximum feasible sister weight: ${w}`, d5.goal.check(s5, d5.compute(s5)).ok === expected);
  }
  const d6 = defs['chapter-06'];
  for (const [y, expected] of [[1, false], [3, true]]) {
    const s6 = defaults(d6);
    Object.assign(s6.params, { x: 0, y });
    check(`ch06 requires testing the scaled query: ${y}`, d6.goal.check(s6, d6.compute(s6)).ok === expected);
  }
}

{
  const d8 = defs['chapter-08'];
  const s8 = defaults(d8);
  check('ch08 defaults to independent K', Number(s8.params.splitK) === 1);
  s8.params.splitK = 0;
  const sharedState = d8.compute(s8);
  check('ch08 shared K uses the selected mode and records its failure', sharedState.visit.ch8SawSharedFail === true);
  s8.params.splitK = 1;
  const out8 = d8.compute(s8);
  check('ch08 restored K passes all three questions', (out8.obs || []).every(x => String(x.value).startsWith('通过')));
}

{
  const fit = compute('chapter-18', { abl: { fit: true } });
  check('ch18 fit mode does not show stale single score', fit.result.html.includes('不能再当作校准后的妹妹分数') &&
    fit.result.obs.find(x => x.label === '单步近似分').value === '见完整生成实验台');
}

{
  const ch15Html = fs.readFileSync(path.join(root, 'chapters/chapter-15.html'), 'utf8');
  const threeRowJs = fs.readFileSync(path.join(root, 'js/step-interact.js'), 'utf8');
  check('ch15 divided range is 0.4 and one fifth of A range', ch15Html.includes('[1,1,1.4,1.4]') && ch15Html.includes('五分之一'));
  check('ch15 three-row hint distinguishes B mean/std', threeRowJs.includes('A 和 C 的平均数、标准差相同') && threeRowJs.includes('平均数为 12、标准差为 2'));
}

// ===== r15 判题状态机：ch8/9/10/12 双向断言 =====
{
  // ch8：默认终点=初始值，没看过共用 K 失败不能直接过；共用态本身也不过
  const d8 = defs['chapter-08'];
  const s8 = defaults(d8);
  const r8 = d8.compute(s8);
  check('ch08 default correct matrix still requires seeing shared-K failure',
    (r8.obs || []).every(x => String(x.value).startsWith('通过')) && d8.goal.check(s8, r8).ok === false);
  s8.flags = { ch8SawSharedFail: true };
  check('ch08 goal passes only after shared-fail visit flag', d8.goal.check(s8, r8).ok === true);
  s8.params.splitK = 0;
  const r8shared = d8.compute(s8);
  check('ch08 shared-K state is rejected by goal', d8.goal.check(s8, r8shared).ok === false);
}

{
  // ch9：真抵消通过；宽权重/只动一个V/改权重凑 y 都拒绝（goal 与 research 同判）
  const d9 = defs['chapter-09'];
  function c9(patch) {
    const s = defaults(d9);
    s.params.mode = 'cancel';
    Object.assign(s.params, patch);
    const r = d9.compute(s);
    return { s, r, g: d9.goal.check(s, r), v: d9.research.validate(s, r) };
  }
  const real = c9({ ceW1: 0.8, ceW2: 0.2, ceV1: 1.5, ceV2: 4 });
  check('ch09 real two-V cancellation passes goal and research',
    real.g.ok === true && real.v.ok === true && real.v.complete === true);
  const widened = c9({ ceW1: 0.82, ceW2: 0.20, ceV1: 1, ceV2: 6.1 });
  check('ch09 widened effective weight with one V moved is rejected',
    widened.g.ok === false && widened.v.ok === false);
  const oneV = c9({ ceW1: 0.8, ceW2: 0.2, ceV1: 1, ceV2: 6.1 });
  check('ch09 moving only one V is rejected even near y=2', oneV.g.ok === false);
  const movedW = c9({ ceW1: 1, ceW2: 1, ceV1: 1.5, ceV2: 2.5 });
  check('ch09 changed weights cannot be relabeled fixed-weight cancellation',
    movedW.g.ok === false && movedW.v.ok === false);
  const small = c9({ ceV1: 1.01, ceV2: 5.96 });
  check('ch09 precise nonzero changes can cancel', small.g.ok === true && small.v.ok === true);
  const precise = compute('chapter-09', { params: { v00: 0.004 } });
  check('ch09 classic Python keeps exact manual inputs', precise.code.includes('V = [[0.004, 1]'));
  const currentB = compute('chapter-09', { params: { v01: 2, v11: -1 } });
  currentB.state.records = [{
    params: { mode: 'cancel', v01: 2, v11: 2 },
    abl: { useKAsV: false },
    observations: [{ label: '输出第二格', value: '2' }]
  }];
  const incomplete = d9.research.validate(currentB.state, currentB.result);
  check('ch09 cancellation records do not complete classic A/B', incomplete.ok === true && incomplete.complete === false);
}

{
  // ch10：goal 按当前范围实算五题，不再硬认 W0；扩大范围/倍数合法解都接受
  const d10 = defs['chapter-10'];
  function c10(range, w) {
    const s = defaults(d10);
    s.params.searchRange = range;
    if (w) Object.assign(s.params, { w00: w[0], w01: w[1], w10: w[2], w11: w[3] });
    const r = d10.compute(s);
    return { s, r, g: d10.goal.check(s, r) };
  }
  const w0 = c10('1', [1, -1, 0, 1]);
  check('ch10 textbook W0 passes in [-1,1]', w0.r.pass5 === true && w0.r.inGrid === true && w0.g.ok === true);
  const wide = c10('3', [1, -3, 0, -1]);
  check('ch10 legal [-3,3] matrix is accepted, not hard-coded to W0',
    wide.r.pass5 === true && wide.g.ok === true, JSON.stringify(wide.r.passCount));
  const scaled = c10('2', [2, -2, 0, 2]);
  check('ch10 integer-scaled equivalent 2x passes', scaled.r.pass5 === true && scaled.r.inGrid === true && scaled.g.ok === true);
  const outGrid = c10('1', [2, -2, 0, 2]);
  check('ch10 relation-pass but coefficients outside current grid are flagged, not called enumerated',
    outGrid.r.pass5 === true && outGrid.r.inGrid === false && outGrid.g.ok === true &&
    /超出|不在这次整数枚举网格/.test(outGrid.g.text), outGrid.g.text);
  const fractional = c10('1', [0.5, -0.5, 0, 0.5]);
  check('ch10 small fractional coefficients pass comparisons but are not on the integer grid',
    fractional.r.pass5 === true && fractional.r.inGrid === false && fractional.g.ok === true);
  const almost = c10('1', [1, -1, 1 - 1e-11, 1]);
  Object.assign(almost.s.custom, { q0: 1, q1: 0, a0: 4, a1: 0, b0: 5e-10, b1: 4, pref: 'B' });
  const unequal = d10.compute(almost.s);
  check('ch10 near-equal but different inputs are not declared contradictory',
    unequal.pass5 && unequal.custom.scoreB > unequal.custom.scoreA && !unequal.custom.directConflict);
  const ident = c10('1', [1, 0, 0, 1]);
  check('ch10 identity matrix fails five questions', ident.r.pass5 === false && ident.g.ok === false);
}

{
  // ch12：基线 A 允许首次封存；A/B 齐全只认真实标准参数与记录，改 infer 不能伪造实验组
  const d12 = defs['chapter-12'];
  const A = { mode: 'attention', m1: 4, b1: 0, m2: 0, b2: 4 };
  const B = { mode: 'value', m1: 4, b1: 0, m2: 4, b2: 0 };
  function c12(patch, records) {
    const s = defaults(d12);
    Object.assign(s.params, patch);
    if (records) s.records = records;
    const r = d12.compute(s);
    return { s, r, v: d12.research.validate(s, r) };
  }
  const base = c12(A);
  check('ch12 baseline A is savable without a change but not yet complete',
    d12.research.allowNoChange === true && base.v.ok === true && base.v.complete === false);
  const sb = defaults(d12);
  Object.assign(sb.params, B);
  const rb = d12.compute(sb);
  const recB = { params: Object.assign({}, B), abl: { head2Off: false }, observations: rb.obs };
  const currentAWithB = c12(A, [recB]);
  check('ch12 current A plus already-saved B completes when A is saved',
    currentAWithB.v.ok === true && currentAWithB.v.complete === true);
  const conclusionOnly = c12(
    { mode: 'attention', m1: 1, b1: 0, m2: 0, b2: 4, infer: 'no' },
    [recB]
  );
  check('ch12 changing only the conclusion cannot fabricate missing A experiment',
    conclusionOnly.v.complete === false);
}

cp.execFileSync(process.execPath, [path.join(root, 'tools', 'check-chapter03-lab.cjs')], { cwd: root, stdio: 'inherit' });

console.log(`states=${states} invariants=${invariantCount} failures=${failures.length} python=${runPython ? 'on' : 'off'}`);
for (const f of failures.slice(0, 30)) console.log('\nFAIL', JSON.stringify(f));
process.exit(failures.length ? 1 : 0);
