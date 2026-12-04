/* 第 10—18 篇实验配置。 */
(function () {
  'use strict';
  var R = window.ResearchLab;
  var fmt = R.fmt, table = R.table, bars = R.bars, softmax = R.softmax, dot = R.dot;
  var defs = window.ResearchLabDefs;

  function vec(xs, d) { return '[' + xs.map(function (x) { return fmt(x, d === undefined ? 3 : d); }).join(', ') + ']'; }

  defs['chapter-10'] = {
    title: '第 10 篇实验：给 W_K 加第六道题',
    intro: '四个系数只在 -1、0、1 之间试，共 81 个矩阵。先过正文五题，再输入你自己的第六题，看唯一答案是否还成立。',
    prediction: { key: 'strict_conflict', question: '如果两道题用同一组 Q、A、B，却要求相反的严格顺序，扩大 W 范围或增加矩阵维度能解决吗？', options: [{value:'impossible',label:'不能，题目本身矛盾'},{value:'range',label:'能，只是范围不够'},{value:'unsure',label:'还不确定'}], after: '在自定义第六题里试一个严格相反的要求。线性打分公式不能同时满足 A>B 和 B>A。' },
    watch: '#candidateFilterDemo',
    params: [
      { key: 'w00', label: 'W₀₀（第一行第一列）', min: -1, max: 1, step: 1, value: 1, digits: 0 },
      { key: 'w01', label: 'W₀₁（第一行第二列）', min: -1, max: 1, step: 1, value: 0, digits: 0 },
      { key: 'w10', label: 'W₁₀（第二行第一列）', min: -1, max: 1, step: 1, value: 0, digits: 0 },
      { key: 'w11', label: 'W₁₁（第二行第二列）', min: -1, max: 1, step: 1, value: 1, digits: 0 }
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
          evidence: '原五题候选数 ' + r.custom.count5 + '；加入第六题后候选数 ' + r.custom.count6 +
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

      var candidates = [];
      for (var w00 = -1; w00 <= 1; w00++) for (var w01 = -1; w01 <= 1; w01++)
        for (var w10 = -1; w10 <= 1; w10++) for (var w11 = -1; w11 <= 1; w11++) {
          var m = [w00, w01, w10, w11];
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
      var count6 = 0;
      candidates.forEach(function (m) {
        if (sixthOK(qk(q, A, m), qk(q, B, m))) count6++;
      });
      var conflicts = [];
      if (count6 === 0 && !directConflict) {
        questions.forEach(function (item, i) {
          var restCount = 0;
          candidates.forEach(function (m) {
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
        sixthMessage = '<p class="rl-warn">没有候选能同时满足六题。';
        if (conflicts.length) sixthMessage += '可以检查：' + conflicts.join('；') + '。若放宽某一题才有解，说明是约束冲突；若所有题本身不矛盾，再考虑系数范围、矩阵维度或模型能力。';
        sixthMessage += '</p>';
      } else if (count6 === 1) {
        sixthMessage = '<p class="rl-ok">加入第六题后仍只剩一个矩阵。</p>';
      } else {
        sixthMessage = '<p class="rl-ok">第六题没有把候选筛到唯一；还需要更多关系。</p>';
      }
      var customHtml = '<div class="rl-custom-result"><p>第六题当前矩阵得分：A=<b>' + fmt(scoreA, 3) + '</b>，B=<b>' + fmt(scoreB, 3) + '</b>；你希望<b>' + prefText + '</b>。</p>' +
        '<p>81 个矩阵中，原五题全过的有 <b>' + candidates.length + '</b> 个；同时满足第六题的有 <b>' + count6 + '</b> 个。</p>' +
        sixthMessage + '</div>';

      return {
        html: '<p class="rl-result-line">当前矩阵通过 <b>' + pass + '/5</b> 道。</p>' +
          table(['题目', '希望高的分', '对照分', '结果'], checks.map(function (x) { return [x[0], fmt(x[1]), fmt(x[2]), x[3] ? '过' : '不过']; })) +
          customHtml,
        effective: { w: w, noMatrix: !!s.abl.noMatrix },
        custom: { scoreA: scoreA, scoreB: scoreB, count5: candidates.length, count6: count6, conflicts: conflicts, directConflict: directConflict },
        obs: [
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
        'valid = []\n' +
        'for w in product([-1, 0, 1], repeat=4):\n' +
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
        'print("原五题候选：", len(valid), "加入第六题后：", len(left))';
    },
    goal: {
      question: '先找到五道全过的矩阵。然后在下面的研究区加入第六道题：换一句新关系，输入 Q、A、B 和你希望的顺序。',
      hint: '正文唯一候选是 [a,b]→[a,b-a]，即 W=[[1,-1],[0,1]]。',
      applyLabel: '填入五题全过矩阵',
      apply: function (s) { s.abl.noMatrix = false; Object.assign(s.params, { w00: 1, w01: -1, w10: 0, w11: 1 }); },
      check: function (s) {
        var ok = !s.abl.noMatrix && s.params.w00 === 1 && s.params.w01 === -1 && s.params.w10 === 0 && s.params.w11 === 1;
        return { ok: ok, text: ok ? '这组在当前 81 个离散候选里五题全过。继续到 L5，把你自己的第六题加进去。' : '可以先用“五题全过”按钮填入，再逐行看分数。' };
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
    title: '第 12 篇实验：关掉一个头，丢失哪条线索',
    intro: '两头分别处理妈妈和蓝色。第一头的 V 把线索放进前两格；第二头用另一组坐标保存结果，所以两格顺序可以不同。',
    watch: '#twoHeadsDemo',
    params: [
      { key: 's1', label: '第一头：妈妈分数', min: 0, max: 8, step: 0.1, value: 4 },
      { key: 's2', label: '第二头：妈妈分数', min: 0, max: 8, step: 0.1, value: 4 }
    ],
    presets: [{ label: '恢复两头', set: { s1: 4, s2: 4 }, abl: { head2Off: false } }, { label: '第一头拉满并关第二头', set: { s1: 8, s2: 4 }, abl: { head2Off: true } }],
    ablations: [{ key: 'head2Off', label: '关掉第二头', help: '第二路输出被置零，拼接后的后两格不再携带这一路结果。' }],
    compute: function (s) {
      var p1 = softmax([s.params.s1 / Math.sqrt(2), 0]);
      var p2 = s.abl.head2Off ? [0, 0] : softmax([s.params.s2 / Math.sqrt(2), 0]);
      var v1Mother = [1, 0], v1Blue = [0, 1];
      var v2Mother = [0, 1], v2Blue = [1, 0];
      var h1 = [
        p1[0] * v1Mother[0] + p1[1] * v1Blue[0],
        p1[0] * v1Mother[1] + p1[1] * v1Blue[1]
      ];
      var h2 = s.abl.head2Off ? [0, 0] : [
        p2[0] * v2Mother[0] + p2[1] * v2Blue[0],
        p2[0] * v2Mother[1] + p2[1] * v2Blue[1]
      ];
      return {
        html: table(['头', '妈妈权重', '蓝色权重', '妈妈 V', '蓝色 V', '取回两格'], [
          ['第一头', (p1[0] * 100).toFixed(1) + '%', (p1[1] * 100).toFixed(1) + '%', vec(v1Mother, 0), vec(v1Blue, 0), vec(h1, 3)],
          ['第二头', s.abl.head2Off ? '关闭' : (p2[0] * 100).toFixed(1) + '%', s.abl.head2Off ? '关闭' : (p2[1] * 100).toFixed(1) + '%', s.abl.head2Off ? '—' : vec(v2Mother, 0), s.abl.head2Off ? '—' : vec(v2Blue, 0), vec(h2, 3)]
        ]) + '<p class="rl-result-line">拼接：<b>' + vec(h1.concat(h2), 3) + '</b></p>',
        obs: [
          { label: '第一头输出', value: vec(h1, 3) },
          { label: '第二头输出', value: vec(h2, 3) },
          { label: '拼接向量', value: vec(h1.concat(h2), 3) }
        ]
      };
    },
    code: function (s) {
      return 'from math import exp, sqrt\n\nhead1_score = ' + fmt(s.params.s1 / Math.sqrt(2), 3) + '\nhead2_enabled = ' + (s.abl.head2Off ? 'False' : 'True') + '\n' +
        'def weights(score):\n    ex = [exp(score), exp(0)]\n    return [x / sum(ex) for x in ex]\n' +
        'w1 = weights(head1_score)\n' +
        'h1 = [w1[0]*1 + w1[1]*0, w1[0]*0 + w1[1]*1]\n' +
        'if head2_enabled:\n' +
        '    w2 = weights(' + fmt(s.params.s2 / Math.sqrt(2), 3) + ')\n' +
        '    h2 = [w2[0]*0 + w2[1]*1, w2[0]*1 + w2[1]*0]\n' +
        'else:\n    w2, h2 = [0, 0], [0, 0]\n' +
        'print("第一头：", [round(x, 6) for x in h1])\nprint("第二头：", [round(x, 6) for x in h2])\nprint("拼接：", [round(x, 6) for x in h1 + h2])';
    },
    goal: {
      question: '让第一头高度偏向妈妈，然后关掉第二头。拼接向量里还能保留另一套坐标里的独立结果吗？',
      applyLabel: '第一头拉满并关第二头',
      apply: function (s) { s.params.s1 = 8; s.abl.head2Off = true; },
      check: function (s) { return { ok: !!s.abl.head2Off, text: '第二头关闭后，后两格被置零。第一头即使取到妈妈，也不能替代另一套 Q/K/V 和输出坐标。' }; }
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
      { key: 'x1', label: '第一格', min: -5, max: 5, step: 0.5, value: 1 },
      { key: 'x2', label: '第二格', min: -5, max: 5, step: 0.5, value: 2 },
      { key: 'x3', label: '第三格', min: -5, max: 5, step: 0.5, value: 3 },
      { key: 'x4', label: '第四格', min: -5, max: 5, step: 0.5, value: 4 }
    ],
    presets: [{ label: '全部填 1', set: { x1: 1, x2: 1, x3: 1, x4: 1 }, abl: { noNorm: false } }, { label: '1,2,3,4', set: { x1: 1, x2: 2, x3: 3, x4: 4 }, abl: { noNorm: false } }],
    ablations: [{ key: 'noNorm', label: '拆掉均值和标准差整理', help: '整体放大、平移会继续带到 Q/K 点积里。' }],
    compute: function (s) {
      var x = [s.params.x1, s.params.x2, s.params.x3, s.params.x4];
      var mu = x.reduce(function (a, b) { return a + b; }, 0) / x.length;
      var variance = x.reduce(function (a, v) { return a + (v - mu) * (v - mu); }, 0) / x.length;
      var rawStd = Math.sqrt(variance);
      var std = Math.sqrt(variance + 1e-5);
      var y = s.abl.noNorm ? x : x.map(function (v) { return (v - mu) / std; });
      return {
        html: '<p>均值 ' + fmt(mu, 4) + '，方差 ' + fmt(variance, 6) + '，原始标准差 ' + fmt(rawStd, 4) + '；加 ε 后的分母 ' + fmt(std, 6) + '</p>' +
          '<p class="rl-result-line">' + (s.abl.noNorm ? '原始行' : '归一化行') + '：<b>' + vec(y, 3) + '</b></p>',
        obs: [
          { label: '均值', value: fmt(mu, 4) },
          { label: '方差', value: fmt(variance, 6) },
          { label: '原始标准差', value: fmt(rawStd, 4) },
          { label: '含 ε 的分母', value: fmt(std, 6) },
          { label: s.abl.noNorm ? '原始行' : '归一化行', value: vec(y, 3) }
        ]
      };
    },
    code: function (s) {
      return 'x = [' + [s.params.x1, s.params.x2, s.params.x3, s.params.x4].map(function (x) { return fmt(x, 2); }).join(', ') + ']\n' +
        'use_norm = ' + (s.abl.noNorm ? 'False' : 'True') + '\nmean = sum(x) / len(x)\n' +
        'variance = sum((v - mean) ** 2 for v in x) / len(x)\nraw_std = variance ** 0.5\nstd = (variance + 1e-5) ** 0.5\n' +
        'y = x if not use_norm else [(v - mean) / std for v in x]\n' +
        'print("均值、方差、原始标准差、含epsilon分母：", mean, variance, raw_std, std)\nprint(y)';
    },
    goal: {
      question: '把四格都设成同一个数并保持归一化。方差是多少？加了 ε 后，归一化行为什么是全 0？',
      applyLabel: '全部填 1',
      apply: function (s) { Object.assign(s.params, { x1: 1, x2: 1, x3: 1, x4: 1 }); s.abl.noNorm = false; },
      check: function (s, r) {
        var allEqual = s.params.x1 === s.params.x2 && s.params.x2 === s.params.x3 && s.params.x3 === s.params.x4;
        var ok = allEqual && !s.abl.noNorm && r.obs[1].value === '0';
        return { ok: ok, text: ok ? '对。方差为 0；ε 让分母不是严格的 0，分子都是 0，所以这一排变成全 0。之后还有 γ、β 两个可学习旋钮把尺度和高低调回来。' : '先把四格设成相同的数，并恢复归一化。' };
      }
    }
  };

  defs['chapter-16'] = {
    title: '第 16 篇实验：改未来的词，前面能不能偷看',
    intro: '看第二行“书”预测“借给”时，未来位置的分数会不会影响当前权重。',
    prediction: { key: 'future_zero_vs_mask', question: '先猜：把未来位置的分数填成 0，而不是 -∞，当前词还会给未来分配权重吗？', options: [{value:'yes',label:'会，0 经过 softmax 仍为正'},{value:'no',label:'不会，权重是 0'},{value:'unsure',label:'还不确定'}], after: '分别试“-∞遮住”和“错误地填 0”。0 不是没有权重，只是一个普通分数。' },
    watch: '#maskDemo',
    params: [{ key: 'future', label: '未来词“借给”的分数', min: -4, max: 100, step: 1, value: 4, digits: 0 }],
    presets: [{ label: '未来=4，有掩码', set: { future: 4 }, abl: { maskOff: false } }, { label: '未来=100，有掩码', set: { future: 100 }, abl: { maskOff: false } }, { label: '未来=4，拆掩码', set: { future: 4 }, abl: { maskOff: true } }],
    ablations: [
      { key: 'maskOff', label: '拆掉因果掩码', help: '未来位置也进入 softmax，训练时可能直接看到答案。' },
      { key: 'zeroAsMask', label: '把未来分数改成 0，代替负无穷', help: 'e^0=1，所以 0 分仍会分到概率；真正遮住要在 softmax 前写成 -∞。' }
    ],
    compute: function (s) {
      var maskedScore = s.abl.zeroAsMask ? 0 : -Infinity;
      var scores = s.abl.maskOff ? [0, 0, s.params.future] : [0, 0, maskedScore];
      var p = softmax(scores);
      var maskLabel = s.abl.maskOff ? '错误地允许' : (s.abl.zeroAsMask ? '填成 0（仍参与）' : '遮住为 -∞');
      return {
        html: table(['位置', '是否允许“书”看', '权重'], [
          ['〈起〉', '允许', (p[0] * 100).toFixed(1) + '%'],
          ['书', '允许', (p[1] * 100).toFixed(1) + '%'],
          ['借给（未来答案）', maskLabel, (p[2] * 100).toFixed(1) + '%']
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
      return 'from math import exp, isfinite\n\nfuture_score = ' + s.params.future + '\nmask_enabled = ' + (s.abl.maskOff ? 'False' : 'True') + '\nuse_zero_as_mask = ' + (!s.abl.maskOff && s.abl.zeroAsMask ? 'True' : 'False') + '\nscores = [0, 0, future_score]\n' +
        'if mask_enabled:\n    scores[2] = 0 if use_zero_as_mask else float("-inf")\n' +
        'ex = [0.0 if not isfinite(x) and x < 0 else exp(x) for x in scores]\n' +
        'total = sum(ex)\nweights = [x / total for x in ex]\n' +
        'print("原始分：", scores)\nprint("三个位置的注意力比例：", [round(x, 6) for x in weights])';
    },
    goal: {
      question: '保持掩码开启，把未来分数连续调到 8、100。前两个位置的权重变不变？再关掉掩码做对照。',
      applyLabel: '未来=100，保持掩码',
      apply: function (s) { s.params.future = 100; s.abl.maskOff = false; },
      check: function (s, r) {
        if (s.abl.maskOff) return { ok: true, text: '关掉掩码后，未来答案权重约为 ' + r.obs[3].value + '。这正是训练时偷看答案的风险。' };
        var unchanged = Math.abs(parseFloat(r.obs[1].value) - 50) < .01 && Math.abs(parseFloat(r.obs[2].value) - 50) < .01 && r.obs[3].value === '0.00%';
        return { ok: unchanged && s.params.future >= 8, text: unchanged ? '掩码开启时，未来格在 softmax 前是 -∞。无论未来分数是 4、8 还是 100，它的指数都是 0，前两个位置保持各 50%。' : '继续提高未来分数；只要掩码开着，前两格不应变化。' };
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
        if (s.abl.noCross) {
          var sameAnswer = Math.abs(r.answerA[0] - r.answerB[0]) < 1e-9 && Math.abs(r.answerA[1] - r.answerB[1]) < 1e-9;
          return { ok: sameAnswer, text: sameAnswer ? 'C 和 D 都是 ' + vec(r.answerA, 4) + '。断开交叉注意力后，固定回答前缀收不到原句交换的信息。位置编码解决“词和座位”的表示问题，交叉注意力解决“回答时从哪里取原句信息”的传递问题。' : '回答侧仍随原句变化，说明交叉注意力没有真正断开。' };
        }
        var same = Math.abs(parseFloat(r.obs[1].value) - parseFloat(r.obs[2].value)) < .001;
        return { ok: s.abl.positionOff && same, text: same ? '位置关掉后，原句和交换句的第二格都约为 ' + r.obs[1].value + '。再断开交叉注意力，看信息传递被切断的效果。' : '先关掉位置，或把位置强度设为 0。' };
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
      var other = 0.374;
      var contribution = s.params.x3 * s.params.w4;
      var score = other + contribution;
      return {
        html: '<p class="rl-result-line">妹妹的近似分数：<b>' + fmt(score, 3) + '</b>（正文随机表约 0.447；手改 -0.4 后约 0.98）。</p>' +
          '<p>这只是“妹妹”一列的单步拆解。真正生成时，每接一个词都会改变回答序列，并重新计算下一轮。</p>' +
          (s.abl.fit ? '<p class="rl-warn">四题校准后：A 原句→妹妹。，B 交换→小明。；删掉“蓝色”的 C 句没有参加校准，可能输出“小明小明小明妹妹”。删词同时改变长度和位置，不能单独证明模型理解“颜色与收书人无关”。</p>' : ''),
        obs: [
          { label: '第四格 x', value: fmt(s.params.x3, 3) },
          { label: '系数 w', value: fmt(s.params.w4, 3) },
          { label: '单步近似分', value: fmt(score, 3) },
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
        { key: 'forced', label: '最后一次强制选择（没有则为空）', type: 'text', value: '', readonly: true },
        { key: 'generated', label: '实际接出的词序列（自动同步）', type: 'text', value: '', readonly: true }
      ],
      validate: function (s) {
        var generated = (s.custom.generated || '').trim();
        var data = s.external && s.external.data ? s.external.data : {};
        var trajectory = Array.isArray(data.chosen) ? data.chosen.join(' ') : '';
        if (!s.external || !generated || generated !== trajectory) {
          return { ok: false, text: '记录和实验台当前轨迹对不上。回到下方实验台实际接词，等三格自动更新后再封存。' };
        }
        return {
          ok: true,
          evidence: '测试句=' + data.case +
            '；模式=' + data.mode + '；温度=' + data.temperature +
            '；强制选择=' + (data.chosen && data.chosen.length ? generated : '无') +
            '；生成结果=' + generated +
            '；停止状态=' + data.stopReason +
            '；“妹妹”最后得分=' + (typeof data.sisterScore === 'number' ? data.sisterScore.toFixed(4) : '—') + '。'
        };
      }
    }
  };

  window.ResearchLabDefs = defs;
})();
