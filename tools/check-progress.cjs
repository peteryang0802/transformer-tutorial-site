#!/usr/bin/env node
/* 进度 v2：旧 stations 降级为 read、read/passed 分计、章节号归一化、不清档。 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const STORAGE_KEY = 'transformer-tutorial-progress-v1';
let failures = 0;
function check(name, cond, extra) {
  if (!cond) { failures++; console.error('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); }
  else console.log('ok -', name);
}

function freshEnv(initial) {
  const store = new Map();
  if (initial !== undefined) store.set(STORAGE_KEY, JSON.stringify(initial));
  const localStorage = {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k)
  };
  const sandbox = { window: {}, localStorage, console, JSON, parseInt, Number, Object, String, isFinite };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(root, 'js/progress.js'), 'utf8'), sandbox, { filename: 'progress.js' });
  return { api: sandbox.window, raw: () => JSON.parse(store.get(STORAGE_KEY)) };
}

// 1) 旧档迁移：stations=true 只算读过，不算做对；单位数章节号归一化为两位；不清 lastStation。
{
  const old = {
    lastRead: { chapterId: '4', station: 1 },
    chapters: {
      '4': { stations: { 0: true, 1: true }, lastStation: 1 },
      '17': { stations: { 0: true }, passed: { 'lab-goal': true }, read: { 0: true, 2: true }, lastStation: 2 }
    }
  };
  const { api, raw } = freshEnv(old);
  check('normalize 4 -> 04', api.normalizeChapterId('4') === '04');
  check('old stations become read count 2', api.readCount('04') === 2);
  check('old stations are not passed', api.passedCount('04') === 0);
  check('isLit true for migrated station', api.isLit('4', 1) === true);
  check('isPassed false without pass record', api.isPassed('04', 'guess-1') === false);
  check('lastStation preserved', api.getLastStation('4') === 1);
  check('continue target normalized', api.getContinueTarget().chapterId === '04');
  const persisted = raw();
  check('migration persisted under 04', !!persisted.chapters['04'] && !persisted.chapters['4']);
  check('existing passed kept and read merged for 17',
    api.passedCount('17') === 1 && api.readCount('17') === 2);
}

// 2) 做对与读分开计数；非数字考核键不污染站号分母。
{
  const { api } = freshEnv();
  api.markRead('08', 0);
  api.markRead('08', 1);
  api.markPassed('08', 'lab-goal');
  api.markPassed('08', 'guess-2');
  check('read stays numeric stations only (2)', api.readCount('08') === 2);
  check('passed counts goal+guess (2)', api.passedCount('08') === 2);
  check('goal passed flag', api.isPassed('8', 'lab-goal') === true);
  check('status in-progress against 4 stations', api.chapterStatus('08', 4) === 'in-progress');
  api.markRead('08', 2);
  api.markRead('08', 3);
  check('all read => done (read semantics)', api.chapterStatus('08', 4) === 'done');
  check('done by read does not fabricate passed', api.passedCount('08') === 2);
}

// 3) 数字站做对同时计入读过；旧 lightUp 不写 passed。
{
  const { api } = freshEnv();
  api.lightUp('03', 1);
  check('lightUp reads but not passes', api.readCount('03') === 1 && api.passedCount('03') === 0);
  api.markPassed('03', 2);
  check('numeric pass adds read and passed', api.readCount('03') === 2 && api.passedCount('03') === 1);
}

// 4) 导入非法 JSON 失败、合法但缺字段被拒；合法旧结构可导入并迁移。
{
  const { api } = freshEnv();
  check('garbage import rejected', api.importProgress('{not json') === false);
  check('missing chapters rejected', api.importProgress(JSON.stringify({ foo: 1 })) === false);
  check('valid import accepted', api.importProgress(JSON.stringify({ chapters: { '9': { stations: { 0: true } } } })) === true);
  check('imported then normalized', api.readCount('09') === 1);
}

console.log(`progress checks failures=${failures}`);
process.exit(failures ? 1 : 0);
