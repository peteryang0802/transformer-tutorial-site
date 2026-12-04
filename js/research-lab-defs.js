/* 第一册各篇五层实验配置。数字优先沿用正文的课堂简化算例。 */
(function () {
  'use strict';
  var R = window.ResearchLab;
  var fmt = R.fmt, table = R.table, bars = R.bars, softmax = R.softmax, dot = R.dot;
  var defs = {};

  defs.preface = {
    title: '前言实验：三个权重能不能凑出 [0,0]',
    intro: '上面的滑块会自动把三个权重补成总和 1。这里可以精确填数，也可以把“妹妹”从句子里拿掉。',
    watch: '#twoFacesDemo',
    params: [
      { key: 'ming', label: '小明权重', min: 0, max: 1, step: 0.01, value: 0.2 },
      { key: 'jie', label: '借给权重', min: 0, max: 1, step: 0.01, value: 0.3 },
      { key: 'mei', label: '妹妹权重', min: 0, max: 1, step: 0.01, value: 0.5 }
    ],
    presets: [{ label: '各占三分之一', set: { ming: 1 / 3, jie: 1 / 3, mei: 1 / 3 } }],
    ablations: [{ key: 'removeMei', label: '删掉“妹妹”', help: '句子里没有这个词，它的向量不能再参与加权。' }],
    compute: function (s) {
      var V = { ming: [1, 0], jie: [0, 1], mei: [-1, -1] };
      var keys = s.abl.removeMei ? ['ming', 'jie'] : ['ming', 'jie', 'mei'];
      var sum = keys.reduce(function (a, k) { return a + s.params[k]; }, 0);
      var w = {};
      keys.forEach(function (k) { w[k] = sum ? s.params[k] / sum : 0; });
      var out = [0, 0];
      keys.forEach(function (k) { for (var j = 0; j < 2; j++) out[j] += w[k] * V[k][j]; });
      return { html: bars(keys.map(function (k) { return { label: k === 'ming' ? '小明' : k === 'jie' ? '借给' : '妹妹', value: w[k], text: (w[k] * 100).toFixed(1) + '%' }; })) +
        '<p class="rl-result-line">加权结果：<b>[' + fmt(out[0]) + ', ' + fmt(out[1]) + ']</b></p>' };
    },
    code: function (s) {
      return 'weights = [' + [s.params.ming, s.params.jie, s.params.mei].map(function (x) { return fmt(x, 4); }).join(', ') + ']\n' +
        '# 页面会把权重归一化；删掉妹妹时，只在剩下两个词里分配。\n' +
        'vectors = [[1, 0], [0, 1], [-1, -1]]\n' +
        'result = [sum(w*v[j] for w, v in zip(weights, vectors)) for j in range(2)]\nprint(result)';
    },
    challenge: {
      question: '只调三个词的权重，让结果尽量接近 [0,0]。做到后再想：如果删掉“妹妹”，还能做到吗？',
      hint: '三个向量要互相抵消。小明和借给都是非负坐标，只有妹妹往负方向拉。',
      applyLabel: '填入三分之一',
      apply: function (s) { s.params.ming = s.params.jie = s.params.mei = 1 / 3; s.abl.removeMei = false; },
      check: function (s) {
        var sum = s.params.ming + s.params.jie + s.params.mei;
        var w = [s.params.ming / sum, s.params.jie / sum, s.params.mei / sum];
        var ok = !s.abl.removeMei && w.every(function (x) { return Math.abs(x - 1 / 3) < 0.03; });
        if (s.abl.removeMei) return { ok: false, text: '删掉妹妹后，只剩 [1,0] 和 [0,1]。权重不为负，第一格和第二格没法同时被抵消成 0。' };
        return { ok: ok, text: ok ? '对。三者各占约三分之一时，[1,0]+[0,1]+[-1,-1] 正好抵消。' : '还没到。先让三个权重相等，再看两格是不是都接近 0。' };
      }
    }
  };

  defs['chapter-01'] = {
    title: '第 1 篇实验：自己决定合并几轮',
    intro: '语料里有“故事书”3 次、“故事会”1 次。第一轮先合“故｜事”，第二轮再合“故事｜书”。',
    watch: '#bpeDemo',
    params: [{ key: 'rounds', label: 'BPE 合并轮数', min: 0, max: 2, step: 1, value: 2, digits: 0 }],
    ablations: [{ key: 'noMerge', label: '拆掉合并器', help: '一个汉字就是一个 Token，不再统计相邻组合。' }],
    compute: function (s) {
      var rounds = s.abl.noMerge ? 0 : Math.round(s.params.rounds);
      var tokens = rounds === 0 ? ['故', '事', '书', '故', '事', '会'] : rounds === 1 ? ['故事', '书', '故事', '会'] : ['故事书', '故事', '会'];
      return { html: '<p class="rl-result-line">' + tokens.map(function (t) { return '<span class="rl-token">' + t + '</span>'; }).join('') + '</p>' +
        table(['轮次', '这一轮做什么'], [['0', '逐字切开'], ['1', '“故｜事”相邻 4 次，先合成故事'], ['2', '“故事｜书”相邻 3 次，再合成故事书']].slice(0, rounds + 1)) };
    },
    code: function (s) { return '# 教学版：真实 BPE 还要统计所有相邻对，并处理词尾符号。\nrounds = ' + (s.abl.noMerge ? 0 : Math.round(s.params.rounds)) + '\nprint("合并轮数：", rounds)'; },
    challenge: {
      question: '如果目标是让“故事书”成为一个 Token，至少要合并几轮？“故事会”会不会也被自动当成一个完整词？',
      hint: '先合“故事”，第二轮才有“故事｜书”。统计频率不等于理解词义。',
      check: function (s) {
        var r = s.abl.noMerge ? 0 : s.params.rounds;
        return { ok: r >= 2, text: r >= 2 ? '是，两轮。电脑只按相邻频率合并；“故事会”没有继续合，是因为这组语料里“故事｜会”的频率不够。' : '再把合并轮数加到 2。' };
      }
    }
  };

  defs['chapter-02'] = {
    title: '第 2 篇实验：改一行向量，看编号和位置分开',
    intro: '选择一个词，精确修改它的起始向量。同一个 Token 无论出现在哪里，查的都是同一行。',
    watch: '#embeddingLookup',
    params: [
      { key: 'token', label: '查看 Token', options: ['小明', '妹妹', '故事'], value: '妹妹' },
      { key: 'x', label: '第一格', min: -3, max: 3, step: 0.1, value: 1 },
      { key: 'y', label: '第二格', min: -3, max: 3, step: 0.1, value: 2 }
    ],
    presets: [
      { label: '小明 [1,0]', set: { token: '小明', x: 1, y: 0 } },
      { label: '妹妹 [1,2]', set: { token: '妹妹', x: 1, y: 2 } },
      { label: '故事 [1,1]', set: { token: '故事', x: 1, y: 1 } }
    ],
    ablations: [{ key: 'idOnly', label: '只用编号当数字', help: '编号能查找，但编号大小不表示词义或重要性。' }],
    compute: function (s) {
      var ids = { 小明: 2, 妹妹: 17, 故事: 11 };
      var pos = { 小明: '第 3 处', 妹妹: '第 18、20 处附近的词表编号（正文人物位置以原句为准）', 故事: '第 13、30 处' };
      var vec = s.abl.idOnly ? [ids[s.params.token], '—'] : [s.params.x, s.params.y];
      return { html: table(['项目', '值'], [['Token', s.params.token], ['编号', ids[s.params.token]], ['起始向量 E[' + ids[s.params.token] + ']', '[' + vec[0] + (vec[1] === '—' ? '' : ', ' + fmt(s.params.y)) + ']'], ['出现位置', pos[s.params.token]]]) };
    },
    code: function (s) {
      return 'token = "' + s.params.token + '"\nembedding_table = {\n    "小明": [1, 0], "妹妹": [1, 2], "故事": [1, 1]\n}\n# 改的是词表中的共用行，不是某一个位置的临时副本。\nembedding_table[token] = [' + fmt(s.params.x) + ', ' + fmt(s.params.y) + ']';
    },
    challenge: {
      question: '把“妹妹”的起始向量改成 [1,2]。如果句中“妹妹”出现两次，电脑需要两张不同的 E 行，还是先共用一行、再靠位置和上下文区分？',
      applyLabel: '填入妹妹的向量',
      apply: function (s) { s.params.token = '妹妹'; s.params.x = 1; s.params.y = 2; s.abl.idOnly = false; },
      check: function (s) {
        var ok = s.params.token === '妹妹' && Math.abs(s.params.x - 1) < 0.01 && Math.abs(s.params.y - 2) < 0.01 && !s.abl.idOnly;
        return { ok: ok, text: ok ? '对。起始向量按 Token 编号共用；位置和周围词带来的区别，后面再一步步加进去。' : '先选妹妹，并把两格调成 1 和 2。' };
      }
    }
  };

  defs['chapter-03'] = {
    title: '第 3 篇实验：关掉位置，交换两个人',
    intro: '用第 17 篇的三词简化注意力：Q 固定为 [1,0]，位置提示加在第二格。比较“小明借给妹妹”和“妹妹借给小明”。',
    watch: '#positionDemo',
    params: [{ key: 'p', label: '位置提示强度', min: 0, max: 1, step: 0.05, value: 1 }],
    ablations: [{ key: 'off', label: '拆掉位置编码', help: '所有位置提示清零。' }],
    compute: function (s) {
      var p = s.abl.off ? 0 : s.params.p;
      function run(names) {
        var V = names[0] === '小明' ? [[1, 0], [0, 1], [-1, -1]] : [[-1, -1], [0, 1], [1, 0]];
        V[2][1] += p;
        var scores = V.map(function (v) { return v[0] / Math.sqrt(2); });
        var w = softmax(scores);
        var out = [0, 0];
        w.forEach(function (wi, i) { out[0] += wi * V[i][0]; out[1] += wi * V[i][1]; });
        return { w: w, out: out };
      }
      var A = run(['小明', '借给', '妹妹']), B = run(['妹妹', '借给', '小明']);
      return { html: table(['句子', '注意力比例', '取回向量'], [
        ['小明借给妹妹', A.w.map(function (x) { return (x * 100).toFixed(1) + '%'; }).join(' / '), '[' + fmt(A.out[0], 4) + ', ' + fmt(A.out[1], 4) + ']'],
        ['妹妹借给小明', B.w.map(function (x) { return (x * 100).toFixed(1) + '%'; }).join(' / '), '[' + fmt(B.out[0], 4) + ', ' + fmt(B.out[1], 4) + ']']
      ]) + '<p class="rl-result-line">' + (p === 0 ? '位置关掉后，两句话的加权求和相同。词序换了，但加法不保留顺序。' : '位置加回第二格后，同一个人物在不同座位上的数字开始不同。') + '</p>' };
    },
    code: function (s) {
      return 'from math import exp, sqrt\nposition = ' + (s.abl.off ? 0 : fmt(s.params.p, 2)) + '\n# 对两种词序分别构造 V，再做 softmax(QK^T/sqrt(d)) V。\n# position=0 时，交换词序不会改变这份加权和。';
    },
    challenge: {
      question: '先预测：关掉位置后交换小明和妹妹，两句话的取回向量还一样吗？再打开“拆掉位置编码”验证。',
      applyLabel: '关掉位置',
      apply: function (s) { s.abl.off = true; s.params.p = 0; },
      check: function (s) { return { ok: s.abl.off || s.params.p === 0, text: s.abl.off || s.params.p === 0 ? '在这个简化算例里，两者都约为 [0.4359, 0.1440]。真实模型还有投影、掩码和多层计算，结论要限定在本实验。' : '先把位置提示关掉。' }; }
    }
  };

  defs['chapter-04'] = {
    title: '第 4 篇实验：把“讲”换成“读”，看变化传多远',
    intro: '句尾是“讲/读｜这个｜故事”。“这个”固定为 [4,0]，故事原来为 [1,1]。',
    watch: '#contextMix',
    params: [
      { key: 'read', label: '第 28 处：讲=0，读=1', min: 0, max: 1, step: 1, value: 0, digits: 0 },
      { key: 'add', label: '前两个词平均后加入多少', min: 0, max: 1, step: 0.05, value: 1 }
    ],
    presets: [{ label: '讲 [2,0]', set: { read: 0 } }, { label: '读 [0,2]', set: { read: 1 } }],
    ablations: [{ key: 'noNeighbor', label: '拆掉前邻信息', help: '当前位置只保留自己，不参考前面两个 Token。' }],
    compute: function (s) {
      var verb = s.params.read ? [0, 2] : [2, 0];
      var avg = [(verb[0] + 4) / 2, (verb[1] + 0) / 2];
      var add = s.abl.noNeighbor ? 0 : s.params.add;
      var out = [1 + avg[0] * add, 1 + avg[1] * add];
      return { html: table(['量', '数值'], [['讲/读', '[' + verb[0] + ', ' + verb[1] + ']'], ['与“这个”[4,0]平均', '[' + fmt(avg[0]) + ', ' + fmt(avg[1]) + ']'], ['故事更新后', '[' + fmt(out[0]) + ', ' + fmt(out[1]) + ']']]) };
    },
    code: function (s) { return 'verb = ' + (s.params.read ? '[0, 2]  # 读' : '[2, 0]  # 讲') + '\nthis = [4, 0]\navg = [(a+b)/2 for a,b in zip(verb, this)]\nstory = [1, 1]\nadd = ' + (s.abl.noNeighbor ? 0 : fmt(s.params.add, 2)) + '\nresult = [x + add*a for x,a in zip(story, avg)]'; },
    challenge: { question: '把“讲”换成“读”，并保持加入比例为 1。故事的新向量应该是多少？', applyLabel: '换成“读”', apply: function (s) { s.params.read = 1; s.params.add = 1; s.abl.noNeighbor = false; }, check: function (s) { var ok = s.params.read === 1 && Math.abs(s.params.add - 1) < .01 && !s.abl.noNeighbor; return { ok: ok, text: ok ? '对：邻居平均从 [3,0] 变成 [2,1]，故事从 [4,1] 变成 [3,2]。' : '先选“读”，加入比例设为 1，并恢复前邻信息。' }; } }
  };

  defs['chapter-05'] = {
    title: '第 5 篇实验：同一批资料，不同查询拿不同配比',
    intro: '“妹妹”是 [4,0]，“封面”是 [0,4]。拖动妹妹的占比，封面自动补足。',
    watch: '#mixSlider',
    params: [{ key: 'w', label: '妹妹占比', min: 0, max: 1, step: 0.05, value: 0.5 }],
    ablations: [{ key: 'fixedAverage', label: '拆掉按查询调比例', help: '不管当前在找什么，都退回全句平均。' }],
    compute: function (s) {
      var w = s.abl.fixedAverage ? 0.5 : s.params.w;
      return { html: bars([{ label: '妹妹', value: w, text: (w * 100).toFixed(0) + '%' }, { label: '封面', value: 1 - w, text: ((1 - w) * 100).toFixed(0) + '%', color: '#0f766e' }]) +
        '<p class="rl-result-line">取回向量：<b>[' + fmt(4 * w) + ', ' + fmt(4 * (1 - w)) + ']</b></p>' };
    },
    code: function (s) { var w = s.abl.fixedAverage ? .5 : s.params.w; return 'sister = [4, 0]\ncover = [0, 4]\nw = ' + fmt(w, 3) + '\nresult = [w*4, (1-w)*4]'; },
    challenge: { question: '处理“她”时，妹妹占比应该偏高还是偏低？处理“蓝色”时呢？分别试一次。', hint: '“她”要找人物；“蓝色”要找封面。', check: function (s) { return { ok: !s.abl.fixedAverage && (s.params.w > .7 || s.params.w < .3), text: '你已经能为不同需求手动调出不同配方。下一篇要解决的是：让电脑根据 Q 自己算这个比例。' }; } }
  };

  defs['chapter-06'] = {
    title: '第 6 篇实验：改 Q 的方向和长度',
    intro: '候选资料固定为妹妹 [4,0]、封面 [0,4]。点积同时受方向和长度影响。',
    watch: '#qAngleDemo',
    params: [{ key: 'x', label: 'Q 第一格', min: -2, max: 2, step: 0.1, value: 1 }, { key: 'y', label: 'Q 第二格', min: -2, max: 2, step: 0.1, value: 0 }],
    presets: [{ label: '她 [1,0]', set: { x: 1, y: 0 } }, { label: '蓝色 [0,1]', set: { x: 0, y: 1 } }],
    ablations: [{ key: 'normalize', label: '只看方向：把 Q 长度归一化', help: '归一化后，向量长短的影响被拿掉，只剩夹角。' }],
    compute: function (s) {
      var q = [s.params.x, s.params.y];
      if (s.abl.normalize) { var len = Math.hypot(q[0], q[1]) || 1; q = [q[0] / len, q[1] / len]; }
      var a = dot(q, [4, 0]), b = dot(q, [0, 4]);
      return { html: '<p>实际参与点积的 Q：<b>[' + fmt(q[0]) + ', ' + fmt(q[1]) + ']</b></p>' + bars([{ label: '妹妹', value: a }, { label: '封面', value: b, color: '#0f766e' }]) };
    },
    code: function (s) { return 'q = [' + fmt(s.params.x) + ', ' + fmt(s.params.y) + ']\n# 可选：长度归一化\nscores = [q[0]*4, q[1]*4]'; },
    challenge: { question: '把 Q 换成“蓝色”的 [0,1]。谁的分数变成 4，谁变成 0？如果把 Q 整体乘 3，排名会变吗？', applyLabel: '填入 [0,1]', apply: function (s) { s.params.x = 0; s.params.y = 1; s.abl.normalize = false; }, check: function (s) { var ok = Math.abs(s.params.x) < .01 && Math.abs(s.params.y - 1) < .01 && !s.abl.normalize; return { ok: ok, text: ok ? '对：妹妹 0 分，封面 4 分。整体放大只改变分差，不改变当前排名。' : '先填入蓝色的 Q。' }; } }
  };

  defs['chapter-07'] = {
    title: '第 7 篇实验：温度能不能让低分词反超？',
    intro: '固定分数 [4,0]。温度为正的时候，softmax 会保持原始分数的大小顺序。',
    watch: '#attentionStage',
    params: [{ key: 'a', label: '妹妹分数', min: -4, max: 8, step: 0.1, value: 4 }, { key: 'b', label: '封面分数', min: -4, max: 8, step: 0.1, value: 0 }, { key: 't', label: '温度 T', min: 0.1, max: 3, step: 0.1, value: 1 }],
    presets: [{ label: '原题 [4,0]', set: { a: 4, b: 0, t: 1 } }],
    ablations: [{ key: 'noExp', label: '拆掉指数，直接除以总和', help: '负分和零总和会让“比例”失去意义。' }],
    compute: function (s) {
      var p = softmax([s.params.a, s.params.b], s.params.t);
      var rawSum = s.params.a + s.params.b;
      var raw = rawSum ? [s.params.a / rawSum, s.params.b / rawSum] : [NaN, NaN];
      return { html: bars([{ label: '妹妹', value: p[0], text: (p[0] * 100).toFixed(1) + '%' }, { label: '封面', value: p[1], text: (p[1] * 100).toFixed(1) + '%', color: '#0f766e' }]) +
        (s.abl.noExp ? '<p class="rl-warn">直接除得到 [' + raw.map(function (x) { return isFinite(x) ? fmt(x) : '无法计算'; }).join(', ') + ']。负数比例或分母为 0 都会出问题。</p>' : '') };
    },
    code: function (s) { return 'from math import exp\ntemperature = ' + fmt(s.params.t, 2) + '\nscores = [' + fmt(s.params.a, 2) + ', ' + fmt(s.params.b, 2) + ']\ne = [exp(x/temperature) for x in scores]\np = [x/sum(e) for x in e]\nprint(p)'; },
    challenge: { question: '妹妹 4 分、封面 0 分。只调正温度，能不能让封面概率超过妹妹？', hint: 'T 越大，分布越平；T 趋近无穷时，两边趋近各 50%，但顺序不会反过来。', applyLabel: '恢复 4 和 0', apply: function (s) { s.params.a = 4; s.params.b = 0; }, check: function (s) { var ok = s.params.a > s.params.b; return { ok: ok, text: ok ? '不能。只要 T>0，exp(a/T) 与 exp(b/T) 的大小关系不变，封面最多被拉到接近一半。' : '你改了原始分数；这已经不是“只调温度”的挑战了。' }; } }
  };

  defs['chapter-08'] = {
    title: '第 8 篇实验：正查反查为什么会死锁',
    intro: '同一组输入分别当 Q 和 K。选择“拆开 K”后，使用正文的教学变换 [a,b]→[b,-a]。',
    watch: '#queryKeyDemo',
    params: [{ key: 'splitK', label: 'K 的算法', options: [{ label: '拆开：K=[b,-a]', value: 1 }, { label: '不拆开：K=原向量', value: 0 }], value: 1 }],
    ablations: [{ key: 'sharedK', label: '拆掉独立的 Key，正查反查共用同一向量', help: '勾选后 K=X，正反查只是交换点积顺序，分数相同。' }],
    compute: function (s) {
      var split = s.abl.sharedK ? 0 : Number(s.params.splitK);
      var X = { '小明': [1, 0], '借给': [0, 1], '妹妹': [-1, -1] };
      function k(v) { return split ? [v[1], -v[0]] : v; }
      function score(q, target) { return dot(X[q], k(X[target])); }
      var rows = [
        ['小明做了什么', score('小明', '借给'), score('小明', '妹妹'), score('小明', '借给') > score('小明', '妹妹')],
        ['书借给谁', score('借给', '妹妹'), score('借给', '小明'), score('借给', '妹妹') > score('借给', '小明')],
        ['谁借给她', score('妹妹', '小明'), score('妹妹', '借给'), score('妹妹', '小明') > score('妹妹', '借给')]
      ];
      return { html: table(['问题', '希望靠前', '另一处', '是否通过'], rows.map(function (r) { return [r[0], fmt(r[1]), fmt(r[2]), r[3] ? '通过' : '没过/打平']; })) };
    },
    code: function (s) { var split = s.abl.sharedK ? 0 : Number(s.params.splitK); return 'def k(v):\n    a, b = v\n    return [b, -a] if ' + split + ' else [a, b]\n# 小明Q=[1,0]，借给Q=[0,1]，妹妹Q=[-1,-1]'; },
    challenge: { question: '先勾选“拆掉独立的 Key”，看三道题里的循环矛盾；再取消勾选，使用 [a,b]→[b,-a]，检查是否三道都过。', check: function (s) { var split = !s.abl.sharedK && Number(s.params.splitK); return { ok: !!split, text: split ? '这组固定变换让三道题都过了。它仍是教学特例；第 10 篇会把它写成可学习的系数矩阵。' : '当前 K=X。第二题和第三题过不了，A>B>C>A 的死结还在。' }; } }
  };

  defs['chapter-09'] = {
    title: '第 9 篇实验：注意力不变，只改 V',
    intro: '分数固定为 [1,-1]，注意力约为 [0.881,0.119]。修改 V 的格子，观察取回内容怎样变。',
    watch: '#qkvDemo',
    params: [
      { key: 'v00', label: '借给 V 第一格', min: -2, max: 2, step: 0.1, value: 0 },
      { key: 'v01', label: '借给 V 第二格', min: -2, max: 2, step: 0.1, value: 1 },
      { key: 'v10', label: '妹妹 V 第一格', min: -2, max: 2, step: 0.1, value: -1 },
      { key: 'v11', label: '妹妹 V 第二格', min: -2, max: 2, step: 0.1, value: -1 }
    ],
    ablations: [{ key: 'useKAsV', label: '拆掉独立的 V，直接用 K 取回', help: '这会把“用来匹配的线索”和“真正取走的内容”混在一起。' }],
    compute: function (s) {
      var w = softmax([1, -1]);
      var V = s.abl.useKAsV ? [[1, 0], [-1, 1]] : [[s.params.v00, s.params.v01], [s.params.v10, s.params.v11]];
      var out = [0, 0];
      w.forEach(function (wi, i) { out[0] += wi * V[i][0]; out[1] += wi * V[i][1]; });
      return { html: '<p>注意力比例：<b>[' + w.map(function (x) { return fmt(x, 3); }).join(', ') + ']</b>（改 V 不会改变它）</p>' +
        table(['位置', 'V'], [['借给', '[' + fmt(V[0][0]) + ', ' + fmt(V[0][1]) + ']'], ['妹妹', '[' + fmt(V[1][0]) + ', ' + fmt(V[1][1]) + ']']]) +
        '<p class="rl-result-line">输出：<b>[' + fmt(out[0], 3) + ', ' + fmt(out[1], 3) + ']</b></p>' };
    },
    code: function (s) { return 'from math import exp\na = [exp(1), exp(-1)]\nw = [x/sum(a) for x in a]\nV = [[' + [s.params.v00, s.params.v01].map(function (x) { return fmt(x, 2); }).join(', ') + '], [' + [s.params.v10, s.params.v11].map(function (x) { return fmt(x, 2); }).join(', ') + ']]\nout = [sum(w[i]*V[i][j] for i in range(2)) for j in range(2)]'; },
    challenge: { question: '只把“借给”的 V 第二格从 1 改成 2。注意力比例变了吗？输出第二格变成多少？', applyLabel: 'V[0,1]=2', apply: function (s) { s.params.v01 = 2; s.abl.useKAsV = false; }, check: function (s) { var ok = Math.abs(s.params.v01 - 2) < .01 && !s.abl.useKAsV; return { ok: ok, text: ok ? '比例仍是 [0.881,0.119]，第二格约为 1.642。Q/K 决定看谁，V 决定拿走什么。' : '把 V[0,1] 调成 2，并恢复独立 V。' }; } }
  };

  window.ResearchLabDefs = defs;
})();
