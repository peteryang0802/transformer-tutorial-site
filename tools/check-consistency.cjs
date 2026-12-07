#!/usr/bin/env node
/*
 * 第一册全书口径一致性扫描（D6）。
 * 只放高置信、确定性的规则：
 *   1. 18 章 style.css 缓存版本一致，且与 check-reading-mode.cjs 的断言相同；
 *   2. Transformer 真名在第 1-17 篇正文不出现（D1：推迟到第 18 篇；前言/目录除外）；
 *   3. 维度主线、距离竞争、投影恒等式、训练分工边界、第18篇三列对照等关键锚点仍在，
 *      防止后续修改把已统一的口径改回去。
 * 数学不变量由 check-chapter04-lab.cjs、check-chapter03-lab.cjs、
 * check-research-defs.cjs（states/invariants）负责，这里不重复。
 * 宽表未包 .table-scroll 只给 warning（历史窄表可能本就不需要横滚）。
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const chaptersDir = path.join(root, 'chapters');
const failures = [];
const warnings = [];

const read = (p) => fs.readFileSync(p, 'utf8');
const stripTags = (html) => html.replace(/<[^>]*>/g, '');

const chapterNums = Array.from({ length: 18 }, (_, i) => String(i + 1).padStart(2, '0'));
const htmlByCh = {};
const textByCh = {};
const styleVersions = new Set();
const indexHtml = read(path.join(root, 'index.html'));
const stationCounts = new Map([...indexHtml.matchAll(/chapter-(\d{2})\.html', stations: (\d+)/g)]
  .map(([, chapter, count]) => [chapter, Number(count)]));

for (const n of chapterNums) {
  const file = path.join(chaptersDir, `chapter-${n}.html`);
  if (!fs.existsSync(file)) {
    failures.push(`缺少 chapter-${n}.html`);
    continue;
  }
  const html = read(file);
  htmlByCh[n] = html;
  const actualStations = (html.match(/<section\b[^>]*\bdata-station-index=/g) || []).length;
  if (stationCounts.get(n) !== actualStations) {
    failures.push(`ch${n}: 目录站数 ${stationCounts.get(n)} 与正文 ${actualStations} 不一致`);
  }
  textByCh[n] = stripTags(html);
  const m = html.match(/style\.css\?v=([0-9a-z-]+)/);
  if (m) styleVersions.add(m[1]);
  else failures.push(`ch${n}: 没有 style.css 版本号`);
}

// 1. 版本一致 + 与 reading 断言一致
if (styleVersions.size !== 1) {
  failures.push(`各章 style.css 版本不一致: ${[...styleVersions].join(', ')}`);
} else {
  const reading = read(path.join(__dirname, 'check-reading-mode.cjs'));
  const asserted = reading.match(/style\.css\?v=([0-9a-z-]+)/);
  if (!asserted) failures.push('check-reading-mode.cjs 未找到 style 版本断言');
  else if (asserted[1] !== [...styleVersions][0]) {
    failures.push(`style 版本 ${[...styleVersions][0]} 与 reading 断言 ${asserted[1]} 不一致`);
  }
}

// 2. 真名推迟：第 1-17 篇可见正文不得出现首字母大写的 Transformer 专名。
//    小写 transformer 可能是脚本/文件标识符（如 transformer_18_reference.py），不拦。
for (const n of chapterNums.slice(0, 17)) {
  const text = textByCh[n] || '';
  if (/Transformer/.test(text)) {
    failures.push(`ch${n}: 正文提前出现 Transformer 真名（D1 要求推迟到第18篇）`);
  }
  if (/2017|Attention Is All You Need/.test(text)) {
    failures.push(`ch${n}: 正文提前出现真实论文/年份对照（平行世界约定：集中到第18篇）`);
  }
}

// 3. 关键口径锚点（在去标签纯文本上匹配；全角符号按正文实际写法）
const mustContain = {
  '02': ['C＝E[ids]', '27×2', '31×2'],
  '03': ['[a,b,p]', 'C＋P', '备选'],
  '04': ['70%', '座位', '是这次的试验值'],
  '05': ['1/(1+d)', '60%', '距离'],
  '06': ['距离偏置', '1/(1+', '正式竞争'],
  '07': ['清零', '平方', '平移'],
  '08': ['内容两格'],
  '09': ['座位号不参与', '投影'],
  '10': ['CW', 'p w', '同维', '运算顺序', 'C＝E[ids]'],
  '11': ['投影', '√d'],
  '12': ['多头', '人为', '训练中'],
  '13': ['第二册'],
  '15': ['不是唯一'],
  '17': ['交叉注意力', '四格'],
  '18': ['我们的办法', '2017 原版', '后来的其他办法', '|𝒱|', '第二册', '入口', 'C＝E[ids]', 'dk', '27 个普通 Token'],
};
for (const [n, needles] of Object.entries(mustContain)) {
  const text = textByCh[n] || '';
  for (const needle of needles) {
    if (!text.includes(needle)) {
      failures.push(`ch${n}: 缺少关键口径「${needle}」`);
    }
  }
}

// 3b. 必须存在的结构 class（在原始 HTML 上匹配）
const mustIncludeRaw = {
  '06': ['route-card compete'],
  '10': ['bridge-card'],
  '12': ['route-card'],
  '18': ['table-scroll'],
};
for (const [n, needles] of Object.entries(mustIncludeRaw)) {
  const html = htmlByCh[n] || '';
  for (const needle of needles) {
    if (!html.includes(needle)) failures.push(`ch${n}: 缺少结构「${needle}」`);
  }
}

// 4. warning：<table> 数量明显多于 table-scroll 包裹数（历史小表可豁免，仅提示）
for (const n of chapterNums) {
  const tables = (htmlByCh[n].match(/<table[\s>]/g) || []).length;
  const scrolls = (htmlByCh[n].match(/class="table-scroll"/g) || []).length;
  if (tables > scrolls) {
    warnings.push(`ch${n}: ${tables} 个表 / ${scrolls} 个 table-scroll，确认未包裹的是窄表（手机端不溢出）`);
  }
}

console.log(`consistency scan: ${chapterNums.length} chapters, style=${[...styleVersions][0] || 'n/a'}`);
for (const w of warnings) console.log('  [warn] ' + w);
if (failures.length) {
  console.error(`\n${failures.length} consistency failure(s):`);
  for (const f of failures) console.error('  [fail] ' + f);
  process.exit(1);
}
console.log(`consistency scan passed (${warnings.length} warning(s))`);
