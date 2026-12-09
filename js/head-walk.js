/* 跟着“了”走完多头交叉注意力，可直接跳到任一阶段。 */
(function (global) {
    'use strict';

    var STAGES = ['1 输入与分头', '2 打分与取回', '3 拼接与交回'];

    function cells(values, color) {
        return values.map(function (value) {
            return '<span class="hw-cell ' + (color || '') + '">' + value + '</span>';
        }).join('');
    }

    function topWeights(values) {
        var ranked = values.map(function (value, index) {
            return { value: value, pos: index + 1 };
        }).sort(function (a, b) { return b.value - a.value || a.pos - b.pos; });
        var largest = ranked.slice(0, 3);
        var rest = ranked.slice(3).reduce(function (total, item) { return total + item.value; }, 0);
        var rows = largest.map(function (item) {
            var pct = (item.value * 100).toFixed(2) + '%';
            var word = global.SentenceData.tokenAt(item.pos);
            return '<div class="hw-mini">' +
                '<span class="hw-mini-lab">' + item.pos + ' ' + word + '</span>' +
                '<span class="hw-mini-track" aria-hidden="true"><span class="hw-mini-fill" style="width:' + pct + '"></span></span>' +
                '<span class="hw-mini-num">' + pct + '</span></div>';
        }).join('');
        return rows + '<p class="hw-sub">其余 ' + (values.length - largest.length) +
            ' 处，合计约 ' + (rest * 100).toFixed(2) + '%。</p>';
    }

    function headCards(heads, content) {
        return '<div class="hw-heads">' + heads.map(function (head, i) {
            return '<div class="hw-head hw-head-' + (i + 1) + '">' +
                '<div class="hw-head-tag">第 ' + (i + 1) + ' 头</div>' +
                content(head) + '</div>';
        }).join('') + '</div>';
    }

    function render(container, opts) {
        var data = opts.staticData;
        if (!data) {
            container.textContent = '数据没加载好，请刷新页面再试。';
            return;
        }
        var memoryCount = data.memoryCount;

        function inputAndProject() {
            return '<p class="hw-p"><strong>跟着回答第 4 行“了”。</strong>回查前，这一行是 1×4，原句资料表 M 是 ' +
                memoryCount + '×4。</p><div class="hw-cells">' + cells(data.replyRow) + '</div>' +
                '<p class="hw-p">每头用自己的系数投影，三张系数表都是 4×2。“了”的一行乘 <span class="mi">W<sub>Q</sub></span> 得到 1×2 的查询；' +
                '原句资料表乘 <span class="mi">W<sub>K</sub></span> 得打分用的 K，乘 <span class="mi">W<sub>V</sub></span> 得取回用的 V，两张表各是 ' +
                memoryCount + '×2。</p>' +
                headCards(data.heads, function (head) {
                    return '<p class="hw-p">“了”发出的查询（1×2）</p><div class="hw-cells">' + cells(head.qRow) + '</div>';
                });
        }

        function scoreAndRecall() {
            return '<p class="hw-p">每头用 “了”的 1×2 查询乘 <span class="mi">K<sup>T</sup></span>（2×' + memoryCount +
                '），得到 1×' + memoryCount + ' 个分数。除以 <span class="mi">√2</span>，再对这一行做 softmax，得到相同形状的比例。</p>' +
                '<p class="hw-p">这行比例（1×' + memoryCount + '）乘取回用的 V（' + memoryCount + '×2），合成 1×2 的结果。</p>' +
                headCards(data.heads, function (head) {
                    return '<p class="hw-p">比例最高的三处</p><div class="hw-minis">' + topWeights(head.aRow) + '</div>' +
                        '<p class="hw-p">这一头取回的两格</p><div class="hw-cells">' + cells(head.zRow) + '</div>';
                });
        }

        function combineAndReturn() {
            return '<p class="hw-p">把两个头取回的两格依次拼在一起，得到 1×4。</p><div class="hw-cells hw-concat">' +
                cells(data.heads[0].zRow, 'hw-c1') + cells(data.heads[1].zRow, 'hw-c2') + '</div>' +
                '<p class="hw-p">这一行乘用来组合两头的 <span class="mi">W<sub>O</sub></span>（4×4），得到 1×4 的改动量：</p>' +
                '<div class="hw-cells">' + cells(data.outRow, 'hw-final') + '</div>' +
                '<p class="hw-say">把这四格加回回查前的“了”那一行，再归一化，交给这一层的 FFN。</p>';
        }

        var panels = [inputAndProject, scoreAndRecall, combineAndReturn];
        container.classList.add('hw-wrap');
        container.innerHTML = '<div class="hw-nav" role="group" aria-label="选择回查阶段">' +
            STAGES.map(function (label, index) {
                return '<button class="hw-nav-item" type="button" data-stage="' + index +
                    '" aria-pressed="false" aria-controls="hwPanel">' + label + '</button>';
            }).join('') + '</div><div class="hw-body" id="hwPanel" aria-live="polite"></div>';
        var buttons = container.querySelectorAll('.hw-nav-item');
        var panel = container.querySelector('#hwPanel');

        function show(index) {
            buttons.forEach(function (button, i) {
                button.classList.toggle('hw-nav-on', i === index);
                button.setAttribute('aria-pressed', String(i === index));
            });
            panel.innerHTML = panels[index]();
        }

        buttons.forEach(function (button, index) {
            button.addEventListener('click', function () {
                show(index);
                if (opts.onChange) opts.onChange();
            });
        });
        show(0);
    }

    global.HeadWalk = { render: render };
})(window);
