/* 第 10—18 篇实验配置。 */
(function () {
  'use strict';
  var R = window.ResearchLab;
  var fmt = R.fmt, table = R.table, bars = R.bars, softmax = R.softmax, dot = R.dot;
  var defs = window.ResearchLabDefs;

  defs['chapter-10'] = {
    title: '第 10 篇实验：给 W_K 加第六道题',
    intro: '四个系数只在 -1、0、1 之间试。正文的五道题都只比较分数大小，不要求具体概率。',
    watch: '#matrixFilter',
    params: [
      { key: 'w00', label: 'W₀₀（第一行第一列）', min: -1, max: 1, step: 1, value: 1, digits: 0 },
      { key: 'w01', label: 'W₀₁（第一行第二列）', min: -1, max: 1, step: 1, value: 0, digits: 0 },
      { key: 'w10', label: 'W₁₀（第二行第一列）', min: -1, max: 1, step: 1, value: 0, digits: 0 },
      { key: 'w11', label: 'W₁₁（第二行第二列）', min: -1, max: 1, step: 1, value: 1, digits: 0 }
    ],
    presets: [
      { label: '原样通过', set: { w00: 1, w01: 0, w10: 0, w11: 1 } },
      { label: '90° 转法', set: { w00: 0, w01: -1, w10: 1, w11: 0 } },
      { label: '五题全过', set: { w00: 1, w01: -1, w10: 0, w11: 1 } }
    ],
    ablations: [{ key: 'noMatrix', label: '拆掉可学习矩阵，固定 K=X', help: '相当于单位矩阵，不能为不同查询调整匹配方向。' }],
    compute: function (s) {
      var w = s.abl.noMatrix ? [1, 0, 0, 1] : [s.params.w00, s.params.w01, s.params.w10, s.params.w11];
      function k(x) { return [x[0] * w[0] + x[1] * w[2], x[0] * w[1] + x[1] * w[3]]; }
      function qk(q, x) { return dot(q, k(x)); }
      var sister = [4, 0], cover = [0, 4], xm = [1, 0], jd = [0, 1], mm = [-1, -1];
      var checks = [
        ['她更该找妹妹', qk([1, 0], sister), qk([1, 0], cover), qk([1, 0], sister) > qk([1, 0], cover)],
        ['蓝色更该找封面', qk([0, 1], cover), qk([0, 1], sister), qk([0, 1], cover) > qk([0, 1], sister)],
        ['小明：借给＞妹妹', qk(xm, jd), qk(xm, mm), qk(xm, jd) > qk(xm, mm)],
        ['借给：妹妹＞小明', qk(jd, mm), qk(jd, xm), qk(jd, mm) > qk(jd, xm)],
        ['妹妹：小明＞借给', qk(mm, xm), qk(mm, jd), qk(mm, xm) > qk(mm, jd)]
      ];
      var pass = checks.filter(function (x) { return x[3]; }).length;
      return { html: '<p class="rl-result-line">当前通过 <b>' + pass + '/5</b> 道。</p>' + table(['题目', '希望高的分', '对照分', '结果'], checks.map(function (c) { return [c[0], fmt(c[1]), fmt(c[2]), c[3] ? '过' : '不过']; })) };
    },
    code: function (s) { return 'W_K = [[' + s.params.w00 + ', ' + s.params.w01 + '], [' + s.params.w10 + ', ' + s.params.w11 + ']]\n# K = X @ W_K；逐题比较两个 QK 分数。'; },
    challenge: { question: '先找到五道全过的矩阵。然后自己加第六道题：换一句新关系，写下你希望谁的分数更高。这个矩阵一定能过吗？', hint: '正文唯一候选是第一格照旧、第二格减去原来的第一格：[a,b]→[a,b-a]。', applyLabel: '填入五题全过矩阵', apply: function (s) { s.abl.noMatrix = false; Object.assign(s.params, { w00: 1, w01: -1, w10: 0, w11: 1 }); }, check: function (s) { var ok = !s.abl.noMatrix && s.params.w00 === 1 && s.params.w01 === -1 && s.params.w10 === 0 && s.params.w11 === 1; return { ok: ok, text: ok ? '这组在当前 81 个离散候选里五题全过。第六道新题没有自动答案；把它写在下面，正是从“背系数”走向“提假设”。' : '可以先用“五题全过”按钮填入，再逐行看分数。' }; } }
  };

  defs['chapter-11'] = {
    title: '第 11 篇实验：格数变多，分数差怎样被放大',
    intro: '用两个候选的简化分数 [gap,0] 观察 softmax。真实高维向量的分差起伏会随 √d 增大。',
    watch: '#scaleDemo',
    params: [
      { key: 'gap', label: '原始分差', min: 1, max: 40, step: 1, value: 10, digits: 0 },
      { key: 'd', label: '向量格数 d', options: [2, 8, 128], value: 128 }
    ],
    ablations: [{ key: 'noScale', label: '拆掉除以 √d', help: '保留原始点积分差，高维时更容易把权重几乎全压到一处。' }],
    compute: function (s) {
      var d = Number(s.params.d), gap = s.params.gap;
      var scaled = gap / Math.sqrt(d);
      var pOn = softmax([scaled, 0]);
      var pOff = softmax([gap, 0]);
      var use = s.abl.noScale ? pOff : pOn;
      return { html: bars([{ label: '第一名', value: use[0], text: (use[0] * 100).toFixed(2) + '%' }, { label: '第二名', value: use[1], text: (use[1] * 100).toFixed(2) + '%', color: '#0f766e' }]) +
        table(['算法', '送入 softmax 的分', '第一名概率'], [['缩放', '[' + fmt(scaled, 3) + ', 0]', (pOn[0] * 100).toFixed(2) + '%'], ['不缩放', '[' + gap + ', 0]', (pOff[0] * 100).toFixed(2) + '%']]) };
    },
    code: function (s) { return 'from math import sqrt, exp\nd = ' + s.params.d + '\ngap = ' + s.params.gap + '\nscaled = gap / sqrt(d)\n# softmax([scaled, 0])'; },
    challenge: { question: '把 d 调到 128、分差设为 10。先开缩放，再拆掉它，第一名概率差多少？', check: function (s) { return { ok: Number(s.params.d) === 128, text: s.abl.noScale ? '不缩放时，10 分差经过 exp 后几乎变成一边倒。打开缩放可以看到差距被 √128 收窄。' : '当前是缩放状态。勾选“拆掉除以 √d”做对照。' }; } }
  };

  defs['chapter-12'] = {
    title: '第 12 篇实验：关掉一个头，丢失哪条线索',
    intro: '两头分别查“妈妈”和“蓝色”。妈妈的 V 是 [1,0]，蓝色的 V 是 [0,1]。',
    watch: '#multiHeadDemo',
    params: [
      { key: 's1', label: '第一头：妈妈分数', min: 0, max: 8, step: 0.1, value: 4 },
      { key: 's2', label: '第二头：蓝色分数', min: 0, max: 8, step: 0.1, value: 4 }
    ],
    ablations: [{ key: 'head2Off', label: '关掉第二头', help: '第二路输出被置零，拼接后的后两格不再携带蓝色线索。' }],
    compute: function (s) {
      var p1 = softmax([s.s1 === undefined ? s.params.s1 / Math.sqrt(2) : 0, 0]);
      var p2 = s.abl.head2Off ? [0, 0] : softmax([s.params.s2 / Math.sqrt(2), 0]);
      var h1 = [p1[0] * 1 + p1[1] * 0, p1[0] * 0 + p1[1] * 1];
      var h2 = [p2[0] * 0 + p2[1] * 1, p2[0] * 1 + p2[1] * 0];
      if (s.abl.head2Off) h2 = [0, 0];
      return { html: table(['头', '妈妈权重', '蓝色权重', '取回两格'], [
        ['第一头', (p1[0] * 100).toFixed(1) + '%', (p1[1] * 100).toFixed(1) + '%', '[' + fmt(h1[0]) + ', ' + fmt(h1[1]) + ']'],
        ['第二头', s.abl.head2Off ? '关闭' : (p2[0] * 100).toFixed(1) + '%', s.abl.head2Off ? '关闭' : (p2[1] * 100).toFixed(1) + '%', '[' + fmt(h2[0]) + ', ' + fmt(h2[1]) + ']']
      ]) + '<p class="rl-result-line">拼接：<b>[' + h1.map(fmt).join(', ') + ', ' + h2.map(fmt).join(', ') + ']</b></p>' };
    },
    code: function (s) { return '# 每头先除以 sqrt(2)，再 softmax，最后乘各自 V。\nhead1_scores = [' + fmt(s.params.s1 / Math.sqrt(2), 3) + ', 0]\nhead2_enabled = ' + (!s.abl.head2Off); },
    challenge: { question: '让第一头高度偏向妈妈，然后关掉第二头。拼接向量里还能保留蓝色那条独立结果吗？', applyLabel: '第一头拉满并关第二头', apply: function (s) { s.params.s1 = 8; s.abl.head2Off = true; }, check: function (s) { return { ok: s.abl.head2Off, text: '不能。第一头即使取到妈妈，也只有自己那两格；蓝色线索需要另一套 Q/K/V 分开保存。' }; } }
  };

  defs['chapter-13'] = {
    title: '第 13 篇实验：新增为 0 时，原信息还在吗',
    intro: '用两格简化向量对照“直接顶替”和“加回自己”。',
    watch: '#residualCircuit',
    params: [
      { key: 'x1', label: '原向量第一格', min: -3, max: 3, step: 0.1, value: 1 },
      { key: 'x2', label: '原向量第二格', min: -3, max: 3, step: 0.1, value: 1 },
      { key: 'z1', label: '本轮改动第一格', min: -3, max: 3, step: 0.1, value: 0 },
      { key: 'z2', label: '本轮改动第二格', min: -3, max: 3, step: 0.1, value: 1 }
    ],
    ablations: [{ key: 'replace', label: '拆掉残差，直接用新结果覆盖', help: '改动量里的 0 会被误当成“原位置应该变成 0”。' }],
    compute: function (s) {
      var x = [s.params.x1, s.params.x2], z = [s.params.z1, s.params.z2];
      var y = s.abl.replace ? z : [x[0] + z[0], x[1] + z[1]];
      return { html: table(['算法', '第一格', '第二格'], [['原输入 X', fmt(x[0]), fmt(x[1])], ['改动 Z', fmt(z[0]), fmt(z[1])], [s.abl.replace ? '覆盖结果' : '残差 X+Z', fmt(y[0]), fmt(y[1])]]) };
    },
    code: function (s) { return 'x = [' + fmt(s.params.x1) + ', ' + fmt(s.params.x2) + ']\nz = [' + fmt(s.params.z1) + ', ' + fmt(s.params.z2) + ']\ny = z if replace else [a+b for a,b in zip(x,z)]'; },
    challenge: { question: '把本轮改动设为 [0,0]。残差连接会保留什么？直接覆盖又会发生什么？', applyLabel: '改动清零', apply: function (s) { s.params.z1 = 0; s.params.z2 = 0; s.abl.replace = false; }, check: function (s) { return { ok: Math.abs(s.params.z1) < .01 && Math.abs(s.params.z2) < .01, text: s.abl.replace ? '如果覆盖，原向量会被 [0,0] 抹掉。' : '残差下 Y=X+0，原来的两格都保留。' }; } }
  };

  defs['chapter-14'] = {
    title: '第 14 篇实验：拆掉 ReLU，一道题卡住两种回答',
    intro: 'a 表示妈妈买的，b 表示蓝封面。中间判断是 ReLU(a+b-1)。',
    watch: '#ffnDemo',
    params: [
      { key: 'a', label: 'a：妈妈买的（0/1）', options: [0, 1], value: 1 },
      { key: 'b', label: 'b：蓝封面（0/1）', options: [0, 1], value: 1 }
    ],
    ablations: [{ key: 'noReLU', label: '拆掉 ReLU', help: '负数不再归零；多层线性乘加叠起来仍只是一条直线。' }],
    compute: function (s) {
      var rows = [[0, 0], [0, 1], [1, 0], [1, 1]].map(function (ab) {
        var raw = ab[0] + ab[1] - 1;
        var f = s.abl.noReLU ? raw : Math.max(0, raw);
        var or = ab[0] + ab[1] - (s.abl.noReLU ? Math.max(0, raw) : f);
        return [ab[0], ab[1], raw, fmt(f), fmt(or), ab[0] === s.params.a && ab[1] === s.params.b ? '当前' : ''];
      });
      return { html: table(['a', 'b', 'a+b-1', '中间 f', '第二问 a+b-f', ''], rows) };
    },
    code: function (s) { return 'def relu(x):\n    return max(0, x)\nf = ' + (s.abl.noReLU ? '' : 'relu(') + 'a + b - 1' + (s.abl.noReLU ? '' : ')') + '\nanswer_or = a + b - f'; },
    challenge: { question: '分别试“只满足一条”和“一条都不满足”。ReLU 把哪个负数压成了 0？为什么第二问还要保留原始 a、b？', check: function (s) { return { ok: !s.abl.noReLU, text: 'ReLU 让 00 的 -1 变成 0，同时保留 a、b，后面才能分别组合出“两条都满足”和“至少一条满足”。拆掉非线性后，多层乘加仍合成一条线性边界。' }; } }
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
    presets: [{ label: '全部填 1', set: { x1: 1, x2: 1, x3: 1, x4: 1 } }, { label: '1,2,3,4', set: { x1: 1, x2: 2, x3: 3, x4: 4 } }],
    ablations: [{ key: 'noNorm', label: '拆掉均值和标准差整理', help: '整体放大、平移会继续带到 Q/K 点积里。' }],
    compute: function (s) {
      var x = [s.params.x1, s.params.x2, s.params.x3, s.params.x4];
      var mu = x.reduce(function (a, b) { return a + b; }, 0) / x.length;
      var variance = x.reduce(function (a, v) { return a + (v - mu) * (v - mu); }, 0) / x.length;
      var std = Math.sqrt(variance + 1e-5);
      var y = s.abl.noNorm ? x : x.map(function (v) { return (v - mu) / std; });
      return { html: '<p>均值 ' + fmt(mu, 4) + '，标准差（含 ε）' + fmt(std, 4) + '</p>' +
        '<p class="rl-result-line">' + (s.abl.noNorm ? '原始行' : '归一化行') + '：<b>[' + y.map(function (v) { return fmt(v, 3); }).join(', ') + ']</b></p>' };
    },
    code: function (s) { return 'mean = sum(x)/len(x)\nvar = sum((v-mean)**2 for v in x)/len(x)\nstd = (var + 1e-5) ** 0.5\ny = [(v-mean)/std for v in x]'; },
    challenge: { question: '把四格都设成同一个数。没有 ε 时，标准差是多少？为什么要加很小的 ε？', applyLabel: '全部填 1', apply: function (s) { Object.assign(s.params, { x1: 1, x2: 1, x3: 1, x4: 1 }); s.abl.noNorm = false; }, check: function () { return { ok: true, text: '方差和标准差都是 0。ε 防止除以 0；归一化后这一排变成全 0，之后还有 γ、β 两个可学习旋钮可以把尺度和高低调回来。' }; } }
  };

  defs['chapter-16'] = {
    title: '第 16 篇实验：改未来的词，前面能不能偷看',
    intro: '短句子是〈起〉｜书｜借给｜了。这里看第二行“书”预测“借给”时，第三行及以后的分数会不会影响它。',
    watch: '#causalMask',
    params: [{ key: 'future', label: '未来词“借给”的分数', min: -4, max: 8, step: 0.1, value: 4 }],
    ablations: [{ key: 'maskOff', label: '拆掉因果掩码', help: '未来位置也进入 softmax，训练时可能直接看到答案。' }],
    compute: function (s) {
      var allowed = [0, 0];
      var all = s.abl.maskOff ? [0, 0, s.params.future, -99] : [0, 0, -Infinity, -Infinity];
      var p = softmax(all.map(function (x) { return x === -Infinity ? -1e9 : x; }));
      return { html: table(['位置', '是否允许“书”看', '权重'], [
        ['〈起〉', '允许', (p[0] * 100).toFixed(1) + '%'],
        ['书', '允许', (p[1] * 100).toFixed(1) + '%'],
        ['借给（未来答案）', s.abl.maskOff ? '错误地允许' : '遮住为 -∞', s.abl.maskOff ? (p[2] * 100).toFixed(1) + '%' : '0.0%']
      ]) };
    },
    code: function (s) { return 'scores = [0, 0, ' + (s.abl.maskOff ? fmt(s.params.future, 2) : '-inf') + ']\n# 掩码必须在 softmax 前写入 -inf；写成 0 分仍会得到 e^0=1。'; },
    challenge: { question: '保持掩码开启，反复修改未来词的分数。第二行前两个位置的权重变不变？再关掉掩码试一次。', check: function (s) { return { ok: !s.abl.maskOff, text: '掩码开启时，未来格在 softmax 前是 -∞，指数为 0，改未来词不会改变前面的输出。关掉掩码后，答案词的分数就可能泄漏。' }; } }
  };

  defs['chapter-17'] = {
    title: '第 17 篇实验：交换人物、关闭位置、断开回查',
    intro: '沿用三词二维简化例。Q 固定为 [1,0]，位置加在第二格；另设一个开关，决定回答侧是否真的回查原句。',
    watch: '#crossAttentionDemo',
    params: [{ key: 'p', label: '位置提示', min: 0, max: 1, step: 0.05, value: 1 }],
    ablations: [
      { key: 'positionOff', label: '关掉位置', help: '位置提示清零。' },
      { key: 'noCross', label: '拆掉交叉注意力', help: '回答侧不接收原句变化，原句被偷换后，候选分数仍不变。' }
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
      return { html: s.abl.noCross ? '<p class="rl-warn">交叉注意力已断开。回答只看自己的前缀，原句从小明换成妹妹不会传到这里。</p>' : table(['原句', '最高权重', '取回向量第二格'], [
        ['小明借给妹妹', '小明 ' + (A.w[0] * 100).toFixed(1) + '%', fmt(A.out[1], 4)],
        ['妹妹借给小明', '小明 ' + (B.w[2] * 100).toFixed(1) + '%', fmt(B.out[1], 4)]
      ]) + '<p>注意力最高的词是小明，不代表最终一定生成“小明”；注意力负责取信息，输出层还要给候选词打分。</p>' };
    },
    code: function (s) { return '# Q 来自回答，K/V 来自原句。\nposition = ' + (s.abl.positionOff ? 0 : fmt(s.params.p, 2)) + '\ncross_attention_enabled = ' + (!s.abl.noCross); },
    challenge: { question: '同时关掉位置和交叉注意力，再交换人物。电脑还能知道谁是收书人吗？这两个零件分别在补什么漏洞？', applyLabel: '做对照', apply: function (s) { s.abl.positionOff = true; s.abl.noCross = false; }, check: function () { return { ok: true, text: '位置让词序和座位进入数字；交叉注意力让回答侧能回查被交换后的原句。二者解决的不是同一个问题。' }; } }
  };

  defs['chapter-18'] = {
    title: '第 18 篇实验：改输出系数，测一道没练过的新题',
    intro: '这里先做正文单步分数的精调。完整两层模型、28 个候选、强制选词和 Python 导出，在下面的“完整生成实验台”里。',
    watch: '#generationDemo',
    params: [
      { key: 'x3', label: '“了”的第四个数（正文反推约 -1.521）', min: -3, max: 3, step: 0.001, value: -1.521, digits: 3 },
      { key: 'w4', label: '妹妹列第四个系数', min: -0.6, max: 0.1, step: 0.001, value: -0.048, digits: 3 }
    ],
    presets: [{ label: '课文原值', set: { x3: -1.521, w4: -0.048 } }, { label: '手改成 -0.4', set: { x3: -1.521, w4: -0.4 } }],
    ablations: [{ key: 'fit', label: '换成四题最小二乘校准表', help: '这不是完整训练；只校准妹妹、小明、句号三列及偏置，部分系数绝对值接近 480。' }],
    compute: function (s) {
      var other = 0.374;
      var contribution = s.params.x3 * s.params.w4;
      var score = other + contribution;
      return { html: '<p class="rl-result-line">妹妹的近似分数：<b>' + fmt(score, 3) + '</b>（正文随机表约 0.447；手改 -0.4 后约 0.98）。</p>' +
        '<p>这只是“妹妹”一列的单步拆解。真正生成时，每接一个词都会改变回答序列，并重新计算下一轮。</p>' +
        (s.abl.fit ? '<p class="rl-warn">四题校准后：A 原句→妹妹。，B 交换→小明。；删掉“蓝色”的 C 句没有参加校准，可能输出“小明小明小明妹妹”。删词同时改变长度和位置，不能单独证明模型理解“颜色与收书人无关”。</p>' : '') };
    },
    code: function (s) { return 'x_last = [' + fmt(s.params.x3, 3) + ']  # 第四格\nw_sister_4 = ' + fmt(s.params.w4, 3) + '\nscore_sister = 0.374 + x_last * w_sister_4\n# 完整 28 项分数、softmax、自回归和 Python 导出见下方实验台。'; },
    challenge: { question: '先把系数改成 -0.4，看妹妹能否超过买；再切到四题校准，思考为什么删掉“蓝色”后仍可能失败。', applyLabel: '手改 -0.4', apply: function (s) { s.params.w4 = -0.4; s.abl.fit = false; }, check: function (s) { return { ok: Math.abs(s.params.w4 + .4) < .01 || s.abl.fit, text: '单个人为系数可以修好眼前一步。四题校准能同时过 A/B，但 C 是没练过的输入，而且删词改变了位置和长度；小样本拟合不等于掌握稳定的语义规律。' }; } }
  };

  window.ResearchLabDefs = defs;
})();
