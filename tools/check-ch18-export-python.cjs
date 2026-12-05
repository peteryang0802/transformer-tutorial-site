#!/usr/bin/env node
/*
 * 第18篇“下载 Python”端到端验收（B3a）。
 *
 * 做法：直接从线上同一份 js/ch18-playground.js 源码里提取
 *   - base 模板（import、模型、校准）
 *   - loop 模板与 buildPython 函数（页面 #py2 展示的设置/循环）
 * 并按浏览器 savepy() 的真实拼接方式组成完整脚本：base + '\n' + buildPython(...)。
 * 测试不自己重写模型，避免“测的是另一份 Python”。
 *
 * 对每个场景：生成 -> 写临时 .py -> 用本机 python3 + numpy 实际运行 ->
 * 检查退出码、NameError、布尔大小写、case/mode/温度/强制词是否真正进入脚本，
 * 以及贪心/强制轨迹。跨语言逐点概率比对属于浏览器下载级 B3b/CI，这里只做
 * Python 侧可运行性与温度单调性检查。
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const JS_PATH = path.join(ROOT, 'js', 'ch18-playground.js');
const src = fs.readFileSync(JS_PATH, 'utf8');

let failures = 0;
function check(name, cond, extra) {
  if (cond) {
    console.log(`  ok - ${name}`);
  } else {
    failures++;
    console.error(`  FAIL - ${name}${extra ? '\n' + extra : ''}`);
  }
}

// 提取一个双引号 JS 字符串字面量（Python 模板内部只用单引号，转义为 \n 等）。
function extractStringLiteral(key) {
  const m = src.match(new RegExp(key + '\\s*=\\s*("(?:[^"\\\\]|\\\\.)*")'));
  if (!m) throw new Error(`找不到字符串字面量 ${key}`);
  return vm.runInNewContext(m[1]);
}

// buildPython 是普通函数声明，函数体内没有行首两空格的独立 '}'，
// 因此非贪婪匹配到第一个 "\n  }" 即函数结束。
function extractBuildFn() {
  const m = src.match(/function buildPython\s*\(\s*c\s*,\s*t\s*\)\s*\{[\s\S]*?\n {2}\}/);
  if (!m) throw new Error('找不到 buildPython 函数');
  return m[0];
}

// P.v 是词表，字符串数组、无嵌套方括号。
function extractVocab() {
  const m = src.match(/"v"\s*:\s*(\[[^\]]*\])/);
  if (!m) throw new Error('找不到 P.v 词表');
  return vm.runInNewContext(m[1]);
}

const base = extractStringLiteral('base');
const loop = extractStringLiteral('loop');
const buildFn = extractBuildFn();
const vocab = extractVocab();

// <起>=27，书=12，借给=13，了=14（与 base 中 tokens/vocab 顺序一致）。
const PREFIX = [27, 12, 13, 14];

function renderPython(sc) {
  const state = {
    loop,
    how: sc.how || 'raw',
    weight: sc.weight == null ? -0.4 : sc.weight,
    zeroPos: !!sc.zeroPos,
    seq: sc.seq || PREFIX.slice(),
    vocab,
    traceSteps: sc.traceSteps || [],
    c: sc.c || 'A',
    t: sc.t == null ? 1 : sc.t,
  };
  const code = `
    var loop = ${JSON.stringify(state.loop)};
    var how = ${JSON.stringify(state.how)};
    var weight = ${state.weight};
    var zeroPos = ${state.zeroPos};
    var seq = ${JSON.stringify(state.seq)};
    var vocab = ${JSON.stringify(state.vocab)};
    var traceSteps = ${JSON.stringify(state.traceSteps)};
    ${buildFn}
    buildPython(${JSON.stringify(state.c)}, ${state.t});
  `;
  const shownLoop = vm.runInNewContext(code, {});
  // 与 js 第 9 行 savepy 完全一致：下载文件 = base + '\n' + #py2 文本。
  return base + '\n' + shownLoop;
}

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ch18-export-'));
function runPython(label, py) {
  const file = path.join(tmpDir, label.replace(/[^a-z0-9_-]/gi, '_') + '.py');
  fs.writeFileSync(file, py, 'utf8');
  const r = spawnSync('python3', [file], {
    encoding: 'utf8',
    timeout: 120000,
    env: Object.assign({}, process.env, { PYTHONIOENCODING: 'utf-8' }),
  });
  return { file, code: r.status, out: r.stdout || '', err: r.stderr || '' };
}

const exportDir = process.env.CH18_EXPORT_DIR || '';
if (exportDir) fs.mkdirSync(exportDir, { recursive: true });

const scenarios = [
  {
    label: 'raw_A_keep_position',
    expect: { mode: "mode = 'raw'", case: "case = 'A'", zero: 'zero_source = False' },
  },
  {
    label: 'fit_A_keep_position',
    how: 'fit',
    expect: { mode: "mode = 'fit'", case: "case = 'A'", zero: 'zero_source = False' },
  },
  {
    label: 'fit_A_zero_position',
    how: 'fit', zeroPos: true,
    expect: { mode: "mode = 'fit'", case: "case = 'A'", zero: 'zero_source = True' },
  },
  {
    label: 'fit_B_swap_keep',
    how: 'fit', c: 'B',
    expect: { mode: "mode = 'fit'", case: "case = 'B'", zero: 'zero_source = False' },
  },
  {
    label: 'raw_C_delete_blue',
    c: 'C',
    expect: { case: "case = 'C'" },
  },
  {
    label: 'fit_forced_meimei',
    how: 'fit',
    seq: PREFIX.concat([17]),
    traceSteps: [{ temperature: 1, selection: 'forced', chosen: '妹妹' }],
    expect: { chosen: 'chosen = ["妹妹"]', forced: "forced_choices = [\"妹妹\"]" },
  },
  {
    label: 'raw_temperature_0.4',
    t: 0.4,
    expect: { temp: 'temperature = 0.4' },
  },
];

let tempResult = null;
for (const sc of scenarios) {
  console.log(`\n[${sc.label}]`);
  const py = renderPython(sc);
  if (exportDir) {
    fs.writeFileSync(path.join(exportDir, sc.label + '.py'), py, 'utf8');
  }

  // 静态注入检查（在运行前就能抓住布尔小写、替换未命中这类问题）。
  for (const [key, needle] of Object.entries(sc.expect || {})) {
    check(`脚本包含 ${key}: ${needle}`, py.includes(needle));
  }
  check('不含 JS 小写布尔 true/false 赋值给 zero_source',
    !/zero_source\s*=\s*(true|false)\b/.test(py));

  const r = runPython(sc.label, py);
  check('python3 退出码为 0', r.code === 0, r.err.slice(-1200));
  check('运行输出无 NameError/Traceback',
    !/NameError|Traceback|SyntaxError/.test(r.err + r.out),
    (r.err || r.out).slice(-1200));
  check('输出包含生成句子', r.out.includes('当前句子'), r.out.slice(-400));

  if (sc.label === 'fit_forced_meimei') {
    check('轨迹记录第1步为强制选择妹妹', r.out.includes('选择=forced') && r.out.includes('词=妹妹'),
      r.out.split('\n').filter(l => l.includes('第1步')).join('\n'));
  }
  if (sc.label === 'raw_temperature_0.4') tempResult = r;
}

// 温度单调性：同一脚本低温应让最高分候选的概率更集中。
if (tempResult && tempResult.code === 0) {
  function topProb(out) {
    const lines = out.split('\n').filter(l => /%$/.test(l.trim()));
    const m = lines[0] && lines[0].match(/([0-9.]+)%\s*$/);
    return m ? parseFloat(m[1]) : null;
  }
  const hot = runPython('raw_temperature_2.0', renderPython({ t: 2.0 }));
  const pCold = topProb(tempResult.out);
  const pHot = topProb(hot.out);
  check('高温脚本也能运行', hot.code === 0, hot.err.slice(-800));
  if (pCold != null && pHot != null) {
    check(`低温 top1 概率不低于高温（${pCold}% vs ${pHot}%）`, pCold >= pHot - 1e-9);
  } else {
    check('解析温度概率行', false, tempResult.out.slice(-600));
  }
}

console.log(`\n临时脚本目录：${tmpDir}`);
if (failures) {
  console.error(`\ncheck-ch18-export-python: ${failures} 项失败`);
  process.exit(1);
}
console.log('\ncheck-ch18-export-python: 全部通过（真实 base+buildPython，python3 实跑）');
