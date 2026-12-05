/* 前言和第 1—9 篇实验配置。数字优先沿用正文的课堂简化算例。 */
(function () {
  'use strict';
  var R = window.ResearchLab;
  var fmt = R.fmt, table = R.table, bars = R.bars, softmax = R.softmax, dot = R.dot;
  var defs = {};

  function vec(xs, d) { return '[' + xs.map(function (x) { return fmt(x, d === undefined ? 3 : d); }).join(', ') + ']'; }
  function codeNum(x) {
    if (typeof x === 'number' && Number.isFinite(x)) return String(x);
    return JSON.stringify(x);
  }

  defs.preface = {
    title: '前言实验：三个权重能不能凑出 [0,0]',
    intro: '上面的滑块会自动把三个权重补成总和 1。这里可以精确填数，也可以把“妹妹”从句子里拿掉。',
    watch: '#twoFacesDemo',
    params: [
      { key: 'ming', label: '小明权重', min: 0, max: 1, step: 0.01, value: 0.2 },
      { key: 'jie', label: '借给权重', min: 0, max: 1, step: 0.01, value: 0.3 },
      { key: 'mei', label: '妹妹权重', min: 0, max: 1, step: 0.01, value: 0.5 }
    ],
    presets: [{ label: '各占三分之一', set: { ming: 1 / 3, jie: 1 / 3, mei: 1 / 3 }, abl: { removeMei: false } }],
    ablations: [{ key: 'removeMei', label: '删掉“妹妹”', help: '句子里没有这个词，它的向量不能再参与加权。' }],
    compute: function (s) {
      var V = { ming: [1, 0], jie: [0, 1], mei: [-1, -1] };
      var keys = s.abl.removeMei ? ['ming', 'jie'] : ['ming', 'jie', 'mei'];
      var rawSum = keys.reduce(function (a, k) { return a + s.params[k]; }, 0);
      var labels = { ming: '小明', jie: '借给', mei: '妹妹' };
      if (rawSum <= 1e-12) {
        return {
          valid: false,
          html: '<p class="rl-warn">当前保留下来的权重都是 0。非负权重之和必须大于 0 才能归一化；0/0 没有定义，不能把它当成 [0,0]。</p>',
          out: null,
          obs: [
            { label: '参与的词', value: keys.map(function (k) { return labels[k]; }).join('、') },
            { label: '归一化', value: '无法计算（总权重为 0）' }
          ]
        };
      }
      var w = {};
      keys.forEach(function (k) { w[k] = s.params[k] / rawSum; });
      var out = [0, 0];
      keys.forEach(function (k) { for (var j = 0; j < 2; j++) out[j] += w[k] * V[k][j]; });
      return {
        valid: true,
        html: bars(keys.map(function (k) { return { label: labels[k], value: w[k], text: (w[k] * 100).toFixed(1) + '%' }; })) +
          '<p class="rl-result-line">加权结果：<b>' + vec(out, 4) + '</b></p>',
        out: out,
        obs: [
          { label: '参与的词', value: keys.map(function (k) { return labels[k]; }).join('、') },
          { label: '加权结果第一格', value: fmt(out[0], 4) },
          { label: '加权结果第二格', value: fmt(out[1], 4) }
        ]
      };
    },
    code: function (s) {
      return 'weights_input = [' + [s.params.ming, s.params.jie, s.params.mei].map(codeNum).join(', ') + ']\n' +
        'remove_meimei = ' + (s.abl.removeMei ? 'True' : 'False') + '\n' +
        'vectors = [[1, 0], [0, 1], [-1, -1]]\n' +
        'names = ["小明", "借给", "妹妹"]\n' +
        'active = [0, 1] if remove_meimei else [0, 1, 2]\n' +
        'total = sum(weights_input[i] for i in active)\n' +
        'print("参与的词：", [names[i] for i in active])\n' +
        'if total <= 0:\n' +
        '    print("总权重为 0，无法归一化；0/0 没有定义。")\n' +
        'else:\n' +
        '    weights = {i: weights_input[i] / total for i in active}\n' +
        '    result = [sum(weights[i] * vectors[i][j] for i in active) for j in range(2)]\n' +
        '    print("归一化权重：", [round(weights[i], 4) for i in active])\n' +
        '    print("加权结果：", [round(x, 4) for x in result])';
    },
    goal: {
      question: '只调三个词的权重，让结果尽量接近 [0,0]。做到后再想：如果删掉“妹妹”，还能做到吗？',
      hint: '三个向量要互相抵消。小明和借给都是非负坐标，只有妹妹往负方向拉。',
      applyLabel: '填入三分之一',
      apply: function (s) { s.params.ming = s.params.jie = s.params.mei = 1 / 3; s.abl.removeMei = false; },
      check: function (s, r) {
        var ok = !s.abl.removeMei && r.out && r.out.every(function (x) { return Math.abs(x) < 0.03; });
        if (s.abl.removeMei) return { ok: false, text: '删掉妹妹后，只剩 [1,0] 和 [0,1]。权重不为负，第一格和第二格没法同时被抵消成 0。' };
        return { ok: ok, text: ok ? '对。三者各占约三分之一时，[1,0]+[0,1]+[-1,-1] 正好抵消。' : '还没到。先让三个权重相等，再看两格是不是都接近 0。' };
      }
    }
  };

  defs['chapter-01'] = {
    title: '第 1 篇实验：自己决定合并几轮',
    intro: '这里演示的是“学规则”：在给定语料（“故事书”3 次、“故事会”1 次）上统计合并，第一轮先合“故｜事”，第二轮再合“故事｜书”。学好之后拿规则去切没见过的新句子，是另一阶段；切出的“故事”仍查词表编号 11。',
    watch: '#bpeDemo',
    params: [{ key: 'rounds', label: 'BPE 合并轮数', min: 0, max: 2, step: 1, value: 0, digits: 0 }],
    presets: [{ label: '逐字切开', set: { rounds: 0 }, abl: { noMerge: true } }, { label: '合并两轮', set: { rounds: 2 }, abl: { noMerge: false } }],
    ablations: [{ key: 'noMerge', label: '拆掉合并器', value: true, help: '一个汉字就是一个 Token，不再统计相邻组合。' }],
    compute: function (s) {
      var noMerge = !!s.abl.noMerge;
      var rounds = noMerge ? 0 : Math.round(s.params.rounds);
      var tokens = rounds === 0 ? ['故', '事', '书', '故', '事', '会'] : rounds === 1 ? ['故事', '书', '故事', '会'] : ['故事书', '故事', '会'];
      var stopNote;
      var stopReason;
      if (noMerge) {
        stopNote = '<p class="rl-note">合并器已拆掉：不统计相邻频率，也不做任何合并。</p>';
        stopReason = '合并器关闭';
      } else if (rounds >= 2) {
        stopNote = '<p class="rl-note">停止原因：约定的 2 轮已经走完，是“轮数预算用完”，不是“故事｜会”频率不合格。这台简单合并器没有最低频率门槛；第二轮后“故事｜会”仍相邻 1 次，若允许再跑一轮，它会被合成“故事会”。频率只决定谁先被合并；什么时候停，可以由轮数、频率阈值或“没有相邻对了”分别决定。</p>';
        stopReason = '到约定轮数（预算停止）';
      } else {
        stopNote = '<p class="rl-note">当前是第 ' + rounds + ' 轮，还没走完约定的 2 轮。</p>';
        stopReason = '进行中（预算 2 轮）';
      }
      return {
        html: '<p class="rl-result-line rl-token-line">' + tokens.map(function (t) { return '<span class="rl-token">' + t + '</span>'; }).join('<span class="rl-token-sep">|</span>') + '</p>' +
          table(['轮次', '这一轮做什么'], [['0', '逐字切开'], ['1', '“故｜事”相邻 4 次，先合成故事'], ['2', '“故事｜书”相邻 3 次，再合成故事书']].slice(0, rounds + 1)) +
          stopNote,
        obs: [{ label: '合并轮数', value: rounds }, { label: '停止原因', value: stopReason }, { label: '两个词的切分', value: tokens.join(' / ') }]
      };
    },
    code: function (s) {
      var rounds = s.abl.noMerge ? 0 : Math.round(s.params.rounds);
      return 'from collections import Counter\n\n' +
        'corpus = [list("故事书") for _ in range(3)] + [list("故事会")]\n' +
        'rounds = ' + rounds + '\n' +
        'for _ in range(rounds):\n' +
        '    pairs = Counter()\n' +
        '    for word in corpus:\n' +
        '        pairs.update(zip(word, word[1:]))\n' +
        '    if not pairs:\n' +
        '        break\n' +
        '    pair = max(pairs, key=pairs.get)\n' +
        '    merged = pair[0] + pair[1]\n' +
        '    for i, word in enumerate(corpus):\n' +
        '        next_word, j = [], 0\n' +
        '        while j < len(word):\n' +
        '            if j < len(word) - 1 and (word[j], word[j + 1]) == pair:\n' +
        '                next_word.append(merged); j += 2\n' +
        '            else:\n' +
        '                next_word.append(word[j]); j += 1\n' +
        '        corpus[i] = next_word\n' +
        'print("合并轮数：", rounds)\n' +
        'print(["|".join(word) for word in corpus])';
    },
    goal: {
      question: '如果目标是让“故事书”成为一个 Token，至少要合并几轮？“故事会”会不会也被自动当成一个完整词？',
      hint: '先合“故事”，第二轮才有“故事｜书”。统计频率不等于理解词义。',
      check: function (s) {
        var r = s.abl.noMerge ? 0 : s.params.rounds;
        return { ok: r >= 2 && !s.abl.noMerge, text: r >= 2 ? '对，两轮后“故事书”成了一个 Token。“故事会”没继续合，不是频率不够或不合格：这台演示没有最低频率门槛，而是约定的两轮已经用完；前两轮“故｜事”4 次、“故事｜书”3 次，都排在“故事｜会”1 次前面。若再给一轮，剩下的“故事｜会”会被合并。频率决定先后，停止原因（轮数预算、频率阈值或没有相邻对）要另外说清。' : '再把合并轮数加到 2，并恢复合并器。' };
      }
    }
  };

  defs['chapter-02'] = {
    title: '第 2 篇实验：改一行向量，看编号和位置分开',
    intro: '下拉切换只做“查看”：显示词表里这一行的原始 E 值，不会被下面的滑杆改动。想亲手改数，先勾选“试改这一行（仅本实验）”。同一个 Token 无论出现在哪里，查的都是同一行。',
    watch: '#lookupTableDemo',
    params: [
      { key: 'token', label: '查看 Token（只读字典）', options: ['故事', '小明', '妹妹'], value: '故事' },
      { key: 'x', label: '试改第一格（需勾选试改才生效）', min: -3, max: 3, step: 0.1, value: 1 },
      { key: 'y', label: '试改第二格（需勾选试改才生效）', min: -3, max: 3, step: 0.1, value: 1 }
    ],
    presets: [
      { label: '查看故事 [1,1]', set: { token: '故事', x: 1, y: 1 }, abl: { idOnly: false, edit: false } },
      { label: '试改故事为 [2,2]', set: { token: '故事', x: 2, y: 2 }, abl: { idOnly: false, edit: true } },
      { label: '查看妹妹 [1,2]', set: { token: '妹妹', x: 1, y: 2 }, abl: { idOnly: false, edit: false } }
    ],
    ablations: [
      { key: 'edit', label: '试改这一行（仅本实验临时覆盖）', help: '勾选后，两格滑杆的数值才会写入；这不会改动真实词表，也不影响其他位置的同一个 Token。' },
      { key: 'idOnly', label: '只用编号当数字', help: '编号能查找，但编号大小不表示词义或重要性。' }
    ],
    compute: function (s) {
      var ids = { 小明: 2, 妹妹: 17, 故事: 11 };
      var dict = { 小明: [1, 0], 妹妹: [1, 2], 故事: [1, 1] };
      var pos = { 小明: '第 3 个词（本句只出现一次）', 妹妹: '第 20 个词（本句只出现一次）', 故事: '第 13、30 个词（同一个词出现两次）' };
      // 用大白话讲清每个词在本句出现几次、改词表行会影响哪里；位置按 1 基数给读者看。
      var sharedPos = {
        故事: '“故事”在这句话里出现两次：第 13 个位置和第 30 个位置（换成代码从 0 数，是第 12、29 行）。这两个位置查的是词表里同一行 E[11]，所以只要改这一行，第 13、30 行会一起变成新数。',
        妹妹: '“妹妹”在这句话里只出现一次（第 20 个位置）。“共用一行”是查词表时的规矩：同一个词不管出现几次，起点都来自同一行。想直接看到“改一处、好几处一起变”，切到在句中重复出现的“故事”更直观。',
        小明: '“小明”在这句话里只出现一次（第 3 个位置）。想看同一个词在多个位置共用一行，切到重复出现的“故事”（第 13、30 个位置）。'
      };
      var t = s.params.token, id = ids[t], base = dict[t];
      var idOnly = !!s.abl.idOnly;
      var edit = !!s.abl.edit && !idOnly;
      var shown, status, note = '';
      if (idOnly) {
        shown = [id];
        status = '只用编号当数字';
      } else if (edit) {
        shown = [s.params.x, s.params.y];
        var changed = Math.abs(s.params.x - base[0]) > 1e-9 || Math.abs(s.params.y - base[1]) > 1e-9;
        status = changed ? '已临时覆盖（词表原行为 ' + vec(base, 2) + '）' : '试改开关已开，但当前值与原行相同';
        if (changed) note = '<p style="color:#b45309;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:6px 10px">本实验临时把 E[' + id + '] 覆盖成 ' + vec(shown, 2) + '。这只在当前练习里生效，不会写回真实词表，也不会影响别的 Token。</p>';
      } else {
        shown = base;
        status = '字典原行（只读）';
        note = '<p class="rl-note">当前是查看模式：无论下面两格滑杆停在哪，E[' + id + '] 都读词表原值 ' + vec(base, 2) + '。要让滑杆数值生效，请勾选“试改这一行”。</p>';
      }
      if (!idOnly && sharedPos[t]) note += '<p class="rl-note">' + sharedPos[t] + '</p>';
      var eLabel = idOnly ? '编号数字' : '起始向量 E[' + id + ']';
      return {
        html: note + table(['项目', '值'], [['Token', t], ['编号（从 0 开始）', id], [eLabel, vec(shown, 2)], ['来源/状态', status], ['在原句中的位置', pos[t]]]),
        obs: [
          { label: 'Token', value: t },
          { label: '编号', value: id },
          { label: '共用向量', value: vec(shown, 2) }
        ]
      };
    },
    code: function (s) {
      var t = s.params.token;
      var head = 'token = "' + t + '"\n' +
        'token_id = {"小明": 2, "妹妹": 17, "故事": 11}\n' +
        'embedding_table = {\n' +
        '    "小明": [1, 0], "妹妹": [1, 2], "故事": [1, 1]\n' +
        '}\n';
      if (s.abl.idOnly) {
        return head + 'print(token, token_id[token], token_id[token])  # 只用编号当数字';
      }
      if (!s.abl.edit) {
        return head + '# 查看模式：只读字典，不做覆盖\nprint(token, token_id[token], embedding_table[token])';
      }
      var num = function (v) { v = Math.round(v * 1e9) / 1e9; return String(Object.is(v, -0) ? 0 : v); };
      return head + '# 试改模式：仅在本实验临时覆盖这一行\n' +
        'embedding_table[token] = [' + num(s.params.x) + ', ' + num(s.params.y) + ']\n' +
        'print(token, token_id[token], embedding_table[token])';
    },
    goal: {
      question: '先在查看模式选“故事”，确认读到词表原行 [1,1]，并看清它在第 13、30 个位置出现两次。再勾选试改，把它改成任意一个和 [1,1] 不同的数（比如 [2,2]，别的也行），观察这两个位置是不是一起变。',
      applyLabel: '勾选试改并填入 [2,2]',
      apply: function (s) { s.params.token = '故事'; s.params.x = 2; s.params.y = 2; s.abl.idOnly = false; s.abl.edit = true; },
      check: function (s) {
        var fmtN = function (v) { return String(Math.round(v * 100) / 100); };
        if (s.abl.idOnly) return { ok: false, text: '先关掉“只用编号当数字”，回到二维向量。' };
        if (s.params.token !== '故事') return { ok: false, text: '这一步先用在第 13、30 个位置出现两次的“故事”。在下拉里选它，再勾选试改。' };
        if (!s.abl.edit) return { ok: false, text: '现在是只读查看模式，滑杆不会改字典。先勾选“试改这一行”，再把故事改成任意一个不是 [1,1] 的数。' };
        var changed = Math.abs(s.params.x - 1) > 0.01 || Math.abs(s.params.y - 1) > 0.01;
        if (!changed) return { ok: false, text: '现在还是原值 [1,1]。把它改成任意别的数（比如 [2,2]），才算亲手改过一次。' };
        return { ok: true, text: '对。你把 E[11] 从 [1,1] 临时改成 [' + fmtN(s.params.x) + ',' + fmtN(s.params.y) + ']，第 13、30 行因为查的是同一行，会一起变成这个数。同一个词不管在句中出现几次，起点都共用词表里的一行；位置和周围词带来的区别，后面再一步步加进去。' };
      }
    }
  };

  defs['chapter-03'] = {
    mount: false,
    title: '第 3 篇实验（已归档）：关掉位置，交换两个人',
    intro: '这个实验借用了后面才会发明的匹配分数和加权汇总，且妹妹的教学向量与第 3 篇正文不同。先从第 3 篇主线撤下，等讲到对应计算时再作为回访实验启用。',
    prediction: { key: 'order_without_position', question: '先猜：关掉位置提示，只交换两个词，两句话的取回向量会怎样？', options: [{value:'same',label:'完全相同'},{value:'different',label:'会不同'},{value:'unsure',label:'还不确定'}], after: '猜完再动手。若 Q/K/V 都不含位置，加权求和不认词序。' },
    watch: '#positionCodeDemo',
    params: [{ key: 'p', label: '位置提示强度', min: 0, max: 1, step: 0.05, value: 1 }],
    presets: [{ label: '关掉位置', set: { p: 0 }, abl: { off: true } }, { label: '恢复位置', set: { p: 1 }, abl: { off: false } }],
    ablations: [{ key: 'off', label: '拆掉位置编码', help: '所有位置提示清零。' }],
    compute: function (s) {
      var p = s.abl.off ? 0 : s.params.p;
      function run(first) {
        var V = first === '小明' ? [[1, 0], [0, 1], [-1, -1]] : [[-1, -1], [0, 1], [1, 0]];
        V[2][1] += p;
        var scores = V.map(function (v) { return v[0] / Math.sqrt(2); });
        var w = softmax(scores);
        var out = [0, 0];
        w.forEach(function (wi, i) { out[0] += wi * V[i][0]; out[1] += wi * V[i][1]; });
        return { w: w, out: out };
      }
      var A = run('小明'), B = run('妹妹');
      return {
        html: table(['句子', '注意力比例', '取回向量'], [
          ['小明借给妹妹', A.w.map(function (x) { return (x * 100).toFixed(1) + '%'; }).join(' / '), vec(A.out, 4)],
          ['妹妹借给小明', B.w.map(function (x) { return (x * 100).toFixed(1) + '%'; }).join(' / '), vec(B.out, 4)]
        ]) + '<p class="rl-result-line">' + (p === 0 ? '位置关掉后，两句话的加权求和相同。词序换了，但加法不保留顺序。' : '位置加回第二格后，同一个人物在不同座位上的数字开始不同。') + '</p>',
        obs: [
          { label: '位置强度', value: fmt(p, 2) },
          { label: '原句第二格', value: fmt(A.out[1], 4) },
          { label: '交换句第二格', value: fmt(B.out[1], 4) }
        ]
      };
    },
    code: function (s) {
      return 'from math import exp, sqrt\n\nposition = ' + (s.abl.off ? 0 : fmt(s.params.p, 2)) + '\n\ndef run(first):\n' +
        '    if first == "小明":\n' +
        '        V = [[1, 0], [0, 1], [-1, -1]]\n' +
        '    else:\n' +
        '        V = [[-1, -1], [0, 1], [1, 0]]\n' +
        '    V[2][1] += position\n' +
        '    ex = [exp(v[0] / sqrt(2)) for v in V]\n' +
        '    w = [x / sum(ex) for x in ex]\n' +
        '    out = [sum(w[i] * V[i][j] for i in range(3)) for j in range(2)]\n' +
        '    return w, out\n\n' +
        'for sentence, first in [("小明借给妹妹", "小明"), ("妹妹借给小明", "妹妹")]:\n' +
        '    w, out = run(first)\n' +
        '    print(sentence, [round(x, 4) for x in w], [round(x, 4) for x in out])';
    },
    goal: {
      question: '先预测：关掉位置后交换小明和妹妹，两句话的取回向量还一样吗？再打开“拆掉位置编码”验证。',
      applyLabel: '关掉位置',
      apply: function (s) { s.abl.off = true; s.params.p = 0; },
      check: function (s, r) {
        var off = s.abl.off || s.params.p === 0;
        var same = r.obs && Math.abs(parseFloat(r.obs[1].value) - parseFloat(r.obs[2].value)) < 0.001;
        return { ok: off && same, text: off ? '在这个简化算例里，两者都约为 [0.4359, 0.1440]。真实模型还有投影、掩码和多层计算，结论要限定在本实验。' : '先把位置提示关掉。' };
      }
    }
  };

  defs['chapter-04'] = {
    title: '第 4 篇实验：把“讲”换成“读”，看变化传多远',
    intro: '句尾是“讲/读｜这个｜故事”。“这个”固定为 [4,0]，故事原来为 [1,1]。',
    watch: '#talkReadDemo',
    params: [
      { key: 'read', label: '第 28 处：讲=0，读=1', min: 0, max: 1, step: 1, value: 0, digits: 0 },
      { key: 'add', label: '前两个词平均后加入多少', min: 0, max: 1, step: 0.05, value: 1 }
    ],
    presets: [{ label: '讲 [2,0]', set: { read: 0 }, abl: { noNeighbor: false } }, { label: '读 [0,2]', set: { read: 1 }, abl: { noNeighbor: false } }],
    ablations: [{ key: 'noNeighbor', label: '拆掉前邻信息', help: '当前位置只保留自己，不参考前面两个 Token。' }],
    compute: function (s) {
      var verb = s.params.read ? [0, 2] : [2, 0];
      var avg = [(verb[0] + 4) / 2, (verb[1] + 0) / 2];
      var add = s.abl.noNeighbor ? 0 : s.params.add;
      var out = [1 + avg[0] * add, 1 + avg[1] * add];
      return {
        html: table(['量', '数值'], [['讲/读', vec(verb, 0)], ['与“这个”[4,0]平均', vec(avg, 2)], ['故事更新后', vec(out, 2)]]),
        out: out,
        obs: [{ label: '动词向量', value: vec(verb, 0) }, { label: '邻居平均', value: vec(avg, 2) }, { label: '故事更新后', value: vec(out, 2) }]
      };
    },
    code: function (s) {
      return 'verb = ' + (s.params.read ? '[0, 2]  # 读' : '[2, 0]  # 讲') + '\n' +
        'this_word = [4, 0]\n' +
        'avg = [(a + b) / 2 for a, b in zip(verb, this_word)]\n' +
        'story = [1, 1]\n' +
        'add = ' + (s.abl.noNeighbor ? 0 : fmt(s.params.add, 2)) + '\n' +
        'result = [x + add * a for x, a in zip(story, avg)]\n' +
        'print("邻居平均：", avg)\nprint("故事更新后：", [round(x, 4) for x in result])';
    },
    goal: {
      question: '把“讲”换成“读”，并保持加入比例为 1。故事的新向量应该是多少？',
      applyLabel: '换成“读”',
      apply: function (s) { s.params.read = 1; s.params.add = 1; s.abl.noNeighbor = false; },
      check: function (s, r) {
        var ok = s.params.read === 1 && Math.abs(s.params.add - 1) < .01 && !s.abl.noNeighbor && r.out && Math.abs(r.out[0] - 3) < .01 && Math.abs(r.out[1] - 2) < .01;
        return { ok: ok, text: ok ? '对：邻居平均从 [3,0] 变成 [2,1]，故事从 [4,1] 变成 [3,2]。' : '先选“读”，加入比例设为 1，并恢复前邻信息。' };
      }
    }
  };

  defs['chapter-05'] = {
    title: '第 5 篇实验：同一批资料，不同查询拿不同配比',
    intro: '这里只保留两个候选：“妹妹” [4,0]、“封面” [0,4]。拖动妹妹的占比，封面自动补足。所谓“平分”是在当前这两个候选中各给一半；若把句中其他人也加回候选，人数和每份比例都要重新分配，不是永远一人一半。',
    watch: '#mixSliderDemo',
    params: [{ key: 'w', label: '妹妹占比', min: 0, max: 1, step: 0.05, value: 0.5 }],
    presets: [{ label: '找妹妹：80%', set: { w: .8 }, abl: { fixedAverage: false } }, { label: '找封面：20%', set: { w: .2 }, abl: { fixedAverage: false } }],
    ablations: [{ key: 'fixedAverage', label: '拆掉按查询调比例，在两人中平分', help: '不管当前在找什么，都在妹妹、封面这两个当前候选中各给一半（[2,2]）。这不是全句 31 行的平均；加回更多候选后要重新分配。' }],
    compute: function (s) {
      var w = s.abl.fixedAverage ? 0.5 : s.params.w;
      var out = [4 * w, 4 * (1 - w)];
      return {
        html: bars([{ label: '妹妹', value: w, text: (w * 100).toFixed(0) + '%' }, { label: '封面', value: 1 - w, text: ((1 - w) * 100).toFixed(0) + '%', color: '#0f766e' }]) +
          '<p class="rl-result-line">取回向量：<b>' + vec(out, 2) + '</b></p>',
        obs: [{ label: '妹妹占比', value: (w * 100).toFixed(0) + '%' }, { label: '封面占比', value: ((1 - w) * 100).toFixed(0) + '%' }, { label: '取回向量', value: vec(out, 2) }]
      };
    },
    code: function (s) {
      var w = s.abl.fixedAverage ? .5 : s.params.w;
      return 'sister = [4, 0]\ncover = [0, 4]\nw = ' + fmt(w, 3) + '\nresult = [w * sister[0] + (1-w) * cover[0],\n' +
        '          w * sister[1] + (1-w) * cover[1]]\nprint([round(x, 4) for x in result])';
    },
    goal: {
      question: '处理“她”时，把妹妹占比调到 70% 以上；再处理“蓝色”，把妹妹占比降到 30% 以下。先完成当前这一次。',
      hint: '“她”要找人物；“蓝色”要找封面。',
      check: function (s) {
        if (s.abl.fixedAverage) return { ok: false, text: '现在固定成妹妹、封面两人各半，查询不能改变配比。先恢复“按查询调比例”。' };
        if (s.params.w >= .7) return { ok: true, text: '这一组达到 70% 及以上，更适合“她”。再把滑块降到 30% 及以下，模拟“蓝色”的查询。' };
        if (s.params.w <= .3) return { ok: true, text: '这一组达到 30% 及以下，更适合“蓝色”。同一个资料柜，查询不同，拿走的比例也不同。' };
        return { ok: false, text: '当前仍在中间区域。“她”试 70% 以上，“蓝色”试 30% 以下。' };
      }
    }
  };

  defs['chapter-06'] = {
    title: '第 6 篇实验：改 Q 的方向和长度',
    intro: '候选资料固定为妹妹 [4,0]、封面 [0,4]。点积同时受方向和长度影响。',
    watch: '#qAngleDemo',
    params: [{ key: 'x', label: 'Q 第一格', min: -5, max: 5, step: 0.1, value: 1 }, { key: 'y', label: 'Q 第二格', min: -5, max: 5, step: 0.1, value: 0 }],
    presets: [{ label: '她 [1,0]', set: { x: 1, y: 0 }, abl: { normalize: false } }, { label: '蓝色 [0,1]', set: { x: 0, y: 1 }, abl: { normalize: false } }, { label: '放大3倍 [3,0]', set: { x: 3, y: 0 }, abl: { normalize: false } }],
    ablations: [{ key: 'normalize', label: '只看方向：把 Q 长度归一化', help: '归一化后，向量长短的影响被拿掉，只剩夹角。' }],
    compute: function (s) {
      var rawQ = [s.params.x, s.params.y];
      var q = rawQ.slice();
      var zeroLen = Math.hypot(q[0], q[1]) < 1e-12;
      if (s.abl.normalize) { var len = Math.hypot(q[0], q[1]) || 1; q = [q[0] / len, q[1] / len]; }
      var a = dot(q, [4, 0]), b = dot(q, [0, 4]);
      var zeroWarn = (s.abl.normalize && zeroLen) ? '<p style="color:#b45309;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:6px 10px">零向量没有方向：长度为 0，归一化后仍是 [0,0]。两个分数都是 0，表示“没有可取的方向”，不是“选了某个方向”。</p>' : '';
      return {
        html: zeroWarn + '<p>实际参与点积的 Q：<b>' + vec(q, 3) + '</b></p>' + bars([{ label: '妹妹', value: a }, { label: '封面', value: b, color: '#0f766e' }]),
        obs: [{ label: 'Q', value: vec(q, 3) }, { label: '妹妹分数', value: fmt(a, 3) }, { label: '封面分数', value: fmt(b, 3) }]
      };
    },
    code: function (s) {
      var num = function (v) { v = Math.round(v * 1e9) / 1e9; return String(Object.is(v, -0) ? 0 : v); };
      return 'from math import hypot\n\nq = [' + num(s.params.x) + ', ' + num(s.params.y) + ']\n' +
        'normalize = ' + (s.abl.normalize ? 'True' : 'False') + '\n' +
        'if normalize:\n    length = hypot(q[0], q[1])\n    if length == 0:\n        print("Q 是零向量，没有方向；归一化无定义，这里保持 [0, 0]")\n    else:\n        q = [x / length for x in q]\n' +
        'sister, cover = [4, 0], [0, 4]\n' +
        'scores = [q[0]*sister[0] + q[1]*sister[1], q[0]*cover[0] + q[1]*cover[1]]\n' +
        'print(q, [round(x, 10) for x in scores])';
    },
    goal: {
      question: '把 Q 换成“蓝色”的 [0,1]。谁的分数变成 4，谁变成 0？如果把 Q 整体乘 3，排名会变吗？',
      applyLabel: '填入 [0,1]',
      apply: function (s) { s.params.x = 0; s.params.y = 1; s.abl.normalize = false; },
      check: function (s, r) {
        var ok = Math.abs(s.params.x) < .01 && Math.abs(s.params.y - 1) < .01 && !s.abl.normalize && r.obs && r.obs[1].value === '0' && r.obs[2].value === '4';
        return { ok: ok, text: ok ? '对：妹妹 0 分，封面 4 分。整体放大只改变分差，不改变当前排名。' : '先填入蓝色的 Q，并关闭长度归一化。' };
      }
    }
  };

  defs['chapter-07'] = {
    title: '第 7 篇实验：温度能不能让低分词反超？',
    intro: '固定分数 [4,0]。温度为正的时候，softmax 会保持原始分数的大小顺序。',
    prediction: { key: 'temperature_reverse', question: '先猜：只要温度 T>0，降低温度能不能让低分候选反超高分？', options: [{value:'cannot',label:'不能，顺序不变'},{value:'can',label:'可能反超'},{value:'equal',label:'最终会相等'}], after: '去调 60/70/80/90% 几档目标。温度改变差距，不改变正温度下的大小顺序。' },
    watch: '#attentionStageDemo',
    params: [
      { key: 'target', label: '这一轮想验证的目标', options: [{ label: '妹妹达到 60%', value: 60 }, { label: '妹妹达到 70%', value: 70 }, { label: '妹妹达到 80%', value: 80 }, { label: '妹妹达到 90%', value: 90 }, { label: '证明封面不可能反超', value: 'impossible' }], value: 80 },
      { key: 'a', label: '妹妹分数', min: -4, max: 8, step: 0.1, value: 4 },
      { key: 'b', label: '封面分数', min: -4, max: 8, step: 0.1, value: 0 },
      { key: 't', label: '温度 T', min: 0.1, max: 20, step: 0.01, value: 1 }
    ],
    presets: [{ label: '原题 [4,0]，T=1', set: { a: 4, b: 0, t: 1 }, abl: { noExp: false } }, { label: 'T=3', set: { a: 4, b: 0, t: 3 }, abl: { noExp: false } }],
    ablations: [{ key: 'noExp', label: '拆掉指数，直接除以总和', help: '负分和零总和会让“比例”失去意义。' }],
    compute: function (s) {
      var p = softmax([s.params.a, s.params.b], s.params.t);
      var rawSum = s.params.a + s.params.b;
      var raw = rawSum ? [s.params.a / rawSum, s.params.b / rawSum] : [NaN, NaN];
      return {
        html: bars([{ label: '妹妹', value: p[0], text: (p[0] * 100).toFixed(1) + '%' }, { label: '封面', value: p[1], text: (p[1] * 100).toFixed(1) + '%', color: '#0f766e' }]) +
          (s.abl.noExp ? '<p class="rl-warn">直接除得到 [' + raw.map(function (x) { return isFinite(x) ? fmt(x) : '无法计算'; }).join(', ') + ']。负数比例或分母为 0 都会出问题。</p>' : ''),
        obs: [{ label: '温度', value: fmt(s.params.t, 2) }, { label: '妹妹概率', value: (p[0] * 100).toFixed(2) + '%' }, { label: '封面概率', value: (p[1] * 100).toFixed(2) + '%' }]
      };
    },
    code: function (s) {
      return 'from math import exp\n\ntemperature = ' + codeNum(s.params.t) + '\nscores = [' + codeNum(s.params.a) + ', ' + codeNum(s.params.b) + ']\n' +
        'ex = [exp(x / temperature) for x in scores]\nprob = [x / sum(ex) for x in ex]\nprint("softmax：", [round(x, 6) for x in prob])\n' +
        'total = sum(scores)\nif total:\n    print("直接除以总分：", [round(x / total, 6) for x in scores])\nelse:\n    print("总分为 0，直接除法没有合法的比例解释。")';
    },
    goal: {
      question: '先选一个目标概率，只调温度反推 T。再选“证明封面不可能反超”，连续试几个温度，解释为什么公式已经给出答案。',
      hint: '若 P=P妹妹，分差是 4，则 T=4 / ln(P/(1-P))。证明反超时看 P妹妹/P封面=e^(4/T)。',
      applyLabel: '恢复 4、0 和 T=1',
      apply: function (s) { s.params.a = 4; s.params.b = 0; s.params.t = 1; s.abl.noExp = false; },
      check: function (s, r) {
        var onlyTemperature = Math.abs(s.params.a - 4) < 1e-9 && Math.abs(s.params.b) < 1e-9 && !s.abl.noExp;
        if (!onlyTemperature) return { ok: false, text: '先保持原始分 [4,0]，并且不要拆掉指数；这一轮只研究温度。' };
        var pSister = parseFloat(r.obs[1].value) / 100;
        if (s.params.target === 'impossible') {
          if (s.params.t <= 1.01) return { ok: false, text: '先把温度调到 3、8 或更大，亲眼看概率怎样靠近一半。' };
          return { ok: pSister >= 0.5, text: '对。只要 T>0，e^(4/T)>1，所以妹妹概率始终大于封面；T 再大也只能逼近 50%，不能反超。' };
        }
        var target = Number(s.params.target) / 100;
        var expectedT = 4 / Math.log(target / (1 - target));
        if (Math.abs(pSister - target) <= 0.012) {
          return { ok: true, text: '达到约 ' + (target * 100).toFixed(0) + '%。对应 T≈' + expectedT.toFixed(2) + '。把 60%、70%、90% 也各试一次，看看目标越接近 50%，T 要怎样变化。' };
        }
        return { ok: false, text: '当前妹妹约 ' + (pSister * 100).toFixed(1) + '%。目标是 ' + (target * 100).toFixed(0) + '%；理论 T≈' + expectedT.toFixed(2) + '，可以在输入框直接填这个数。' };
      }
    }
  };

  defs['chapter-08'] = {
    title: '第 8 篇实验：正查反查为什么会死锁',
    intro: '同一组输入分别当 Q 和 K。选择“拆开 K”后，使用正文的教学变换 [a,b]→[b,-a]。',
    watch: '#queryKeyDemo',
    params: [{ key: 'splitK', label: 'K 的算法', options: [{ label: '拆开：K=[b,-a]', value: 1 }, { label: '不拆开：K=原向量', value: 0 }], value: 1 }],
    presets: [{ label: '拆开独立 K', set: { splitK: 1 }, abl: { sharedK: false } }, { label: '共用 K=X', set: { splitK: 0 }, abl: { sharedK: true } }],
    ablations: [{ key: 'sharedK', label: '拆掉独立的 Key，正查反查共用同一向量', value: false, help: '勾选后 K=X，正反查只是交换点积顺序，分数相同。', onChange: function (s, checked) { s.params.splitK = checked ? 0 : 1; } }],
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
      var sharedFail = split === 0 && rows.some(function (r) { return !r[3]; });
      return {
        html: table(['问题', '希望靠前', '另一处', '是否通过'], rows.map(function (r) { return [r[0], fmt(r[1]), fmt(r[2]), r[3] ? '通过' : '没过/打平']; })),
        obs: rows.map(function (r) { return { label: r[0], value: r[3] ? '通过（' + fmt(r[1]) + ' > ' + fmt(r[2]) + '）' : '未通过（' + fmt(r[1]) + ' vs ' + fmt(r[2]) + '）' }; }),
        visit: sharedFail ? { ch8SawSharedFail: true } : null
      };
    },
    code: function (s) {
      var split = s.abl.sharedK ? 0 : Number(s.params.splitK);
      return 'X = {"小明": [1, 0], "借给": [0, 1], "妹妹": [-1, -1]}\nsplit_k = ' + split + '\n\n' +
        'def key_vector(v):\n    a, b = v\n    return [b, -a] if split_k else [a, b]\n\n' +
        'def score(q, target):\n    k = key_vector(X[target])\n    return sum(x * y for x, y in zip(X[q], k))\n\n' +
        'checks = [("小明做了什么", "小明", "借给", "妹妹"),\n' +
        '          ("书借给谁", "借给", "妹妹", "小明"),\n' +
        '          ("谁借给她", "妹妹", "小明", "借给")]\n' +
        'for name, q, a, b in checks:\n' +
        '    print(name, score(q, a), score(q, b), score(q, a) > score(q, b))';
    },
    goal: {
      question: '第一步先切到“共用 K=X”，亲眼看三道题的循环矛盾；第二步再恢复独立 K=[b,-a]，让三道都过。只停在初始的正确终点、没看过共用失败，不算走完对照。',
      applyLabel: '恢复独立 K',
      requireChange: false,
      apply: function (s) { s.abl.sharedK = false; s.params.splitK = 1; },
      check: function (s, r) {
        s.flags = s.flags || {};
        var split = !s.abl.sharedK && Number(s.params.splitK) === 1;
        var allPass = r.obs && r.obs.every(function (x) { return x.value.indexOf('通过') === 0; });
        if (!split) {
          return { ok: false, text: '现在是共用 K=X。看上面三行分数：正反查只是交换点积顺序，“小明>借给、借给>妹妹、妹妹>小明”的循环要求没法同时成立。先确认这个死结，再切回“拆开独立 K”。' };
        }
        if (!allPass) {
          return { ok: false, text: '已经切回独立 K=[b,-a]，但三题还没全过。对照上面每一行的两个分数检查。' };
        }
        if (!s.flags.ch8SawSharedFail) {
          return { ok: false, text: '三题现在都过了，可这是打开实验时的初始状态，你还没看过“共用 K”那一步。请先切到“共用 K=X”看到至少一题没过，再切回来；走过完整的先死后生，才算完成这道对照。' };
        }
        return { ok: true, text: '这就走完了：先在共用 K 时看到 A>C>B>A（也就是 A>C、C>B、B>A 绕一圈）的死结，再用独立的 K=[b,-a] 让三题都通过。这里 A、B、C 是正文给三道题分数起的名字；这个固定变换仍是教学特例，第 10 篇会把它写成可学习的系数矩阵。' };
      }
    }
  };

  // 第9篇反例模式的统一判据：锁归一化后的有效权重、两个 V 都相对起点改变、用未舍入残差判抵消。
  function ch9CancelState(s) {
    var wSum = Number(s.params.ceW1) + Number(s.params.ceW2);
    if (!(wSum > 1e-12)) return { bad: '两个权重都是 0，没法归一化。至少保留一个正权重。' };
    var a = Number(s.params.ceW1) / wSum, b = Number(s.params.ceW2) / wSum;
    var baseA = 0.8, baseB = 0.2, v10 = 1, v20 = 6;
    var weightMoved = Math.abs(a - baseA) > 1e-4 || Math.abs(b - baseB) > 1e-4;
    var dv1 = Number(s.params.ceV1) - v10, dv2 = Number(s.params.ceV2) - v20;
    var bothChanged = Math.abs(dv1) > 0.05 && Math.abs(dv2) > 0.05;
    var residual = baseA * dv1 + baseB * dv2; // 固定基准权重下的加权变化量
    var y = baseA * Number(s.params.ceV1) + baseB * Number(s.params.ceV2);
    return { a: a, b: b, dv1: dv1, dv2: dv2, residual: residual, y: y, weightMoved: weightMoved, bothChanged: bothChanged };
  }

  defs['chapter-09'] = {
    title: '第 9 篇实验：注意力不变，只改 V',
    intro: '分数固定为 [1,-1]，注意力约为 [0.881,0.119]。修改 V 的格子，观察取回内容怎样变。',
    prediction: { key: 'v_only_effect', question: '先猜：只改 V、不动 Q/K，注意力权重和取回结果会怎样？', options: [{value:'weights_same_output_change',label:'权重不变，输出变'},{value:'both_change',label:'权重和输出都变'},{value:'both_same',label:'都不变'}], after: '猜完再改 V。Q/K 决定看谁，V 决定取走什么。' },
    watch: '#qkvDemo',
    params: [
      {
        key: 'mode', label: '实验模式', type: 'select', value: 'classic',
        options: [
          { value: 'classic', label: '正文算例：注意力约 0.881/0.119' },
          { value: 'cancel', label: '反例模式：找一组变了 V 却不变的输出' }
        ]
      },
      { key: 'v00', label: '借给 V 第一格', min: -2, max: 2, step: 0.1, value: 0, show: { key: 'mode', equals: 'classic' } },
      { key: 'v01', label: '借给 V 第二格', min: -2, max: 2, step: 0.1, value: 1, show: { key: 'mode', equals: 'classic' } },
      { key: 'v10', label: '妹妹 V 第一格', min: -2, max: 2, step: 0.1, value: -1, show: { key: 'mode', equals: 'classic' } },
      { key: 'v11', label: '妹妹 V 第二格', min: -2, max: 2, step: 0.1, value: -1, show: { key: 'mode', equals: 'classic' } },
      { key: 'ceW1', label: '反例权重 w₁（会归一化）', min: 0, max: 1, step: 0.01, value: 0.8, show: { key: 'mode', equals: 'cancel' } },
      { key: 'ceW2', label: '反例权重 w₂（会归一化）', min: 0, max: 1, step: 0.01, value: 0.2, show: { key: 'mode', equals: 'cancel' } },
      { key: 'ceV1', label: '第一组内容 V₁', min: -10, max: 10, step: 0.1, value: 1, show: { key: 'mode', equals: 'cancel' } },
      { key: 'ceV2', label: '第二组内容 V₂', min: -10, max: 10, step: 0.1, value: 6, show: { key: 'mode', equals: 'cancel' } }
    ],
    presets: [
      { label: '原题 V', set: { mode: 'classic', v00: 0, v01: 1, v10: -1, v11: -1 }, abl: { useKAsV: false } },
      { label: 'B：第二列 [2,-1]', set: { mode: 'classic', v00: 0, v01: 2, v10: -1, v11: -1 }, abl: { useKAsV: false } },
      { label: 'A：第二列 [2,2]', set: { mode: 'classic', v00: 0, v01: 2, v10: -1, v11: 2 }, abl: { useKAsV: false } },
      { label: '反例起点：1 和 6 得到 2', set: { mode: 'cancel', ceW1: 0.8, ceW2: 0.2, ceV1: 1, ceV2: 6 }, abl: { useKAsV: false } }
    ],
    ablations: [{ key: 'useKAsV', label: '拆掉独立的 V，直接用 K 取回', help: '这会把“用来匹配的线索”和“真正取走的内容”混在一起。' }],
    compute: function (s) {
      if (s.params.mode === 'cancel') {
        var wSum = s.params.ceW1 + s.params.ceW2;
        if (wSum <= 1e-12) throw new Error('两个权重都是 0，没法归一化，也没法做加权平均。至少保留一个正权重。');
        var a = s.params.ceW1 / wSum;
        var b = s.params.ceW2 / wSum;
        var fixedWeights = Math.abs(a - 0.8) < 1e-4 && Math.abs(b - 0.2) < 1e-4;
        var y = a * s.params.ceV1 + b * s.params.ceV2;
        return {
          html: '<p>这一组把注意力权重简化成 <b>' + fmt(a, 2) + '</b> 和 <b>' + fmt(b, 2) + '</b>，专门看线性抵消。</p>' +
            (!fixedWeights ? '<p class="rl-warn">你已经改了权重。它可以作为一组新实验，但不能直接和起点 <b>0.8/0.2、输出 2</b> 做“只改 V”的因果比较。</p>' : '') +
            table(['内容', '权重', '当前 V'], [['V₁', fmt(a, 3), fmt(s.params.ceV1, 3)], ['V₂', fmt(b, 3), fmt(s.params.ceV2, 3)]]) +
            '<p class="rl-result-line">加权结果：<b>' + fmt(y, 4) + '</b></p>' +
            '<p>试试把 V₁、V₂ 同时改成 2。两个数都变了，结果仍可能是 2。固定权重时，一般条件是：<b>' + fmt(a, 2) + 'ΔV₁ + ' + fmt(b, 2) + 'ΔV₂ = 0</b>。</p>',
          out: [y, y],
          weights: [a, b],
          scalarY: y,
          obs: [
            { label: '权重一', value: fmt(a, 4) },
            { label: '权重二', value: fmt(b, 4) },
            { label: 'V₁', value: fmt(s.params.ceV1, 3) },
            { label: 'V₂', value: fmt(s.params.ceV2, 3) },
            { label: '输出第二格', value: fmt(y, 4) }
          ]
        };
      }
      var w = softmax([1, -1]);
      var V = s.abl.useKAsV ? [[1, 0], [-1, 1]] : [[s.params.v00, s.params.v01], [s.params.v10, s.params.v11]];
      var out = [0, 0];
      w.forEach(function (wi, i) { out[0] += wi * V[i][0]; out[1] += wi * V[i][1]; });
      return {
        html: '<p>注意力比例：<b>' + vec(w, 3) + '</b>（改 V 不会改变它）</p>' +
          table(['位置', 'V'], [['借给', vec(V[0], 2)], ['妹妹', vec(V[1], 2)]]) +
          '<p class="rl-result-line">输出：<b>' + vec(out, 3) + '</b></p>',
        out: out,
        weights: w,
        obs: [
          { label: '注意力第一格', value: (w[0] * 100).toFixed(1) + '%' },
          { label: '注意力第二格', value: (w[1] * 100).toFixed(1) + '%' },
          { label: '借给 V', value: vec(V[0], 2) },
          { label: '妹妹 V', value: vec(V[1], 2) },
          { label: '输出第一格', value: fmt(out[0], 3) },
          { label: '输出第二格', value: fmt(out[1], 3) }
        ]
      };
    },
    code: function (s) {
      if (s.params.mode === 'cancel') {
        return 'w1_input = ' + codeNum(s.params.ceW1) + '\nw2_input = ' + codeNum(s.params.ceW2) + '\n' +
          'total_w = w1_input + w2_input\nif total_w <= 1e-12:\n    raise ValueError("两个权重都是 0，无法归一化")\nw1 = w1_input / total_w\nw2 = w2_input / total_w\n' +
          'v1 = ' + codeNum(s.params.ceV1) + '\nv2 = ' + codeNum(s.params.ceV2) + '\n' +
          'y = w1 * v1 + w2 * v2\nprint("权重：", w1, w2)\nprint("V：", v1, v2)\nprint("加权结果：", y)\n' +
          'print("抵消条件：", w1, "* ΔV1 +", w2, "* ΔV2 = 0")';
      }
      return 'from math import exp\n\nscores = [1, -1]\nex = [exp(x) for x in scores]\nw = [x / sum(ex) for x in ex]\n' +
        'V = [[' + (s.abl.useKAsV ? '1, 0' : fmt(s.params.v00, 2) + ', ' + fmt(s.params.v01, 2)) + '], [' +
        (s.abl.useKAsV ? '-1, 1' : fmt(s.params.v10, 2) + ', ' + fmt(s.params.v11, 2)) + ']]\n' +
        'out = [sum(w[i] * V[i][j] for i in range(2)) for j in range(2)]\n' +
        'print("注意力：", [round(x, 6) for x in w])\nprint("V：", V)\nprint("输出：", [round(x, 6) for x in out])';
    },
    goal: {
      question: function (s) {
        return s.params.mode === 'cancel'
          ? '反例模式：有效权重保持 0.8/0.2，把 V₁、V₂ 两个都从起点 (1,6) 改掉，让加权输出仍约为 2。只改一个 V、或先改了权重再凑出 2，都不算“固定权重下的抵消”。'
          : '目标：保持注意力约为 [0.881,0.119]，让输出第二格接近 1.642。可以只改借给的 V 第二格，也可以切到反例模式找一组变了 V 却抵消的数。';
      },
      applyLabel: function (s) { return s.params.mode === 'cancel' ? '填入真抵消例 V=(1.5,4)' : '填入经典操作 V[0,1]=2'; },
      apply: function (s) {
        if (s.params.mode === 'cancel') {
          s.params.ceW1 = 0.8; s.params.ceW2 = 0.2; s.params.ceV1 = 1.5; s.params.ceV2 = 4;
        } else {
          s.params.v00 = 0; s.params.v01 = 2; s.params.v10 = -1; s.params.v11 = -1; s.abl.useKAsV = false;
        }
      },
      check: function (s, r) {
        if (s.params.mode === 'cancel') {
          var c = ch9CancelState(s);
          if (c.bad) return { ok: false, text: c.bad };
          if (c.weightMoved) {
            return { ok: false, text: '有效权重已经不是 0.8/0.2（当前归一化为 ' + fmt(c.a, 4) + '/' + fmt(c.b, 4) + '）。改了权重再凑出 2，证明的是另一组权重，不是“固定权重下改 V 的抵消”。先把两个权重恢复成 0.8、0.2；要研究新权重，请另存基准 V、基准输出和变化条件。' };
          }
          if (!c.bothChanged) {
            return { ok: false, text: '要找的是两个 V 都改变、输出却不变。当前 V₁=' + fmt(s.params.ceV1, 2) + '、V₂=' + fmt(s.params.ceV2, 2) + '，相对起点 (1,6) 至少有一个没动。两个都改，例如 V₁=1.5、V₂=4。' };
          }
          if (Math.abs(c.residual) > 0.01) {
            return { ok: false, text: '两个 V 都改了，但变化没有抵消：0.8ΔV₁+0.2ΔV₂=' + c.residual.toFixed(4) + '，输出约 ' + c.y.toFixed(3) + '（起点是 2）。让两项变化一正一负，把这个和压到接近 0。' };
          }
          var exact = Math.abs(c.residual) < 1e-9;
          return { ok: true, text: '反例成立：有效权重仍是 0.8/0.2，V₁、V₂ 都从 (1,6) 改了，加权变化量 0.8ΔV₁+0.2ΔV₂=' + (exact ? '0（精确抵消）' : c.residual.toFixed(4) + '（教学容差内近似为 0）') + '，输出仍约为 2。结论有前提：固定权重、线性加权；权重一旦改变，就是另一组实验。' };
        }
        var ok = !s.abl.useKAsV && r.out && Math.abs(r.out[1] - 1.642) < 0.02 && Math.abs(r.weights[0] - 0.881) < 0.01;
        return { ok: ok, text: ok ? '对。注意力比例没有变，输出第二格约为 ' + fmt(r.out[1], 3) + '。Q/K 决定看谁，V 决定拿走什么。' : '当前第二格是 ' + (r.out ? fmt(r.out[1], 3) : '—') + '。经典填法是把 V[0,1] 调成 2，并恢复独立 V；也可以切到反例模式。' };
      }
    },
    research: {
      intro: '可以走两条路。常规对照：A 第二列 [2,2]、B 第二列 [2,-1]，分别保存。也可以切到反例模式，找一组 V 变了、输出却不变的数，保存抵消条件。',
      validate: function (s, r) {
        if (s.params.mode === 'cancel') {
          var rc = ch9CancelState(s);
          if (rc.bad) return { ok: false, text: rc.bad };
          if (rc.weightMoved) {
            return { ok: false, text: '当前有效权重不是基准 0.8/0.2（归一化为 ' + fmt(rc.a, 4) + '/' + fmt(rc.b, 4) + '）。请恢复基准权重；若研究新权重，需要另存一组基准参数和目标输出，不能作为“只改 V”的反例。' };
          }
          if (!rc.bothChanged || Math.abs(rc.residual) > 0.01) {
            return { ok: false, text: '反例记录要同时满足：有效权重保持 0.8/0.2、两个 V 都相对 (1,6) 改变、加权变化量接近 0（输出约 2）。当前' + (!rc.bothChanged ? '至少一个 V 没改。' : '残差=' + rc.residual.toFixed(4) + '，没有抵消。') };
          }
          return {
            ok: true,
            complete: true,
            text: '反例成立。写清两个 V 的变化量，以及它们为什么在线性求和中抵消。',
            evidence: '模式=cancel（固定权重只改 V）；基准有效权重 w=(0.8000,0.2000)，V0=(1.000,6.000)，y0=2.000；当前 V=(' +
              fmt(s.params.ceV1, 3) + ',' + fmt(s.params.ceV2, 3) + ')，ΔV=(' + fmt(rc.dv1, 3) + ',' + fmt(rc.dv2, 3) +
              ')，未舍入残差 0.8ΔV1+0.2ΔV2=' + rc.residual.toExponential(3) + '，当前输出=' + fmt(r.scalarY, 4) + '。'
          };
        }
        if (s.abl.useKAsV) return { ok: false, text: '当前使用的是“K 顶替 V”的消融状态。先恢复独立 V，才能验证“只改 V”。' };
        function isA(p, out) {
          return p && Math.abs(p.v01 - 2) < 1e-9 && Math.abs(p.v11 - 2) < 1e-9 && Math.abs(out - 2) < 0.01;
        }
        function isB(p, out) {
          return p && Math.abs(p.v01 - 2) < 1e-9 && Math.abs(p.v11 + 1) < 1e-9 && Math.abs(out - 1.642) < 0.02;
        }
        var currentOut = r.out ? r.out[1] : null;
        var hasA = isA(s.params, currentOut);
        var hasB = isB(s.params, currentOut);
        (s.records || []).forEach(function (rec) {
          var out = null;
          (rec.observations || []).forEach(function (o) {
            if (o.label === '输出第二格') out = parseFloat(o.value);
          });
          if (isA(rec.params, out)) hasA = true;
          if (isB(rec.params, out)) hasB = true;
        });
        var evidenceNow = '当前 V 第二列 [' + fmt(s.params.v01, 2) + ',' + fmt(s.params.v11, 2) +
          ']，输出第二格 ' + (currentOut === null ? '—' : fmt(currentOut, 4)) + '。';
        if (!hasA || !hasB) {
          if (isA(s.params, currentOut) || isB(s.params, currentOut)) {
            return {
              ok: true,
              complete: false,
              text: '这一组先封存了。' + (hasA ? '现在切到 B：第二列 [2,-1]，输出约 1.642，再保存一次。' : '现在切到 A：第二列 [2,2]，输出约 2.000，再保存一次。'),
              evidence: evidenceNow
            };
          }
          return {
            ok: false,
            text: 'A/B 还没齐：A 是第二列 [2,2]、输出第二格约 2.000；B 是 [2,-1]、输出第二格约 1.642。请分别实际操作并保存。当前' +
              (hasA ? '已有 A，缺 B。' : hasB ? '已有 B，缺 A。' : '两组都还没保存。')
          };
        }
        return {
          ok: true,
          complete: true,
          text: 'A/B 已齐。错误猜测也可以保存，只要结论解释了注意力没变、V 的内容怎样改变取回结果。',
          evidence: 'A：V 第二列 [2,2]，输出第二格约 2.000；B：V 第二列 [2,-1]，输出第二格约 1.642。两组注意力均为 [' +
            r.weights.map(function (x) { return fmt(x, 4); }).join(', ') + ']。'
        };
      }
    }
  };

  window.ResearchLabDefs = defs;
})();
