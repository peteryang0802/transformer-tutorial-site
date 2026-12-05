/* 第 10—18 篇实验配置。 */
(function () {
  'use strict';
  var R = window.ResearchLab;
  var fmt = R.fmt, table = R.table, bars = R.bars, softmax = R.softmax, dot = R.dot;
  var defs = window.ResearchLabDefs;

  function vec(xs, d) { return '[' + xs.map(function (x) { return fmt(x, d === undefined ? 3 : d); }).join(', ') + ']'; }
  function codeNum(x) {
    if (typeof x === 'number' && Number.isFinite(x)) return String(x);
    return JSON.stringify(x);
  }

  defs['chapter-10'] = {
    title: '第 10 篇实验：给 W_K 加第六道题',
    intro: '先在 -1、0、1 的 81 个矩阵里找正文答案；也可以把整数搜索范围扩到 [-2,2] 或 [-3,3]，看扩大范围后第六题会不会出现新解。这里只搜索指定整数范围，不代表所有实数矩阵。',
    prediction: { key: 'strict_conflict', question: '如果两道题用同一组 Q、A、B，却要求相反的严格顺序，扩大 W 范围或增加矩阵维度能解决吗？', options: [{value:'impossible',label:'不能，题目本身矛盾'},{value:'range',label:'能，只是范围不够'},{value:'unsure',label:'还不确定'}], after: '在自定义第六题里试一个严格相反的要求。线性打分公式不能同时满足 A>B 和 B>A。' },
    watch: '#candidateFilterDemo',
    params: [
      {
        key: 'searchRange', label: '整数搜索范围', type: 'select', value: '1',
        options: [
          { value: '1', label: '[-1,1]：81 个矩阵' },
          { value: '2', label: '[-2,2]：625 个矩阵' },
          { value: '3', label: '[-3,3]：2401 个矩阵' }
        ]
      },
      { key: 'w00', label: 'W₀₀（第一行第一列）', min: -3, max: 3, step: 1, value: 1, digits: 0 },
      { key: 'w01', label: 'W₀₁（第一行第二列）', min: -3, max: 3, step: 1, value: 0, digits: 0 },
      { key: 'w10', label: 'W₁₀（第二行第一列）', min: -3, max: 3, step: 1, value: 0, digits: 0 },
      { key: 'w11', label: 'W₁₁（第二行第二列）', min: -3, max: 3, step: 1, value: 1, digits: 0 }
    ],
    customDefaults: {},
    presets: [
      { label: '单位矩阵', set: { w00: 1, w01: 0, w10: 0, w11: 1 }, abl: { noMatrix: false } },
      { label: '90° 转法', set: { w00: 0, w01: -1, w10: 1, w11: 0 }, abl: { noMatrix: false } },
      { label: '五题全过', set: { w00: 1, w01: -1, w10: 0, w11: 1 }, abl: { noMatrix: false } }
    ],
    ablations: [{ key: 'noMatrix', label: '拆掉可学习矩阵，固定 K=X', help: '相当于单位矩阵，不能为不同查询调整匹配方向。' }],
    research: {
      fields: [
        { key: 'q0', label: '我的第六题：Q 第一格', type: 'number', step: 1, value: 1 },
        { key: 'q1', label: 'Q 第二格', type: 'number', step: 1, value: 2 },
        { key: 'a0', label: '候选 A 第一格', type: 'number', step: 1, value: 3 },
        { key: 'a1', label: '候选 A 第二格', type: 'number', step: 1, value: 1 },
        { key: 'b0', label: '候选 B 第一格', type: 'number', step: 1, value: 2 },
        { key: 'b1', label: '候选 B 第二格', type: 'number', step: 1, value: 4 },
        {
          key: 'pref', label: '我希望', value: 'A',
          options: [{ label: 'A 的分数更高', value: 'A' }, { label: 'B 的分数更高', value: 'B' }, { label: '两者相等', value: 'EQ' }]
        }
      ],
      validate: function (s, r) {
        if (!r.custom) return { ok: false, text: '第六题还没算出来。' };
        return {
          ok: true,
          evidence: '搜索范围 [-' + r.custom.searchN + ',' + r.custom.searchN + ']；原五题候选数 ' + r.custom.count5 + '；加入第六题后候选数 ' + r.custom.count6 +
            (r.custom.solutions && r.custom.solutions.length ? '；六题全过矩阵=' + r.custom.solutions.map(function (m) { return '[' + m.join(',') + ']'; }).join('，') : '') +
            '；当前矩阵 A=' + fmt(r.custom.scoreA, 3) + '，B=' + fmt(r.custom.scoreB, 3) + '。'
        };
      }
    },
    compute: function (s) {
      var w = s.abl.noMatrix ? [1, 0, 0, 1] : [s.params.w00, s.params.w01, s.params.w10, s.params.w11];
      function k(x, m) {
        m = m || w;
        return [x[0] * m[0] + x[1] * m[2], x[0] * m[1] + x[1] * m[3]];
      }
      function qk(q, x, m) { return dot(q, k(x, m)); }
      var sister = [4, 0], cover = [0, 4], xm = [1, 0], jd = [0, 1], mm = [-1, -1];
      var questions = [
        { name: '她更该找妹妹', q: [1, 0], a: sister, b: cover },
        { name: '蓝色更该找封面', q: [0, 1], a: cover, b: sister },
        { name: '小明：借给＞妹妹', q: xm, a: jd, b: mm },
        { name: '借给：妹妹＞小明', q: jd, a: mm, b: xm },
        { name: '妹妹：小明＞借给', q: mm, a: xm, b: jd }
      ];
      var checks = questions.map(function (item) {
        var sa = qk(item.q, item.a), sb = qk(item.q, item.b);
        return [item.name, sa, sb, sa > sb];
      });
      var pass = checks.filter(function (x) { return x[3]; }).length;

      var searchN = Math.max(1, Math.min(3, parseInt(s.params.searchRange, 10) || 1));
      var searchTotal = Math.pow(searchN * 2 + 1, 4);
      // 三件事分开：①五题的大小关系是否成立；②当前系数是否落在这次枚举的整数网格内；
      // ③网格里一共枚举到几个候选。范围外的倍数/实数解可以关系全过，但不会出现在枚举列表中。
      var inGrid = w.every(function (v) { return Number.isFinite(v) && Math.abs(v) <= searchN; });
      var allMatrices = [];
      var candidates = [];
      for (var w00 = -searchN; w00 <= searchN; w00++) for (var w01 = -searchN; w01 <= searchN; w01++)
        for (var w10 = -searchN; w10 <= searchN; w10++) for (var w11 = -searchN; w11 <= searchN; w11++) {
          var m = [w00, w01, w10, w11];
          allMatrices.push(m);
          var pass5 = questions.every(function (item) { return qk(item.q, item.a, m) > qk(item.q, item.b, m); });
          if (pass5) candidates.push(m);
        }

      var c = s.custom;
      var q = [Number(c.q0) || 0, Number(c.q1) || 0];
      var A = [Number(c.a0) || 0, Number(c.a1) || 0];
      var B = [Number(c.b0) || 0, Number(c.b1) || 0];
      var scoreA = qk(q, A), scoreB = qk(q, B);
      function sameVec(x, y) { return x.length === y.length && x.every(function (v, i) { return Math.abs(v - y[i]) < 1e-9; }); }
      var directConflict = null;
      questions.forEach(function (item) {
        var sameQuery = sameVec(q, item.q);
        var samePairNormal = sameVec(A, item.a) && sameVec(B, item.b);
        var samePairSwapped = sameVec(A, item.b) && sameVec(B, item.a);
        if (!sameQuery) return;
        if ((samePairNormal && (c.pref === 'B' || c.pref === 'EQ')) ||
            (samePairSwapped && (c.pref === 'A' || c.pref === 'EQ'))) {
          directConflict = item.name;
        }
      });
      function sixthOK(sa, sb) {
        if (c.pref === 'B') return sb > sa;
        if (c.pref === 'EQ') return sa === sb;
        return sa > sb;
      }
      var sixSolutions = [];
      allMatrices.forEach(function (m) {
        var passFive = questions.every(function (item) { return qk(item.q, item.a, m) > qk(item.q, item.b, m); });
        if (passFive && sixthOK(qk(q, A, m), qk(q, B, m))) sixSolutions.push(m);
      });
      var count6 = sixSolutions.length;
      var conflicts = [];
      if (count6 === 0 && !directConflict) {
        questions.forEach(function (item, i) {
          var restCount = 0;
          allMatrices.forEach(function (m) {
            var otherPass = questions.every(function (q2, j) {
              if (j === i) return true;
              return qk(q2.q, q2.a, m) > qk(q2.q, q2.b, m);
            });
            if (otherPass && sixthOK(qk(q, A, m), qk(q, B, m))) restCount++;
          });
          if (restCount > 0) conflicts.push('放宽第 ' + (i + 1) + ' 题后有 ' + restCount + ' 个候选');
        });
      }

      var prefText = c.pref === 'B' ? 'B 更高' : c.pref === 'EQ' ? '两者相等' : 'A 更高';
      var sixthMessage;
      if (count6 === 0 && directConflict) {
        sixthMessage = '<p class="rl-warn">第六题和“' + directConflict + '”使用同一组 Q、A、B，却要求相反的严格顺序。这是题目本身严格矛盾：无论怎样扩大系数范围或矩阵维度，只要还是同一个线性打分公式，都不可能同时满足。先改 Q、候选向量或希望的顺序。</p>';
      } else if (count6 === 0) {
        sixthMessage = '<p class="rl-warn">在当前整数网格里没有候选能同时满足六题。';
        if (conflicts.length) sixthMessage += '逐题放开看：' + conflicts.join('；') + '。注意“放宽某一题后在当前范围找到候选”本身不能直接断定题目互相矛盾——也可能是系数格子太粗（例如实数解取整、整体缩放后落不进 [-' + searchN + ',' + searchN + ']）。只有两种情况才算严格的条件冲突：一是同一组 Q、同一对候选却要求相反顺序（上面已直接标出）；二是扩大到实数、或继续扩大整数搜索后仍然无解。若题面并不矛盾，再去考虑系数范围、矩阵维度或模型能力。';
        else sixthMessage += '这可能是题面要求互相冲突，也可能是搜索范围或系数粒度不够；可以扩大整数范围，或在实数范围求解后再判断。';
        sixthMessage += '</p>';
      } else if (count6 === 1) {
        sixthMessage = '<p class="rl-ok">在当前整数范围内，六题全过的矩阵只有 [' + sixSolutions[0].join(', ') + ']。这个“唯一”只对本次搜索范围和这六道题成立。</p>';
      } else {
        sixthMessage = '<p class="rl-ok">第六题没有把候选筛到唯一；还需要更多关系。当前有 ' + count6 + ' 个矩阵同时满足六题。</p>';
      }
      var rangeNote = searchN === 1 ? '81' : String(searchTotal);
      var gridNote;
      if (pass === 5 && inGrid) {
        gridNote = '<p class="rl-ok">关系判断：五题的大小关系全部成立。范围判断：四个系数都在当前整数网格 [-' + searchN + ',' + searchN + '] 内，所以它也会被下面的枚举数到。</p>';
      } else if (pass === 5 && !inGrid) {
        gridNote = '<p style="color:#b45309;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:6px 10px">关系判断：五题的大小关系全部成立。范围判断：当前系数 [' + w.join(', ') + '] 里有超出 [-' + searchN + ',' + searchN + '] 的数，<b>不在这次整数枚举网格内</b>（常见于扩大范围或整体乘倍数得到的同比例解）。把搜索范围扩大到能盖住它，或整体除以公因数，才能在枚举列表里找到同一个比例的矩阵。关系成立，不等于它在当前这个小网格里。</p>';
      } else if (inGrid) {
        gridNote = '<p class="rl-note">范围判断：系数都在当前网格 [-' + searchN + ',' + searchN + '] 内；但还有大小关系没通过，见下表。</p>';
      } else {
        gridNote = '<p class="rl-note">范围判断：当前有系数超出 [-' + searchN + ',' + searchN + ']，而且关系还没全过。下面的枚举只数这个网格内的整数矩阵。</p>';
      }
      var customHtml = '<div class="rl-custom-result"><p>第六题当前矩阵得分：A=<b>' + fmt(scoreA, 3) + '</b>，B=<b>' + fmt(scoreB, 3) + '</b>；你希望<b>' + prefText + '</b>。</p>' +
        '<p>在 [' + (-searchN) + ',' + searchN + '] 的 ' + rangeNote + ' 个整数矩阵里，原五题全过的有 <b>' + candidates.length + '</b> 个；同时满足第六题的有 <b>' + count6 + '</b> 个。</p>' +
        (count6 > 1 && count6 <= 10 ? '<p>六题都过的矩阵：' + sixSolutions.map(function (m) { return '[' + m.join(', ') + ']'; }).join('；') + '</p>' : '') +
        sixthMessage + '</div>';

      return {
        html: '<p class="rl-result-line">当前矩阵通过 <b>' + pass + '/5</b> 道。</p>' +
          gridNote +
          table(['题目', '希望高的分', '对照分', '结果'], checks.map(function (x) { return [x[0], fmt(x[1]), fmt(x[2]), x[3] ? '过' : '不过']; })) +
          customHtml,
        effective: { w: w, noMatrix: !!s.abl.noMatrix },
        passCount: pass,
        pass5: pass === 5,
        inGrid: inGrid,
        custom: { searchN: searchN, solutions: sixSolutions, scoreA: scoreA, scoreB: scoreB, count5: candidates.length, count6: count6, conflicts: conflicts, directConflict: directConflict },
        obs: [
          { label: '搜索范围', value: '[' + (-searchN) + ',' + searchN + ']' },
          { label: '系数在网格内', value: inGrid ? '是' : '否（范围外）' },
          { label: '前五题通过数', value: pass + '/5' },
          { label: '原五题候选数', value: candidates.length },
          { label: '第六题 A 分', value: fmt(scoreA, 3) },
          { label: '第六题 B 分', value: fmt(scoreB, 3) },
          { label: '加第六题后候选数', value: count6 }
        ]
      };
    },
    code: function (s, r) {
      var effectiveW = (r && r.effective && r.effective.w) ||
        (s.abl.noMatrix ? [1, 0, 0, 1] : [s.params.w00, s.params.w01, s.params.w10, s.params.w11]);
      return 'from itertools import product\n\n' +
        'questions = [\n' +
        '    ([1, 0], [4, 0], [0, 4]), ([0, 1], [0, 4], [4, 0]),\n' +
        '    ([1, 0], [0, 1], [-1, -1]), ([0, 1], [-1, -1], [1, 0]),\n' +
        '    ([-1, -1], [1, 0], [0, 1])]\n' +
        'def k(x, w):\n    return [x[0]*w[0] + x[1]*w[2], x[0]*w[1] + x[1]*w[3]]\n' +
        'def qk(q, x, w):\n    kx = k(x, w)\n    return q[0]*kx[0] + q[1]*kx[1]\n' +
        'search_n = ' + (parseInt(s.params.searchRange, 10) || 1) + '\n' +
        'search_values = range(-search_n, search_n + 1)\n' +
        'valid = []\n' +
        'for w in product(search_values, repeat=4):\n' +
        '    if all(qk(q, a, w) > qk(q, b, w) for q, a, b in questions):\n' +
        '        valid.append(w)\n' +
        'q = [' + s.custom.q0 + ', ' + s.custom.q1 + ']\n' +
        'A = [' + s.custom.a0 + ', ' + s.custom.a1 + ']\n' +
        'B = [' + s.custom.b0 + ', ' + s.custom.b1 + ']\n' +
        'pref = "' + s.custom.pref + '"\n' +
        'def sixth(w):\n' +
        '    sa, sb = qk(q, A, w), qk(q, B, w)\n' +
        '    return sa > sb if pref == "A" else sb > sa if pref == "B" else sa == sb\n' +
        'left = [w for w in valid if sixth(w)]\n' +
        '# 拆掉可学习矩阵时，网页和代码都使用实际生效的单位矩阵。\n' +
        'matrix_enabled = ' + (s.abl.noMatrix ? 'False' : 'True') + '\n' +
        'current = [' + effectiveW.join(', ') + '] if not matrix_enabled else [' + [s.params.w00, s.params.w01, s.params.w10, s.params.w11].join(', ') + ']\n' +
        'print("matrix_enabled =", matrix_enabled)\n' +
        'print("当前实际矩阵：", current)\n' +
        'print("当前矩阵 A/B：", qk(q, A, current), qk(q, B, current))\n' +
        'print("搜索范围：", [-search_n, search_n], "总矩阵数：", (2 * search_n + 1) ** 4)\n' +
        'print("原五题候选：", len(valid), "加入第六题后：", len(left))\n' +
        'print("六题全过矩阵：", left)';
    },
    goal: {
      question: '先在当前整数范围内找到五道原题全过的矩阵（严格大于，平局不算）。然后在下面的研究区加入第六道题：换一句新关系，输入 Q、A、B 和你希望的顺序。正文那组 W=[[1,-1],[0,1]] 是 [-1,1] 网格里的一个答案；扩大范围后的合法解、整体乘倍数的等价解，只要五题真的全过，都算对。',
      hint: '正文候选是 [a,b]→[a,b-a]，即 W=[[1,-1],[0,1]]。注意“唯一”只对指定范围和这几道题成立；扩大整数范围或在实数里求解，可能出现别的合法矩阵。',
      applyLabel: '填入正文五题全过矩阵',
      apply: function (s) { s.abl.noMatrix = false; Object.assign(s.params, { w00: 1, w01: -1, w10: 0, w11: 1 }); },
      check: function (s, r) {
        var n = Math.max(1, Math.min(3, parseInt(s.params.searchRange, 10) || 1));
        if (s.abl.noMatrix) return { ok: false, text: '当前固定 K=X（单位矩阵），这组循环顺序过不去。恢复可学习矩阵再调。' };
        var ok = !!(r && r.pass5);
        if (!ok) return { ok: false, text: '当前通过 ' + (r && typeof r.passCount === 'number' ? r.passCount : 0) + '/5。可以用“填入正文五题全过矩阵”，也可以自己调一组在当前范围全过的系数，逐行核对两个分数。' };
        var curW = (r && r.effective && r.effective.w) || [s.params.w00, s.params.w01, s.params.w10, s.params.w11];
        var inGrid = (r && typeof r.inGrid === 'boolean') ? r.inGrid : curW.every(function (v) { return Math.abs(v) <= n; });
        return { ok: true, text: inGrid
          ? '五道题的大小关系全部成立，而且四个系数都在 [' + (-n) + ',' + n + '] 整数网格内，下面的枚举能数到它。它不必等于正文那一个 W；扩大范围或整体乘倍数得到的同比例矩阵，关系上同样成立。继续到研究区加第六题。'
          : '五道题的大小关系全部成立，这一点先确认。不过当前系数 [' + curW.join(', ') + '] 有超出 [' + (-n) + ',' + n + '] 的数，不在这次整数枚举网格里：它常是扩大范围或整体乘倍数得到的同比例解。请注意“关系通过”“系数在指定网格内”“网格枚举到几个候选”是三件不同的事。你可以扩大搜索范围，或整体除以公因数，在枚举列表里找到同比例的整数矩阵；也可以直接继续第六题。' };
      }
    }
  };

  defs['chapter-11'] = {
    title: '第 11 篇实验：格数变多，分数差怎样被放大',
    intro: '用两个候选的简化分数 [gap,0] 观察 softmax。真实高维向量的分差起伏会随 √d 增大。',
    watch: '#spotlightScaleDemo',
    params: [
      { key: 'gap', label: '原始分差', min: 1, max: 40, step: 1, value: 4, digits: 0 },
      { key: 'd', label: '向量格数 d', options: [2, 8, 128], value: 8 }
    ],
    presets: [{ label: 'd=128，分差10', set: { d: 128, gap: 10 }, abl: { noScale: false } }, { label: '拆掉缩放对照', set: { d: 128, gap: 10 }, abl: { noScale: true } }],
    ablations: [{ key: 'noScale', label: '拆掉除以 √d', help: '保留原始点积分差，高维时更容易把权重几乎全压到一处。' }],
    compute: function (s) {
      var d = Number(s.params.d), gap = s.params.gap;
      var scaled = gap / Math.sqrt(d);
      var pOn = softmax([scaled, 0]);
      var pOff = softmax([gap, 0]);
      var use = s.abl.noScale ? pOff : pOn;
      return {
        html: bars([{ label: '第一名', value: use[0], text: (use[0] * 100).toFixed(2) + '%' }, { label: '第二名', value: use[1], text: (use[1] * 100).toFixed(2) + '%', color: '#0f766e' }]) +
          table(['算法', '送入 softmax 的分', '第一名概率'], [['缩放', vec([scaled, 0], 3), (pOn[0] * 100).toFixed(2) + '%'], ['不缩放', vec([gap, 0], 0), (pOff[0] * 100).toFixed(2) + '%']]),
        obs: [{ label: 'd', value: d }, { label: '分差', value: gap }, { label: '缩放后第一名', value: (pOn[0] * 100).toFixed(2) + '%' }, { label: '不缩放第一名', value: (pOff[0] * 100).toFixed(2) + '%' }]
      };
    },
    code: function (s) {
      return 'from math import sqrt, exp\n\nd = ' + s.params.d + '\ngap = ' + s.params.gap + '\nscaled = gap / sqrt(d)\n' +
        'def p(x):\n    ex = [exp(v) for v in x]\n    return [v / sum(ex) for v in ex]\n' +
        'print("缩放：", [round(x, 6) for x in p([scaled, 0])])\nprint("不缩放：", [round(x, 6) for x in p([gap, 0])])';
    },
    goal: {
      question: '把 d 调到 128、分差设为 10。先记录缩放后的第一名概率，再拆掉除以 √d，看差距怎样变化。',
      applyLabel: '填入 d=128、分差10',
      apply: function (s) { s.params.d = 128; s.params.gap = 10; s.abl.noScale = false; },
      check: function (s, r) {
        var correct = Number(s.params.d) === 128 && s.params.gap === 10;
        return { ok: correct, text: correct ? (s.abl.noScale ? '不缩放时约为 100%。打开缩放可看到第一名约 ' + r.obs[2].value + '，差距被 √128 收窄。' : '当前缩放后第一名约 ' + r.obs[2].value + '。再勾选“拆掉除以 √d”做对照。') : '先把 d 和分差调到指定值。' };
      }
    }
  };

  defs['chapter-12'] = {
    title: '第 12 篇实验：同样的输出，背后可能是不同的关注',
    intro: '先做 A：两头注意力分开，V 相同，复刻正文。再做 B：两头都看妈妈，但第二头把 V 的两个坐标互换。两组最后能得到同一个拼接向量。别只看输出，就反推每头刚才看了谁。',
    watch: '#twoHeadsDemo',
    params: [
      {
        key: 'mode', label: '实验组', type: 'select', value: 'attention',
        options: [
          { value: 'attention', label: 'A：注意力不同，V 相同' },
          { value: 'value', label: 'B：注意力相同，V 坐标不同' }
        ]
      },
      { key: 'm1', label: '第一头：妈妈原始分', min: 0, max: 8, step: 0.1, value: 4 },
      { key: 'b1', label: '第一头：蓝色原始分', min: 0, max: 8, step: 0.1, value: 0 },
      { key: 'm2', label: '第二头：妈妈原始分', min: 0, max: 8, step: 0.1, value: 0 },
      { key: 'b2', label: '第二头：蓝色原始分', min: 0, max: 8, step: 0.1, value: 4 },
      {
        key: 'infer', label: '只看最终拼接向量，能不能确定每头关注了谁？', type: 'select', value: 'unsure',
        options: [
          { value: 'unsure', label: '先选你的判断' },
          { value: 'yes', label: '能，输出相同就说明关注相同' },
          { value: 'no', label: '不能，V 不同也可能拼出相同结果' }
        ]
      }
    ],
    presets: [
      { label: 'A：一头妈妈、一头蓝色', set: { mode: 'attention', m1: 4, b1: 0, m2: 0, b2: 4, infer: 'unsure' }, abl: { head2Off: false } },
      { label: 'B：都看妈妈，换第二头V', set: { mode: 'value', m1: 4, b1: 0, m2: 4, b2: 0, infer: 'unsure' }, abl: { head2Off: false } },
      { label: '关掉第二头', set: { mode: 'attention', m1: 4, b1: 0, m2: 0, b2: 4 }, abl: { head2Off: true } }
    ],
    ablations: [{ key: 'head2Off', label: '关掉第二头', help: '第二路输出被置零，拼接后的后两格不再携带这一路结果。' }],
    compute: function (s) {
      var scale = Math.sqrt(2);
      var p1 = softmax([s.params.m1 / scale, s.params.b1 / scale]);
      var p2 = s.abl.head2Off ? [0, 0] : softmax([s.params.m2 / scale, s.params.b2 / scale]);
      var sameV = s.params.mode !== 'value';
      var v1Mother = [1, 0], v1Blue = [0, 1];
      var v2Mother = sameV ? [1, 0] : [0, 1];
      var v2Blue = sameV ? [0, 1] : [1, 0];
      function mix(w, vm, vb) {
        return [w[0] * vm[0] + w[1] * vb[0], w[0] * vm[1] + w[1] * vb[1]];
      }
      var h1 = mix(p1, v1Mother, v1Blue);
      var h2 = s.abl.head2Off ? [0, 0] : mix(p2, v2Mother, v2Blue);
      var canonicalA = Math.abs(s.params.m1 - 4) < .01 && Math.abs(s.params.b1) < .01 &&
        Math.abs(s.params.m2) < .01 && Math.abs(s.params.b2 - 4) < .01 && sameV && !s.abl.head2Off;
      var canonicalB = Math.abs(s.params.m1 - 4) < .01 && Math.abs(s.params.b1) < .01 &&
        Math.abs(s.params.m2 - 4) < .01 && Math.abs(s.params.b2) < .01 && !sameV && !s.abl.head2Off;
      var note = '';
      if (canonicalA) {
        note = '<p class="rl-ok">这是正文的分工：第一头约 94.4% 看妈妈，第二头约 94.4% 看蓝色。两头共用同一组 V 坐标。</p>';
      }
      if (canonicalB) {
        note = '<p class="rl-warn">注意：这一组两头的注意力都约为 94.4% 给妈妈。第二头得到 [0.056,0.944]，是因为它的 V 把妈妈和蓝色放进了另一组坐标，不是因为它转头看了蓝色。</p>';
      }
      if (!sameV && !canonicalB) {
        note = '<p>当前是 B 类机制：注意力按上面的权重走，第二头 V 的两个坐标和第一头互换。</p>';
      }
      return {
        html: table(['头', '妈妈权重', '蓝色权重', '妈妈 V', '蓝色 V', '取回两格'], [
          ['第一头', (p1[0] * 100).toFixed(1) + '%', (p1[1] * 100).toFixed(1) + '%', vec(v1Mother, 0), vec(v1Blue, 0), vec(h1, 3)],
          ['第二头', s.abl.head2Off ? '关闭' : (p2[0] * 100).toFixed(1) + '%', s.abl.head2Off ? '关闭' : (p2[1] * 100).toFixed(1) + '%', s.abl.head2Off ? '—' : vec(v2Mother, 0), s.abl.head2Off ? '—' : vec(v2Blue, 0), vec(h2, 3)]
        ]) + '<p class="rl-result-line">拼接：<b>' + vec(h1.concat(h2), 3) + '</b></p>' + note,
        visit: { ch12A: canonicalA, ch12B: canonicalB },
        obs: [
          { label: '第一头妈妈权重', value: fmt(p1[0], 4) },
          { label: '第二头妈妈权重', value: s.abl.head2Off ? '0' : fmt(p2[0], 4) },
          { label: '第一头输出', value: vec(h1, 3) },
          { label: '第二头输出', value: vec(h2, 3) },
          { label: '拼接向量', value: vec(h1.concat(h2), 3) }
        ]
      };
    },
    code: function (s) {
      return 'from math import exp, sqrt\n\nmode = ' + JSON.stringify(s.params.mode) + '\nhead2_enabled = ' + (s.abl.head2Off ? 'False' : 'True') + '\n' +
        'm1, b1, m2, b2 = ' + [s.params.m1, s.params.b1, s.params.m2, s.params.b2].map(codeNum).join(', ') + '\n\n' +
        'def weights(mother_score, blue_score):\n' +
        '    ex = [exp(mother_score / sqrt(2)), exp(blue_score / sqrt(2))]\n' +
        '    return [x / sum(ex) for x in ex]\n\n' +
        'w1 = weights(m1, b1)\n' +
        'w2 = weights(m2, b2) if head2_enabled else [0.0, 0.0]\n' +
        'v1_mother, v1_blue = [1, 0], [0, 1]\n' +
        'if mode == "attention":\n' +
        '    v2_mother, v2_blue = [1, 0], [0, 1]\n' +
        'else:\n' +
        '    v2_mother, v2_blue = [0, 1], [1, 0]\n\n' +
        'def mix(w, mother, blue):\n' +
        '    return [w[0]*mother[i] + w[1]*blue[i] for i in range(2)]\n\n' +
        'h1 = mix(w1, v1_mother, v1_blue)\n' +
        'h2 = mix(w2, v2_mother, v2_blue) if head2_enabled else [0, 0]\n' +
        'print("模式：", mode)\n' +
        'print("第一头权重：", [round(x, 6) for x in w1], "输出：", [round(x, 6) for x in h1])\n' +
        'print("第二头权重：", [round(x, 6) for x in w2], "输出：", [round(x, 6) for x in h2])\n' +
        'print("拼接：", [round(x, 6) for x in h1 + h2])';
    },
    goal: {
      question: '先在 A 组看一次，再切到 B 组看一次。两组都实际运行后，最后停在 B 也可以回答：只看输出向量，能不能反推出每头实际关注了谁？',
      applyLabel: '恢复A组正文设置',
      apply: function (s) {
        s.params.mode = 'attention'; s.params.m1 = 4; s.params.b1 = 0; s.params.m2 = 0; s.params.b2 = 4; s.params.infer = 'unsure'; s.abl.head2Off = false;
      },
      check: function (s, r) {
        function nums(text) { return (String(text || '').match(/-?\d+(?:\.\d+)?/g) || []).map(Number); }
        function canonical(kind, p, out) {
          if (!p || p.head2Off || s.abl.head2Off && p === s.params) return false;
          var common = Math.abs(p.m1 - 4) < .05 && Math.abs(p.b1) < .05 && out && out.length === 4 &&
            Math.abs(out[0] - .944) < .02 && Math.abs(out[3] - .944) < .02;
          if (!common) return false;
          if (kind === 'A') return p.mode === 'attention' && Math.abs(p.m2) < .05 && Math.abs(p.b2 - 4) < .05;
          return p.mode === 'value' && Math.abs(p.m2 - 4) < .05 && Math.abs(p.b2) < .05;
        }
        function recordOut(rec) {
          var out = null;
          (rec.observations || []).forEach(function (o) { if (o.label === '拼接向量') out = nums(o.value); });
          return out;
        }
        var currentOut = null;
        if (r && r.obs) r.obs.forEach(function (o) { if (o.label === '拼接向量') currentOut = nums(o.value); });
        var sawA = !!(s.flags && s.flags.ch12A) || canonical('A', s.params, currentOut);
        var sawB = !!(s.flags && s.flags.ch12B) || canonical('B', s.params, currentOut);
        (s.records || []).forEach(function (rec) {
          var p = rec.params || {};
          p.head2Off = rec.abl && rec.abl.head2Off;
          if (canonical('A', p, recordOut(rec))) sawA = true;
          if (canonical('B', p, recordOut(rec))) sawB = true;
        });
        if (!sawA) return { ok: false, text: '还没有记录到标准 A 组：注意力模式，第一头偏向妈妈，第二头偏向蓝色，拼接约 [0.944,0.056,0.056,0.944]。' };
        if (!sawB) return { ok: false, text: 'A 组已经看过。现在切到 B 组：第二头 V 坐标互换，注意力仍偏向妈妈，确认拼接向量相近。最后停在 B 就行。' };
        if (s.params.infer !== 'no') return { ok: false, text: 'A、B 都跑过了。现在可以选择“不能反推”。' };
        return { ok: true, text: '对。输出只说明取回结果怎样拼，不唯一记录注意力和 V 投影。A、B 可以得到相近向量，内部过程却不同。' };
      }
    },
    research: {
      allowNoChange: true,
      intro: '把 A、B 两组分别操作、保存。A 是打开时的基线，可以直接写假设和结论封存。两份记录的拼接向量都应约为 [0.944, 0.056, 0.056, 0.944]，但注意力权重和 V 坐标不同。“能不能反推”是你的结论，单独填写；改结论不会替你造出另一组没运行、没封存的实验。',
      validate: function (s, r) {
        function nums(text) { return (String(text || '').match(/-?\d+(?:\.\d+)?/g) || []).map(Number); }
        function isA(p, out) {
          return p && p.mode === 'attention' && Math.abs(p.m1 - 4) < .05 && Math.abs(p.b1) < .05 &&
            Math.abs(p.m2) < .05 && Math.abs(p.b2 - 4) < .05 && !p.head2Off &&
            out && out.length === 4 && Math.abs(out[0] - .944) < .02 && Math.abs(out[3] - .944) < .02;
        }
        function isB(p, out) {
          return p && p.mode === 'value' && Math.abs(p.m1 - 4) < .05 && Math.abs(p.b1) < .05 &&
            Math.abs(p.m2 - 4) < .05 && Math.abs(p.b2) < .05 && !p.head2Off &&
            out && out.length === 4 && Math.abs(out[0] - .944) < .02 && Math.abs(out[3] - .944) < .02;
        }
        function recordOut(rec) {
          var out = null;
          (rec.observations || []).forEach(function (o) { if (o.label === '拼接向量') out = nums(o.value); });
          return out;
        }
        var currentOut = null;
        if (r && r.obs) r.obs.forEach(function (o) { if (o.label === '拼接向量') currentOut = nums(o.value); });
        var currentKind = isA(s.params, currentOut) ? 'A' : (isB(s.params, currentOut) ? 'B' : null);
        var savedA = false, savedB = false;
        (s.records || []).forEach(function (rec) {
          var p = Object.assign({}, rec.params || {}, { head2Off: rec.abl && rec.abl.head2Off });
          var out = recordOut(rec);
          if (isA(p, out)) savedA = true;
          if (isB(p, out)) savedB = true;
        });
        // 点保存时，当前这一组即将入库，因此用“已封存 + 本次当前标准组”判断 A/B 是否即将齐全。
        var willA = savedA || currentKind === 'A';
        var willB = savedB || currentKind === 'B';
        var tag = function (done) { return done ? '已封存' : '未封存'; };
        if (willA && willB) {
          return {
            ok: true, complete: true,
            text: 'A、B 两组实验都有记录了（本次保存的是' + (currentKind ? '标准 ' + currentKind + ' 组' : '补充结论或自由参数') + '）。注意：实验参数和“能不能反推”的判断分开保存——只改结论不会改变注意力、V 或拼接向量，也不会凭空多出一组实验。',
            evidence: '保存前已封存 A=' + savedA + '、B=' + savedB + '；本次当前标准组=' + (currentKind || '无') + '。A：两头分别偏向妈妈、蓝色，V 相同；B：两头都偏向妈妈，第二头 V 互换；两组拼接均约 [0.944,0.056,0.056,0.944]。'
          };
        }
        var missing = [];
        if (!willA) missing.push('A');
        if (!willB) missing.push('B');
        var where = currentKind
          ? '当前面板就是标准 ' + currentKind + ' 组，写好这组的假设和结论后点“保存这次实验记录”即可封存（基线不必先改参数）。'
          : '当前不是标准 A/B 参数；它可以作为自由探索保存，但不计入这两组标准对照。';
        return {
          ok: true, complete: false,
          text: '还差 ' + missing.join('、') + ' 组标准实验记录。' + where + ' 当前封存状态：A ' + tag(savedA) + '，B ' + tag(savedB) + '。'
        };
      }
    }
  };

  defs['chapter-13'] = {
    title: '第 13 篇实验：新增为 0 时，原信息还在吗',
    intro: '用两格简化向量对照“直接顶替”和“加回自己”。',
    watch: '#residualDemo',
    params: [
      { key: 'x1', label: '原向量第一格', min: -3, max: 3, step: 0.1, value: 1 },
      { key: 'x2', label: '原向量第二格', min: -3, max: 3, step: 0.1, value: 1 },
      { key: 'z1', label: '本轮改动第一格', min: -3, max: 3, step: 0.1, value: 0 },
      { key: 'z2', label: '本轮改动第二格', min: -3, max: 3, step: 0.1, value: 1 }
    ],
    presets: [{ label: '改动清零', set: { z1: 0, z2: 0 }, abl: { replace: false } }, { label: '拆掉残差覆盖', set: { z1: 0, z2: 0 }, abl: { replace: true } }],
    ablations: [{ key: 'replace', label: '拆掉残差，直接用新结果覆盖', help: '改动量里的 0 会被误当成“原位置应该变成 0”。' }],
    compute: function (s) {
      var x = [s.params.x1, s.params.x2], z = [s.params.z1, s.params.z2];
      var y = s.abl.replace ? z : [x[0] + z[0], x[1] + z[1]];
      return {
        html: table(['算法', '第一格', '第二格'], [['原输入 X', fmt(x[0]), fmt(x[1])], ['改动 Z', fmt(z[0]), fmt(z[1])], [s.abl.replace ? '覆盖结果' : '残差 X+Z', fmt(y[0]), fmt(y[1])]]),
        obs: [{ label: 'X', value: vec(x, 2) }, { label: 'Z', value: vec(z, 2) }, { label: s.abl.replace ? '覆盖结果' : '残差结果', value: vec(y, 2) }]
      };
    },
    code: function (s) {
      return 'x = [' + fmt(s.params.x1, 2) + ', ' + fmt(s.params.x2, 2) + ']\nz = [' + fmt(s.params.z1, 2) + ', ' + fmt(s.params.z2, 2) + ']\nreplace = ' + (s.abl.replace ? 'True' : 'False') + '\n' +
        'y = z if replace else [a + b for a, b in zip(x, z)]\nprint(y)';
    },
    goal: {
      question: '把本轮改动设为 [0,0]。残差连接会保留什么？直接覆盖又会发生什么？',
      applyLabel: '改动清零',
      apply: function (s) { s.params.z1 = 0; s.params.z2 = 0; s.abl.replace = false; },
      check: function (s, r) {
        var zero = Math.abs(s.params.z1) < .01 && Math.abs(s.params.z2) < .01;
        if (!zero) return { ok: false, text: '先把 Z 的两格都调成 0。' };
        return { ok: true, text: s.abl.replace ? '如果覆盖，原向量会被 [0,0] 抹掉。' : '残差下 Y=X+0，原来的两格都保留。可以勾选覆盖做对照。' };
      }
    }
  };

  defs['chapter-14'] = {
    title: '第 14 篇实验：拆掉 ReLU，一道题卡住两种回答',
    intro: 'a 表示妈妈买的，b 表示蓝封面。中间判断是 f=ReLU(a+b-1)；第二问继续用 a+b-f。',
    prediction: { key: 'relu_negative', question: '先猜：ReLU 收到负数时，会怎样处理？', options: [{value:'zero',label:'压成 0'},{value:'bigger',label:'变得更大'},{value:'unchanged',label:'原样保留'}], after: '把 a、b 都调到很小，看中间判断 f。' },
    watch: '#truthTableDemo',
    params: [
      { key: 'a', label: 'a：妈妈买的（0/1）', options: [0, 1], value: 1 },
      { key: 'b', label: 'b：蓝封面（0/1）', options: [0, 1], value: 1 }
    ],
    presets: [{ label: '00：有 ReLU', set: { a: 0, b: 0 }, abl: { noReLU: false } }, { label: '00：拆掉 ReLU', set: { a: 0, b: 0 }, abl: { noReLU: true } }],
    ablations: [{ key: 'noReLU', label: '拆掉 ReLU', help: '负数不再归零；多层线性乘加叠起来仍只是一条直线。' }],
    compute: function (s) {
      var rows = [[0, 0], [0, 1], [1, 0], [1, 1]].map(function (ab) {
        var raw = ab[0] + ab[1] - 1;
        var f = s.abl.noReLU ? raw : Math.max(0, raw);
        var answer = ab[0] + ab[1] - f;
        return [ab[0], ab[1], raw, fmt(f, 0), fmt(answer, 0), ab[0] === s.params.a && ab[1] === s.params.b ? '当前' : ''];
      });
      var currentRaw = s.params.a + s.params.b - 1;
      var currentF = s.abl.noReLU ? currentRaw : Math.max(0, currentRaw);
      var currentAnswer = s.params.a + s.params.b - currentF;
      return {
        html: table(['a', 'b', 'a+b-1', '中间 f', '第二问 a+b-f', ''], rows),
        obs: [
          { label: '当前 a,b', value: s.params.a + ',' + s.params.b },
          { label: '中间 f', value: fmt(currentF, 0) },
          { label: '第二问', value: fmt(currentAnswer, 0) }
        ]
      };
    },
    code: function (s) {
      return 'def relu(x):\n    return max(0, x)\n\n' +
        'use_relu = ' + (s.abl.noReLU ? 'False' : 'True') + '\n' +
        'a, b = ' + s.params.a + ', ' + s.params.b + '\n' +
        'raw = a + b - 1\nf = relu(raw) if use_relu else raw\nanswer_or = a + b - f\n' +
        'for x, y in [(0, 0), (0, 1), (1, 0), (1, 1)]:\n' +
        '    r = x + y - 1\n    ff = relu(r) if use_relu else r\n' +
        '    print(x, y, r, ff, x + y - ff)\n' +
        'print("当前：", a, b, f, answer_or)';
    },
    goal: {
      question: '选到 a=0、b=0。先看 ReLU 怎样处理 -1；再拆掉 ReLU，按 f=-1 计算 a+b-f，结果应该是多少？',
      applyLabel: '切到 00 并拆掉 ReLU',
      apply: function (s) { s.params.a = 0; s.params.b = 0; s.abl.noReLU = true; },
      check: function (s, r) {
        var ok = s.params.a === 0 && s.params.b === 0 && s.abl.noReLU && r.obs[2].value === '1';
        return { ok: ok, text: ok ? '对：f=-1，所以 a+b-f=0-(-1)=1。没有 ReLU 后，原本该被压住的负数参与了组合。' : '把 a、b 都设为 0，并勾选“拆掉 ReLU”。' };
      }
    }
  };

  defs['chapter-15'] = {
    title: '第 15 篇实验：一排完全相同的数会发生什么',
    intro: '层归一化先减平均数，再除以标准差；实际分母还会加一个很小的 ε。',
    watch: '#varianceLab',
    params: [
      { key: 'x1', label: '第一格', min: -100, max: 100, step: 0.5, value: 1 },
      { key: 'x2', label: '第二格', min: -100, max: 100, step: 0.5, value: 2 },
      { key: 'x3', label: '第三格', min: -100, max: 100, step: 0.5, value: 3 },
      { key: 'x4', label: '第四格', min: -100, max: 100, step: 0.5, value: 4 },
      { key: 'gamma', label: 'γ 乘（四列演示共用一个值；真实模型每列独立）', min: 0, max: 2, step: 0.1, value: 1 },
      { key: 'beta', label: 'β 加（四列演示共用一个值；真实模型每列独立）', min: -2, max: 2, step: 0.1, value: 0 }
    ],
    presets: [
      { label: '全 0', set: { x1: 0, x2: 0, x3: 0, x4: 0, gamma: 1, beta: 0 }, abl: { noNorm: false } },
      { label: '全 1', set: { x1: 1, x2: 1, x3: 1, x4: 1, gamma: 1, beta: 0 }, abl: { noNorm: false } },
      { label: '全 2', set: { x1: 2, x2: 2, x3: 2, x4: 2, gamma: 1, beta: 0 }, abl: { noNorm: false } },
      { label: '全 100', set: { x1: 100, x2: 100, x3: 100, x4: 100, gamma: 1, beta: 0 }, abl: { noNorm: false } },
      { label: '1,1,1,0', set: { x1: 1, x2: 1, x3: 1, x4: 0, gamma: 1, beta: 0 }, abl: { noNorm: false } },
      { label: '1,2,3,4', set: { x1: 1, x2: 2, x3: 3, x4: 4, gamma: 1, beta: 0 }, abl: { noNorm: false } }
    ],
    ablations: [{ key: 'noNorm', label: '拆掉均值和标准差整理', help: '整体放大、平移会继续带到 Q/K 点积里。' }],
    compute: function (s) {
      var x = [s.params.x1, s.params.x2, s.params.x3, s.params.x4];
      var mu = x.reduce(function (a, b) { return a + b; }, 0) / x.length;
      var variance = x.reduce(function (a, v) { return a + (v - mu) * (v - mu); }, 0) / x.length;
      var rawStd = Math.sqrt(variance);
      var std = Math.sqrt(variance + 1e-5);
      var gamma = s.params.gamma == null ? 1 : s.params.gamma;
      var beta = s.params.beta == null ? 0 : s.params.beta;
      var normed = x.map(function (v) { return (v - mu) / std; });
      var finalY = s.abl.noNorm ? x : normed.map(function (v) { return gamma * v + beta; });
      var allEqual = x.every(function (v) { return v === x[0]; });
      var constantNote = (allEqual && !s.abl.noNorm)
        ? '<p class="rl-note">这一行四格相同。无论 c 取 0、1、2 还是 100，减均值后都是 0，γ·0 还是 0，最终都等于 β=' + fmt(beta, 2) + '；所以“全 0”和“全 1”在同一组 γ、β 下的最终结果差值是 0。γ、β 能调幅度和高低，却不能把一个常数行的共同均值单独还原回来。</p>'
        : '';
      return {
        html: '<p class="rl-result-line">① 相加后的输入行 <b>x</b>（原行沿捷径到加号，与本轮增量相加的结果）：<b>' + vec(x, 3) + '</b></p>' +
          (s.abl.noNorm
            ? '<p class="rl-result-line">已拆掉②标准化和③乘加整理，这一行直接往后传。</p>'
            : '<p>② 标准化用的统计量：均值 ' + fmt(mu, 4) + '，方差 ' + fmt(variance, 6) + '（先在方差上加 ε=' + '1e-5' + '），再开根得到分母 ' + fmt(std, 6) + '（未加 ε 的标准差为 ' + fmt(rawStd, 4) + '）。</p>' +
              '<p class="rl-result-line">② 减均值、除分母后的标准化行：<b>' + vec(normed, 3) + '</b></p>' +
              '<p class="rl-result-line">③ 再乘 γ=' + fmt(gamma, 2) + '、加 β=' + fmt(beta, 2) + '：<b>' + vec(finalY, 3) + '</b></p>') +
          constantNote,
        obs: [
          { label: '均值', value: fmt(mu, 4) },
          { label: '方差', value: fmt(variance, 6) },
          { label: '原始标准差', value: fmt(rawStd, 4) },
          { label: '含 ε 的分母', value: fmt(std, 6) },
          { label: s.abl.noNorm ? '原始行' : '归一化行', value: vec(s.abl.noNorm ? x : normed, 3) },
          { label: s.abl.noNorm ? '未做 γβ' : 'γβ 之后', value: vec(finalY, 3) }
        ]
      };
    },
    code: function (s) {
      var gamma = s.params.gamma == null ? 1 : s.params.gamma;
      var beta = s.params.beta == null ? 0 : s.params.beta;
      return 'x = [' + [s.params.x1, s.params.x2, s.params.x3, s.params.x4].map(function (x) { return fmt(x, 2); }).join(', ') + ']\n' +
        'gamma, beta = ' + fmt(gamma, 2) + ', ' + fmt(beta, 2) + '\n' +
        'use_norm = ' + (s.abl.noNorm ? 'False' : 'True') + '\nmean = sum(x) / len(x)\n' +
        'variance = sum((v - mean) ** 2 for v in x) / len(x)\nraw_std = variance ** 0.5\nstd = (variance + 1e-5) ** 0.5\n' +
        'normed = x if not use_norm else [(v - mean) / std for v in x]\n' +
        'y = normed if not use_norm else [gamma * v + beta for v in normed]\n' +
        'print("均值、方差、原始标准差、含epsilon分母：", mean, variance, raw_std, std)\nprint("归一化：", normed)\nprint("gamma/beta 之后：", y)';
    },
    goal: {
      question: '把四格都设成同一个数（先试全 1，再切全 2、全 100）并保持归一化。方差是多少？归一化行为什么是全 0？拖动 γ、β 后，最终行由哪个数决定？',
      applyLabel: '全部填 1',
      apply: function (s) { Object.assign(s.params, { x1: 1, x2: 1, x3: 1, x4: 1, gamma: 1, beta: 0 }); s.abl.noNorm = false; },
      check: function (s, r) {
        var allEqual = s.params.x1 === s.params.x2 && s.params.x2 === s.params.x3 && s.params.x3 === s.params.x4;
        var ok = allEqual && !s.abl.noNorm && r.obs[1].value === '0';
        return { ok: ok, text: ok ? '对。方差为 0；ε 让分母不是严格的 0，但分子都是 0，归一化行是全 0；γ·0 仍是 0，最终只剩共同的 β。所以全 1、全 2、全 100 在这一步会落到同一行。把最后一格改成 0，行内有了起伏，就不会塌平。' : '先把四格设成相同的数，并恢复归一化（不要勾选拆掉整理）。' };
      }
    }
  };

  defs['chapter-16'] = {
    title: '第 16 篇实验：改未来词的分数，前面能不能偷看',
    intro: '看第二行“书”预测“借给”时，未来位置的分数会不会影响当前权重。两个允许位置〈起〉、书的演示分数固定为 0、2；滑杆只改未来词“借给”的分数。',
    prediction: { key: 'future_zero_vs_mask', question: '先猜：把未来位置的分数填成 0，而不是 -∞，当前词还会给未来分配权重吗？', options: [{value:'yes',label:'会，0 经过 softmax 仍为正'},{value:'no',label:'不会，权重是 0'},{value:'unsure',label:'还不确定'}], after: '分别试“-∞遮住”和“错误地填 0”。0 不是没有权重，只是一个普通分数。' },
    watch: '#maskDemo',
    params: [
      { key: 'future', label: '未来词“借给”的分数', min: -4, max: 100, step: 1, value: 4, digits: 0 },
      {
        key: 'maskMode', label: '未来位置怎么处理？三选一', type: 'select', value: 'correct',
        options: [
          { value: 'correct', label: '正确掩码：softmax 前填 -∞' },
          { value: 'zero', label: '错误掩码：把未来分数填成 0' },
          { value: 'off', label: '完全拆掉掩码：保留真实未来分' }
        ]
      }
    ],
    presets: [
      { label: '未来=4，正确掩码', set: { future: 4, maskMode: 'correct' }, abl: { maskOff: false, zeroAsMask: false } },
      { label: '未来=100，正确掩码', set: { future: 100, maskMode: 'correct' }, abl: { maskOff: false, zeroAsMask: false } },
      { label: '未来=100，错误填0', set: { future: 100, maskMode: 'zero' }, abl: { maskOff: false, zeroAsMask: false } },
      { label: '未来=100，拆掉掩码', set: { future: 100, maskMode: 'off' }, abl: { maskOff: false, zeroAsMask: false } }
    ],
    ablations: [],
    compute: function (s) {
      var mode = s.params.maskMode || (s.abl.maskOff ? 'off' : (s.abl.zeroAsMask ? 'zero' : 'correct'));
      var legal = [0, 2];
      var futureRaw = mode === 'off' ? s.params.future : (mode === 'zero' ? 0 : -Infinity);
      var scores = [legal[0], legal[1], futureRaw];
      var p = softmax(scores);
      var maskLabel = mode === 'off' ? '完全允许（不遮）' : (mode === 'zero' ? '错误填 0（e⁰=1，仍参与）' : '正确遮住为 -∞');
      var scoreText = function (x) { return x === -Infinity ? '-∞' : String(x); };
      return {
        html: '<p class="rl-note">原始分：〈起〉=' + scoreText(scores[0]) + '，书=' + scoreText(scores[1]) + '，借给=' + scoreText(scores[2]) + '</p>' +
          table(['位置', '是否允许“书”看', '原始分', '权重'], [
            ['〈起〉', '允许', scoreText(scores[0]), (p[0] * 100).toFixed(1) + '%'],
            ['书', '允许', scoreText(scores[1]), (p[1] * 100).toFixed(1) + '%'],
            ['借给（未来答案）', maskLabel, scoreText(scores[2]), (p[2] * 100).toFixed(1) + '%']
          ]),
        obs: [
          { label: '未来分数', value: s.params.future },
          { label: '〈起〉权重', value: (p[0] * 100).toFixed(2) + '%' },
          { label: '书权重', value: (p[1] * 100).toFixed(2) + '%' },
          { label: '未来答案权重', value: (p[2] * 100).toFixed(2) + '%' }
        ]
      };
    },
    code: function (s) {
      var mode = s.params.maskMode || (s.abl.maskOff ? 'off' : (s.abl.zeroAsMask ? 'zero' : 'correct'));
      return 'from math import exp, isfinite\n\nfuture_score = ' + codeNum(s.params.future) + '\nmask_mode = ' + JSON.stringify(mode) + '\nscores = [0, 2, future_score]  # 〈起〉、书两个合法位置的演示分\n' +
        'if mask_mode == "correct":\n    scores[2] = float("-inf")\nelif mask_mode == "zero":\n    scores[2] = 0\n' +
        'ex = [0.0 if not isfinite(x) and x < 0 else exp(x) for x in scores]\n' +
        'total = sum(ex)\nweights = [x / total for x in ex]\n' +
        'print("原始分：", scores)\nprint("三个位置的注意力比例：", [round(x, 6) for x in weights])';
    },
    goal: {
      question: '先用正确掩码，把未来分数连续调到 8、100。前两个位置的权重变不变？再分别试“错误填 0”和“完全拆掉”。',
      applyLabel: '未来=100，正确掩码',
      apply: function (s) { s.params.future = 100; s.params.maskMode = 'correct'; s.abl.maskOff = false; s.abl.zeroAsMask = false; },
      check: function (s, r) {
        var mode = s.params.maskMode || 'correct';
        if (mode === 'off') {
          var fw = parseFloat(r.obs[3].value);
          if (s.params.future >= 8 || fw >= 50) return { ok: true, text: '完全拆掉掩码、未来分又足够高时，未来答案权重约为 ' + r.obs[3].value + '，几乎拿走全部份额。练习时这样偷看后文，真到自己写的时候，可没有答案摆在那儿。' };
          return { ok: false, text: '现在掩码确实拆了，但未来分只有 ' + s.params.future + '，权重约 ' + r.obs[3].value + '，几乎拿不到。这是“分数低”，不是“被挡住”：把未来分调高到 100（至少 8 以上），才能看出不掩码时它会怎样抢走权重。' };
        }
        if (mode === 'zero') return { ok: false, text: '现在是错误掩码：未来分被填成 0，但 e⁰=1，所以它仍参与归一化，当前约占 ' + r.obs[3].value + '。在合法分是 0、2 这组演示数下，它等于 1/(e²+2)≈10.65%，不是三分之一；只有另外两个分也恰好都是 0 时，三个 e⁰ 相等，才是三分之一。正确做法是 softmax 前填 -∞。' };
        var unchanged = Math.abs(parseFloat(r.obs[1].value) - 11.92) < .05 && Math.abs(parseFloat(r.obs[2].value) - 88.08) < .05 && r.obs[3].value === '0.00%';
        return { ok: unchanged && s.params.future >= 8, text: unchanged ? '正确掩码下，未来格在 softmax 前是 -∞。无论未来分数是 4、8 还是 100，它的指数都是 0；两个合法位置固定为 0、2，权重保持约 11.92% 和 88.08%，不随未来分变化。' : '继续提高未来分数；只要正确掩码开着，前两格不应变化。' };
      }
    },
    research: {
      intro: '把未来分数从 4 改到 8、100，分别保存记录。你也可以关掉掩码，比较同一分数下的差异。'
    }
  };

  defs['chapter-17'] = {
    title: '第 17 篇实验：交换人物、关闭位置、断开回查',
    intro: '沿用三词二维简化例。Q 固定为 [1,0]，位置加在第二格；交叉注意力决定回答侧是否真的回查原句。',
    prediction: { key: 'cross_off_cd', question: '先猜：断开回答端对原句的交叉注意力后，C、D 两个回答位置的向量还会随原句人物交换而变吗？', options: [{value:'no',label:'不会，C/D 会相同'},{value:'yes',label:'仍会随原句变'},{value:'unsure',label:'还不确定'}], after: '断开交叉注意力后，对照回答侧 C/D 的实际向量。' },
    watch: '#headWalk',
    params: [{ key: 'p', label: '位置提示', min: 0, max: 1, step: 0.05, value: 1 }],
    presets: [
      { label: '关掉位置', set: { p: 0 }, abl: { positionOff: true, noCross: false } },
      { label: '断开交叉注意力', set: { p: 1 }, abl: { positionOff: false, noCross: true } },
      { label: '两个都恢复', set: { p: 1 }, abl: { positionOff: false, noCross: false } }
    ],
    ablations: [
      { key: 'positionOff', label: '关掉位置', help: '位置提示清零。' },
      { key: 'noCross', label: '拆掉交叉注意力', help: '回答侧不接收原句变化；下面的原句侧数字仍可作为诊断对照，但不会传进回答。' }
    ],
    compute: function (s) {
      var p = s.abl.positionOff ? 0 : s.params.p;
      function run(first) {
        var V = first === '小明' ? [[1, 0], [0, 1], [-1, -1]] : [[-1, -1], [0, 1], [1, 0]];
        V[2][1] += p;
        var w = softmax(V.map(function (v) { return v[0] / Math.sqrt(2); }));
        var out = [0, 0];
        w.forEach(function (wi, i) { out[0] += wi * V[i][0]; out[1] += wi * V[i][1]; });
        return { w: w, out: out };
      }
      var A = run('小明'), B = run('妹妹');
      var answerPrefix = [0.1, 0.1];
      function answerVector(source) {
        if (s.abl.noCross) return answerPrefix.slice();
        return [answerPrefix[0] + 0.5 * source.out[0], answerPrefix[1] + 0.5 * source.out[1]];
      }
      var answerA = answerVector(A), answerB = answerVector(B);
      var warning = s.abl.noCross ? '<p class="rl-warn">交叉注意力已断开。下面 C、D 是固定回答前缀算出的回答侧向量；两种输入句子不再影响回答。</p>' : '';
      return {
        answerA: answerA,
        answerB: answerB,
        html: warning + table(['原句', '最高权重', '取回向量第二格'], [
          ['小明借给妹妹', '小明 ' + (A.w[0] * 100).toFixed(1) + '%', fmt(A.out[1], 4)],
          ['妹妹借给小明', '小明 ' + (B.w[2] * 100).toFixed(1) + '%', fmt(B.out[1], 4)]
        ]) +
        table(['固定回答前缀下的条件', '回答侧向量'], [
          ['A：输入原句，交叉注意力' + (s.abl.noCross ? '断开' : '接通'), vec(answerA, 4)],
          ['B：交换人物，交叉注意力' + (s.abl.noCross ? '断开' : '接通'), vec(answerB, 4)],
          ['C：输入原句，但断开交叉注意力', vec(answerPrefix, 4)],
          ['D：交换人物，但断开交叉注意力', vec(answerPrefix, 4)]
        ]) +
        '<p>注意力最高的词是小明，不代表最终一定生成“小明”；注意力负责取信息，输出层还要给候选词打分。</p>',
        obs: [
          { label: '位置强度', value: fmt(p, 2) },
          { label: '原句第二格', value: fmt(A.out[1], 4) },
          { label: '交换句第二格', value: fmt(B.out[1], 4) },
          { label: '交叉注意力', value: s.abl.noCross ? '断开' : '接通' },
          { label: '回答侧 A', value: vec(answerA, 4) },
          { label: '回答侧 B', value: vec(answerB, 4) },
          { label: '断开后 C', value: vec(answerPrefix, 4) },
          { label: '断开后 D', value: vec(answerPrefix, 4) }
        ]
      };
    },
    code: function (s) {
      return 'from math import exp, sqrt\n\nposition = ' + (s.abl.positionOff ? 0 : fmt(s.params.p, 2)) + '\ncross_attention_enabled = ' + (s.abl.noCross ? 'False' : 'True') + '\n' +
        'def run(first):\n' +
        '    V = [[1, 0], [0, 1], [-1, -1]] if first == "小明" else [[-1, -1], [0, 1], [1, 0]]\n' +
        '    V[2][1] += position\n' +
        '    ex = [exp(v[0] / sqrt(2)) for v in V]\n' +
        '    w = [x / sum(ex) for x in ex]\n' +
        '    out = [sum(w[i] * V[i][j] for i in range(3)) for j in range(2)]\n' +
        '    return w, out\n' +
        'answer_prefix = [0.1, 0.1]\n' +
        'answers = {}\n' +
        'for name, first in [("A", "小明"), ("B", "妹妹")]:\n' +
        '    w, out = run(first)\n' +
        '    answers[name] = answer_prefix if not cross_attention_enabled else [answer_prefix[j] + 0.5 * out[j] for j in range(2)]\n' +
        '    print(name, "注意力", [round(x, 4) for x in w], "原句向量", [round(x, 4) for x in out], "回答向量", [round(x, 4) for x in answers[name]])\n' +
        'print("交叉注意力：", cross_attention_enabled)\n' +
        'print("C/D（断开时的两种输入）：", answer_prefix, answer_prefix)';
    },
    goal: {
      question: '先关位置，确认两种词序的第二格相同；再断开交叉注意力，理解回答侧为什么收不到原句交换。两个零件补的是不是同一个漏洞？',
      applyLabel: '关掉位置做对照',
      apply: function (s) { s.abl.positionOff = true; s.abl.noCross = false; s.params.p = 0; },
      check: function (s, r) {
        var sameAnswer = r.answerA && r.answerB &&
          Math.abs(r.answerA[0] - r.answerB[0]) < 1e-9 &&
          Math.abs(r.answerA[1] - r.answerB[1]) < 1e-9;
        if (!sameAnswer) {
          return { ok: false, text: '两种词序的回答向量还不同。可以关掉位置，让这组简化算例的原句表示对齐；也可以断开交叉注意力，直接切断传递路径。' };
        }
        if (s.abl.noCross) {
          return { ok: true, text: '路径一：C 和 D 都是 ' + vec(r.answerA, 4) + '。交叉注意力断开后，固定回答前缀收不到原句交换的信息。' };
        }
        if (s.abl.positionOff || Math.abs(s.params.p) < 1e-9) {
          return { ok: true, text: '路径二：位置提示为 0 时，交换前后送到交叉注意力的第二格都约为 ' + r.obs[1].value + '，所以回答向量也相同。它和“断开交叉注意力”得到同一个数学结果，但原因不同：一个是输入表示对齐，一个是传递路径被切断。' };
        }
        return { ok: false, text: '回答向量现在恰好相同，但位置仍开着、交叉注意力也通着。先确认是哪一步让它相同，别把数值巧合当成机制结论。' };
      }
    },
    research: {
      intro: '建议连续做两组对照：先关位置比较两种词序，再断开交叉注意力。保存时写清哪条信息变了、哪条传递路径被切断。',
      validate: function (s, r) {
        if (!s.abl.positionOff && !s.abl.noCross && Math.abs(s.params.p - 1) < 1e-9) {
          return { ok: false, text: '先改位置、关掉位置，或断开交叉注意力，让实验和基线有区别。' };
        }
        return {
          ok: true,
          evidence: '位置强度=' + r.obs[0].value + '；原句第二格=' + r.obs[1].value +
            '，交换句第二格=' + r.obs[2].value + '；交叉注意力=' + r.obs[3].value + '。'
        };
      }
    }
  };

  defs['chapter-18'] = {
    title: '第 18 篇实验：改输出系数，测一道没练过的新题',
    intro: '这里先做正文单步分数的精调。完整两层模型、28 个候选、强制选词和 Python 导出，在下面的“完整生成实验台”里。',
    watch: '#scoreColumnDemo',
    params: [
      { key: 'x3', label: '“了”的第四个数（正文反推约 -1.521）', min: -3, max: 3, step: 0.001, value: -1.521, digits: 3 },
      { key: 'w4', label: '妹妹列第四个系数', min: -0.6, max: 0.1, step: 0.001, value: -0.048, digits: 3 }
    ],
    presets: [{ label: '课文原值', set: { x3: -1.521, w4: -0.048 }, abl: { fit: false } }, { label: '手改成 -0.4', set: { x3: -1.521, w4: -0.4 }, abl: { fit: false } }],
    ablations: [{ key: 'fit', label: '换成四题最小二乘校准表', help: '这不是完整训练；只校准妹妹、小明、句号三列及偏置，部分系数绝对值接近 480。' }],
    compute: function (s) {
      if (typeof document !== 'undefined') {
        document.dispatchEvent(new CustomEvent('ch18:fit-state', { detail: { fit: !!s.abl.fit } }));
      }
      var other = 0.374;
      var contribution = s.params.x3 * s.params.w4;
      var score = other + contribution;
      var scoreHtml = s.abl.fit
        ? '<p class="rl-warn">当前已勾选四题校准。下面的单系数近似公式只适用于未校准的原始输出表，不能再当作校准后的妹妹分数；真实分数请在下方“完整生成实验台”切到“校准表”查看。</p>'
        : '<p class="rl-result-line">妹妹的近似分数：<b>' + fmt(score, 3) + '</b>（正文随机表约 0.447；手改 -0.4 后约 0.98）。</p>';
      return {
        html: scoreHtml +
          '<p>这只是“妹妹”一列的单步拆解。真正生成时，每接一个词都会改变回答序列，并重新计算下一轮。</p>' +
          (s.abl.fit ? '<p class="rl-warn">四题校准后：A 原句→妹妹。，B 交换→小明。；删掉“蓝色”的 C 句没有参加校准，可能输出“小明小明小明妹妹”。删词同时改变长度和位置，不能单独证明模型理解“颜色与收书人无关”。</p>' : ''),
        obs: [
          { label: '第四格 x', value: fmt(s.params.x3, 3) },
          { label: '系数 w', value: s.abl.fit ? '已由三列最小二乘替代' : fmt(s.params.w4, 3) },
          { label: '单步近似分', value: s.abl.fit ? '见完整生成实验台' : fmt(score, 3) },
          { label: '参数模式', value: s.abl.fit ? '四题校准' : '单系数' }
        ]
      };
    },
    code: function (s) {
      if (s.abl.fit) {
        return '# 四题校准会同时替换妹妹、小明、句号三列和偏置。\n' +
          '# 单格线性公式不能代表校准后的完整 logits。\n' +
          '# 请使用下方“完整生成实验台”的下载按钮，导出含 NumPy 模型的脚本。\n' +
          'mode = "fit"\nprint("当前为四题校准模式；完整计算请运行页面导出的 transformer_18.py。")';
      }
      return 'x_last = [' + fmt(s.params.x3, 3) + ']  # 第四格\n' +
        'w_sister_4 = ' + fmt(s.params.w4, 3) + '\nother_contributions = 0.374\n' +
        'score_sister = other_contributions + x_last[0] * w_sister_4\n' +
        'print("妹妹的单步近似分数：", round(score_sister, 6))\n' +
        'print("完整 28 项分数、softmax、自回归和 Python 导出见页面下方实验台。")';
    },
    goal: {
      question: '先把系数改成 -0.4，看妹妹的单步分数怎样变；再切到四题校准，思考为什么删掉“蓝色”后仍可能失败。',
      applyLabel: '手改 -0.4',
      apply: function (s) { s.params.w4 = -0.4; s.abl.fit = false; },
      check: function (s, r) {
        var ok = Math.abs(s.params.w4 + .4) < .01 || s.abl.fit;
        return { ok: ok, text: s.abl.fit ? '四题校准能同时过 A/B，但 C 是没练过的输入，而且删词改变了长度和位置；小样本拟合不等于掌握稳定的语义规律。' : '当前近似分约 ' + (r.obs ? r.obs[2].value : '—') + '。继续调整或切换校准模式。' };
      }
    },
    research: {
      intro: '下面三格由完整生成实验台自动写入，不能手填。先选句子、温度和参数，再接词或强制选词；系统会保存真实轨迹、最后分数和停止原因。',
      requireExternal: true,
      externalMissing: '先在下方完整生成实验台里改一次参数、温度或选词。空着手填一段结论，不算真实实验。',
      fields: [
        {
          key: 'case', label: '测试句（由实验台同步）', type: 'select', value: 'A', readonly: true,
          options: [
            { value: 'A', label: 'A 原句' },
            { value: 'B', label: 'B 交换小明和妹妹' },
            { value: 'C', label: 'C 删掉“蓝色”' }
          ]
        },
        { key: 'temperatureText', label: '温度记录（自动同步）', type: 'text', value: '', readonly: true },
        { key: 'selection', label: '逐步选择方式（自动同步）', type: 'text', value: '', readonly: true },
        { key: 'forced', label: '强制选择的词（没有则为空）', type: 'text', value: '', readonly: true },
        { key: 'generated', label: '实际接出的词序列（自动同步）', type: 'text', value: '', readonly: true }
      ],
      validate: function (s) {
        var generated = (s.custom.generated || '').trim();
        var data = s.external && s.external.data ? s.external.data : {};
        var trajectory = Array.isArray(data.chosen) ? data.chosen.join(' ') : '';
        if (!s.external || !generated || generated !== trajectory) {
          return { ok: false, text: '记录和实验台当前轨迹对不上。回到下方实验台实际接词，等三格自动更新后再封存。' };
        }
        var traceSteps = data.trace && Array.isArray(data.trace.steps) ? data.trace.steps : [];
        var stepEvidence = traceSteps.map(function (x, i) {
          return '第' + (i + 1) + '步=' + x.chosen + '(' + (x.selection === 'forced' ? '强制' : '最高分') +
            ',T=' + (Number(x.temperature) || 1).toFixed(2) + ')';
        }).join('；');
        var forcedWords = traceSteps.filter(function (x) { return x.selection === 'forced'; }).map(function (x) { return x.chosen; });
        var temperatures = traceSteps.map(function (x) { return Number(x.temperature); }).filter(Number.isFinite);
        var temperatureEvidence = temperatures.length ? temperatures.map(function (x) { return x.toFixed(2); }).join('→') : data.temperature;
        return {
          ok: true,
          evidence: '测试句=' + data.case +
            '；模式=' + data.mode + '；逐步温度=' + temperatureEvidence +
            '；' + (stepEvidence || '尚未接词') +
            '；强制选择=' + (forcedWords.length ? forcedWords.join(' ') : '无') +
            '；生成结果=' + generated +
            '；停止状态=' + data.stopReason +
            '；“妹妹”最后得分=' + (typeof data.sisterScore === 'number' ? data.sisterScore.toFixed(4) : '—') + '。'
        };
      }
    }
  };

  window.ResearchLabDefs = defs;
})();
