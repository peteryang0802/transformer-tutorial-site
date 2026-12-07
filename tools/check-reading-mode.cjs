#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const chapterDir = path.join(root, 'chapters');
const failures = [];

function outsideDetailsHtml(html) {
  const token = /<\/?details\b[^>]*>|[^<]+/gi;
  let depth = 0;
  let outside = '';
  let match;
  while ((match = token.exec(html))) {
    const value = match[0];
    if (/^<details\b/i.test(value)) {
      depth += 1;
      continue;
    }
    if (/^<\/details>/i.test(value)) {
      depth = Math.max(0, depth - 1);
      continue;
    }
    if (depth === 0) outside += value;
  }
  return outside;
}

function plain(html) {
  return html.replace(/<[^>]+>/g, '')
    .replace(/\s+/g, '')
    .replace(/＝/g, '=')
    .replace(/＋/g, '+');
}

for (let n = 1; n <= 18; n += 1) {
  const file = path.join(chapterDir, `chapter-${String(n).padStart(2, '0')}.html`);
  const html = fs.readFileSync(file, 'utf8');
  const outside = outsideDetailsHtml(html);
  const text = plain(outside);

  if (!html.includes('reading-mode.js?v=')) failures.push(`${n}: missing reading-mode script`);
  if (!html.includes('css/style.css?v=20261205-r13-1')) failures.push(`${n}: missing current style version`);
  if (/<details\b[^>]*\bopen\b/i.test(html)) failures.push(`${n}: a details block is open on first load`);

  if (n === 3) {
    // 写入验证必须在主线。
    if (!text.includes('同一个人换座位')) {
      failures.push('3: write check must stay on main path');
    }
    // 碰撞不再设独立实验节；六组挑战不得作为主线问题回来。
    if (text.includes('能不能让六组结果都不同')) {
      failures.push('3: six-row collision challenge should stay off the main path');
    }
    // 新标准：行号优先、只传向量先试加法；整题信息是底线，拆回只是一项属性。
    for (const needle of ['先用行号', '先试方案4', '整道题', '能拆回']) {
      if (!text.includes(needle)) {
        failures.push(`3: main-path decision missing「${needle}」`);
      }
    }
    if (text.includes('平方以后，交叉项出来了')) {
      failures.push('3: sum/square deep dive should be collapsed after the write-mainline');
    }
  }
  if (n === 4 && !/href="chapter-05\.html"[^>]*>[^<]*第\s*5\s*篇/.test(outside)) {
    failures.push('4: chapter 5 continuation must stay outside collapsed experiment');
  }
  if (n === 6 && !text.includes('[1,0]·[4,0]=1×4+0×0=4')) {
    failures.push('6: dot-product motivation equation must stay on main path');
  }
  if (n === 12 && !/id="book-second"/.test(outside)) {
    failures.push('12: second-head output control must stay visible on main path');
  }
  if (n === 14 && !text.includes('直接相乘确实可以解决这道题')) {
    failures.push('14: direct multiplication motivation must stay on main path');
  }
  if (n === 18 && !text.includes('又分不清小明和妹妹')) {
    failures.push('18: position-encoding graduation finding must stay on main path');
  }
}

const jsPath = path.join(root, 'js', 'reading-mode.js');
execFileSync(process.execPath, ['--check', jsPath], { stdio: 'pipe' });
const js = fs.readFileSync(jsPath, 'utf8');
for (const token of [
  'transformer-reading-mode-v1',
  'transformer-python-draft-v1',
  'scrollIntoView',
  "parentElement.closest('details')",
  'reading-lab-card'
]) {
  if (!js.includes(token)) failures.push(`reading-mode.js missing ${token}`);
}

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log('reading-mode static assertions passed: 18 chapters, main-path exceptions, persistence and anchor expansion');
