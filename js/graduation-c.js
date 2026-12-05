/* 方案 C 毕业实验页面交互。计算全部走 graduation-c-core（真实前向），
 * 本文件只负责状态、渲染、事件和 localStorage。 */
(function () {
  'use strict';
  var core = window.PlancCore;
  var P = window.PLANC_PARAMS;
  if (!core || !P) { console.error('毕业实验参数或核心未加载'); return; }

  var $ = function (id) { return document.getElementById(id); };
  var VOCAB = P.model.vocab;
  var SIS = 17, XM = 2, MOM = 4, CHILD = 23, BLUE = 9;
  var SRC = P.model.sourceIds;
  var SWP = core.swapPositions(SRC, P.constants.swapPositions);
  var FIT = { A: P.calib.A.fit, B: P.calib.B.fit, C: P.calib.C.fit };
  var EPS = P.constants.tieEps || 1e-8;

  function f2(x) { return (x == null || !isFinite(x)) ? '–' : Number(x).toFixed(2); }
  function f3(x) { return (x == null || !isFinite(x)) ? '–' : Number(x).toFixed(3); }
  function f4(x) { return (x == null || !isFinite(x)) ? '–' : Number(x).toFixed(4); }
  function word(id) { return VOCAB[id] || ('#' + id); }
  function sentXtoY(x, y) { return [x, 3, 12, 13, 14, y]; }

  function pickLabel(best, tied) {
    if (tied && tied.length > 1) {
      return '并列：' + tied.map(word).join(' / ') + '（按较小 id 取 ' + word(best) + '）';
    }
    return '选「' + word(best) + '」';
  }
  function setPick(el, best, tied) {
    el.textContent = pickLabel(best, tied);
    el.className = 'gc-pick' + (best === SIS ? ' sis' : best === XM ? ' xm' : '');
  }

  /* ---------- 第一幕：预测 ---------- */
  var PRED_KEY = 'planc-prediction-v2';
  function collectPrediction() {
    var q1 = document.querySelector('input[name=q1]:checked');
    var q3 = document.querySelector('input[name=q3]:checked');
    var q2 = Array.prototype.map.call(document.querySelectorAll('input[name=q2]:checked'), function (c) { return c.value; });
    return { q1: q1 ? q1.value : null, q2: q2, q3: q3 ? q3.value : null, at: new Date().toISOString() };
  }
  function fillPrediction(p) {
    if (!p) return;
    if (p.q1) { var a = document.querySelector('input[name=q1][value="' + p.q1 + '"]'); if (a) a.checked = true; }
    if (p.q3) { var c = document.querySelector('input[name=q3][value="' + p.q3 + '"]'); if (c) c.checked = true; }
    (p.q2 || []).forEach(function (v) { var b = document.querySelector('input[name=q2][value="' + v + '"]'); if (b) b.checked = true; });
    $('predSaved').hidden = false;
    var review = $('predReview');
    if (review) {
      var q1map = { A: '拼接 A', B: '相加 B', C: '无位置 C', '?': '还不确定' };
      var q3map = { yes: '会', no: '不会', maybe: '不一定' };
      review.innerHTML = '你最初的预测：支持 <b>' + (q1map[p.q1] || '未选') + '</b>' +
        '；认为会随交换对调的是 <b>' + ((p.q2 || []).join('、') || '未选') + '</b>' +
        '；位置越大越准？<b>' + (q3map[p.q3] || '未选') + '</b>。预测错了不丢人，实验就是用来推翻预期的。';
      review.hidden = false;
    }
  }
  try {
    var savedPred = JSON.parse(localStorage.getItem(PRED_KEY) || 'null');
    fillPrediction(savedPred);
    $('predSubmit').addEventListener('click', function () {
      var p = collectPrediction();
      localStorage.setItem(PRED_KEY, JSON.stringify(p));
      $('predSaved').hidden = false;
      fillPrediction(p);
    });
  } catch (e) { /* 隐私模式等：忽略存储 */ }

  /* ---------- 第二幕：λ 固定参数 ---------- */
  var range = $('lambdaRange');
  function lambdaState(lam) {
    var o = core.firstStep(SRC, { entry: 'B', lambda: lam, fit: FIT.B });
    var s = core.firstStep(SWP, { entry: 'B', lambda: lam, fit: FIT.B });
    var dist = core.vectorNorm(core.vectorDiff(o.y, s.y));
    return { o: o, s: s, dist: dist };
  }
  function lambdaCopy(st, lam) {
    var o = st.o, s = st.s;
    if (st.dist < 1e-8) {
      return 'λ=' + f2(lam) + ' 时两句所有分数相同、距离为 0。这就是第 18 篇的位置清零：妹妹 ' +
        f4(o.z[SIS]) + '、小明 ' + f4(o.z[XM]) + '。';
    }
    var correct = o.best === SIS && s.best === XM;
    if (correct) {
      return '现在原句偏向妹妹、交换句偏向小明，答案跟着人物交换正确对调。注意这只是当前固定校准表和这个 λ 下的表现。';
    }
    if (o.best === XM && s.best === XM) {
      return '两句现在都偏向小明。原句在这组只为 λ=1 校准的输出表下也翻了过去。这是输入尺度变化造成的失配，不能说明“位置越大越差”，也给不出最优 λ。';
    }
    if (o.best === s.best) {
      return '两句的内部表示已经不同（距离 ' + f4(st.dist) + '），但当前最高分还是同一个词：' + word(o.best) + '。表示分开了，答案还没翻转。';
    }
    return '当前原句选「' + word(o.best) + '」、交换句选「' + word(s.best) + '」。分数由当前参数实时算出，如实显示，不预设结论。';
  }
  function renderLambda() {
    var lam = parseFloat(range.value);
    $('lambdaVal').textContent = lam.toFixed(2);
    var st = lambdaState(lam);
    $('o-sis').textContent = f3(st.o.z[SIS]);
    $('o-xm').textContent = f3(st.o.z[XM]);
    $('s-sis').textContent = f3(st.s.z[SIS]);
    $('s-xm').textContent = f3(st.s.z[XM]);
    setPick($('o-pick'), st.o.best, st.o.tied);
    setPick($('s-pick'), st.s.best, st.s.tied);
    $('lambdaDist').textContent = '两句回答末行距离 ‖y原−y交‖ = ' + f4(st.dist);
    var dyn = $('lambdaDyn');
    dyn.hidden = false;
    dyn.textContent = lambdaCopy(st, lam);
  }
  range.addEventListener('input', renderLambda);
  $('btnZero').addEventListener('click', function () { range.value = '0'; renderLambda(); });
  $('btnOne').addEventListener('click', function () { range.value = '1'; renderLambda(); });
  renderLambda();

  // 开放区间记录（不判对错、不公布边界）
  try {
    var exKey = 'planc-explore-v1';
    var exSaved = JSON.parse(localStorage.getItem(exKey) || 'null');
    if (exSaved) { $('exploreLo').value = exSaved.lo; $('exploreHi').value = exSaved.hi; $('exploreMsg').textContent = '已记录你的区间。'; }
    $('exploreSave').addEventListener('click', function () {
      var lo = parseFloat($('exploreLo').value), hi = parseFloat($('exploreHi').value);
      if (!isFinite(lo) || !isFinite(hi) || lo < 0 || hi > 2 || lo > hi) {
        $('exploreMsg').textContent = '请填 0 到 2 之间、且下限不大于上限的两个数。';
        return;
      }
      localStorage.setItem(exKey, JSON.stringify({ lo: lo, hi: hi }));
      $('exploreMsg').textContent = '记下了：[' + lo.toFixed(2) + ', ' + hi.toFixed(2) + ']，宽 ' + (hi - lo).toFixed(2) + '。继续拖，离开这段看看机器怎么犯错。';
    });
  } catch (e) {}

  // λ 曲线：首次展开时计算，避免提前剧透
  var chartDrawn = false;
  $('curveDetails').addEventListener('toggle', function () {
    if (this.open && !chartDrawn) { drawCurve(); chartDrawn = true; }
  });
  function drawCurve() {
    var W = 640, H = 320, L = 52, R = 18, T = 18, B = 38;
    var pts = [];
    var otherBest = {};
    for (var k = 0; k <= 100; k++) {
      var lam = k * 0.02;
      var o = core.firstStep(SRC, { entry: 'B', lambda: lam, fit: FIT.B });
      var s = core.firstStep(SWP, { entry: 'B', lambda: lam, fit: FIT.B });
      pts.push({ x: lam, do_: o.z[SIS] - o.z[XM], ds: s.z[SIS] - s.z[XM], ob: o.best, sb: s.best });
      [o.best, s.best].forEach(function (b) { if (b !== SIS && b !== XM) otherBest[b] = (otherBest[b] || 0) + 1; });
    }
    var ymin = Math.min(0, Math.min.apply(null, pts.map(function (p) { return Math.min(p.do_, p.ds); })));
    var ymax = Math.max(0, Math.max.apply(null, pts.map(function (p) { return Math.max(p.do_, p.ds); })));
    var X = function (x) { return L + x / 2 * (W - L - R); };
    var Y = function (v) { return T + (ymax - v) / (ymax - ymin || 1) * (H - T - B); };
    function path(key) {
      return pts.map(function (p, i) { return (i ? 'L' : 'M') + X(p.x).toFixed(1) + ' ' + Y(p[key]).toFixed(1); }).join(' ');
    }
    var svg = $('lambdaChart');
    var html = '';
    for (var t = 0; t <= 2; t += 0.5) {
      html += '<line x1="' + X(t) + '" y1="' + T + '" x2="' + X(t) + '" y2="' + (H - B) + '" stroke="#eef2f7"/>';
      html += '<text x="' + X(t) + '" y="' + (H - B + 18) + '" font-size="11" fill="#64748b" text-anchor="middle">' + t.toFixed(1) + '</text>';
    }
    [ymin, 0, ymax].forEach(function (v) {
      html += '<line x1="' + L + '" y1="' + Y(v) + '" x2="' + (W - R) + '" y2="' + Y(v) + '" stroke="' + (v === 0 ? '#94a3b8' : '#eef2f7') + '" stroke-dasharray="' + (v === 0 ? '5 4' : '0') + '"/>';
      html += '<text x="' + (L - 6) + '" y="' + (Y(v) + 4) + '" font-size="11" fill="#64748b" text-anchor="end">' + v.toFixed(1) + '</text>';
    });
    html += '<path d="' + path('do_') + '" fill="none" stroke="#0284c7" stroke-width="2.5"/>';
    html += '<path d="' + path('ds') + '" fill="none" stroke="#be185d" stroke-width="2.5"/>';
    svg.innerHTML = html;
    var others = Object.keys(otherBest);
    var note = svg.parentElement.querySelector('.gc-muted');
    if (others.length && note) {
      note.textContent += ' 另外，扫描中有格子的最高分被这些词拿走：' + others.map(word).join('、') + '；所以只看 Δ 正负不够，还要看全表 argmax。';
    }
  }

  /* ---------- 第三幕：未校准交换表 ---------- */
  (function swapTable() {
    var rows = [
      { key: 'A', name: 'A 拼接', entry: 'A' },
      { key: 'B', name: 'B 相加', entry: 'B', lambda: 1 },
      { key: 'C', name: 'C 无位置', entry: 'C' }
    ];
    var tb = $('swapTbody');
    tb.innerHTML = rows.map(function (r) {
      var o = core.firstStep(SRC, { entry: r.entry, lambda: r.lambda == null ? 1 : r.lambda });
      var s = core.firstStep(SWP, { entry: r.entry, lambda: r.lambda == null ? 1 : r.lambda });
      var d = core.vectorNorm(core.vectorDiff(o.y, s.y));
      var can = d > EPS;
      return '<tr>' +
        '<td data-label="入口"><b>' + r.name + '</b><br><span class="gc-muted">未用本入口校准</span></td>' +
        '<td class="num" data-label="原句（妹/明）">' + f3(o.z[SIS]) + ' / ' + f3(o.z[XM]) + '<br>' + word(o.best) + '</td>' +
        '<td class="num" data-label="交换句（妹/明）">' + f3(s.z[SIS]) + ' / ' + f3(s.z[XM]) + '<br>' + word(s.best) + '</td>' +
        '<td class="num" data-label="距离">' + f4(d) + '</td>' +
        '<td data-label="能否区分">' + (can ? '<span class="gc-tag-yes">表示不同</span>' : '<span class="gc-tag-tie">结构上相同</span>') + '</td>' +
        '<td data-label="当前选词">' + word(o.best) + ' / ' + word(s.best) + '</td>' +
        '</tr>';
    }).join('');
  })();
  $('baselineToggle').addEventListener('change', function () {
    $('baselineBox').hidden = !this.checked;
  });

  /* ---------- 第五幕：校准表 + z 滑杆 + 探针 + 尺度 ---------- */
  (function calibTable() {
    var rows = [
      { key: 'A', name: 'A 拼接' }, { key: 'B', name: 'B 相加 λ=1' }, { key: 'C', name: 'C 无位置' }
    ];
    $('calibTbody').innerHTML = rows.map(function (r) {
      var m = P.calib[r.key];
      var o = core.firstStep(SRC, { entry: r.key, fit: FIT[r.key] });
      var s = core.firstStep(SWP, { entry: r.key, fit: FIT[r.key] });
      return '<tr>' +
        '<td data-label="入口"><b>' + r.name + '</b></td>' +
        '<td class="num" data-label="秩">' + m.rank + '</td>' +
        '<td class="num" data-label="残差范数">' + f3(m.residualNorm) + '</td>' +
        '<td class="num" data-label="最大权重/偏置">' + f2(m.maxW) + ' / ' + f2(m.maxB) + '</td>' +
        '<td class="num" data-label="原句">' + f2(o.z[SIS]) + ' / ' + f2(o.z[XM]) + ' ' + word(o.best) + '</td>' +
        '<td class="num" data-label="交换句">' + f2(s.z[SIS]) + ' / ' + f2(s.z[XM]) + ' ' + word(s.best) + '</td>' +
        '</tr>';
    }).join('');
  })();

  var zRange = $('zRange'), zTbody = $('zTbody');
  var zLevels = [0, 0.5, 1, 1.5, 2];
  function zRow(z) {
    var e1 = (z - 2) * (z - 2), e2 = z * z;
    return { z: z, e1: e1, e2: e2, sum: e1 + e2 };
  }
  function renderZ() {
    var cur = parseFloat(zRange.value);
    $('zVal').textContent = cur.toFixed(1);
    var html = zLevels.map(function (z) {
      var r = zRow(z);
      var active = Math.abs(z - cur) <= 0.251;
      return '<tr class="' + (active ? 'active' : '') + '">' +
        '<td class="num" data-label="z">' + z.toFixed(1) + '</td>' +
        '<td class="num" data-label="(z-2)²">' + f2(r.e1) + '</td>' +
        '<td class="num" data-label="z²">' + f2(r.e2) + '</td>' +
        '<td class="num" data-label="合计">' + f2(r.sum) + (z === 1 ? '（最小）' : '') + '</td></tr>';
    }).join('');
    // 正好落在 0.5 档位时固定行已显示，不重复追加
    var onLevel = zLevels.some(function (z) { return Math.abs(z - cur) < 1e-9; });
    if (!onLevel) {
      var live = zRow(cur);
      html += '<tr class="active" id="zLive"><td class="num" data-label="当前 z">' + cur.toFixed(2) + '（你拖的）</td>' +
        '<td class="num" data-label="(z-2)²">' + f3(live.e1) + '</td><td class="num" data-label="z²">' + f3(live.e2) + '</td>' +
        '<td class="num" data-label="合计">' + f3(live.sum) + '</td></tr>';
    }
    zTbody.innerHTML = html;
  }
  zRange.addEventListener('input', renderZ);
  renderZ();

  $('probeRun').addEventListener('click', function () {
    var kind = $('probeSelect').value;
    var ids, label, note;
    if (kind === 'delete') {
      ids = SRC.filter(function (id, i) { return !(id === BLUE && i === SRC.indexOf(BLUE)); });
      label = '删去“蓝色”后的原句';
      note = '删词改变了 Token 多重集，第四幕的置换证明不适用。这里看的是 C 校准表在训练内删词变体上的真实输出。';
    } else if (kind === 'replace') {
      ids = SRC.slice();
      var pos = ids.indexOf(SIS);
      ids[pos] = MOM;
      label = '把妹妹换成妈妈（未参与校准）';
      note = '妈妈在词表内，但“妹妹→妈妈”这个替换没有参加四道校准题。分数只说明当前输出头在这个变体上的表现，不能外推到泛化。';
    } else {
      ids = SWP;
      label = '交换句';
      note = '仅交换位置、不增删词，属于置换不变性覆盖范围；C 的首步应与原句相同。';
    }
    var r = core.firstStep(ids, { entry: 'C', fit: FIT.C });
    var box = $('probeOut');
    box.hidden = false;
    box.className = 'gc-note cal';
    box.innerHTML = label + '：妹妹 <b>' + f3(r.z[SIS]) + '</b>、小明 <b>' + f3(r.z[XM]) +
      '</b>，当前选择「' + word(r.best) + '」。<br><span class="gc-muted">' + note + '</span>';
  });

  $('rawMean').textContent = f3(P.scale.rawMean);
  $('rawMax').textContent = f3(P.scale.rawMax);
  $('normMean').textContent = f3(P.scale.normMean);
  $('normMax').textContent = f3(P.scale.normMax);

  /* ---------- 第六幕：集合三阶段 ---------- */
  // 阶段1：校准四句
  (function presCalib() {
    var ids = P.presence.sentenceIds;
    var labels = P.presence.labels;
    $('presCalibBody').innerHTML = ids.map(function (seq, i) {
      var r = core.presenceScore(seq);
      var correct = (r.label === labels[i]);
      var text = seq.map(word).join('');
      return '<tr><td data-label="句子">' + text + '</td>' +
        '<td data-label="正确答案">' + (labels[i] > 0 ? '有' : '无') + '</td>' +
        '<td class="num" data-label="机器得分">' + f3(r.score) + '</td>' +
        '<td data-label="判断">' + (correct ? '<span class="gc-tag-yes">✓ ' + (r.label > 0 ? '有' : '无') + '</span>'
          : '<span class="gc-tag-no">✗</span>') + '</td></tr>';
    }).join('');
  })();

  // 阶段1预测解锁阶段2
  var presPredKey = 'planc-pres-pred-v1';
  function unlockStage2() { $('presStage2').hidden = false; try { localStorage.setItem(presPredKey, '1'); } catch (e) {} }
  try { if (localStorage.getItem(presPredKey)) unlockStage2(); } catch (e) {}
  $('presPredSubmit').addEventListener('click', function () {
    var v = document.querySelector('input[name=presPred]:checked');
    if (!v) { alert('先选一个判断，再继续。'); return; }
    unlockStage2();
    $('presStage2').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  // 阶段2：自由组合
  var people = [{ id: XM, name: '小明' }, { id: SIS, name: '妹妹' }, { id: MOM, name: '妈妈' }, { id: CHILD, name: '孩子' }];
  var xSel = $('xSel'), ySel = $('ySel');
  xSel.innerHTML = people.map(function (p) { return '<option value="' + p.id + '">' + p.name + '</option>'; }).join('');
  ySel.innerHTML = people.map(function (p) { return '<option value="' + p.id + '">' + p.name + '</option>'; }).join('');
  xSel.value = String(XM); ySel.value = String(SIS);

  var currentIds = sentXtoY(XM, SIS);
  var tried = [];
  function renderBlocks(ids) {
    // 句子：X 把 书 借给 了 Y
    var labels = ['主语', '把', '书', '借给', '了', '宾语'];
    $('presBlocks').innerHTML = ids.map(function (id, i) {
      return '<span class="gc-wb" title="' + labels[i] + '">' + word(id) + '</span>';
    }).join('');
  }
  function runPresence(ids) {
    currentIds = ids.slice();
    renderBlocks(currentIds);
    var r = core.presenceScore(currentIds);
    var hasSister = core.countToken(currentIds, SIS) > 0;
    var correctLabel = hasSister ? 1 : -1;
    var machineRight = r.label === correctLabel;
    var counter = core.countToken(currentIds, SIS);
    var text = currentIds.map(word).join('');
    var out = $('presComposerOut');
    out.innerHTML = '<div class="gc-pres-result ' + (machineRight ? 'right' : 'wrong') + '">' +
      '机器得分 <b>' + f3(r.score) + '</b>，判断：<b>' + (r.label > 0 ? '有妹妹' : '没有妹妹') + '</b>；' +
      '正确答案（按有没有 id=17）：<b>' + (hasSister ? '有' : '无') + '</b>。' +
      (machineRight ? '这一组机器对了。' : '这一组机器错了，而且错得很确定。') +
      '</div>';
    $('counterNow').textContent = 'S=' + counter + '，' + (counter > 0 ? '判“有”' : '判“无”');
    var key = text;
    if (tried.indexOf(key) < 0) tried.push(key + '（' + (machineRight ? '对' : '错') + '）');
    $('presTried').textContent = '已试 ' + tried.length + ' 组：' + tried.join('；');
    if (!machineRight) {
      var note = $('presStableNote');
      note.hidden = false;
      var swapped = [currentIds[5], 3, 12, 13, 14, currentIds[0]];
      var rs = core.presenceScore(swapped);
      note.className = 'gc-note bad';
      note.innerHTML = '把这一句的词序交换，机器得分是 <b>' + f6(rs.score) + '</b>，和现在的 ' + f6(r.score) +
        ' 几乎完全一样。<b>不变性保证交换不改变输出，但不保证输出正确。</b>它可以稳定地答对，也可以稳定地答错。';
    }
  }
  function f6(x) { return Number(x).toFixed(6); }
  $('presRun').addEventListener('click', function () {
    runPresence(sentXtoY(parseInt(xSel.value, 10), parseInt(ySel.value, 10)));
  });
  $('presSwapBtn').addEventListener('click', function () {
    var swapped = currentIds.slice();
    var t = swapped[0]; swapped[0] = swapped[5]; swapped[5] = t;
    // 同步下拉
    xSel.value = String(swapped[0]); ySel.value = String(swapped[5]);
    runPresence(swapped);
  });
  runPresence(currentIds);

  // 阶段3解锁：出题区底部放一个继续按钮（HTML 中 stage3 默认隐藏）
  var stage3 = $('presStage3');
  var to3 = document.createElement('button');
  to3.type = 'button';
  to3.className = 'gc-btn teal';
  to3.style.marginTop = '12px';
  to3.textContent = '出题出得差不多了，请出简单计数器';
  to3.addEventListener('click', function () {
    stage3.hidden = false;
    stage3.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('presStage2').appendChild(to3);
})();
