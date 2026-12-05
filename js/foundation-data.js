/* ============================================================
 * 第一册统一基础数据表 FoundationData
 * ------------------------------------------------------------
 * 这里只放第 2～4 篇反复使用的一组“课文主数据”：
 *   e  纯内容起始向量（第 2 篇）
 *   p  在原句中的真实座位号（1-based，和 SentenceData 对齐）
 *   X  完整资料卡，当前教学模型规定 X = [e0, e1, p]
 *
 * “讲 / 读”是同一个位置（第 28 处）的两个对照句子，不会同时出现。
 * 第 3 篇碰撞、交换座位实验里出现的临时座位（例如让“故事”坐到第 3 位）
 * 是假设场景，由各章交互控件覆盖，不回写这张表。
 *
 * 第 6 篇以后为了讲清点积、Q/K/V 另设的独立教学向量，不属于这张表；
 * 那些例子在 chapter-lineage.js 里明确标注“独立教学数据”。
 * ============================================================ */
(function (root, factory) {
    'use strict';
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.FoundationData = factory();
})(typeof self !== 'undefined' ? self : this, function () {

    'use strict';

    // 位置与 js/sentence-data.js 的 31 个 Token 对齐（1-based）。
    var ROWS = {
        xiaoMing: { token: '小明', e: [1, 0], p: 3 },
        meiMei:   { token: '妹妹', e: [1, 2], p: 20 },
        jiang:    { token: '讲',   e: [2, 0], p: 28 },
        du:       { token: '读',   e: [0, 2], p: 28 },
        zheGe:    { token: '这个', e: [4, 0], p: 29 },
        guShi:    { token: '故事', e: [1, 1], p: 30 }
    };

    // 当前正式资料卡：两格内容 + 一格真实座位号。
    function card(key) {
        var row = ROWS[key];
        if (!row) throw new Error('unknown foundation token: ' + key);
        return [row.e[0], row.e[1], row.p];
    }

    return {
        rows: ROWS,
        card: card,
        // 句尾窗口：第 28、29 位是邻居，第 30 位是当前的“故事”。
        tailWindow: { far: 28, near: 29, current: 30, currentKey: 'guShi' }
    };
});
