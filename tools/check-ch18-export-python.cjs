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
    label: 'fit_D_keep_seat',
    how: 'fit', c: 'D',
    expect: { case: "case = 'D'", positions: '_source_positions = np.delete' },
  },
  {
    label: 'fit_forced_meimei',
    how: 'fit',
    seq: PREFIX.concat([17]),
    traceSteps: [{ temperature: 1, selection: 'forced', chosen: '妹妹' }],
    expect: { forced: "forced_choices = [\"妹妹\"]" },
    absent: ['chosen = ['],
  },
  {
    label: 'zero_steps_stop_here',
    how: 'fit', c: 'A',
    expect: {
      continueFlag: 'continue_greedy = False',
      finalTemp: 'softmax(final_scores / float(temperature))',
    },
    expectOutput: ['当前句子： 书 借给 了', '停止原因： 进行中'],
    absentOutput: ['第1步'],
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
  for (const needle of (sc.absent || [])) {
    check(`脚本不应再包含失效入口 ${needle}`, !py.includes(needle));
  }
  check('不含 JS 小写布尔 true/false 赋值给 zero_source',
    !/zero_source\s*=\s*(true|false)\b/.test(py));

  const r = runPython(sc.label, py);
  check('python3 退出码为 0', r.code === 0, r.err.slice(-1200));
  check('运行输出无 NameError/Traceback',
    !/NameError|Traceback|SyntaxError/.test(r.err + r.out),
    (r.err || r.out).slice(-1200));
  check('输出包含生成句子', r.out.includes('当前句子'), r.out.slice(-400));
  for (const needle of (sc.expectOutput || [])) {
    check(`输出包含：${needle}`, r.out.includes(needle), r.out.slice(-400));
  }
  for (const needle of (sc.absentOutput || [])) {
    check(`输出不应包含：${needle}`, !r.out.includes(needle), r.out.slice(-400));
  }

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

// D 入口：删词但保留原座位，fit 三列下妹妹/小明分数必须与复算报告一致。
{
  const py = renderPython({ how: 'fit', c: 'D' }) +
    "\nprint('DVAL', round(float(final_scores[17]), 4), round(float(final_scores[2]), 4))\n";
  const r = runPython('fit_D_values', py);
  check('D 数值脚本退出码为 0', r.code === 0, r.err.slice(-800));
  const m = (r.out || '').match(/DVAL\s+(-?[0-9.]+)\s+(-?[0-9.]+)/);
  check('D 妹妹≈2.4141、小明≈-0.4150',
    !!m && Math.abs(+m[1] - 2.4141) < 1e-3 && Math.abs(+m[2] - (-0.415)) < 1e-3,
    m ? m[0] : r.out.slice(-400));
}

// 打开 continue_greedy 后，0 步脚本应能自己继续写到句号或满四词。
{
  const py = renderPython({ how: 'raw', c: 'A' }).replace('continue_greedy = False', 'continue_greedy = True');
  const r = runPython('continue_greedy_to_stop', py);
  check('继续生成脚本退出码为 0', r.code === 0, r.err.slice(-800));
  check('继续生成产生接词步骤', /继续第1步|第1步：/.test(r.out), r.out.slice(-500));
  check('继续生成给出停止原因', /停止原因：\s*(遇到句号|已接满四个新词)/.test(r.out), r.out.slice(-300));
}

// 强选起始符必须报错退出，不能静默成功。
{
  const py = renderPython({
    c: 'A',
    traceSteps: [{ temperature: 1, selection: 'forced', chosen: '<起>' }],
  });
  const r = runPython('forced_start_token_rejected', py);
  check('强选〈起〉脚本非零退出', r.code !== 0);
  check('报错信息说明起始符不可选', /起始符/.test(r.err + r.out), (r.err || r.out).slice(-500));
}

// 回放结构校验：直接从源码抽取纯函数 validateTraceStructure，注入各类异常记录。
{
  const vMatch = src.match(/function validateTraceStructure\s*\([\s\S]*?\n {2}\}/);
  check('能提取 validateTraceStructure', !!vMatch);
  if (vMatch) {
    const MODEL_VERSION = 'ch18-fixed-teaching-model-v3-lab5';
    const sandbox = {
      MODEL_VERSION,
      initial: PREFIX,
      vocab,
      idx: w => vocab.indexOf(w),
    };
    const validate = vm.runInNewContext(`(${vMatch[0]})`, sandbox);
    const probs = new Array(vocab.length).fill(0); probs[17] = 1;
    const good = () => ({
      modelVersion: MODEL_VERSION,
      prefix: ['书', '借给', '了'],
      chosen: ['妹妹'],
      steps: [{ step: 1, chosen: '妹妹', selection: 'forced', temperature: 1,
        scores: new Array(vocab.length).fill(0), probabilities: probs.slice() }],
    });
    check('合法轨迹通过结构校验', validate(good()).length === 0, validate(good()));

    const badVersion = good(); badVersion.modelVersion = 'older';
    check('版本不一致被拒', /版本/.test(validate(badVersion).join('')));

    const badPrefix = good(); badPrefix.prefix = ['我', '的', '书'];
    check('错误前缀被拒', /前缀/.test(validate(badPrefix).join('')));

    const startTok = good(); startTok.steps[0].chosen = '<起>'; startTok.chosen = ['<起>'];
    check('强选起始符被拒', /起始符/.test(validate(startTok).join('')));

    const nonNumeric = good(); nonNumeric.steps[0].scores[0] = 'not-a-number';
    check('非数值分数被拒', /非数值/.test(validate(nonNumeric).join('')));

    const deletedTail = good(); deletedTail.chosen = ['妹妹', '买'];
    check('删改尾项(chosen/steps不一致)被拒', /不一致/.test(validate(deletedTail).join('')));

    const badProb = good(); badProb.steps[0].probabilities[17] = 1.6;
    check('越界概率被拒', /概率/.test(validate(badProb).join('')));

    const tooMany = good();
    tooMany.steps = Array.from({ length: 5 }, (_, i) => ({
      step: i + 1, chosen: '妹妹', selection: 'greedy', temperature: 1,
    }));
    check('超过四步被拒', /最多/.test(validate(tooMany).join('')));
  }
}

console.log(`\n临时脚本目录：${tmpDir}`);
if (failures) {
  console.error(`\ncheck-ch18-export-python: ${failures} 项失败`);
  process.exit(1);
}
console.log('\ncheck-ch18-export-python: 全部通过（真实 base+buildPython，python3 实跑）');
