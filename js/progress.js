// 进度系统：免登录，全部存在浏览器 localStorage。
// v2 起把“读过(read)”和“做对(passed)”分开：
//   read   —— 读者真正滚动到某站，或主动操作过（旧 stations=true 迁移到这里）
//   passed —— 先猜测对、研究台目标达成等“做对”的考核项；只能由判对回调写入
// r16（2026-12）：判题和实验有修改，旧键 transformer-tutorial-progress-v1（结构 v2）
// 里的自动点亮、读过和做对记录不再自动迁移，整体清空重来；因此启用新键
// transformer-tutorial-progress-v3。旧键不主动删除，仍留在浏览器里，需要时可回滚。
// 读者手动“导入进度”不受此限制：显式导入的旧 JSON 仍会归一化并保留。
// 数据结构（旧字段 stations 保留为数字站 read 的镜像，兼容旧页面/导出）：
// {
//   version: 3,
//   lastRead: { chapterId, station },
//   chapters: {
//     "17": {
//       stations: { "0": true },          // = read 中数字站的镜像
//       read:     { "0": true, "2": true },
//       passed:   { "guess-2": true, "lab-goal": true },
//       lastStation: 2
//     }
//   }
// }
const STORAGE_KEY = 'transformer-tutorial-progress-v3';
// r16 之前的旧键：只用于说明/可能的手动备份，代码不再读取它做自动迁移。
const LEGACY_STORAGE_KEY = 'transformer-tutorial-progress-v1';

// 章节号统一成两位字符串：4 -> "04"，避免 "4" 和 "04" 存成两份。
function normalizeChapterId(chapterId) {
    const n = parseInt(chapterId, 10);
    return Number.isFinite(n) ? String(n).padStart(2, '0') : String(chapterId);
}

function isNumericStationKey(key) {
    return /^\d+$/.test(String(key));
}

function loadProgress() {
    let data = null;
    try {
        data = JSON.parse(localStorage.getItem(STORAGE_KEY));
    } catch (e) { /* 损坏的存档直接重置 */ }
    if (!data || typeof data !== 'object' || !data.chapters) {
        return { version: 3, lastRead: null, chapters: {} };
    }

    let migrated = false;
    const normalizedChapters = {};
    Object.keys(data.chapters).forEach((rawId) => {
        const id = normalizeChapterId(rawId);
        if (id !== String(rawId)) migrated = true;
        const old = data.chapters[rawId] || {};
        const read = {};
        // 旧 stations=true 一律降级为“读过”，不自动算做对。
        const sourceRead = old.read && typeof old.read === 'object' ? old.read : null;
        const stations = old.stations && typeof old.stations === 'object' ? old.stations : {};
        Object.keys(stations).forEach((k) => {
            if (stations[k]) { read[k] = true; if (!sourceRead) migrated = true; }
        });
        if (sourceRead) {
            Object.keys(sourceRead).forEach((k) => { if (sourceRead[k]) read[k] = true; });
        }
        const passed = old.passed && typeof old.passed === 'object' ? old.passed : {};
        const merged = {
            stations: {},
            read: read,
            passed: passed,
            lastStation: Number.isFinite(old.lastStation) ? old.lastStation : 0
        };
        // stations 只镜像数字站，避免 guess-/goal 等考核键混进站号计数。
        Object.keys(read).forEach((k) => {
            if (isNumericStationKey(k)) merged.stations[k] = true;
        });
        if (!old.read || !old.passed) migrated = true;
        // 若归一化后撞键（"4" 与 "04"），合并两边。
        if (normalizedChapters[id]) {
            const exist = normalizedChapters[id];
            Object.keys(read).forEach((k) => { exist.read[k] = true; if (isNumericStationKey(k)) exist.stations[k] = true; });
            Object.keys(passed).forEach((k) => { exist.passed[k] = true; });
            exist.lastStation = Math.max(exist.lastStation || 0, merged.lastStation || 0);
            migrated = true;
        } else {
            normalizedChapters[id] = merged;
        }
    });

    data.version = 3;
    data.chapters = normalizedChapters;
    if (data.lastRead && data.lastRead.chapterId) {
        const normLast = normalizeChapterId(data.lastRead.chapterId);
        if (normLast !== data.lastRead.chapterId) { data.lastRead.chapterId = normLast; migrated = true; }
    }
    if (migrated) {
        try { saveProgress(data); } catch (e) { /* 隐私模式等写不进时不影响内存使用 */ }
    }
    return data;
}

function saveProgress(data) {
    data.version = 3;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function ensureChapter(data, chapterId) {
    const id = normalizeChapterId(chapterId);
    if (!data.chapters[id]) {
        data.chapters[id] = { stations: {}, read: {}, passed: {}, lastStation: 0 };
    } else {
        const ch = data.chapters[id];
        if (!ch.read) ch.read = Object.assign({}, ch.stations || {});
        if (!ch.passed) ch.passed = {};
        if (!ch.stations) ch.stations = {};
    }
    return data.chapters[id];
}

// 某数字站是否已读（兼容旧 API）。
function isLit(chapterId, stationIndex) {
    const data = loadProgress();
    const ch = data.chapters[normalizeChapterId(chapterId)];
    return !!(ch && (ch.read[String(stationIndex)] || ch.stations[String(stationIndex)]));
}

// 标记“读过/操作过”某一站或某个交互项；返回原本是否已记录。
function markRead(chapterId, key) {
    const data = loadProgress();
    const ch = ensureChapter(data, chapterId);
    const k = String(key);
    const already = !!ch.read[k];
    ch.read[k] = true;
    if (isNumericStationKey(k)) ch.stations[k] = true;
    saveProgress(data);
    return already;
}

// 旧名字：点亮 = 标记读过。
function lightUp(chapterId, stationIndex) {
    return markRead(chapterId, stationIndex);
}

// 标记“做对”一个考核项；做对隐含读过。key 可用数字站号或 'guess-2'、'lab-goal' 等。
function markPassed(chapterId, key) {
    const data = loadProgress();
    const ch = ensureChapter(data, chapterId);
    const k = String(key);
    const already = !!ch.passed[k];
    ch.passed[k] = true;
    ch.read[k] = true;
    if (isNumericStationKey(k)) ch.stations[k] = true;
    saveProgress(data);
    return already;
}

function isPassed(chapterId, key) {
    const data = loadProgress();
    const ch = data.chapters[normalizeChapterId(chapterId)];
    return !!(ch && ch.passed && ch.passed[String(key)]);
}

// 记录当前读到哪一站（同时更新全局续读指针）。只表示浏览位置，不写 passed。
function setLastStation(chapterId, stationIndex) {
    const data = loadProgress();
    const id = normalizeChapterId(chapterId);
    const ch = ensureChapter(data, id);
    ch.lastStation = stationIndex;
    data.lastRead = { chapterId: id, station: stationIndex };
    saveProgress(data);
}

function getLastStation(chapterId) {
    const data = loadProgress();
    const ch = data.chapters[normalizeChapterId(chapterId)];
    return ch ? ch.lastStation : 0;
}

// 数字站阅读数（不含 guess-/goal 等考核键）。
function readCount(chapterId, totalStations) {
    const data = loadProgress();
    const ch = data.chapters[normalizeChapterId(chapterId)];
    if (!ch) return 0;
    const read = ch.read || ch.stations || {};
    return Object.keys(read).filter((k) => isNumericStationKey(k) && read[k] &&
        (totalStations === undefined || Number(k) < totalStations)).length;
}

// 做对的考核项数（先猜测对、研究台目标等）。
function passedCount(chapterId) {
    const data = loadProgress();
    const ch = data.chapters[normalizeChapterId(chapterId)];
    if (!ch || !ch.passed) return 0;
    return Object.keys(ch.passed).filter((k) => ch.passed[k]).length;
}

// 章节阅读状态：not-started / in-progress / done。
// 这里的 done 只表示“所有站都读到过”，不等于全部做对；做对数量另用 passedCount 展示。
function chapterStatus(chapterId, totalStations) {
    const data = loadProgress();
    const ch = data.chapters[normalizeChapterId(chapterId)];
    if (!ch) return 'not-started';
    const count = readCount(chapterId, totalStations);
    if (count === 0) return 'not-started';
    if (totalStations && count >= totalStations) return 'done';
    return 'in-progress';
}

// 兼容旧名字：点亮了几站（=读过的数字站数）。
function litCount(chapterId) {
    return readCount(chapterId);
}

// 续读目标：返回 { chapterId, station }，没有进度则 null。
function getContinueTarget() {
    const data = loadProgress();
    if (data.lastRead && data.chapters[normalizeChapterId(data.lastRead.chapterId)]) {
        return { chapterId: normalizeChapterId(data.lastRead.chapterId), station: data.lastRead.station };
    }
    return null;
}

// 导出进度为 JSON 字符串，换设备时可手动保存。
function exportProgress() {
    return JSON.stringify(loadProgress(), null, 2);
}

// 从 JSON 字符串导入进度，校验通过才写入；返回是否成功。
function importProgress(jsonString) {
    try {
        const obj = JSON.parse(jsonString);
        if (obj && typeof obj === 'object' && obj.chapters && typeof obj.chapters === 'object') {
            // 先落原始数据，再由 loadProgress 做归一化和迁移回写。
            localStorage.setItem(STORAGE_KEY, JSON.stringify(obj));
            loadProgress();
            return true;
        }
    } catch (e) { /* 格式不对，返回 false */ }
    return false;
}

// 暴露到全局（页面用普通 <script> 引入）。
if (typeof window !== 'undefined') {
    window.normalizeChapterId = normalizeChapterId;
    window.loadProgress = loadProgress;
    window.saveProgress = saveProgress;
    window.isLit = isLit;
    window.markRead = markRead;
    window.lightUp = lightUp;
    window.markPassed = markPassed;
    window.isPassed = isPassed;
    window.setLastStation = setLastStation;
    window.getLastStation = getLastStation;
    window.readCount = readCount;
    window.passedCount = passedCount;
    window.chapterStatus = chapterStatus;
    window.litCount = litCount;
    window.getContinueTarget = getContinueTarget;
    window.exportProgress = exportProgress;
    window.importProgress = importProgress;
}
