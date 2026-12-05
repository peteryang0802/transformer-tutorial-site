#!/usr/bin/env node
/* 枚举研究台参数状态，实跑生成的 Python，并守住 lab4 几个容易讲错的数学口径。 */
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

function check(name, cond, extra) {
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
r = compute('chapter-16', { params: { future: 100, maskMode: 'zero' } });
check('ch16 zero still gets one third', Math.abs(obsNumber(r.result, '未来答案权重') - 33.33) < 0.05);
r = compute('chapter-16', { params: { future: 100, maskMode: 'off' } });
check('ch16 off lets future dominate', obsNumber(r.result, '未来答案权重') > 99.9);

r = compute('preface', { params: { ming: 0.00001, jie: 0, mei: 0 } });
check('preface code preserves 1e-5', r.code.includes('0.00001'), r.code.split('\n')[0]);
r = compute('chapter-07', { params: { a: 0.004, b: 0, t: 0.1 } });
check('ch07 code preserves 0.004 and T=0.1', r.code.includes('0.004') && r.code.includes('0.1'), r.code.split('\n').slice(0, 4).join('\n'));

r = compute('chapter-09', { params: { mode: 'cancel', ceW1: 0.8, ceW2: 0.2, ceV1: 1, ceV2: 6 } });
check('ch09 cancellation starts at 2', Math.abs(r.result.scalarY - 2) < 1e-9);
r = compute('chapter-09', { params: { mode: 'cancel', ceW1: 0.8, ceW2: 0.2, ceV1: 2, ceV2: 2 } });
check('ch09 changed V can keep output 2', Math.abs(r.result.scalarY - 2) < 1e-9);

console.log(`states=${states} invariants=8 failures=${failures.length} python=${runPython ? 'on' : 'off'}`);
for (const f of failures.slice(0, 30)) console.log('\nFAIL', JSON.stringify(f));
process.exit(failures.length ? 1 : 0);
