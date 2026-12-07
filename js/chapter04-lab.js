/* ============================================================
 * 第 4 篇：邻居怎样传给“故事”
 * 默认只传内容两格，行号单独标注。
 *   all      三格一起平均，座位被加坏（58.5）
 *   content  只传内容两格，自己的座位保留（30）
 *   distance 座位不直接传递，而是决定每个邻居占多少比例
 * 纯计算部分同时供 tools/check-chapter04-lab.cjs 做数值与不变量测试。
 * ============================================================ */
(function (root, factory) {
    'use strict';
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(require('./foundation-data.js'));
    } else {
        root.Chapter04Lab = factory(root.FoundationData);
    }
})(typeof self !== 'undefined' ? self : this, function (DATA) {
    'use strict';

    var CURRENT_KEY = 'guShi';
    var FAR_CONTENT_KEY = { jiang: 'jiang', du: 'du' };

    // 座位号、距离、权重都属于“槽位”，不跟着词走。
    // 远槽固定在第 28 位（距离 2），近槽固定在第 29 位（距离 1），当前词在第 30 位。
    var FAR_POSITION = 28;
    var NEAR_POSITION = 29;
    var CURRENT_POSITION = 30;
    var FAR_DISTANCE = 2;
    var NEAR_DISTANCE = 1;

    // 交换只换两个槽里的内容（身份向量）：
    // 交换后第 28 位坐“这个”，第 29 位坐“讲”；座位牌仍是 28、29。
    var SWAPPED_FAR_CONTENT = 'zheGe';
    var SWAPPED_NEAR_CONTENT = 'jiang';

    // 课文人为试验值：距离 1 占 70%，距离 2 占 30%。不是训练结果。
    var DEFAULT_NEAR_WEIGHT = 0.7;

    function defaults() {
        return {
            word: 'jiang',          // jiang | du
            swapped: false,         // “讲/这个”交换座位（只在 jiang 对照句里）
            mode: 'content',        // content | distance | all
            wNear: DEFAULT_NEAR_WEIGHT,
            enabled: true           // 是否让前面邻居参与
        };
    }

    function clamp01(x) {
        var n = Number(x);
        if (!Number.isFinite(n)) return 0;
        return Math.max(0, Math.min(1, n));
    }

    function round2(x) {
        return Math.round((x + Number.EPSILON) * 100) / 100;
    }

    function fmtNum(x) {
        var r = round2(x);
        if (Object.is(r, -0)) r = 0;
        return String(r);
    }

    function fmtVec(v) {
        return '[' + v.map(fmtNum).join(', ') + ']';
    }

    // 核心计算。约定：
    //  - 等权：wNear = wFar = 0.5
    //  - distance：wNear 由外部给（默认 0.7），wFar = 1 - wNear
    //  - passPosition=false 时，邻居的位置格不进入增量（传 0），
    //    因此当前行第三格永久保留原始座位：result[2] === current.p。
    function compute(opts) {
        opts = Object.assign(defaults(), opts || {});
        var currentRow = DATA.rows[CURRENT_KEY];
        // 当前词固定坐在第 30 位；homeP 保留它在原表里的座位（二者一致，分开写是为了语义统一）。
        var current = {
            token: currentRow.token,
            e: currentRow.e,
            p: CURRENT_POSITION,
            homeP: currentRow.p
        };

        var farContentKey, nearContentKey;
        if (opts.swapped && opts.word !== 'du') {
            // 交换的是“谁坐在槽里”：内容对调；座位号、距离、权重属于槽位，原地不动。
            farContentKey = SWAPPED_FAR_CONTENT;
            nearContentKey = SWAPPED_NEAR_CONTENT;
        } else {
            farContentKey = FAR_CONTENT_KEY[opts.word] || 'jiang';
            nearContentKey = 'zheGe';
        }

        function makeSlot(contentKey, position, distance) {
            var row = DATA.rows[contentKey];
            return {
                token: row.token,
                e: row.e,
                p: position,    // 此刻实际坐着的座位（槽位号）
                homeP: row.p,   // 这个词在未交换原句里的座位
                distance: distance
            };
        }

        var far = makeSlot(farContentKey, FAR_POSITION, FAR_DISTANCE);
        var near = makeSlot(nearContentKey, NEAR_POSITION, NEAR_DISTANCE);

        var weighted = opts.mode === 'distance';
        var wNear = weighted ? clamp01(opts.wNear) : 0.5;
        var wFar = 1 - wNear;

        var meanContent = [
            wFar * far.e[0] + wNear * near.e[0],
            wFar * far.e[1] + wNear * near.e[1]
        ];
        // 座位跟着槽位走：远槽 28、近槽 29，与槽里坐的是“讲”还是“这个”无关。
        var meanPosition = wFar * FAR_POSITION + wNear * NEAR_POSITION;

        var enabled = opts.enabled !== false;
        var passPosition = opts.mode === 'all';

        var delta = [
            enabled ? meanContent[0] : 0,
            enabled ? meanContent[1] : 0,
            enabled && passPosition ? meanPosition : 0
        ];

        var result = [
            current.e[0] + delta[0],
            current.e[1] + delta[1],
            current.p + delta[2]
        ];

        return {
            current: current,
            far: far,
            near: near,
            wFar: wFar,
            wNear: wNear,
            weighted: weighted,
            passPosition: passPosition,
            enabled: enabled,
            farPosition: FAR_POSITION,
            nearPosition: NEAR_POSITION,
            currentPosition: CURRENT_POSITION,
            meanContent: meanContent.map(round2),
            meanPosition: round2(meanPosition),
            delta: delta.map(round2),
            result: result.map(round2),
            positionKept: round2(result[2]) === current.p
        };
    }

    function el(tag, className, text) {
        var node = document.createElement(tag);
        if (className) node.className = className;
        if (text != null) node.textContent = text;
        return node;
    }

    function nearly(a, b) {
        return Math.abs(a - b) < 1e-9;
    }

    // 交互铁律：解释文字只能由当前计算结果生成，不能预先写死结论。
    // before/after 是同一权重下交换前、后的两次 compute 结果。
    function distanceFeedback(input) {
        var w = input.wNear;
        var before = input.before;
        var after = input.after;
        var sameAll = nearly(before.result[0], after.result[0]) &&
                      nearly(before.result[1], after.result[1]);
        var diff = Math.abs(after.result[0] - before.result[0]);

        if (input.word === 'du') {
            return '“读”和“讲”坐在同一个位置（第 28 位），换的是词的内容，不是座位。' +
                   '这一句不做两人交换；要看“交换座位”，请切回“讲这个故事”。';
        }

        if (nearly(w, 0.5) && sameAll) {
            return '你发现了吗？不管交不交换，两列故事新向量完全相同，都是 ' +
                   fmtVec(after.result.slice(0, 2)) + '。先自己想想这是为什么，再展开下面的数学证明。';
        }

        var head;
        if (input.swapped) {
            head = '现在第 28 位是' + input.farToken + '、第 29 位是' + input.nearToken +
                   '，故事新向量 ' + fmtVec(after.result.slice(0, 2)) + '；交换前是 ' +
                   fmtVec(before.result.slice(0, 2)) + '，第一格相差 ' + fmtNum(diff) + '。';
        } else {
            head = '原句故事新向量 ' + fmtVec(before.result.slice(0, 2)) +
                   '；点“交换座位”后会变成 ' + fmtVec(after.result.slice(0, 2)) +
                   '，第一格相差 ' + fmtNum(diff) + '。';
        }

        var tail;
        if (w >= 1 - 1e-9) {
            tail = '现在远邻权重是 0，只有最近的邻居在传递内容。';
        } else if (w <= 1e-9) {
            tail = '现在近邻权重是 0，只有最远的邻居在传递内容。';
        } else if (w < 0.5) {
            tail = '你让远邻比近邻更重要了。距离更远，反而拿到更多比例——这种设计在什么情况下可能有用？';
        } else if (w > 0.5) {
            tail = '近邻拿的比例更高：距离越近，参考得越多。';
        } else {
            tail = '现在两边等权。';
        }
        return head + tail;
    }

    function slotCard(slot, includePosition) {
        return slot.token + ' ' + fmtVec(includePosition ? slot.e.concat([slot.p]) : slot.e);
    }

    // 交换前/后对照表：拖动滑杆时两列和差值一起更新，读者不用记上一次的数。
    function buildCompareTable(before, after) {
        var wrap = el('div', 'table-scroll ch04-cmp');
        var table = document.createElement('table');

        var thead = document.createElement('thead');
        var headRow = document.createElement('tr');
        ['', '交换前', '交换后'].forEach(function (text) {
            var th = document.createElement('th');
            th.textContent = text;
            headRow.appendChild(th);
        });
        thead.appendChild(headRow);
        table.appendChild(thead);

        var tbody = document.createElement('tbody');
        function addRow(label, beforeText, afterText) {
            var tr = document.createElement('tr');
            [label, beforeText, afterText].forEach(function (text, i) {
                var td = document.createElement('td');
                if (i === 0) td.scope = 'row';
                td.textContent = text;
                tr.appendChild(td);
            });
            tbody.appendChild(tr);
        }

        addRow('第 28 位（远，' + Math.round(before.wFar * 100) + '%）',
               slotCard(before.far), slotCard(after.far));
        addRow('第 29 位（近，' + Math.round(before.wNear * 100) + '%）',
               slotCard(before.near), slotCard(after.near));
        addRow('第 ' + before.current.p + ' 行“故事”',
               fmtVec(before.result.slice(0, 2)), fmtVec(after.result.slice(0, 2)));

        var diff = Math.abs(after.result[0] - before.result[0]);
        var diffTr = document.createElement('tr');
        var diffLabel = document.createElement('td');
        diffLabel.scope = 'row';
        diffLabel.textContent = '第一格相差（绝对值）';
        var diffVal = document.createElement('td');
        diffVal.colSpan = 2;
        diffVal.textContent = fmtNum(diff) + (diff < 1e-9 ? '　← 差值为 0' : '');
        diffTr.appendChild(diffLabel);
        diffTr.appendChild(diffVal);
        tbody.appendChild(diffTr);

        table.appendChild(tbody);
        wrap.appendChild(table);
        return wrap;
    }

    function mount(container) {
        if (!container) return null;
        var state = defaults();
        container.classList.add('ch04-lab', 'demo-lab');
        container.innerHTML = '';

        container.appendChild(el('p', 'lab-hint',
            '换“讲”和“读”，看看第 30 行的“故事”怎样变。再试用不同的比例交换两个邻居。'));

        // 选词
        var wordRow = el('div', 'btn-group ch04-row');
        var wordBtns = {};
        [['jiang', '讲这个故事'], ['du', '读这个故事']].forEach(function (pair) {
            var b = el('button', 'run-btn btn-secondary group-btn', pair[1]);
            b.type = 'button';
            b.addEventListener('click', function () {
                state.word = pair[0];
                if (state.word === 'du') state.swapped = false;
                render();
            });
            wordBtns[pair[0]] = b;
            wordRow.appendChild(b);
        });
        container.appendChild(wordRow);

        // 三个发现（模式）
        var modeRow = el('div', 'btn-group ch04-row');
        var modeBtns = {};
        var modes = [
            ['content', '只传内容两格'],
            ['distance', '手调远近比例'],
            ['all', '反例：把行号也平均']
        ];
        modes.forEach(function (m) {
            var b = el('button', 'run-btn btn-secondary group-btn', m[1]);
            b.type = 'button';
            b.addEventListener('click', function () { state.mode = m[0]; render(); });
            modeBtns[m[0]] = b;
            modeRow.appendChild(b);
        });
        container.appendChild(modeRow);

        // 距离模式控件
        var distBox = el('div', 'ch04-dist');
        var rangeLabel = el('label', 'ch04-range-label');
        var rangeText = el('span', '', '第 29 位（近邻）的贡献比例：');
        var rangeVal = el('strong', '', '70%');
        var range = document.createElement('input');
        range.type = 'range';
        range.min = '0';
        range.max = '1';
        range.step = '0.05';
        range.value = String(state.wNear);
        range.setAttribute('aria-label', '近邻权重');
        range.addEventListener('input', function () {
            state.wNear = parseFloat(range.value);
            render();
        });
        rangeLabel.appendChild(rangeText);
        rangeLabel.appendChild(rangeVal);
        rangeLabel.appendChild(range);
        var swapBtn = el('button', 'run-btn btn-secondary group-btn', '交换“讲”和“这个”的座位');
        swapBtn.type = 'button';
        swapBtn.addEventListener('click', function () {
            state.swapped = !state.swapped;
            render();
        });
        distBox.appendChild(rangeLabel);
        distBox.appendChild(swapBtn);
        distBox.appendChild(el('p', 'ch04-fine',
            '70% / 30% 只是人为试验值，用来让距离影响结果，不代表真实语言效果。'));
        container.appendChild(distBox);

        // 开关邻居
        var enableRow = el('div', 'ch04-row');
        var enableBtn = el('button', 'run-btn btn-secondary group-btn', '关闭前面邻居');
        enableBtn.type = 'button';
        enableBtn.setAttribute('aria-pressed', 'false');
        enableBtn.addEventListener('click', function () {
            state.enabled = !state.enabled;
            render();
        });
        enableRow.appendChild(enableBtn);
        container.appendChild(enableRow);

        var view = el('div', 'combine-view ch04-view');
        container.appendChild(view);

        function weightText(r, which) {
            var w = which === 'near' ? r.wNear : r.wFar;
            var dist = which === 'near' ? 1 : 2;
            return r.weighted
                ? '距离' + dist + '，占 ' + Math.round(w * 100) + '%'
                : '等权，占 50%';
        }

        function render() {
            var r = compute(state);

            Object.keys(wordBtns).forEach(function (k) {
                wordBtns[k].classList.toggle('active', state.word === k);
            });
            Object.keys(modeBtns).forEach(function (k) {
                modeBtns[k].classList.toggle('active', state.mode === k);
            });
            distBox.style.display = state.mode === 'distance' ? '' : 'none';
            range.value = String(state.wNear);
            rangeVal.textContent = Math.round(state.wNear * 100) + '%';
            swapBtn.classList.toggle('active', state.swapped);
            swapBtn.disabled = state.word === 'du';
            swapBtn.textContent = state.swapped
                ? '当前：交换后（点我换回原句）'
                : '交换“讲”和“这个”的座位';
            enableBtn.classList.toggle('active', !state.enabled);
            enableBtn.textContent = state.enabled ? '关闭前面邻居' : '打开前面邻居';
            enableBtn.setAttribute('aria-pressed', String(!state.enabled));

            view.innerHTML = '';

            var card = el('div', 'combine-card ch04-card');
            var includePosition = r.passPosition;
            var current = includePosition ? r.current.e.concat([r.current.p]) : r.current.e;
            var result = includePosition ? r.result : r.result.slice(0, 2);
            var delta = includePosition ? r.delta : r.delta.slice(0, 2);
            card.appendChild(el('p', 'combine-head',
                '第 ' + r.current.p + ' 行“' + r.current.token + '”原本是 ' + fmtVec(current)));

            if (!state.enabled) {
                card.appendChild(el('p', 'combine-result ch04-ok',
                    '邻居贡献关闭。“故事”留在第 ' + r.current.p + ' 行，仍是 ' + fmtVec(result) + '。'));
                view.appendChild(card);
                return;
            }

            if (state.mode !== 'distance') {
                card.appendChild(el('p', 'combine-detail',
                    '远邻在第 ' + r.far.p + ' 行：' + slotCard(r.far, includePosition) +
                    '（' + weightText(r, 'far') + '）'));
                card.appendChild(el('p', 'combine-detail',
                    '近邻在第 ' + r.near.p + ' 行：' + slotCard(r.near, includePosition) +
                    '（' + weightText(r, 'near') + '）'));
            }

            if (state.mode === 'all') {
                card.appendChild(el('p', 'combine-detail',
                    '三格一起平均：内容 ' + fmtVec(r.meanContent) +
                    '，行号 (' + r.far.p + '+' + r.near.p + ')/2 = ' + fmtNum(r.meanPosition)));
                card.appendChild(el('p', 'combine-result ch04-bad',
                    fmtVec(current) + ' + ' + fmtVec(delta) + ' = ' + fmtVec(result)));
                card.appendChild(el('p', 'ch04-note bad',
                    '第三格本来记录“故事”的行号 ' + r.current.p +
                    '。加进邻居的平均行号以后，它变成了 ' + fmtNum(r.result[2]) +
                    '，已经和“故事”所在的行对不上。'));
            } else if (state.mode === 'content') {
                card.appendChild(el('p', 'combine-detail', '两份内容各取一半：' + fmtVec(r.meanContent)));
                card.appendChild(el('p', 'combine-result ch04-ok',
                    fmtVec(current) + ' + ' + fmtVec(delta) + ' = ' + fmtVec(result)));
                card.appendChild(el('p', 'ch04-note ok', '把新的两格内容写回第 ' + r.current.p + ' 行。'));
            } else {
                // 距离模式：交换前/后两列同时摆出来，反馈由实际计算结果生成。
                if (state.word === 'du') {
                    card.appendChild(el('p', 'combine-detail',
                        '第 ' + r.far.p + ' 位（远）现在是“' + r.far.token + '” ' +
                        fmtVec(r.far.e) +
                        '，第 ' + r.near.p + ' 位（近）是“' + r.near.token + '” ' +
                        fmtVec(r.near.e) + '。'));
                    card.appendChild(el('p', 'combine-detail',
                        '按远近合成两格内容：' + fmtVec(delta)));
                    card.appendChild(el('p', 'combine-result ch04-ok',
                        '加回“故事”：' + fmtVec(result) + '，写回第 ' + r.current.p + ' 行。'));
                    card.appendChild(el('p', 'ch04-note',
                        distanceFeedback({
                            word: 'du', wNear: state.wNear, swapped: false,
                            before: r, after: r, farToken: r.far.token, nearToken: r.near.token
                        })));
                } else {
                    var before = compute(Object.assign({}, state, { swapped: false }));
                    var after = compute(Object.assign({}, state, { swapped: true }));
                    card.appendChild(el('p', 'combine-detail',
                        '按位置决定各取多少，再把合成的内容写回第 ' + r.current.p + ' 行。'));
                    card.appendChild(buildCompareTable(before, after));
                    var isHalf = nearly(state.wNear, 0.5) &&
                        nearly(before.result[0], after.result[0]);
                    card.appendChild(el('p', 'ch04-note' + (isHalf ? ' ok' : ''),
                        distanceFeedback({
                            word: state.word,
                            wNear: state.wNear,
                            swapped: state.swapped,
                            before: before,
                            after: after,
                            farToken: r.far.token,
                            nearToken: r.near.token
                        })));
                }
            }

            view.appendChild(card);
        }

        render();
        return { state: state, compute: compute };
    }

    return {
        compute: compute,
        defaults: defaults,
        mount: mount,
        feedback: distanceFeedback,
        DEFAULT_NEAR_WEIGHT: DEFAULT_NEAR_WEIGHT
    };
});
