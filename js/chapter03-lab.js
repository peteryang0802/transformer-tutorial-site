/* 第3篇：同卷比较实验。人物可以交换，座位号和位置表固定。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./foundation-data.js'));
  } else {
    root.Chapter03Lab = factory(root.FoundationData);
  }
})(typeof self !== 'undefined' ? self : this, function (DATA) {
  'use strict';

  var E_XIAOMING = (DATA && DATA.rows.xiaoMing.e) || [1, 0];
  var E_MEIMEI = (DATA && DATA.rows.meiMei.e) || [1, 2];
  var PEOPLE = [
    { name: '小明', e: E_XIAOMING.slice() },
    { name: '妹妹', e: E_MEIMEI.slice() }
  ];

  function clone(value) { return JSON.parse(JSON.stringify(value)); }

  function defaultOptions() {
    return {
      method: 'add',
      read: 'rows',
      swapped: false,
      selectedPerson: null,
      posMode: 'row',
      p30: 0, p31: 0,
      p200: 0, p201: 1
    };
  }

  function numberOrZero(value) {
    var n = parseFloat(value);
    return Number.isFinite(n) ? n : 0;
  }

  function seatAt(index, opts) {
    var rowSeat = index === 0 ? 3 : 20;
    if (opts.posMode === 'row') {
      return {
        seat: rowSeat,
        scalar: rowSeat,
        p: index === 0 ? [0, 0] : [numberOrZero(opts.p200), numberOrZero(opts.p201)]
      };
    }
    var p = index === 0
      ? [numberOrZero(opts.p30), numberOrZero(opts.p31)]
      : [numberOrZero(opts.p200), numberOrZero(opts.p201)];
    // 乘法、拼座位号始终用真实座位号；P 向量只供拼向量和相加，不反过来改座位标量。
    return { seat: rowSeat, scalar: rowSeat, p: p };
  }

  function rowsFor(opts, swapped) {
    var people = swapped ? [PEOPLE[1], PEOPLE[0]] : [PEOPLE[0], PEOPLE[1]];
    return people.map(function (person, index) {
      var seat = seatAt(index, opts);
      var e = person.e.slice();
      var row;
      if (opts.method === 'mul') {
        row = e.map(function (x) { return x * seat.scalar; });
      } else if (opts.method === 'catp') {
        row = e.concat([seat.scalar]);
      } else if (opts.method === 'catv') {
        row = e.concat(seat.p);
      } else if (opts.method === 'add') {
        row = [e[0] + seat.p[0], e[1] + seat.p[1]];
      } else {
        row = e.slice();
      }
      return { name: person.name, e: e, seat: seat.seat, p: seat.p, scalar: seat.scalar, row: row };
    });
  }

  function vectorSum(rows) {
    var len = Math.max.apply(null, rows.map(function (item) { return item.row.length; }));
    var out = [];
    for (var i = 0; i < len; i++) {
      out.push(rows.reduce(function (sum, item) { return sum + (item.row[i] || 0); }, 0));
    }
    return out;
  }

  function secondAdd(rows) {
    return rows.reduce(function (sum, item) { return sum + item.row[1]; }, 0);
  }

  function secondSquare(rows) {
    return rows.reduce(function (sum, item) { return sum + item.row[1] * item.row[1]; }, 0);
  }

  function contentPositionProduct(rows) {
    return rows.reduce(function (sum, item) {
      var contentSecond = item.row[1];
      var positionScalar = item.row[item.row.length - 1];
      return sum + contentSecond * positionScalar;
    }, 0);
  }

  function readRows(rows, read) {
    if (read === 'rows') return rows.map(function (item) { return item.row.slice(); });
    if (read === 'secondAdd') return secondAdd(rows);
    if (read === 'secondSquare') return secondSquare(rows);
    if (read === 'epProduct') return contentPositionProduct(rows);
    return vectorSum(rows);
  }

  function sameVector(a, b) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length &&
      a.every(function (x, i) { return Math.abs(x - b[i]) < 1e-9; });
  }

  // 标量、一维向量、rows 嵌套数组统一走数值容差比较。
  // 不能用 String 完全相等：2.8000000000000003 与 2.8 数学上相等，字符串却不同。
  function sameValue(a, b, eps) {
    var tol = eps == null ? 1e-9 : eps;
    if (Array.isArray(a) || Array.isArray(b)) {
      if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
      return a.every(function (x, i) { return sameValue(x, b[i], tol); });
    }
    if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) < tol;
    return a === b;
  }

  function quantizeTenth(value) {
    return Math.round((numberOrZero(value) + Number.EPSILON) * 10) / 10;
  }

  function computePair(options) {
    var opts = Object.assign(defaultOptions(), options || {});
    var aRows = rowsFor(opts, false);
    var bRows = rowsFor(opts, true);
    var aValue = readRows(aRows, opts.read);
    var bValue = readRows(bRows, opts.read);
    return {
      a: { rows: aRows, value: aValue },
      b: { rows: bRows, value: bValue },
      same: sameValue(aValue, bValue)
    };
  }

  function formatNumber(x) {
    if (Number.isInteger(x)) return String(x);
    return String(Math.round(x * 100000) / 100000);
  }

  function formatVector(v) {
    return '[' + v.map(formatNumber).join(', ') + ']';
  }

  var NOTES = {
    rows: '现在只逐行检查同一个人换座位后，当前向量有没有变化；不做求和或其他汇总。',
    none: '没有位置时，同一个 Token 换到另一个座位，当前行仍然不变。',
    mul: '乘法让每个内容数乘上自己的位置数，e×p 这一项把内容和位置配在一起。它通过当前考卷，但还要检查数值尺度和别的反例。',
    catp: '单独看每一行，编号还在。若后续读法只做逐格求和，位置列的总和仍是 p₃+p₂₀；若用内容格乘位置格，配对关系就能被读出来。',
    catv: '多个位置格被保留下来。逐格求和会把两个位置向量加在一起；读取新增的位置格，或让内容格与位置格相乘，才能使用这份配对。',
    add: '相加保持两格，却把内容和位置混在一起。若后面把每一行不加区别地直接相加，交换带来的变化会被加法交换律抵消。'
  };

  function squareNote(method) {
    if (method === 'add') {
      return '当前是“先相加再平方”：(e+p)² 展开会出现 2ep，内容和位置的配对有机会影响结果。它只是验证读法，不是完整语言模型。';
    }
    if (method === 'mul') {
      return '当前行在乘法那一步已经变成 e×p，再平方得到的是 (ep)²，配对在相乘时就进入了数值，并不需要 (e+p)² 里的 2ep。';
    }
    if (method === 'catp' || method === 'catv') {
      return '当前位置接在新增的最后一格，第二格仍然是内容 e；只平方第二格读不到位置，交换人物后这一项可能不变。要让位置参与，得读最后一格，或用内容格乘位置格（epProduct）。';
    }
    return '当前没有把位置放进内容格，第二格平方只是 e²；交换座位不会改变它。2ep 是“先相加再平方”才有的项，不能套用到乘法、拼接或不加位置的状态。';
  }

  var READ_NOTES = {
    rows: '逐行查看属于写入检查，不把多行汇总成一个数。',
    sum: '当前读法是把所有对应格直接相加。',
    secondAdd: '当前只读变换后向量的第二格，再直接相加。',
    secondSquare: squareNote,
    epProduct: '当前读法专门让第二格内容乘上最后一格位置数，再把两行结果相加。它只适用于把位置单独接在最后的拼接形式。'
  };

  function initOrderLab() {
    var root = document.getElementById('orderExam');
    if (!root) return;

    var state = defaultOptions();
    var resetButton = document.getElementById('xeReset');
    var modeSelect = document.getElementById('xeMode');
    var titleB = document.getElementById('xeTitleB');
    var readCurrent = document.getElementById('xeReadCurrent');
    var readDetails = root.querySelector('.xe-read-details');
    var grid = root.querySelector('.xe-grid');
    var p30 = document.getElementById('xeP30');
    var p31 = document.getElementById('xeP31');
    var p200 = document.getElementById('xeP200');
    var p201 = document.getElementById('xeP201');
    var productButton = root.querySelector('[data-read="epProduct"]');

    function syncInputs() {
      var rowMode = state.posMode === 'row';
      var useVector = state.method === 'add' || state.method === 'catv';
      p30.value = state.p30;
      p31.value = state.p31;
      p200.value = state.p200;
      p201.value = state.p201;
      p30.disabled = true;
      p31.disabled = !useVector || rowMode;
      p200.disabled = !useVector;
      p201.disabled = !useVector;
      [p30, p31, p200, p201].forEach(function (input) {
        input.classList.toggle('xe-input-disabled', input.disabled);
      });
      if (productButton) productButton.disabled = !(state.method === 'catp' || state.method === 'catv');
    }

    function readInputs() {
      state.p30 = numberOrZero(p30.value);
      state.p31 = numberOrZero(p31.value);
      state.p200 = numberOrZero(p200.value);
      state.p201 = numberOrZero(p201.value);
    }

    function rowText(item) {
      var active = state.selectedPerson === item.name ? ' xe-person-active' : '';
      return '<div class="xe-person-row' + active + '" data-person="' + item.name + '" title="点一下，高亮两张卡片里的同一个人">' +
        item.name + ' ' + formatVector(item.e) + ' → ' + formatVector(item.row) + '</div>';
    }

    function valueText(value) {
      if (state.read === 'rows') return '逐行查看，不做汇总';
      if (state.read === 'sum') return '逐格求和：' + formatVector(value);
      if (state.read === 'secondAdd') return '第二格之和：' + formatNumber(value);
      if (state.read === 'secondSquare') return '第二格平方和：' + formatNumber(value);
      return '内容格×位置格之和：' + formatNumber(value);
    }

    function renderCard(rowsEl, outEl, card) {
      rowsEl.innerHTML = card.rows.map(rowText).join('');
      outEl.textContent = valueText(card.value);
    }

    function render() {
      var result = computePair(state);
      document.getElementById('xeTitleA').textContent = '原句：小明在第3位，妹妹在第20位';
      if (titleB) titleB.textContent = '交换座位后：妹妹在第3位，小明在第20位';
      renderCard(document.getElementById('xeRows'), document.getElementById('xeReadout'), result.a);
      renderCard(document.getElementById('xeCompareRows'), document.getElementById('xeCompareReadout'), result.b);
      var readLabels = {
        rows: '逐行看写入，不做汇总',
        sum: '逐格求和',
        secondAdd: '第二格直接相加',
        secondSquare: '第二格平方后相加',
        epProduct: '内容格乘位置格后求和'
      };
      if (readCurrent) readCurrent.textContent = '当前看法：' + (readLabels[state.read] || '逐行看写入');

      var verdict = document.getElementById('xeVerdict');
      if (state.read === 'rows') {
        var originalByName = {};
        var swappedByName = {};
        result.a.rows.forEach(function (item) { originalByName[item.name] = item.row; });
        result.b.rows.forEach(function (item) { swappedByName[item.name] = item.row; });
        var changedPeople = PEOPLE.filter(function (person) {
          return !sameVector(originalByName[person.name], swappedByName[person.name]);
        }).length;
        verdict.className = 'xe-verdict ' + (changedPeople === PEOPLE.length ? 'xe-pass' : 'xe-fail');
        verdict.textContent = changedPeople === PEOPLE.length
          ? '同一个人换到另一个座位后，当前行变了。'
          : '有 Token 换位置后当前行仍没变，先检查位置数或乘法里的零向量。';
      } else {
        verdict.className = 'xe-verdict ' + (result.same ? 'xe-fail' : 'xe-pass');
        verdict.textContent = result.same ? '这次汇总读法没有区分开。' : '这次汇总读法得到了不同结果。';
      }
      var readNote = typeof READ_NOTES[state.read] === 'function'
        ? READ_NOTES[state.read](state.method)
        : READ_NOTES[state.read];
      document.getElementById('xeNote').textContent = NOTES[state.method] + ' ' + readNote;

      root.querySelectorAll('[data-method]').forEach(function (btn) {
        var active = btn.dataset.method === state.method;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      root.querySelectorAll('[data-read]').forEach(function (btn) {
        var active = btn.dataset.read === state.read;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      if (modeSelect) modeSelect.value = state.posMode;
      syncInputs();
    }

    root.querySelectorAll('[data-method]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.method = btn.dataset.method;
        if (state.method !== 'catp' && state.method !== 'catv' && state.read === 'epProduct') state.read = 'sum';
        render();
      });
    });

    root.querySelectorAll('[data-read]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (btn.disabled) return;
        state.read = btn.dataset.read;
        render();
      });
    });

    if (grid) {
      grid.addEventListener('click', function (event) {
        var row = event.target.closest('[data-person]');
        if (!row || !grid.contains(row)) return;
        var name = row.dataset.person;
        state.selectedPerson = state.selectedPerson === name ? null : name;
        render();
      });
    }

    if (readDetails) {
      readDetails.addEventListener('toggle', function () {
        if (!readDetails.open && state.read !== 'rows') {
          state.read = 'rows';
          render();
        }
      });
    }

    resetButton.addEventListener('click', function () {
      state = defaultOptions();
      render();
    });

    if (modeSelect) modeSelect.addEventListener('change', function () {
      var mode = modeSelect.value;
      readInputs();
      if (mode === 'unit') {
        state.posMode = 'unit';
        state.p30 = 0; state.p31 = 1; state.p200 = 0; state.p201 = 2;
      } else if (mode === 'row') {
        state.posMode = 'row';
        state.p30 = 0; state.p31 = 0; state.p200 = 0; state.p201 = 1;
      } else {
        state.posMode = 'custom';
      }
      render();
    });

    [p30, p31, p200, p201].forEach(function (input) {
      input.addEventListener('input', function () {
        if (state.posMode === 'row' && (input === p30 || input === p31)) return;
        state.posMode = state.posMode === 'row' ? 'custom' : state.posMode;
        if (modeSelect && state.posMode === 'custom') modeSelect.value = 'custom';
        readInputs();
        render();
      });
    });

    render();
  }

  var COLLISION_TOKENS = [
    { name: '小明', e: [1, 0] },
    { name: '故事', e: [1, 1] },
    { name: '妹妹', e: [1, 2] }
  ];

  function addVectors(a, b) {
    return [a[0] + b[0], a[1] + b[1]];
  }

  function collisionKey(row) {
    return row.map(function (x) {
      return quantizeTenth(x).toFixed(1);
    }).join(',');
  }

  function vectorDistance(a, b) {
    return Math.sqrt((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]));
  }

  function computeCollisions(p3, p20) {
    var counts = new Map();
    var points = [];
    var rows = COLLISION_TOKENS.map(function (token) {
      var at3 = addVectors(token.e, p3);
      var at20 = addVectors(token.e, p20);
      [at3, at20].forEach(function (row) {
        var key = collisionKey(row);
        counts.set(key, (counts.get(key) || 0) + 1);
        points.push(row);
      });
      return { name: token.name, at3: at3, at20: at20 };
    });
    var collisionGroups = 0;
    counts.forEach(function (count) {
      if (count > 1) collisionGroups += 1;
    });
    var minDistance = Infinity;
    for (var i = 0; i < points.length; i++) {
      for (var j = i + 1; j < points.length; j++) {
        minDistance = Math.min(minDistance, vectorDistance(points[i], points[j]));
      }
    }
    return {
      total: COLLISION_TOKENS.length * 2,
      distinct: counts.size,
      collisionGroups: collisionGroups,
      minDistance: Number.isFinite(minDistance) ? Math.round(minDistance * 100) / 100 : null,
      rows: rows
    };
  }

  function initCollisionLab() {
    var root = document.getElementById('collisionLab');
    if (!root) return;
    var p30 = document.getElementById('cP30');
    var p31 = document.getElementById('cP31');
    var p200 = document.getElementById('cP200');
    var p201 = document.getElementById('cP201');
    var stats = document.getElementById('cStats');
    var body = document.getElementById('cRows');
    var note = document.getElementById('cNote');
    var fix = document.getElementById('cFix');
    var first = document.getElementById('cFirst');
    var free = document.getElementById('cFree');
    var reset = document.getElementById('cReset');
    var minDist = document.getElementById('cMinDist');
    var svg = document.getElementById('cGeo');
    var grid = document.getElementById('cGeoGrid');
    var links = document.getElementById('cGeoLinks');
    var pointsLayer = document.getElementById('cGeoPoints');

    var GEO = { width: 360, height: 280, margin: 38, unit: 42, min: -1, xMax: 5, yMax: 4 };
    function sx(x) { return GEO.margin + (x - GEO.min) * GEO.unit; }
    function sy(y) { return GEO.height - GEO.margin - (y - GEO.min) * GEO.unit; }

    function readNumber(input) {
      return numberOrZero(input.value);
    }

    function sameTenth(a, b) {
      return quantizeTenth(a) === quantizeTenth(b);
    }

    function renderGrid() {
      var html = '';
      for (var x = GEO.min; x <= GEO.xMax; x++) {
        html += '<line class="geo-grid" x1="' + sx(x) + '" y1="' + sy(GEO.min) +
          '" x2="' + sx(x) + '" y2="' + sy(GEO.yMax) + '"></line>';
        html += '<text class="geo-tick" x="' + sx(x) + '" y="' + (GEO.height - 14) +
          '" text-anchor="middle">' + x + '</text>';
      }
      for (var y = GEO.min; y <= GEO.yMax; y++) {
        html += '<line class="geo-grid" x1="' + sx(GEO.min) + '" y1="' + sy(y) +
          '" x2="' + sx(GEO.xMax) + '" y2="' + sy(y) + '"></line>';
        html += '<text class="geo-tick" x="20" y="' + (sy(y) + 3) +
          '" text-anchor="middle">' + y + '</text>';
      }
      html += '<line class="geo-axis" x1="' + sx(0) + '" y1="' + sy(GEO.min) +
        '" x2="' + sx(0) + '" y2="' + sy(GEO.yMax) + '"></line>';
      html += '<line class="geo-axis" x1="' + sx(GEO.min) + '" y1="' + sy(0) +
        '" x2="' + sx(GEO.xMax) + '" y2="' + sy(0) + '"></line>';
      grid.innerHTML = html;
    }

    function renderGeometry(result) {
      if (!svg || !grid || !links || !pointsLayer) return;
      var counts = new Map();
      result.rows.forEach(function (row) {
        [row.at3, row.at20].forEach(function (point) {
          var key = collisionKey(point);
          counts.set(key, (counts.get(key) || 0) + 1);
        });
      });

      links.innerHTML = result.rows.map(function (row) {
        return '<line class="geo-link" x1="' + sx(row.at3[0]) + '" y1="' + sy(row.at3[1]) +
          '" x2="' + sx(row.at20[0]) + '" y2="' + sy(row.at20[1]) + '"></line>';
      }).join('');

      var hitHtml = '';
      var blueHtml = '';
      var orangeHtml = '';
      var handleHtml = '';
      function hitCircle(point) {
        return '<circle class="geo-hit" cx="' + sx(point[0]) + '" cy="' + sy(point[1]) + '" r="9"></circle>';
      }
      result.rows.forEach(function (row) {
        if ((counts.get(collisionKey(row.at3)) || 0) > 1) hitHtml += hitCircle(row.at3);
        if ((counts.get(collisionKey(row.at20)) || 0) > 1) hitHtml += hitCircle(row.at20);

        var x3 = sx(row.at3[0]);
        var y3 = sy(row.at3[1]);
        var x20 = sx(row.at20[0]);
        var y20 = sy(row.at20[1]);
        blueHtml += '<circle class="geo-point geo-point-a" cx="' + x3 + '" cy="' + y3 + '" r="5.5"></circle>';
        blueHtml += '<text class="geo-label" x="' + (x3 - 8) + '" y="' + (y3 - 7) + '" text-anchor="end">' + row.name + '</text>';
        orangeHtml += '<circle class="geo-point geo-point-b" cx="' + x20 + '" cy="' + y20 + '" r="5.5"></circle>';
        orangeHtml += '<text class="geo-label" x="' + (x20 + 8) + '" y="' + (y20 - 7) + '" text-anchor="start">' + row.name + '</text>';
        handleHtml += '<circle class="geo-handle" data-drag-p20="1" cx="' + x20 + '" cy="' + y20 + '" r="18"></circle>';
      });
      pointsLayer.innerHTML = hitHtml + blueHtml + orangeHtml + handleHtml;
      bindDrag();
    }

    function setPressed(button, active) {
      if (!button) return;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    }

    function render() {
      var p3 = [readNumber(p30), readNumber(p31)];
      var p20 = [readNumber(p200), readNumber(p201)];
      var result = computeCollisions(p3, p20);
      stats.className = 'xe-verdict ' + (result.collisionGroups ? 'xe-fail' : 'xe-pass');
      stats.textContent = '当前共有 ' + result.total + ' 种组合，不同结果 ' + result.distinct +
        ' 种，有 ' + result.collisionGroups + ' 组结果重复。';
      body.innerHTML = result.rows.map(function (row) {
        return '<tr><td>' + row.name + '</td><td>' + formatVector(row.at3) +
          '</td><td>' + formatVector(row.at20) + '</td></tr>';
      }).join('');
      note.textContent = result.collisionGroups
        ? '现在有数字重复。先想办法让六个结果互不相同；可以试试 [0,0.5] 或 [1,0]，看表里的数怎么变。'
        : '当前六组都错开了。这只说明三个 Token、两个位置和这组加法编码在眼前样本里没有重复；不代表任意长度、任意词表都安全。';
      if (minDist) {
        minDist.textContent = result.minDistance === 0
          ? '最近距离：0 格，有重合'
          : '最近两点距离：' + formatNumber(result.minDistance) + ' 格';
      }
      setPressed(fix, sameTenth(p3[0], 0) && sameTenth(p3[1], 0) && sameTenth(p20[0], 0) && sameTenth(p20[1], 0.5));
      setPressed(first, sameTenth(p3[0], 0) && sameTenth(p3[1], 0) && sameTenth(p20[0], 1) && sameTenth(p20[1], 0));
      renderGeometry(result);
    }

    [p30, p31, p200, p201].forEach(function (input) {
      input.addEventListener('input', render);
      input.addEventListener('change', function () {
        input.value = quantizeTenth(readNumber(input)).toFixed(1);
        render();
      });
    });

    function setP20(x, y) {
      p30.value = '0.0';
      p31.value = '0.0';
      p200.value = Number(x).toFixed(1);
      p201.value = Number(y).toFixed(1);
      render();
    }

    if (fix) fix.addEventListener('click', function () { setP20(0, 0.5); });
    if (first) first.addEventListener('click', function () { setP20(1, 0); });
    if (free) free.addEventListener('click', function () {
      p200.focus();
      p200.select();
    });
    if (reset) reset.addEventListener('click', function () { setP20(0, 1); });

    var dragBound = false;
    function bindDrag() {
      if (dragBound || !svg) return;
      var dragging = false;
      var startX = 0;
      var startY = 0;
      var startP20 = [0, 0];

      svg.addEventListener('pointerdown', function (event) {
        var handle = event.target.closest('.geo-handle');
        if (!handle) return;
        dragging = true;
        startX = event.clientX;
        startY = event.clientY;
        startP20 = [readNumber(p200), readNumber(p201)];
        if (svg.setPointerCapture) {
          try { svg.setPointerCapture(event.pointerId); } catch (err) {}
        }
        event.preventDefault();
      });
      svg.addEventListener('pointermove', function (event) {
        if (!dragging) return;
        var scale = GEO.width / svg.getBoundingClientRect().width;
        var dx = (event.clientX - startX) * scale / GEO.unit;
        var dy = -(event.clientY - startY) * scale / GEO.unit;
        var x = Math.max(GEO.min, Math.min(GEO.xMax - 1, quantizeTenth(startP20[0] + dx)));
        var y = Math.max(GEO.min, Math.min(GEO.yMax - 1, quantizeTenth(startP20[1] + dy)));
        p200.value = x.toFixed(1);
        p201.value = y.toFixed(1);
        render();
      });
      function stopDrag() { dragging = false; }
      svg.addEventListener('pointerup', stopDrag);
      svg.addEventListener('pointercancel', stopDrag);
      dragBound = true;
    }

    var fatherButton = document.getElementById('fatherReveal');
    var fatherPanel = document.getElementById('fatherPanel');
    if (fatherButton && fatherPanel) {
      fatherButton.addEventListener('click', function () {
        var hidden = fatherPanel.hasAttribute('hidden');
        if (hidden) {
          fatherPanel.removeAttribute('hidden');
          fatherButton.textContent = '把爸爸收起来';
          fatherButton.setAttribute('aria-expanded', 'true');
        } else {
          fatherPanel.setAttribute('hidden', '');
          fatherButton.textContent = '加入爸爸，看结果';
          fatherButton.setAttribute('aria-expanded', 'false');
        }
      });
    }

    renderGrid();
    render();
  }


  var pyodidePromise = null;
  function loadPyodide() {
    if (window.pyodide) return Promise.resolve(window.pyodide);
    if (pyodidePromise) return pyodidePromise;
    pyodidePromise = new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js';
      script.onload = function () {
        window.loadPyodide({ indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/' })
          .then(resolve)
          .catch(reject);
      };
      script.onerror = reject;
      document.head.appendChild(script);
    });
    return pyodidePromise;
  }

  function initPythonRunner() {
    var codeEl = document.getElementById('ch03PythonCode');
    if (!codeEl) return;
    var pre = codeEl.closest('pre');
    if (!pre) return;
    var original = codeEl.textContent.replace(/\n$/, '');

    var wrap = document.createElement('div');
    wrap.className = 'xe-py';
    var toolbar = document.createElement('div');
    toolbar.className = 'xe-py-bar';
    var run = document.createElement('button');
    run.type = 'button';
    run.className = 'xe-btn xe-green';
    run.textContent = '在浏览器运行';
    var reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'xe-btn';
    reset.textContent = '恢复原始代码';
    var hint = document.createElement('span');
    hint.className = 'xe-py-hint';
    hint.textContent = '第一次运行要加载 Python 环境，可能稍慢。';
    toolbar.append(run, reset, hint);

    var editor = document.createElement('textarea');
    editor.className = 'xe-py-editor rl-python-editor';
    editor.id = 'ch03PythonEditor';
    editor.dataset.editorKey = 'chapter-03-python';
    editor.spellcheck = false;
    editor.value = original;
    var output = document.createElement('pre');
    output.className = 'xe-py-output';
    output.textContent = '点“运行”后，结果显示在这里。';

    pre.replaceWith(wrap);
    wrap.append(toolbar, editor, output);

    reset.addEventListener('click', function () {
      editor.value = original;
      editor.dispatchEvent(new Event('input', { bubbles: true }));
      output.textContent = '已恢复原始代码。';
    });

    run.addEventListener('click', function () {
      run.disabled = true;
      run.textContent = '加载中…';
      output.textContent = '';
      loadPyodide().then(function (py) {
        py.setStdout({ batched: function (text) { output.textContent += text + '\n'; } });
        py.setStderr({ batched: function (text) { output.textContent += text + '\n'; } });
        return py.runPythonAsync(editor.value);
      }).then(function () {
        run.disabled = false;
        run.textContent = '重新运行';
        if (!output.textContent) output.textContent = '运行结束，没有打印内容。';
      }).catch(function (err) {
        run.disabled = false;
        run.textContent = '再试一次';
        output.textContent = '运行出错：' + (err && err.message ? err.message : String(err));
      });
    });
  }

  // ===== 数值打包编码挑战 =====
  // 只打包第一格：X1 = a + K*p。
  // a 是整数内容，0 <= a < A；p 是从 1 开始的整数座位号；K 是每个座位错开的间隔。
  function packValue(a, k, p) {
    return a + k * p;
  }

  // 仅在 0 <= a < K、p 为整数、精确运算时，才能这样反推。
  function decodePacked(x, k) {
    var p = Math.floor(x / k);
    var a = x - k * p;
    return { p: p, a: a };
  }

  function isPackCollision(a1, p1, a2, p2, k) {
    if (a1 === a2 && p1 === p2) return false; // 同一个词、同一个座位，不算两个输入
    return packValue(a1, k, p1) === packValue(a2, k, p2);
  }

  // 内容最大差为 A-1；跨座位的位置项差至少是 K。K >= A 时内容差抵不掉座位差。
  function packingGuarantee(aLimit, k) {
    var A = Number(aLimit);
    var K = Number(k);
    var valid = Number.isInteger(A) && A >= 1 &&
      Number.isInteger(K) && K >= 1;
    return {
      valid: valid,
      guaranteed: valid && K >= A,
      maxContentGap: A - 1,
      minSeatGap: K
    };
  }

  // 在整数内容 [0,A)、座位 1..seats 内枚举全部 (a,p)，统计不同结果数和重复次数。
  function enumeratePacking(aLimit, k, seats) {
    var A = Number(aLimit);
    var K = Number(k);
    var N = Number(seats);
    if (!(Number.isInteger(A) && A >= 1) ||
        !(Number.isInteger(K) && K >= 1) ||
        !(Number.isInteger(N) && N >= 1)) {
      return { valid: false };
    }
    var seen = Object.create(null);
    var total = 0;
    var collisionInputs = 0;
    var first = null;
    var p, a, x, key;
    for (p = 1; p <= N; p++) {
      for (a = 0; a < A; a++) {
        x = packValue(a, K, p);
        key = String(x);
        total++;
        if (Object.prototype.hasOwnProperty.call(seen, key)) {
          collisionInputs++;
          if (!first) {
            first = {
              x: x,
              a1: seen[key].a, p1: seen[key].p,
              a2: a, p2: p
            };
          }
        } else {
          seen[key] = { a: a, p: p };
        }
      }
    }
    return {
      valid: true,
      total: total,
      distinct: Object.keys(seen).length,
      collisionInputs: collisionInputs,
      first: first
    };
  }

  // 自动构造一个反例：(aLow, p+1) 与 (aLow+K, p)。
  // K < A 且至少两个座位时一定能放下；K = A-1 时只能取 aLow=0。
  function findPackingCounterexample(aLimit, k, seats) {
    var g = packingGuarantee(aLimit, k);
    var N = Number(seats);
    if (!g.valid || !(Number.isInteger(N) && N >= 1)) {
      return { found: false, valid: false };
    }
    var A = Number(aLimit);
    var K = Number(k);
    if (N >= 2 && K < A) {
      var aLow = (1 + K < A) ? 1 : 0;
      return {
        found: true,
        left: { a: aLow, p: 2 },
        right: { a: aLow + K, p: 1 },
        x: aLow + 2 * K
      };
    }
    return {
      found: false,
      valid: true,
      guaranteed: g.guaranteed,
      reason: g.guaranteed ? 'guaranteed' : 'too-few-seats'
    };
  }

  function initPackChallenge() {
    var root = document.getElementById('packLab');
    if (!root) return;
    function byId(id) { return document.getElementById(id); }
    var AEl = byId('packA');
    var KEl = byId('packK');
    var NEl = byId('packSeats');
    var verdict = byId('packVerdict');
    var eq = byId('packEq');
    var decode = byId('packDecode');
    var sample = byId('packSample');
    var findBtn = byId('packFind');
    var fixBtn = byId('packFix');
    var enumBtn = byId('packEnum');

    function setVerdict(kind, html) {
      verdict.className = 'xe-verdict' +
        (kind === 'fail' ? ' xe-fail' : kind === 'pass' ? ' xe-pass' : '');
      verdict.innerHTML = html;
    }
    function showEq(html) {
      if (!eq) return;
      if (!html) { eq.hidden = true; eq.innerHTML = ''; return; }
      eq.hidden = false;
      eq.innerHTML = '<span class="mi">' + html + '</span>';
    }
    function showDecode(html) {
      if (!decode) return;
      if (!html) { decode.hidden = true; decode.innerHTML = ''; return; }
      decode.hidden = false;
      decode.innerHTML = html;
    }
    function readRange() {
      var A = parseInt(AEl.value, 10);
      var K = parseInt(KEl.value, 10);
      var N = parseInt(NEl.value, 10);
      if (!(A >= 1 && A <= 500) || !(K >= 1 && K <= 100000) ||
          !(N >= 1 && N <= 100)) {
        setVerdict('fail', '请填正整数：A 在 1–500，K 为正整数，座位数在 1–100。');
        return null;
      }
      return { A: A, K: K, N: N };
    }

    function runFind() {
      var r = readRange();
      if (!r) return;
      sample.textContent = '';
      var ce = findPackingCounterexample(r.A, r.K, r.N);
      if (ce.found) {
        setVerdict('fail',
          '找到了。在内容 <span class="mi">0≤a&lt;' + r.A + '</span>、间隔 <span class="mi">K＝' + r.K +
          '</span> 下，两个不同的“词＋座位”算出了同一个数。这不是说打包这条路错了，而是当前范围和间隔还保证不了唯一。');
        showEq(ce.left.a + '＋' + r.K + '×' + ce.left.p + '＝' + ce.x +
          '＝' + ce.right.a + '＋' + r.K + '×' + ce.right.p);
        showDecode('把 K 调到至少 A（当前 A＝' + r.A + '），或者缩小内容范围，再点一次。');
        return;
      }
      showEq(null);
      if (ce.guaranteed) {
        setVerdict('pass',
          '在你规定的范围和前提内，可以从数学上证明这套方案不会碰撞。恭喜，你设计出了一种可行的位置编码。' +
          '同座位时 a 不同，结果就不同；跨座位时，内容差最多 ' + (r.A - 1) +
          '，位置项的差至少是 ' + r.K + '，内容差抵不掉。' +
          '这个保证来自上面的范围、间隔和精确运算，不是因为电脑没搜到反例。');
        var demoA = r.A > 1 ? 1 : 0;
        var demoP = 2;
        var x = packValue(demoA, r.K, demoP);
        var d = decodePacked(x, r.K);
        showDecode('反推也成立（a＜K、p 为整数、精确运算）：' +
          'p＝⌊' + x + '/' + r.K + '⌋＝' + d.p +
          '，a＝' + x + '−' + r.K + '×' + d.p + '＝' + d.a + '。');
      } else {
        setVerdict('',
          '当前座位数或内容种类太少，电脑在这一小片里没凑出反例。但一般条件还不满足：K＝' + r.K +
          ' 小于 A＝' + r.A + '（内容最大差 ' + (r.A - 1) +
          '，跨一个座位就差 ' + r.K +
          '）。把座位数加到至少 2，或点“枚举这些座位”看看。');
        showDecode(null);
      }
    }

    function runEnum() {
      var r = readRange();
      if (!r) return;
      var result = enumeratePacking(r.A, r.K, r.N);
      if (!result.valid) {
        sample.textContent = '枚举参数不合法。';
        return;
      }
      if (result.collisionInputs > 0) {
        sample.textContent = '枚举了 ' + result.total + ' 个（内容,座位）组合，其中有 ' +
          result.collisionInputs + ' 个结果重复。这只是有限样本；点“帮我找一个反例”能看到具体是哪两个输入。';
      } else {
        var g = packingGuarantee(r.A, r.K);
        var extra = g.guaranteed
          ? '一般保证来自 K≥A 的范围条件，不只是这次没枚举到。'
          : '注意：这只是当前 ' + r.N + ' 个座位上的有限样本通过；K＜A 时，扩大座位或内容仍可能出现反例。';
        sample.textContent = '枚举 ' + result.total + ' 个组合、得到 ' + result.distinct +
          ' 个不同结果，当前没有重复。' + extra;
      }
    }

    if (findBtn) findBtn.addEventListener('click', runFind);
    if (fixBtn) fixBtn.addEventListener('click', function () {
      var r = readRange();
      if (!r) return;
      KEl.value = String(r.A);
      runFind();
    });
    if (enumBtn) enumBtn.addEventListener('click', runEnum);

    // 自定义一对 (a1,p1)、(a2,p2)
    var checkPairBtn = byId('packCheckPair');
    var pairVerdict = byId('packPairVerdict');
    if (checkPairBtn && pairVerdict) {
      checkPairBtn.addEventListener('click', function () {
        var r = readRange();
        if (!r) return;
        var a1 = parseInt(byId('packA1').value, 10);
        var p1 = parseInt(byId('packP1').value, 10);
        var a2 = parseInt(byId('packA2').value, 10);
        var p2 = parseInt(byId('packP2').value, 10);
        if (!(a1 >= 0 && a1 < r.A) || !(a2 >= 0 && a2 < r.A) ||
            !(p1 >= 1) || !(p2 >= 1)) {
          pairVerdict.className = 'xe-verdict xe-fail';
          pairVerdict.textContent = '内容要在 [0,' + r.A + ') 内，座位号为正整数。';
          return;
        }
        var x1 = packValue(a1, r.K, p1);
        var x2 = packValue(a2, r.K, p2);
        if (a1 === a2 && p1 === p2) {
          pairVerdict.className = 'xe-verdict';
          pairVerdict.textContent = '这两组其实是同一个词、同一个座位，不算碰撞。';
        } else if (x1 === x2) {
          pairVerdict.className = 'xe-verdict xe-fail';
          pairVerdict.innerHTML = '这一组重复了：<span class="mi">' +
            a1 + '＋' + r.K + '×' + p1 + '＝' + x1 + '＝' +
            a2 + '＋' + r.K + '×' + p2 + '</span>。';
        } else {
          pairVerdict.className = 'xe-verdict xe-pass';
          pairVerdict.textContent = '这一组没有重复（' + x1 + '≠' + x2 +
            '）。一组没重复不等于整套规则安全；要看 K≥A 的一般条件，或让电脑在范围内自动找。';
        }
      });
    }
  }

  function init() {
    initOrderLab();
    initCollisionLab();
    initPackChallenge();
    initPythonRunner();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  return {
    defaultOptions: defaultOptions,
    computePair: computePair,
    computeCollisions: computeCollisions,
    formatVector: formatVector,
    packValue: packValue,
    decodePacked: decodePacked,
    isPackCollision: isPackCollision,
    packingGuarantee: packingGuarantee,
    enumeratePacking: enumeratePacking,
    findPackingCounterexample: findPackingCounterexample
  };
});
