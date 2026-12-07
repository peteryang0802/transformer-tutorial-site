#!/usr/bin/env node
/* 进度 v3（r16）：旧 v1 键的自动进度整体清空、不迁移；显式导入的旧 JSON 仍归一化。
   read/passed 分计、章节号归一化等能力保留。 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const STORAGE_KEY = 'transformer-tutorial-progress-v3';
const LEGACY_KEY = 'transformer-tutorial-progress-v1';
let failures = 0;
function check(name, cond, extra) {
  if (!cond) { failures++; console.error('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); }
  else console.log('ok -', name);
}

function freshEnv(initial, legacyInitial) {
  const store = new Map();
  if (initial !== undefined) store.set(STORAGE_KEY, JSON.stringify(initial));
  if (legacyInitial !== undefined) store.set(LEGACY_KEY, JSON.stringify(legacyInitial));
  const localStorage = {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k)
  };
  const sandbox = { window: {}, localStorage, console, JSON, parseInt, Number, Object, String, isFinite };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(root, 'js/progress.js'), 'utf8'), sandbox, { filename: 'progress.js' });
  return {
    api: sandbox.window,
    raw: () => JSON.parse(store.get(STORAGE_KEY)),
    rawLegacy: () => (store.has(LEGACY_KEY) ? JSON.parse(store.get(LEGACY_KEY)) : null)
  };
}

const oldArchive = {
  lastRead: { chapterId: '4', station: 1 },
  chapters: {
    '4': { stations: { 0: true, 1: true }, lastStation: 1 },
    '17': { stations: { 0: true }, passed: { 'lab-goal': true }, read: { 0: true, 2: true }, lastStation: 2 }
  }
};

// 1a) r16 清空：旧 v1 键里的自动点亮/读过/做对/续读位置都不搬进 v3；旧键原样保留不删。
{
  const { api, rawLegacy } = freshEnv(undefined, oldArchive);
  check('legacy auto read not migrated for 04', api.readCount('04') === 0);
  check('legacy auto passed not migrated for 17', api.passedCount('17') === 0);
  check('legacy lastStation not carried for 04', api.getLastStation('4') === 0);
  check('continue target is null after reset', api.getContinueTarget() === null);
  const legacy = rawLegacy();
  check('legacy v1 key is left untouched (not deleted)',
    !!legacy && !!legacy.chapters['17'] && legacy.chapters['17'].passed['lab-goal'] === true);
}

// 1b) 新写入的进度落在 v3 键，结构版本为 3。
{
  const { api, raw } = freshEnv();
  api.markRead('02', 0);
  api.markPassed('02', 'lab-goal');
  const persisted = raw();
  check('new reads persist under v3 key with version 3',
    persisted.version === 3 && persisted.chapters['02'].read['0'] === true);
  check('new passed persists under v3 key',
    persisted.chapters['02'].passed['lab-goal'] === true);
}

// 1c) 读者显式导入旧 JSON：仍做章节归一化、stations 降级 read、保留 passed 与 lastStation。
{
  const { api, raw } = freshEnv();
  check('import old archive accepted', api.importProgress(JSON.stringify(oldArchive)) === true);
  check('normalize 4 -> 04', api.normalizeChapterId('4') === '04');
  check('imported stations become read count 2', api.readCount('04') === 2);
  check('imported stations are not fabricated passed', api.passedCount('04') === 0);
  check('isLit true for imported station', api.isLit('4', 1) === true);
  check('lastStation preserved on import', api.getLastStation('4') === 1);
  check('continue target normalized on import', api.getContinueTarget().chapterId === '04');
  const persisted = raw();
  check('import normalized under 04', !!persisted.chapters['04'] && !persisted.chapters['4']);
  check('import keeps 17 passed and merged read',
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
  api.markRead('03', 0);
  api.markRead('03', 3);
  api.markRead('03', 5);
  check('removed station cannot complete a five-station chapter', api.readCount('03', 5) === 4 && api.chapterStatus('03', 5) === 'in-progress');
  api.markRead('03', 4);
  check('removed station does not enlarge the displayed count', api.readCount('03', 5) === 5 && api.chapterStatus('03', 5) === 'done');
}

// 4) 导入非法 JSON 失败、缺 chapters 被拒；合法旧结构可导入。
{
  const { api } = freshEnv();
  check('garbage import rejected', api.importProgress('{not json') === false);
  check('missing chapters rejected', api.importProgress(JSON.stringify({ foo: 1 })) === false);
  check('valid import accepted', api.importProgress(JSON.stringify({ chapters: { '9': { stations: { 0: true } } } })) === true);
  check('imported then normalized', api.readCount('09') === 1);
}

console.log(`progress checks failures=${failures}`);
process.exit(failures ? 1 : 0);
