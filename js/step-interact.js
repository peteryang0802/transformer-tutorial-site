/* ============================================================
 * 分步交互合集 StepInteract（纯 JS，不依赖 Pyodide）
 * 把静态的高密度计算图/步骤文字，升级成可点、可分步的交互。
 * 复用 style.css 里的 .demo-lab / .run-btn / .btn-group，新增 .sp-* 样式。
 * ============================================================ */
(function (global) {
    'use strict';

    function el(tag, cls, text) {
        var node = document.createElement(tag);
        if (cls) node.className = cls;
        if (text != null) node.textContent = text;
        return node;
    }

    function markDone(container) {
        var chapterId = container.dataset.chapter;
        var stationIndex = container.dataset.station;
        if (chapterId && stationIndex != null && typeof markStationDone === 'function') {
            markStationDone(chapterId, Number(stationIndex));
        }
    }

    // 一组互斥按钮，点哪个哪个高亮，返回当前索引
    function makePicker(container, labels, initial, onPick) {
        var box = el('div', 'btn-group sp-picker');
        var current = initial;
        var btns = labels.map(function (text, i) {
            var b = el('button', 'run-btn btn-secondary group-btn', text);
            if (i === current) b.classList.add('active');
            b.addEventListener('click', function () {
                current = i;
                box.querySelectorAll('.group-btn').forEach(function (x) { x.classList.remove('active'); });
                b.classList.add('active');
                onPick(i);
            });
            box.appendChild(b);
            return b;
        });
        container.appendChild(box);
        return {
            el: box,
            get current() { return current; }
        };
    }

    // 一行向量：左边标签，右边若干数字格
    function vecRow(label, arr, cls) {
        var wrap = el('div', 'sp-vec' + (cls ? ' ' + cls : ''));
        if (label) wrap.appendChild(el('span', 'sp-vec-label', label));
        var nums = el('span', 'sp-vec-nums');
        arr.forEach(function (v) { nums.appendChild(el('span', 'sp-num', String(v))); });
        wrap.appendChild(nums);
        return wrap;
    }

    /* ============================================================
     * 通用分步播放器：进度点 + 上一步/下一步，内容由 renderStep 填
     * ============================================================ */
    function makeStepPlayer(container, stepCount, renderStep, onStep) {
        var step = 0;
        var body = el('div', 'sp-body');
        var dots = el('div', 'sp-dots');
        var dotList = [];
        for (var d = 0; d < stepCount; d++) {
            var dot = el('button', 'sp-dot', String(d + 1));
            (function (i) {
                dot.addEventListener('click', function () { go(i); });
            })(d);
            dots.appendChild(dot);
            dotList.push(dot);
        }
        var controls = el('div', 'sp-controls');
        var prev = el('button', 'run-btn btn-secondary sp-prev', '上一步');
        var next = el('button', 'run-btn sp-next', '下一步');
        controls.appendChild(prev);
        controls.appendChild(next);

        function go(i) {
            step = Math.max(0, Math.min(stepCount - 1, i));
            dotList.forEach(function (x, k) { x.classList.toggle('active', k === step); });
            body.innerHTML = '';
            renderStep(body, step);
            prev.disabled = step === 0;
            next.textContent = step === stepCount - 1 ? '从头再看' : '下一步';
            if (onStep) onStep(step);
        }

        prev.addEventListener('click', function () { go(step - 1); });
        next.addEventListener('click', function () {
            if (step === stepCount - 1) go(0);
            else go(step + 1);
        });

        container.appendChild(dots);
        container.appendChild(body);
        container.appendChild(controls);
        go(0);
        return { go: go };
    }

    /* ============================================================
     * 第 3 章 · 位置编码小剧场
     * ============================================================ */
    function renderPositionCode(container) {
        container.classList.add('demo-lab', 'sp-lab');
        container.appendChild(el('p', 'lab-hint',
            '先选排列和要看的座位，再点“下一步”，跟着三步把座位号接到内容后面。'));

        var TOK = { '小明': [1, 0], '妹妹': [1, 2] };
        var POS = {
            p3: { label: '第 3 位', seat: 3 },
            p20: { label: '第 20 位', seat: 20 }
        };
        var state = { swapped: false, posKey: 'p3' };

        function whoAt(posKey) {
            if (posKey === 'p3') return state.swapped ? '妹妹' : '小明';
            return state.swapped ? '小明' : '妹妹';
        }

        var pickerWrap = el('div', 'sp-picker-wrap');
        container.appendChild(pickerWrap);
        makePicker(pickerWrap, ['原排列', '交换两人'], 0, function (i) {
            state.swapped = i === 1;
            paint();
            markDone(container);
        });
        makePicker(pickerWrap, ['看第 3 位', '看第 20 位'], 0, function (i) {
            state.posKey = i === 0 ? 'p3' : 'p20';
            paint();
            markDone(container);
        });

        var playerWrap = el('div', 'sp-player-wrap');
        container.appendChild(playerWrap);
        var player = makeStepPlayer(playerWrap, 3, renderStep, function () { markDone(container); });

        function currentData() {
            var posInfo = POS[state.posKey];
            var who = whoAt(state.posKey);
            var tok = TOK[who];
            var result = tok.concat([posInfo.seat]);
            return { posInfo: posInfo, who: who, tok: tok, seat: posInfo.seat, result: result };
        }

        function renderStep(body, step) {
            var d = currentData();
            if (step === 0) {
                body.appendChild(el('p', 'sp-step-title', '① 看这里是哪个 Token'));
                body.appendChild(el('p', 'sp-big', d.posInfo.label + '现在坐的是「' + d.who + '」'));
                body.appendChild(vecRow('按编号查起始向量', d.tok, 'sp-tok'));
            } else if (step === 1) {
                body.appendChild(el('p', 'sp-step-title', '② 看它坐在第几位'));
                body.appendChild(el('p', 'sp-big', '人会换座位，座位号留在' + d.posInfo.label));
                body.appendChild(vecRow('这一位的座位号', [d.seat], 'sp-pos'));
            } else {
                body.appendChild(el('p', 'sp-step-title', '③ 座位号接到第三格'));
                body.appendChild(vecRow('前两格内容', d.tok, 'sp-tok'));
                body.appendChild(vecRow('第三格座位号', [d.seat], 'sp-pos'));
                var calc = el('div', 'sp-calc');
                calc.appendChild(el('span', 'sp-calc-cell',
                    '[' + d.tok.join(', ') + '] 后面接 ' + d.seat));
                body.appendChild(calc);
                body.appendChild(vecRow('完整资料卡', d.result, 'sp-result'));
            }
        }

        function paint() { player.go(0); }
    }

    /* ============================================================
     * 第 8 章 · 箭头转 90°（Q 不动，只转拿来匹配的箭头）
     * ============================================================ */
    var SVGNS = 'http://www.w3.org/2000/svg';
    function svgEl(tag, attrs) {
        var n = document.createElementNS(SVGNS, tag);
        attrs = attrs || {};
        Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
        return n;
    }

    function renderArrowRotate(container) {
        container.classList.add('demo-lab', 'sp-lab');
        container.appendChild(el('p', 'lab-hint',
            '借给的 Q 不动，点“转动”，看小明、妹妹两支箭头怎么转、分数怎么翻转。'));

        var CX = 160, CY = 150, U = 58;
        var qVec = [0, 1];
        var arrows = [
            { who: '小明', vec: [1, 0], color: '#2563eb', kvec: [0, -1] },
            { who: '妹妹', vec: [-1, -1], color: '#7c3aed', kvec: [-1, 1] }
        ];
        var rotated = false;

        function score(vec) { return qVec[0] * vec[0] + qVec[1] * vec[1]; }
        function curVec(a) { return rotated ? a.kvec : a.vec; }
        function endpoint(vec, isRot) {
            var v = isRot ? [vec[1], -vec[0]] : vec;
            return [CX + v[0] * U, CY - v[1] * U];
        }

        var svg = svgEl('svg', { viewBox: '0 0 320 300', class: 'ar-svg' });

        // 网格
        [100, 220].forEach(function (x) {
            svg.appendChild(svgEl('line', { x1: x, y1: 60, x2: x, y2: 240, class: 'ar-grid' }));
        });
        [92, 208].forEach(function (y) {
            svg.appendChild(svgEl('line', { x1: 70, y1: y, x2: 250, y2: y, class: 'ar-grid' }));
        });
        // 轴
        svg.appendChild(svgEl('line', { x1: 70, y1: CY, x2: 250, y2: CY, class: 'ar-axis' }));
        svg.appendChild(svgEl('line', { x1: CX, y1: 60, x2: CX, y2: 240, class: 'ar-axis' }));
        svg.appendChild(svgEl('text', { x: 246, y: CY + 16, class: 'ar-axis-label' })).textContent = 'x';
        svg.appendChild(svgEl('text', { x: CX + 8, y: 70, class: 'ar-axis-label' })).textContent = 'y';

        // 箭头头 marker（每种颜色一个）
        var defs = svgEl('defs');
        ['#ea580c', '#2563eb', '#7c3aed'].forEach(function (c) {
            var key = c.replace('#', '');
            var marker = svgEl('marker', {
                id: 'ar-head-' + key, markerWidth: 8, markerHeight: 8,
                refX: 6, refY: 3, orient: 'auto', markerUnits: 'userSpaceOnUse'
            });
            marker.appendChild(svgEl('path', { d: 'M0,0 L7,3 L0,6 Z', fill: c }));
            defs.appendChild(marker);
        });
        svg.appendChild(defs);

        // Q 固定箭头
        var qEnd = endpoint(qVec, false);
        svg.appendChild(svgEl('line', {
            x1: CX, y1: CY, x2: qEnd[0], y2: qEnd[1],
            stroke: '#ea580c', 'stroke-width': 3, 'marker-end': 'url(#ar-head-ea580c)'
        }));
        var qLabel = svgEl('text', { x: qEnd[0] + 8, y: qEnd[1] - 6, class: 'ar-label', fill: '#ea580c' });
        qLabel.textContent = '借给的 Q [0,1]';
        svg.appendChild(qLabel);

        // 两支可旋转箭头（线在旋转组里，标签单独不旋转）
        var rotGroups = {};
        var labelNodes = {};
        arrows.forEach(function (a) {
            var g = svgEl('g', { transform: 'rotate(0,' + CX + ',' + CY + ')', class: 'ar-rot' });
            var end = endpoint(a.vec, false);
            g.appendChild(svgEl('line', {
                x1: CX, y1: CY, x2: end[0], y2: end[1],
                stroke: a.color, 'stroke-width': 3,
                'marker-end': 'url(#ar-head-' + a.color.replace('#', '') + ')'
            }));
            svg.appendChild(g);
            rotGroups[a.who] = g;
            var t = svgEl('text', { class: 'ar-label', fill: a.color });
            svg.appendChild(t);
            labelNodes[a.who] = t;
        });

        container.appendChild(svg);

        // 分数面板
        var scorePanel = el('div', 'ar-scores');
        container.appendChild(scorePanel);

        var btn = el('button', 'run-btn ar-turn', '转动 90°');
        container.appendChild(btn);

        function paint() {
            arrows.forEach(function (a) {
                var v = curVec(a);
                var g = rotGroups[a.who];
                g.setAttribute('transform', 'rotate(' + (rotated ? 90 : 0) + ',' + CX + ',' + CY + ')');
                var end = endpoint(a.vec, rotated);
                var t = labelNodes[a.who];
                t.setAttribute('x', end[0] + (end[0] < CX ? -8 : 8));
                t.setAttribute('y', end[1] + (end[1] > CY ? 18 : -8));
                t.setAttribute('text-anchor', end[0] < CX ? 'end' : 'start');
                t.textContent = a.who + ' ' + (rotated ? 'K' : '') + ' [' + v.join(',') + ']';
            });

            scorePanel.innerHTML = '';
            var scores = arrows.map(function (a) {
                return { who: a.who, vec: curVec(a), s: score(curVec(a)), color: a.color };
            });
            var top = Math.max.apply(null, scores.map(function (x) { return x.s; }));
            scores.forEach(function (x) {
                var card = el('div', 'ar-score-card' + (x.s === top ? ' top' : ''));
                card.appendChild(el('p', 'ar-score-name', x.who));
                card.appendChild(el('p', 'ar-score-calc',
                    '0×' + x.vec[0] + ' + 1×' + x.vec[1]));
                card.appendChild(el('p', 'ar-score-val', String(x.s) + ' 分'));
                scorePanel.appendChild(card);
            });
        }

        btn.addEventListener('click', function () {
            rotated = !rotated;
            btn.textContent = rotated ? '转回去' : '转动 90°';
            paint();
            markDone(container);
        });
        paint();
    }

    /* ============================================================
     * 第 14 章 · 真值表：四种情况，点一张看该答什么
     * ============================================================ */
    function renderTruthTable(container) {
        container.classList.add('demo-lab', 'sp-lab');
        container.appendChild(el('p', 'lab-hint',
            '点一张情况卡，看 a、b 对上几条，该答 0 还是 1。'));

        var cases = [
            { a: 0, b: 0 }, { a: 0, b: 1 },
            { a: 1, b: 0 }, { a: 1, b: 1 }
        ];
        var selected = 0;

        var grid = el('div', 'tt-grid');
        var cards = cases.map(function (c, i) {
            var card = el('button', 'tt-card');
            card.appendChild(el('p', 'tt-ab', 'a=' + c.a + '　b=' + c.b));
            card.addEventListener('click', function () {
                selected = i;
                grid.querySelectorAll('.tt-card').forEach(function (x) { x.classList.remove('active'); });
                card.classList.add('active');
                paint();
                markDone(container);
            });
            grid.appendChild(card);
            return card;
        });
        cards[0].classList.add('active');
        container.appendChild(grid);

        var detail = el('div', 'tt-detail');
        container.appendChild(detail);

        function paint() {
            var c = cases[selected];
            var n = c.a + c.b;
            var ans = n === 2 ? 1 : 0;
            detail.innerHTML = '';
            detail.appendChild(el('p', 'tt-line', '妈妈买的 a = ' + c.a + '，蓝封面 b = ' + c.b));
            detail.appendChild(el('p', 'tt-calc', c.a + ' + ' + c.b + ' = 对上 ' + n + ' 条'));
            detail.appendChild(el('p', 'tt-answer ' + (ans === 1 ? 'yes' : 'no'),
                ans === 1 ? '两条都对上，答 1（是）' : '没对上两条，答 0（否）'));
        }
        paint();

        // 先猜后验
        var guess = el('div', 'tt-guess');
        guess.appendChild(el('p', 'tt-guess-q', '先猜：四张卡里，有几张最后答 1？'));
        var gbtns = el('div', 'btn-group');
        var reveal = el('p', 'tt-guess-ans');
        [0, 1, 2, 3].forEach(function (n) {
            var b = el('button', 'run-btn btn-secondary group-btn', String(n));
            b.setAttribute('aria-pressed', 'false');
            b.addEventListener('click', function () {
                gbtns.querySelectorAll('.group-btn').forEach(function (x) {
                    x.classList.toggle('active', x === b);
                    x.setAttribute('aria-pressed', String(x === b));
                });
                reveal.textContent = (n === 1 ? '猜对了。' : '你猜了 ' + n + ' 张。') +
                    '只有 a=1、b=1 那一张答 1，其余三张都答 0。';
                markDone(container);
            });
            gbtns.appendChild(b);
        });
        guess.appendChild(gbtns);
        guess.appendChild(reveal);
        container.appendChild(guess);
    }

    /* ============================================================
     * 第 16 章 · 一句话出四道接龙题（点题号看开头和答案）
     * ============================================================ */
    function renderFourQuizzes(container) {
        container.classList.add('demo-lab', 'sp-lab');
        container.appendChild(el('p', 'lab-hint',
            '点题号，看这道接龙题给电脑看什么开头、拿哪个词核对。'));
        container.appendChild(el('p', 'fq-sent', '手里已有短句：书 ｜ 借给 ｜ 了 ｜ 妹妹'));

        var quizzes = [
            { head: ['〈起〉'], ans: '书' },
            { head: ['〈起〉', '书'], ans: '借给' },
            { head: ['〈起〉', '书', '借给'], ans: '了' },
            { head: ['〈起〉', '书', '借给', '了'], ans: '妹妹' }
        ];
        var sel = 0;
        var pickerWrap = el('div', 'sp-picker-wrap');
        container.appendChild(pickerWrap);
        makePicker(pickerWrap, ['第 1 题', '第 2 题', '第 3 题', '第 4 题'], 0, function (i) {
            sel = i; paint(); markDone(container);
        });

        var detail = el('div', 'fq-detail');
        container.appendChild(detail);

        function paint() {
            var q = quizzes[sel];
            detail.innerHTML = '';
            detail.appendChild(el('p', 'fq-label', '给电脑看的开头'));
            var headBox = el('div', 'fq-tokens');
            q.head.forEach(function (t) { headBox.appendChild(el('span', 'fq-token', t)); });
            detail.appendChild(headBox);
            detail.appendChild(el('p', 'fq-label', '猜完拿什么核对'));
            detail.appendChild(el('p', 'fq-ans', q.ans));
        }
        paint();
    }

    /* ============================================================
     * 第 10 章 · 切换 Q 看分数（同一套系数，Q 一变分数就变）
     * ============================================================ */
    function renderSwitchQ(container) {
        container.classList.add('demo-lab', 'sp-lab');
        container.appendChild(el('p', 'lab-hint',
            '系数没换，切换 Q，看妹妹、封面两处的分数怎么变。'));

        var keys = [
            { who: '妹妹', k: [4, -4] },
            { who: '封面', k: [0, 4] }
        ];
        var qs = [
            { name: '她', q: [1, 0] },
            { name: '蓝色', q: [0, 1] }
        ];
        var qi = 0;
        var pickerWrap = el('div', 'sp-picker-wrap');
        container.appendChild(pickerWrap);
        makePicker(pickerWrap, ['她来查 Q=[1,0]', '蓝色来查 Q=[0,1]'], 0, function (i) {
            qi = i; paint(); markDone(container);
        });

        var detail = el('div', 'sq-detail');
        container.appendChild(detail);

        function paint() {
            var q = qs[qi].q;
            detail.innerHTML = '';
            var scored = keys.map(function (k) {
                var s = q[0] * k.k[0] + q[1] * k.k[1];
                return {
                    who: k.who,
                    calc: q[0] + '×' + k.k[0] + ' + ' + q[1] + '×' + k.k[1],
                    s: s
                };
            });
            var top = Math.max.apply(null, scored.map(function (x) { return x.s; }));
            scored.forEach(function (x) {
                var card = el('div', 'sq-card' + (x.s === top ? ' top' : ''));
                card.appendChild(el('p', 'sq-name', x.who));
                card.appendChild(el('p', 'sq-calc', x.calc));
                card.appendChild(el('p', 'sq-val', x.s + ' 分'));
                detail.appendChild(card);
            });
            var winner = scored.filter(function (x) { return x.s === top; })[0].who;
            detail.appendChild(el('p', 'sq-concl', top + ' 分最高，' + winner + ' 排前面'));
        }
        paint();
    }

    /* ============================================================
     * 第 11 章 · K 放大 10 倍（排名照旧，配比大变）
     * ============================================================ */
    function renderScale10(container) {
        container.classList.add('demo-lab', 'sp-lab');
        container.appendChild(el('p', 'lab-hint',
            '小明的 Q 始终是 [1,0]。点放大，看分差和配比怎么变。'));

        var modes = [
            { scores: [0, -1], diff: 1, ratio: [73.1, 26.9] },
            { scores: [0, -10], diff: 10, ratio: [99.9955, 0.0045] }
        ];
        var mi = 0;
        var pickerWrap = el('div', 'sp-picker-wrap');
        container.appendChild(pickerWrap);
        makePicker(pickerWrap, ['原矩阵', '放大 10 倍'], 0, function (i) {
            mi = i; paint(); markDone(container);
        });

        var detail = el('div', 'sc-detail');
        container.appendChild(detail);

        function paint() {
            var m = modes[mi];
            detail.innerHTML = '';
            [
                { who: '借给', s: m.scores[0] },
                { who: '妹妹', s: m.scores[1] }
            ].forEach(function (c) {
                var row = el('div', 'sc-row');
                row.appendChild(el('span', 'sc-who', c.who));
                row.appendChild(el('span', 'sc-score', c.s + ' 分'));
                detail.appendChild(row);
            });
            detail.appendChild(el('p', 'sc-diff', '相差 ' + m.diff + ' 分'));
            detail.appendChild(el('p', 'sc-ratio-label', 'softmax 后各取多少'));
            var bar = el('div', 'sc-bar');
            var w1 = el('div', 'sc-bar-a'); w1.style.width = m.ratio[0] + '%';
            var w2 = el('div', 'sc-bar-b'); w2.style.width = m.ratio[1] + '%';
            bar.appendChild(w1); bar.appendChild(w2);
            detail.appendChild(bar);
            var rl = el('div', 'sc-ratio-nums');
            rl.appendChild(el('span', 'sc-ra', '借给 ' + m.ratio[0] + '%'));
            rl.appendChild(el('span', 'sc-rb', '妹妹 ' + m.ratio[1] + '%'));
            detail.appendChild(rl);
            detail.appendChild(el('p', 'sc-concl', '排名照旧，都是借给第一；配比却差很多。'));
        }
        paint();
    }

    /* ============================================================
     * 第 18 章 · 点候选词看那一列怎么打分
     * ============================================================ */
    function renderScoreColumn(container) {
        container.classList.add('demo-lab', 'sp-lab');
        container.appendChild(el('p', 'lab-hint',
            '点候选词，看它那一列系数怎么跟“了”的 4 个数算出一个分。'));

        var words = [
            { who: '买', c4: 0.713, total: 0.929, skip: false },
            { who: '妹妹', c4: 0.073, total: 0.447, skip: false },
            { who: '〈起〉', c4: null, total: null, skip: true }
        ];
        var sel = 0;
        var pickerWrap = el('div', 'sp-picker-wrap');
        container.appendChild(pickerWrap);
        makePicker(pickerWrap, ['买', '妹妹', '〈起〉'], 0, function (i) {
            sel = i; paint(); markDone(container);
        });

        var detail = el('div', 'xc-detail');
        container.appendChild(detail);

        function paint() {
            var w = words[sel];
            detail.innerHTML = '';
            if (w.skip) {
                detail.appendChild(el('p', 'xc-line', '〈起〉只用在开头，这回跳过它。'));
                detail.appendChild(el('p', 'xc-note', '在剩下 27 个正文候选里选分最高的。'));
            } else {
                detail.appendChild(el('p', 'xc-line',
                    '“了”的 4 个数，逐个乘上「' + w.who + '」那一列的 4 个系数，再加偏置。'));
                detail.appendChild(el('p', 'xc-c4', '第四项给「' + w.who + '」贡献约 ' + w.c4));
                detail.appendChild(el('p', 'xc-total', '「' + w.who + '」这一列总分约 ' + w.total));
            }
        }
        paint();
        container.appendChild(el('p', 'xc-flow',
            '28 个分一起 softmax，算成 28 个概率，总和为 1。'));
    }

    /* ============================================================
     * 第 5 章 · 接力传话（“我把爱/恨传给你”，两轮、可切换正负）
     * ============================================================ */
    function renderRelay(container) {
        container.classList.add('demo-lab', 'sp-lab');
        container.appendChild(el('p', 'lab-hint',
            '点下一步，看“爱”或“恨”的线索怎样靠接力，两轮传到句尾的“你”。'));

        var bar = document.createElement('div');
        bar.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin:4px 0 10px';
        var wrap = document.createElement('div');
        var sign = 1;

        function sourceWord() { return sign > 0 ? '爱' : '恨'; }
        function fmt(x) { return (x > 0 ? '+' : '\u2212') + Math.abs(x); }

        var btnLove = document.createElement('button');
        btnLove.type = 'button';
        btnLove.textContent = '爱 +4';
        var btnHate = document.createElement('button');
        btnHate.type = 'button';
        btnHate.textContent = '恨 \u22124';
        function paintBtns() {
            [[btnLove, 1], [btnHate, -1]].forEach(function (pair) {
                var b = pair[0], on = pair[1] === sign;
                b.style.cssText = 'padding:6px 14px;border-radius:999px;border:1px solid #0f766e;cursor:pointer;font:inherit;font-size:14px;' +
                    (on ? 'background:#0f766e;color:#fff' : 'background:#fff;color:#0f766e');
            });
        }
        btnLove.addEventListener('click', function () { sign = 1; paintBtns(); build(); });
        btnHate.addEventListener('click', function () { sign = -1; paintBtns(); build(); });
        bar.appendChild(btnLove);
        bar.appendChild(btnHate);
        container.appendChild(bar);
        container.appendChild(wrap);
        paintBtns();

        function build() {
            wrap.innerHTML = '';
            var src = sourceWord();
            var s4 = 4 * sign, s2 = 2 * sign;
            var rows = [
                { n: 1, who: '我' }, { n: 2, who: '把' },
                { n: 3, who: src }, { n: 4, who: '传' },
                { n: 5, who: '给' }, { n: 6, who: '你' }
            ];
            var litAt = [[2], [2, 3, 4], [2, 3, 4, 5]];
            var gainAt = [
                { 2: s4 },
                { 3: s2, 4: s2 },
                { 5: s2 }
            ];
            var titles = ['开始时', '第一轮后', '第二轮后'];
            var notes = [
                '“' + src + '”这一维先设成 ' + fmt(s4) + '，其他词在这一维都是 0。',
                '“传”读到“把”的 0 和“' + src + '”的 ' + fmt(s4) + '，平均得到 ' + fmt(s2) + '；“给”读到“' + src + '”的 ' + fmt(s4) + ' 和还没更新的“传”（0），也是 ' + fmt(s2) + '。',
                '“你”同时拿到“传”和“给”的 ' + fmt(s2) + '：(' + fmt(s2) + '＋' + fmt(s2) + ')÷2＝' + fmt(s2) + '。方向没有反，第二轮也没有继续变小。'
            ];

            makeStepPlayer(wrap, 3, function (body, step) {
                body.appendChild(el('p', 'rl-title', titles[step]));
                var grid = el('div', 'rl-grid');
                rows.forEach(function (r, idx) {
                    var on = litAt[step].indexOf(idx) !== -1;
                    var row = el('div', 'rl-row' + (on ? ' lit' : ''));
                    row.appendChild(el('span', 'rl-n', '第 ' + r.n + ' 格'));
                    var who = el('span', 'rl-who', r.who);
                    var gain = gainAt[step][idx];
                    if (gain !== undefined) {
                        var g = el('span', 'rl-gain', ' ' + fmt(gain));
                        g.style.marginLeft = '8px';
                        g.style.color = gain < 0 ? '#b91c1c' : '#0f766e';
                        who.appendChild(g);
                    }
                    row.appendChild(who);
                    grid.appendChild(row);
                });
                body.appendChild(grid);
                body.appendChild(el('p', 'rl-note', notes[step]));
            }, function () { markDone(container); });
        }
        build();
    }

    /* ============================================================
     * 第 14 章 · 书这一行在编码器里走完全程（六阶段，多色）
     * ============================================================ */
    function renderEncoderFlow(container) {
        container.classList.add('demo-lab', 'sp-lab');
        container.appendChild(el('p', 'lab-hint',
            '「书」这一行在编码器里怎么走。点下一步，六个阶段依次看，每段一种颜色。'));

        var stages = [
            {
                cls: 'in', title: '① 书的四格输入',
                lines: ['这一行带着四个数进来', '整句 31 行，这是其中第 14 行']
            },
            {
                cls: 'attn', title: '② 多头自注意力',
                heads: [
                    { cls: 'h1', name: '第 1 头', text: '各算本头 Q、K、V，取回两格' },
                    { cls: 'h2', name: '第 2 头', text: '各算本头 Q、K、V，取回两格' }
                ],
                lines: ['两份两格拼成四格，再用输出矩阵组合']
            },
            {
                cls: 'add', title: '③ 第一次加回，再归一化',
                lines: ['逐格加回「书」查找前的四格', '再按本行均值、方差归一化（第 15 篇）']
            },
            {
                cls: 'ffn', title: '④ 交给 FFN 前馈网络',
                flow: ['第一次乘加', '逐格过 ReLU', '第二次乘加'],
                lines: ['算出「书」这一行的四个改变量']
            },
            {
                cls: 'add', title: '⑤ 第二次加回，再归一化',
                lines: ['逐格加回 FFN 收到的那四格', '再归一化一次（第 15 篇）']
            },
            {
                cls: 'out', title: '⑥ 这一层更新后的四格',
                lines: ['「书」走完一层，四格交给下一层']
            }
        ];

        var wrap = el('div', 'sp-player-wrap');
        container.appendChild(wrap);
        makeStepPlayer(wrap, stages.length, function (body, step) {
            var s = stages[step];
            var card = el('div', 'ef-card ' + s.cls);
            card.appendChild(el('p', 'ef-title', s.title));
            if (s.heads) {
                s.heads.forEach(function (h) {
                    var hc = el('div', 'ef-head ' + h.cls);
                    hc.appendChild(el('p', 'ef-head-name', h.name));
                    hc.appendChild(el('p', 'ef-head-text', h.text));
                    card.appendChild(hc);
                });
            }
            if (s.flow) {
                var fc = el('div', 'ef-flow');
                s.flow.forEach(function (f, i) {
                    var stepCls = 'ef-flow-step ' + (f.indexOf('ReLU') >= 0 ? 'red' : 'blue');
                    fc.appendChild(el('span', stepCls, f));
                    if (i < s.flow.length - 1) fc.appendChild(el('span', 'ef-flow-arrow', '→'));
                });
                card.appendChild(fc);
            }
            (s.lines || []).forEach(function (t) { card.appendChild(el('p', 'ef-line', t)); });
            body.appendChild(card);
        }, function () { markDone(container); });
    }

    /* ============================================================
     * 第 15 章 · 走完一层（两次加回、两次层归一化，多色）
     * ============================================================ */
    function renderLayerFlow(container) {
        container.classList.add('demo-lab', 'sp-lab');
        container.appendChild(el('p', 'lab-hint',
            '「书」走完一层，点下一步，看两次加回、两次归一化怎么接。'));

        var stages = [
            { cls: 'in', title: '① 书的四格输入', lines: ['这一行带着四个数进来'] },
            {
                cls: 'attn', title: '② 多头自注意力',
                heads: [
                    { cls: 'h1', name: '第 1 头', text: '各算本头 Q、K、V，取回两格' },
                    { cls: 'h2', name: '第 2 头', text: '各算本头 Q、K、V，取回两格' }
                ],
                lines: ['两份两格拼成四格，输出矩阵组合']
            },
            { cls: 'add', title: '③ 第一次加回', lines: ['逐格加回「书」查找前的四格'] },
            { cls: 'ln', title: '④ 第一次层归一化', lines: ['按本行均值、方差标准化，再逐格乘 γ、加 β'] },
            {
                cls: 'ffn', title: '⑤ 交给 FFN 前馈网络',
                flow: ['第一次乘加', '逐格过 ReLU', '第二次乘加'],
                lines: ['算出「书」这一行的四个改变量']
            },
            { cls: 'add', title: '⑥ 第二次加回', lines: ['逐格加回 FFN 收到的那四格'] },
            { cls: 'ln', title: '⑦ 第二次层归一化', lines: ['再标准化、乘 γ、加 β 一次'] },
            { cls: 'out', title: '⑧ 这一层更新后的四格', lines: ['四格照旧，交给下一层'] }
        ];

        var wrap = el('div', 'sp-player-wrap');
        container.appendChild(wrap);
        makeStepPlayer(wrap, stages.length, function (body, step) {
            var s = stages[step];
            var card = el('div', 'ef-card ' + s.cls);
            card.appendChild(el('p', 'ef-title', s.title));
            if (s.heads) {
                s.heads.forEach(function (h) {
                    var hc = el('div', 'ef-head ' + h.cls);
                    hc.appendChild(el('p', 'ef-head-name', h.name));
                    hc.appendChild(el('p', 'ef-head-text', h.text));
                    card.appendChild(hc);
                });
            }
            if (s.flow) {
                var fc = el('div', 'ef-flow');
                s.flow.forEach(function (f, i) {
                    fc.appendChild(el('span', 'ef-flow-step ' + (f.indexOf('ReLU') >= 0 ? 'red' : 'blue'), f));
                    if (i < s.flow.length - 1) fc.appendChild(el('span', 'ef-flow-arrow', '→'));
                });
                card.appendChild(fc);
            }
            (s.lines || []).forEach(function (t) { card.appendChild(el('p', 'ef-line', t)); });
            body.appendChild(card);
        }, function () { markDone(container); });
    }

    /* ============================================================
     * 第 11 章 · 31 个位置各走同样四步（四环节四色）
     * ============================================================ */
    function renderFourSteps(container) {
        container.classList.add('demo-lab', 'sp-lab');
        container.appendChild(el('p', 'lab-hint',
            '选一行看谁来查，再点下一步，四个环节各走一遍，每环一种颜色。'));

        var rows = [
            { who: '第3处 小明', z: 'Z 第3行' },
            { who: '第20处 妹妹', z: 'Z 第20行' },
            { who: '第31处 句号', z: 'Z 第31行' }
        ];
        var steps = [
            { cls: 'match', title: '① 匹配', text: '用本行 Q 匹配 31 处 K（含自己），得 31 个匹配分数' },
            { cls: 'scale', title: '② 缩放', text: '31 个分数都除以 <span class="mi">√2</span>，把差距收一收' },
            { cls: 'softmax', title: '③ 算比例', text: '逐行 softmax，本行 31 个比例合计为 1' },
            { cls: 'fetch', title: '④ 取回', text: '按比例把 31 处 V 相加，合成这一行' }
        ];

        var rowIdx = 1;
        var zline = el('p', 'fs-zline', '结果存到：' + rows[1].z);
        container.appendChild(zline);
        var pickerWrap = el('div', 'sp-picker-wrap');
        container.appendChild(pickerWrap);
        makePicker(pickerWrap, rows.map(function (r) { return r.who; }), 1, function (i) {
            rowIdx = i;
            zline.textContent = '结果存到：' + rows[i].z;
            markDone(container);
        });

        var wrap = el('div', 'sp-player-wrap');
        container.appendChild(wrap);
        makeStepPlayer(wrap, steps.length, function (body, step) {
            var s = steps[step];
            var card = el('div', 'fs-card ' + s.cls);
            card.appendChild(el('p', 'fs-title', s.title));
            var textP = el('p', 'fs-text');
            textP.innerHTML = s.text;
            card.appendChild(textP);
            body.appendChild(card);
        }, function () { markDone(container); });
    }

    /* ============================================================
     * 第 11 章 · 格数越多越容易偏（单回三步 + 两万回统计，替换 img45）
     * ============================================================ */
    function renderGridStat(container) {
        container.classList.add('demo-lab', 'sp-lab');
        container.appendChild(el('p', 'lab-hint',
            '先看一回怎么算、怎么记，再选格数看两万回里“几乎全用一处”出现多少次。'));

        container.appendChild(el('h3', 'gst-part-title', '一、先看一回怎么算、怎么记'));
        var singleSteps = [
            function (body) {
                body.appendChild(el('p', 'gst-text', '这一回随机取数，每格只取 −1、0、1：'));
                var grid = el('div', 'gst-vecgrid');
                grid.innerHTML =
                    '<div class="gst-vrow q"><span class="gst-vtag">Q</span><span class="gst-vnums"><b>1</b><b>1</b></span></div>' +
                    '<div class="gst-vrow k1"><span class="gst-vtag">K<sub>1</sub></span><span class="gst-vnums"><b>1</b><b>0</b></span></div>' +
                    '<div class="gst-vrow k2"><span class="gst-vtag">K<sub>2</sub></span><span class="gst-vnums"><b>−1</b><b>−1</b></span></div>';
                body.appendChild(grid);
            },
            function (body) {
                body.appendChild(el('p', 'gst-text', '对应格相乘再加起来，算两个匹配分：'));
                var calc = el('div', 'gst-calc');
                calc.innerHTML =
                    '<p class="gst-eq"><span class="gst-eqtag k1">Q·K<sub>1</sub></span><span class="gst-eqbody">1×1 + 1×0 = <b class="gst-ans">1</b></span></p>' +
                    '<p class="gst-eq"><span class="gst-eqtag k2">Q·K<sub>2</sub></span><span class="gst-eqbody">1×(−1) + 1×(−1) = <b class="gst-ans">−2</b></span></p>';
                body.appendChild(calc);
            },
            function (body) {
                body.appendChild(el('p', 'gst-text', 'softmax 把两个分换成比例：'));
                var sm = el('div', 'gst-sm');
                sm.innerHTML =
                    '<div class="gst-smrow"><span class="gst-smwho k1">K<sub>1</sub></span><span class="gst-smtrack"><span class="gst-smfill blue" style="width:95.3%"></span></span><b class="gst-smnum">95.3%</b></div>' +
                    '<div class="gst-smrow"><span class="gst-smwho k2">K<sub>2</sub></span><span class="gst-smtrack"><span class="gst-smfill orange" style="width:4.7%"></span></span><b class="gst-smnum">4.7%</b></div>';
                body.appendChild(sm);
                body.appendChild(el('p', 'gst-flag', '第一处超过 95%，这一回记 1 次 ✓'));
            }
        ];
        var playerWrap = el('div', 'sp-player-wrap');
        container.appendChild(playerWrap);
        makeStepPlayer(playerWrap, singleSteps.length, function (body, step) {
            singleSteps[step](body);
        }, function () { markDone(container); });

        container.appendChild(el('h3', 'gst-part-title', '二、每种格数各算 20,000 回'));
        container.appendChild(el('p', 'gst-text',
            '每种格数都按同一规则重新抽样，每格只取 −1、0、1。选格数，看某一处拿走超过 95% 的次数：'));

        var dims = [2, 8, 128];
        // 逐维枚举/卷积得到的理论概率（%）；缩放后只单列 128 格的结果，其余不臆造
        var theo = {
            2: { before: 5.487, after: null, cls: 'low' },
            8: { before: 34.300, after: null, cls: 'mid' },
            128: { before: 81.456, after: 0.1694, cls: 'high' }
        };
        // 同一批随机点积同时统计缩放前/后，结果按维度缓存
        var sim = {};
        var statWrap = el('div', 'gst-statwrap');
        container.appendChild(statWrap);
        var pickerWrap = el('div', 'sp-picker-wrap');
        statWrap.appendChild(pickerWrap);
        var statBody = el('div', 'gst-statbody');
        statWrap.appendChild(statBody);

        var currentStat = 0;
        function renderStat(i) {
            currentStat = i;
            var dim = dims[i];
            var t = theo[dim];
            var r = sim[dim];
            var afterTheo = (t.after == null) ? '未单列' : t.after.toFixed(4) + '%';
            var beforeSim = r ? r.bp.toFixed(2) + '%' : '点下方按钮跑';
            var afterSim = r ? r.ap.toFixed(3) + '%' : '同一批跑完显示';
            statBody.innerHTML =
                '<div class="gst-statcard ' + t.cls + '">' +
                '<p class="gst-statg">每个向量 ' + dim + ' 格（d<sub>k</sub>=' + dim + '）</p>' +
                '<p class="gst-statcnt">缩放前，某一处超过 95%：模拟 <b>' + beforeSim + '</b></p>' +
                (r ? '<p class="gst-statpct">' + r.bc.toLocaleString('en-US') + ' / 20,000 回</p>' : '') +
                '<div class="gst-bartrack"><span class="gst-barfill" style="width:' + (r ? r.bp : t.before) + '%"></span></div>' +
                '<p class="gst-statpct">理论概率约 <b>' + t.before.toFixed(3) + '%</b></p>' +
                '<div style="height:1px;background:#e5e7eb;margin:10px 0"></div>' +
                '<p class="gst-statcnt">同一批分除以 √' + dim + ' 后：模拟 <b>' + afterSim + '</b></p>' +
                (r ? '<p class="gst-statpct">' + r.ac.toLocaleString('en-US') + ' / 20,000 回</p>' : '') +
                '<p class="gst-statpct">缩放后理论约 <b>' + afterTheo + '</b></p>' +
                '</div>';
            markDone(container);
        }
        makePicker(pickerWrap, dims.map(function (d) { return d + ' 格'; }), 0, renderStat);
        renderStat(0);

        // 同一批随机点积，同时记录缩放前、后的“一处超过 95%”次数。
        // 两候选 softmax 最大权重 > 0.95，等价于 |s1-s2| > ln(0.95/0.05)=ln19。
        function runDim(dim) {
            var bc = 0, ac = 0, threshold = Math.log(19), scale = Math.sqrt(dim);
            for (var n = 0; n < 20000; n++) {
                var s1 = 0, s2 = 0;
                for (var j = 0; j < dim; j++) {
                    var q = Math.floor(Math.random() * 3) - 1;
                    s1 += q * (Math.floor(Math.random() * 3) - 1);
                    s2 += q * (Math.floor(Math.random() * 3) - 1);
                }
                var diff = Math.abs(s1 - s2);
                if (diff > threshold) bc++;
                if (diff / scale > threshold) ac++;
            }
            return { bc: bc, ac: ac, bp: bc / 20000 * 100, ap: ac / 20000 * 100 };
        }
        var rerunBtn = el('button', 'run-btn gst-rerun', '在当前格数上重新随机跑两万回（缩放前后同批）');
        rerunBtn.type = 'button';
        rerunBtn.addEventListener('click', function () {
            var dim = dims[currentStat];
            sim[dim] = runDim(dim);
            renderStat(currentStat);
        });
        container.appendChild(rerunBtn);

        // 首次进入先真实跑一次 2 格，避免把写死的百分数当成模拟结果
        sim[2] = runDim(2);
        renderStat(0);

        container.appendChild(el('p', 'gst-concl',
            '在这套独立抽样里，未经缩放时，格数越多，“几乎全用一处”越常见。每种格数都用同一批 20,000 组点积比较缩放前后。理论概率来自逐维枚举与卷积（见上方折叠卡），换一批随机数会有小幅波动。这里的百分数是“某一处权重超过 95% 的查询占比”，不是某一处的具体取用比例。'));
    }

    /* 第 9 篇：沿用第 8 篇的三行，跑通打分、取回和加回。 */
    function renderDataFlow(container) {
        container.classList.add('demo-lab', 'sp-lab');
        container.appendChild(el('p', 'lab-hint', '用第 8 篇的三行算一遍。这次把“小明”自己也放回候选。'));
        var rows = [
            { name: '小明', content: [1, 0] },
            { name: '借给', content: [0, 1] },
            { name: '妹妹', content: [-1, -1] }
        ];
        var query = rows[0].content;
        rows.forEach(function (row) {
            row.key = [row.content[1], -row.content[0]];
            row.score = query[0] * row.key[0] + query[1] * row.key[1];
        });
        var total = rows.reduce(function (sum, row) { return sum + Math.exp(row.score); }, 0);
        var out = [0, 0];
        rows.forEach(function (row) {
            row.weight = Math.exp(row.score) / total;
            row.contribution = row.content.map(function (v, i) {
                var part = row.weight * v;
                out[i] += part;
                return part;
            });
        });
        var wrap = el('div', 'sp-player-wrap');
        container.appendChild(wrap);
        function vec(xs) { return '[' + xs.map(function (x) { return Number(x.toFixed(4)); }).join(', ') + ']'; }
        var titles = ['准备 Q、K、V', '给三个候选打分', '把三个分数一起换成比例', '按比例取回内容', '另存取回结果，再加回原内容'];
        makeStepPlayer(wrap, titles.length, function (body, step) {
            body.appendChild(el('p', 'df-text', titles[step]));
            if (step === 0) body.appendChild(el('p', 'df-note', '小明的 Q 是 ' + vec(query) + '。各行的 K 由内容顺时针转 90°，V 直接用内容。'));
            if (step < 4) {
                rows.forEach(function (row) {
                    var text = [
                        'K ' + vec(row.key) + '，V ' + vec(row.content),
                        'Q 和 K 点积得 ' + row.score + ' 分',
                        '取用比例约 ' + (100 * row.weight).toFixed(2) + '%',
                        '贡献 ' + vec(row.contribution)
                    ];
                    body.appendChild(el('p', 'df-flowline', row.name + '：' + text[step]));
                });
            }
            if (step === 3) body.appendChild(el('p', 'df-note', '三份相加，取回 ' + vec(out) + '。'));
            if (step === 4) {
                body.appendChild(el('p', 'df-flowline df-add', vec(query) + ' ＋ ' + vec(out) + ' ＝ ' + vec(query.map(function (x, i) { return x + out[i]; }))));
                body.appendChild(el('p', 'df-note', '长句的每一行都按这个顺序算。每行只写自己的结果，读取的 K 和 V 保持不变。'));
            }
        }, function () { markDone(container); });
    }

    /* ============================================================
     * 第 12 章 · 矩阵地图（点矩阵看名字、形状、用途，也可分步）
     * ============================================================ */
    function renderMatrixMap(container) {
        container.classList.add('demo-lab', 'sp-lab');
        container.appendChild(el('p', 'lab-hint',
            '矩阵一多容易记混。点任意一块，看它的名字、形状（几行几列）和在干嘛。'));

        // 三阶段的矩阵节点：入口保留“拼接投影 / 同维相加”两条路线，在四维 X 汇合
        var nodes = [
            { id: 'Cat', name: '[C,p]', shape: '31 × 3', stage: 1, desc: '第10篇用于对照的三格拼接：两格内容 C=E[ids]（31×2）加座位号 p（31×1）。第4篇主线仍是两格，行号另从表上读。' },
            { id: 'Wproj', name: 'W投影', nameHtml: 'W<sub>proj</sub>', shape: '3 × 4', stage: 1, desc: '三格一起线性投影到模型宽度 d=4，沿用第10篇的分块乘法；这次系数表有 4 列，[C,p]W投影 得 31×4' },
            { id: 'Add', name: 'C₄+P', shape: '31 × 4', stage: 1, desc: '另一条保留的加法线：内容先在四维，C₄=E[ids]（此维下起始向量 E 为 27×4）与同维位置向量 P（31×4）逐格相加' },
            { id: 'X', name: 'X', shape: '31 × 4', stage: 1, desc: '拼接后投影与同维相加都能给多头送入每行四格的矩阵，具体数值取决于入口和系数' },
            { id: 'q1', name: 'Q', shape: '31 × 2', stage: 2, head: 1, desc: '头1 的问题，每行两格' },
            { id: 'k1', name: 'K', shape: '31 × 2', stage: 2, head: 1, desc: '头1 供辨认的线索' },
            { id: 'v1', name: 'V', shape: '31 × 2', stage: 2, head: 1, desc: '头1 被取回的资料' },
            { id: 'z1', name: 'Z⁽¹⁾', shape: '31 × 2', stage: 2, head: 1, desc: '头1 查回的结果' },
            { id: 'q2', name: 'Q', shape: '31 × 2', stage: 2, head: 2, desc: '头2 的问题' },
            { id: 'k2', name: 'K', shape: '31 × 2', stage: 2, head: 2, desc: '头2 供辨认的线索' },
            { id: 'v2', name: 'V', shape: '31 × 2', stage: 2, head: 2, desc: '头2 被取回的资料' },
            { id: 'z2', name: 'Z⁽²⁾', shape: '31 × 2', stage: 2, head: 2, desc: '头2 查回的结果' },
            { id: 'WO', name: 'W_O', nameHtml: '<span class="mi">W<sub>O</sub></span>', shape: '4 × 4', stage: 3, desc: '输出系数，把拼接结果重新组合' },
            { id: 'Z', name: 'Z', shape: '31 × 4', stage: 3, desc: '组合后的最终结果，每行四格' }
        ];

        var stageTitles = ['1 · 两条位置路线，汇合到四维 X', '2 · 两个头各算各的', '3 · 拼接再组合'];
        var map = el('div', 'mm-map');
        for (var st = 1; st <= 3; st++) {
            var block = el('div', 'mm-stage mm-stage-' + st);
            block.appendChild(el('p', 'mm-stage-title', stageTitles[st - 1]));
            var grid = el('div', 'mm-grid');
            nodes.filter(function (n) { return n.stage === st; }).forEach(function (n) {
                var b = el('button', 'mm-node' + (n.head ? ' mm-head-' + n.head : ''));
                var nodeName = el('b', 'mm-node-name');
                if (n.nameHtml) { nodeName.innerHTML = n.nameHtml; } else { nodeName.textContent = n.name; }
                b.appendChild(nodeName);
                b.appendChild(el('span', 'mm-node-shape', n.shape));
                b.addEventListener('click', function () {
                    map.querySelectorAll('.mm-node').forEach(function (x) { x.classList.remove('on'); });
                    b.classList.add('on');
                    info.innerHTML = '';
                    var infoName = el('p', 'mm-info-name');
                    if (n.nameHtml) { infoName.innerHTML = n.nameHtml + '　' + n.shape; }
                    else { infoName.textContent = n.name + '　' + n.shape; }
                    info.appendChild(infoName);
                    info.appendChild(el('p', 'mm-info-desc', n.desc));
                    markDone(container);
                });
                grid.appendChild(b);
            });
            block.appendChild(grid);
            map.appendChild(block);
        }
        container.appendChild(map);

        var info = el('div', 'mm-info');
        info.appendChild(el('p', 'mm-info-empty', '点上面的矩阵块，这里显示它的说明。'));
        container.appendChild(info);
    }

    /* ============================================================
     * 第 7 章 · softmax 计算链（匹配值→取指数→除总和→乘V，四步）
     * ============================================================ */
    function renderSoftmaxChain(container) {
        container.classList.add('demo-lab', 'sp-lab');
        container.appendChild(el('p', 'lab-hint', '跟着“她”看三个候选的分数怎样变成取用比例。'));

        var rows = [
            { who: '妹妹', cls: 'm', s: 4, value: [4, 0] },
            { who: '小明', cls: 'c', s: -4, value: [-4, 0] },
            { who: '封面', cls: 'c', s: 0, value: [0, 4] }
        ];
        var total = rows.reduce(function (sum, row) { return sum + Math.exp(row.s); }, 0);
        var out = [0, 0];
        function format(n) { return String(Number(n.toFixed(5))); }
        function vector(xs) { return '[' + xs.map(format).join(', ') + ']'; }
        rows.forEach(function (row) {
            var exp = Math.exp(row.s);
            var ratio = exp / total;
            var take = row.value.map(function (v, i) {
                var part = v * ratio;
                out[i] += part;
                return part;
            });
            row.vals = [String(row.s), format(exp), format(ratio * 100) + '%', vector(take)];
        });
        var labels = ['匹配分', '取指数', '除以总和', '按比例取内容'];
        var notes = [
            'Q 和三处的内容做点积，得到三个分数。',
            '分别取指数，负分也会变成正数。',
            '各自除以指数总和 ' + format(total) + '，三份比例加起来是 1。',
            '用比例乘同一处的两格内容，把三份加起来，取回 ' + vector(out) + '。'
        ];
        var wrap = el('div', 'sp-player-wrap');
        container.appendChild(wrap);
        makeStepPlayer(wrap, 4, function (body, step) {
            body.appendChild(el('p', 'sx-lead', labels[step]));
            body.appendChild(el('p', 'sx-note', notes[step]));
            var table = el('div', 'sx-table');
            rows.forEach(function (r) {
                var line = el('div', 'sx-row sx-' + r.cls);
                line.appendChild(el('span', 'sx-who', r.who));
                line.appendChild(el('b', 'sx-val', r.vals[step]));
                table.appendChild(line);
            });
            body.appendChild(table);
        }, function () { markDone(container); });
    }

    /* ============================================================
     * 第 11 章 · 分差起伏 + 缩放前后（picker 切换，替代 img46/47）
     * ============================================================ */
    function renderSpreadScale(container) {
        container.classList.add('demo-lab', 'sp-lab');
        container.appendChild(el('p', 'lab-hint',
            '先看格数多了分差怎么散开，再看缩放怎么把差距压下来。'));

        // 一、分差起伏
        container.appendChild(el('h3', 'ss-part-title', '一、这组随机实验：格数越多，分差起伏越大'));
        var spreads = [
            { g: '2 格', mult: '1 倍', width: 12.5, cls: 'low' },
            { g: '8 格', mult: '约 2 倍', width: 25, cls: 'mid' },
            { g: '128 格', mult: '约 8 倍', width: 100, cls: 'high' }
        ];
        var pickerWrap = el('div', 'sp-picker-wrap');
        container.appendChild(pickerWrap);
        var spreadBody = el('div', 'ss-body');
        container.appendChild(spreadBody);

        function paintSpread(i) {
            var s = spreads[i];
            spreadBody.innerHTML =
                '<div class="ss-card ss-' + s.cls + '">' +
                '<p class="ss-g">每个向量 ' + s.g + '</p>' +
                '<p class="ss-mult">整批分差起伏：<b>' + s.mult + '</b></p>' +
                '<div class="ss-track"><span class="ss-fill" style="width:' + s.width + '%"></span></div>' +
                '</div>';
            markDone(container);
        }
        makePicker(pickerWrap, spreads.map(function (s) { return s.g; }), 0, paintSpread);
        paintSpread(0);

        // 二、缩放前后理论概率对照（同批随机模拟见上一张统计卡的 128 格）
        container.appendChild(el('h3', 'ss-part-title', '二、128 格：缩放前后的理论概率'));
        var scaleNote = el('p', 'ss-note');
        scaleNote.innerHTML = '保持同样的点积分，只比较除以 <span class="mi">√128</span> 前后。下表是某一方权重超过 95% 的理论概率。';
        container.appendChild(scaleNote);
        var beforeAfter = el('div', 'ss-ba');
        beforeAfter.innerHTML =
            '<div class="ss-ba-card before"><b>缩放前</b><p>某一方超过 95%</p><span class="ss-ba-num">约 81.456%</span></div>' +
            '<span class="ss-ba-arrow">→</span>' +
            '<div class="ss-ba-card after"><b>缩放后</b><p>某一方超过 95%</p><span class="ss-ba-num">约 0.1694%</span></div>';
        container.appendChild(beforeAfter);
        container.appendChild(el('p', 'ss-note',
            '上面的统计卡会用同一批随机数测出对应比例。切到 128 格再运行，模拟结果会在理论值附近波动。'));
    }

    /* ============================================================
     * 第 15 章 · 三排 A/B/C 标准化（picker，突出 C 摆放不同）
     * ============================================================ */
    function renderThreeRow(container) {
        container.classList.add('demo-lab', 'sp-lab');
        container.appendChild(el('p', 'lab-hint',
            '三排初始数先亮在这儿：A=[0,0,2,2]，B=[10,10,14,14]（A 整体乘 2 再加 10），C=[0,2,0,2]。A 和 C 的平均数、标准差相同，都是 1、1，只是高低摆放的位置不同；B 的平均数为 12、标准差为 2。切换看标准化后，A、B 对齐，C 因高低摆放不同仍分得开。'));

        var rows = [
            { label: 'A', before: [0, 0, 2, 2], mean: 1, std: 1, after: [-1, -1, 1, 1], cls: 'a' },
            { label: 'B', before: [10, 10, 14, 14], mean: 12, std: 2, after: [-1, -1, 1, 1], cls: 'b' },
            { label: 'C', before: [0, 2, 0, 2], mean: 1, std: 1, after: [-1, 1, -1, 1], cls: 'c' }
        ];
        var pickerWrap = el('div', 'sp-picker-wrap');
        container.appendChild(pickerWrap);
        var body = el('div', 'nr-body');
        container.appendChild(body);

        function nums(arr, cls) {
            var box = el('div', 'nr-nums');
            arr.forEach(function (v) { box.appendChild(el('span', 'nr-num ' + cls, String(v))); });
            return box;
        }
        function paint(i) {
            var r = rows[i];
            body.innerHTML = '';
            var card = el('div', 'nr-card nr-' + r.cls);
            card.appendChild(el('p', 'nr-line-label', '整理前（平均 ' + r.mean + '，标准差 ' + r.std + '）'));
            card.appendChild(nums(r.before, 'before'));
            card.appendChild(el('p', 'nr-line-label', '标准化后'));
            card.appendChild(nums(r.after, 'after'));
            body.appendChild(card);
            if (r.cls === 'c') {
                body.appendChild(el('p', 'nr-flag', 'C 的高低放在不同位置，标准化后和 A、B 不一样，仍分得开。'));
            } else {
                body.appendChild(el('p', 'nr-flag', '标准化后 A、B 都是 [-1,-1,1,1]，整体抬高和放大被剔除了。'));
            }
            markDone(container);
        }
        makePicker(pickerWrap, ['A 排', 'B 排', 'C 排'], 0, paint);
        paint(0);
    }

    /* ============================================================
     * 第 16 章 · 下三角逐行点亮（标准网格，替代 img79）
     * ============================================================ */
    function renderTriangle(container) {
        container.classList.add('demo-lab', 'sp-lab');
        container.appendChild(el('p', 'lab-hint',
            '逐行看：第 i 行只准看自己和前面，允许的格子正好组成一个下三角。'));

        var labels = ['〈起〉', '书', '借给', '了'];
        var nextWord = ['书', '借给', '了', '妹妹'];
        var grid = el('div', 'tg-grid');
        // 左上角占位
        grid.appendChild(el('span', 'tg-corner', '轮到哪行'));
        labels.forEach(function (l) { grid.appendChild(el('span', 'tg-col', l)); });
        var cells = [];
        labels.forEach(function (rowLab, r) {
            grid.appendChild(el('span', 'tg-row', rowLab));
            labels.forEach(function (colLab, c) {
                var cell = el('span', 'tg-cell', c <= r ? '可以看' : '挡住');
                grid.appendChild(cell);
                cells.push({ r: r, c: c, el: cell });
            });
        });
        container.appendChild(grid);

        var pickerWrap = el('div', 'sp-picker-wrap');
        container.appendChild(pickerWrap);
        var note = el('p', 'tg-note');
        container.appendChild(note);

        function paint(r) {
            cells.forEach(function (x) {
                var visible = x.c <= r && x.r <= r;
                x.el.classList.toggle('see', x.c <= x.r && x.r === r);
                x.el.classList.toggle('dim', x.r !== r);
            });
            note.textContent = '第 ' + (r + 1) + ' 行（' + labels[r] + '）能看〈起〉到当前词，共 ' + (r + 1) +
                '格，下一块核对：' + nextWord[r];
            markDone(container);
        }
        makePicker(pickerWrap, labels.map(function (l, i) { return '第 ' + (i + 1) + ' 行'; }), 0, paint);
        paint(0);
    }

    /* ============================================================
     * 第 2 章 · 编号查找（点词，表 E 高亮对应行、取出向量）
     * ============================================================ */
    function renderLookupTable(container) {
        container.classList.add('demo-lab', 'sp-lab');
        container.appendChild(el('p', 'lab-hint',
            '点一个词，看它的编号怎么在表 E 里找到对应行，取出那一行数字。'));

        var items = [
            { who: '小明', id: 2, vec: [1, 0] },
            { who: '故事', id: 11, vec: [1, 1] },
            { who: '妹妹', id: 17, vec: [1, 2] }
        ];
        var pickerWrap = el('div', 'sp-picker-wrap');
        container.appendChild(pickerWrap);

        var table = el('div', 'lk-table');
        table.appendChild(el('p', 'lk-head', '起始向量表 E（这里只画相关行）'));
        var rows = items.map(function (it) {
            var r = el('div', 'lk-row');
            r.appendChild(el('span', 'lk-id', String(it.id)));
            r.appendChild(el('span', 'lk-who', it.who));
            var nums = el('span', 'lk-vec');
            it.vec.forEach(function (v) { nums.appendChild(el('b', 'lk-num', String(v))); });
            r.appendChild(nums);
            table.appendChild(r);
            return r;
        });
        container.appendChild(table);
        var out = el('p', 'lk-out');
        container.appendChild(out);

        function paint(i) {
            rows.forEach(function (r, k) { r.classList.toggle('on', k === i); });
            out.textContent = '编号 ' + items[i].id + ' 找到「' + items[i].who +
                '」，取出 [' + items[i].vec.join(',') + '] 参与计算。';
            markDone(container);
        }
        makePicker(pickerWrap, items.map(function (x) { return x.who; }), 0, paint);
        paint(0);
    }

    /* ============================================================
     * 第 10 章 · 四个旋钮拧出输出（点旋钮 -1/0/1，看固定输入的输出怎么变）
     * ============================================================ */
    function renderKnobMatrix(container) {
        container.classList.add('demo-lab', 'km-lab');
        var wK = '<span class="mi">W<sub>K</sub></span>';

        container.appendChild(el('p', 'lab-hint',
            '点四个旋钮，每个在 -1、0、1 之间换。输入固定，看输出的箭头怎么跟着变。'));

        var INPUT = [1, -1];
        var names = ['w<sub>11</sub>', 'w<sub>12</sub>', 'w<sub>21</sub>', 'w<sub>22</sub>'];
        var vals = [1, 0, 0, 1]; // 初始单位矩阵

        var wLabel = el('p', 'km-weight-label');
        wLabel.innerHTML = '系数 ' + wK + '（点格子换一档）';
        container.appendChild(wLabel);

        var knobGrid = el('div', 'km-knobs');
        var knobBtns = [];
        vals.forEach(function (v, i) {
            var b = el('button', 'km-knob');
            var nm = el('span', 'km-knob-name');
            nm.innerHTML = names[i];
            var num = el('span', 'km-knob-val');
            b.appendChild(nm);
            b.appendChild(num);
            b.addEventListener('click', function () {
                vals[i] = vals[i] <= -1 ? 1 : vals[i] - 1;
                paint();
            });
            knobGrid.appendChild(b);
            knobBtns.push({ btn: b, num: num });
        });
        container.appendChild(knobGrid);

        // 输入 → 输出
        var flow = el('div', 'km-flow');

        var inCard = el('div', 'km-card km-in');
        inCard.appendChild(el('p', 'km-card-label', '输入（固定）'));
        var inVec = el('div', 'km-vec');
        INPUT.forEach(function (x) {
            inVec.appendChild(el('b', 'km-vec-num', x < 0 ? '−1' : String(x)));
        });
        inCard.appendChild(inVec);
        flow.appendChild(inCard);

        flow.appendChild(el('span', 'km-sign', '× Wₖ →'));

        var outCard = el('div', 'km-card km-out');
        outCard.appendChild(el('p', 'km-card-label', '输出 K（实时）'));

        // 小坐标系
        var CX = 125, CY = 115, U = 40;
        var svg = svgEl('svg', { viewBox: '0 0 250 230', class: 'km-svg' });
        [-2, -1, 1, 2].forEach(function (g) {
            svg.appendChild(svgEl('line', { x1: CX + g * U, y1: 25, x2: CX + g * U, y2: 205, class: 'km-grid' }));
            svg.appendChild(svgEl('line', { x1: 25, y1: CY - g * U, x2: 225, y2: CY - g * U, class: 'km-grid' }));
        });
        svg.appendChild(svgEl('line', { x1: 25, y1: CY, x2: 225, y2: CY, class: 'km-axis' }));
        svg.appendChild(svgEl('line', { x1: CX, y1: 25, x2: CX, y2: 205, class: 'km-axis' }));
        svg.appendChild(svgEl('text', { x: 222, y: CY + 15, class: 'km-axis-label' })).textContent = 'x';
        svg.appendChild(svgEl('text', { x: CX + 7, y: 36, class: 'km-axis-label' })).textContent = 'y';

        var OUTC = '#7c3aed';
        var defs = svgEl('defs');
        var marker = svgEl('marker', {
            id: 'km-head', markerWidth: 8, markerHeight: 8,
            refX: 6, refY: 3, orient: 'auto', markerUnits: 'userSpaceOnUse'
        });
        marker.appendChild(svgEl('path', { d: 'M0,0 L7,3 L0,6 Z', fill: OUTC }));
        defs.appendChild(marker);
        svg.appendChild(defs);

        var arrow = svgEl('line', {
            x1: CX, y1: CY, x2: CX, y2: CY, stroke: OUTC, 'stroke-width': 3, 'marker-end': 'url(#km-head)'
        });
        svg.appendChild(arrow);
        var originDot = svgEl('circle', { cx: CX, cy: CY, r: 5, fill: OUTC });
        svg.appendChild(originDot);
        var kTag = svgEl('text', { class: 'km-tag', fill: OUTC });
        svg.appendChild(kTag);

        outCard.appendChild(svg);
        var kNum = el('p', 'km-k');
        outCard.appendChild(kNum);
        flow.appendChild(outCard);
        container.appendChild(flow);

        function fmt(n) { return n < 0 ? '−' + Math.abs(n) : String(n); }

        function paint() {
            knobBtns.forEach(function (k, i) {
                var v = vals[i];
                k.num.textContent = fmt(v);
                k.btn.classList.remove('km-neg', 'km-zero', 'km-pos');
                k.btn.classList.add(v < 0 ? 'km-neg' : v === 0 ? 'km-zero' : 'km-pos');
            });
            // K = INPUT · W，W=[[w11,w12],[w21,w22]]
            var w11 = vals[0], w12 = vals[1], w21 = vals[2], w22 = vals[3];
            var kx = INPUT[0] * w11 + INPUT[1] * w21;
            var ky = INPUT[0] * w12 + INPUT[1] * w22;

            var ex = CX + kx * U, ey = CY - ky * U;
            if (kx === 0 && ky === 0) {
                arrow.setAttribute('x2', CX); arrow.setAttribute('y2', CY);
                arrow.style.display = 'none';
                originDot.style.display = '';
                kTag.setAttribute('x', CX + 9); kTag.setAttribute('y', CY - 8);
                kTag.removeAttribute('text-anchor');
            } else {
                arrow.style.display = '';
                originDot.style.display = 'none';
                arrow.setAttribute('x2', ex); arrow.setAttribute('y2', ey);
                var nearR = ex > 185, nearL = ex < 65, nearT = ey < 45;
                kTag.setAttribute('x', nearR ? ex - 6 : nearL ? ex + 6 : ex);
                kTag.setAttribute('text-anchor', nearR ? 'end' : nearL ? 'start' : 'middle');
                kTag.setAttribute('y', nearT ? ey + 18 : ey - 9);
            }
            kTag.textContent = 'K[' + fmt(kx) + ',' + fmt(ky) + ']';
            kNum.innerHTML = '<span class="mi">K</span> [' + fmt(kx) + ',' + fmt(ky) + ']';
            markDone(container);
        }
        paint();
    }

    /* ============================================================
     * 第 10 章 · Q/K/V 三矩阵（点一张，看用途，替代 img40）
     * ============================================================ */
    function renderThreeMatrix(container) {
        container.classList.add('demo-lab', 'sp-lab');
        container.appendChild(el('p', 'lab-hint',
            'Q、K、V 三种用途各配一张系数矩阵，句中所有位置共用。点一张看它管什么。'));

        var mats = [
            { sub: 'Q', cls: 'q', use: '把输入加工成 Query，带着问题去查。' },
            { sub: 'K', cls: 'k', use: '把输入加工成 Key，等着被别人点积匹配。' },
            { sub: 'V', cls: 'v', use: '把输入加工成 Value，最后按比例取用的就是它。' }
        ];
        function wHtml(sub) {
            return '<span class="mi">W<sub>' + sub + '</sub></span>';
        }
        var cards = mats.map(function (m) {
            var c = el('button', 'tm-card tm-' + m.cls);
            c.type = 'button';
            var name = el('b', 'tm-name');
            name.innerHTML = wHtml(m.sub);
            c.appendChild(name);
            c.appendChild(el('span', 'tm-mini', '2×2'));
            return c;
        });
        var grid = el('div', 'tm-grid');
        cards.forEach(function (c) { grid.appendChild(c); });
        container.appendChild(grid);
        var info = el('p', 'tm-info');
        container.appendChild(info);

        cards.forEach(function (c, i) {
            c.addEventListener('click', function () {
                cards.forEach(function (x) { x.classList.toggle('on', x === c); });
                info.innerHTML = wHtml(mats[i].sub) + '：' + mats[i].use;
                markDone(container);
            });
        });
        cards[0].classList.add('on');
        info.innerHTML = wHtml(mats[0].sub) + '：' + mats[0].use;
    }

    /* ============================================================
     * 第 13 章 · 顶替 vs 加回（两回对照，替代 img57）
     * ============================================================ */
    function renderResidualAdd(container) {
        container.classList.add('demo-lab', 'sp-lab');
        container.appendChild(el('p', 'lab-hint',
            '这是正文的第二组对照，只看第二格：第 1 回输入是 1，第 2 回是 0。假设这一轮第二格算出的增量都是 1。切换两回，看直接顶替和加回自己，哪个保住原来的差别。'));

        var rounds = [
            { label: '第 1 回', before: 1, inc: 1 },
            { label: '第 2 回', before: 0, inc: 1 }
        ];
        var pickerWrap = el('div', 'sp-picker-wrap');
        container.appendChild(pickerWrap);
        var body = el('div', 'ra-body');
        container.appendChild(body);

        function numLine(label, arr, cls) {
            var line = el('div', 'ra-line');
            line.appendChild(el('span', 'ra-line-label', label));
            var box = el('span', 'ra-nums');
            arr.forEach(function (v) { box.appendChild(el('b', 'ra-num ' + cls, String(v))); });
            line.appendChild(box);
            return line;
        }
        function paint(i) {
            var r = rounds[i];
            body.innerHTML = '';
            body.appendChild(numLine('输入第二格', [r.before], 'in'));
            body.appendChild(numLine('本轮增量', [r.inc], 'delta'));
            body.appendChild(numLine('直接覆盖后的第二格', [r.inc], 'bad'));
            body.appendChild(numLine('逐格加回后的第二格', [r.before + r.inc], 'good'));
            body.appendChild(el('p', 'ra-flag',
                '直接覆盖，两回都变成 1。逐格加回，这一回得到 ' +
                r.before + '＋' + r.inc + '＝' + (r.before + r.inc) + '，两回是 2 和 1。'));
            markDone(container);
        }
        makePicker(pickerWrap, rounds.map(function (x) { return x.label; }), 0, paint);
        paint(0);
    }

    global.StepInteract = {
        renderPositionCode: renderPositionCode,
        renderArrowRotate: renderArrowRotate,
        renderTruthTable: renderTruthTable,
        renderFourQuizzes: renderFourQuizzes,
        renderSwitchQ: renderSwitchQ,
        renderScale10: renderScale10,
        renderScoreColumn: renderScoreColumn,
        renderRelay: renderRelay,
        renderEncoderFlow: renderEncoderFlow,
        renderLayerFlow: renderLayerFlow,
        renderFourSteps: renderFourSteps,
        renderGridStat: renderGridStat,
        renderDataFlow: renderDataFlow,
        renderMatrixMap: renderMatrixMap,
        renderSoftmaxChain: renderSoftmaxChain,
        renderSpreadScale: renderSpreadScale,
        renderThreeRow: renderThreeRow,
        renderTriangle: renderTriangle,
        renderLookupTable: renderLookupTable,
        renderKnobMatrix: renderKnobMatrix,
        renderThreeMatrix: renderThreeMatrix,
        renderResidualAdd: renderResidualAdd
    };
})(window);
