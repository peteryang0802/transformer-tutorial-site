/* 第3篇：同卷比较实验。人物可以交换，座位号和位置表固定。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Chapter03Lab = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var PEOPLE = [
    { name: '小明', e: [1, 0] },
    { name: '妹妹', e: [1, 2] }
  ];

  function clone(value) { return JSON.parse(JSON.stringify(value)); }

  function defaultOptions() {
    return {
      method: 'add',
      read: 'sum',
      swapped: false,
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
    return { seat: rowSeat, scalar: p[1], p: p };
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
    if (read === 'secondAdd') return secondAdd(rows);
    if (read === 'secondSquare') return secondSquare(rows);
    if (read === 'epProduct') return contentPositionProduct(rows);
    return vectorSum(rows);
  }

  function signature(value) {
    return Array.isArray(value) ? value.map(String).join(',') : String(value);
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
      same: signature(aValue) === signature(bValue)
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
    none: '没有位置时，交换两个人不会改变当前读法的结果。',
    mul: '乘法让每个内容数乘上自己的位置数，e×p 这一项把内容和位置配在一起。它通过当前考卷，但还要检查数值尺度和别的反例。',
    catp: '单独看每一行，编号还在。若后续读法只做逐格求和，位置列的总和仍是 p₃+p₂₀；若用内容格乘位置格，配对关系就能被读出来。',
    catv: '多个位置格被保留下来。逐格求和会把两个位置向量加在一起；读取新增的位置格，或让内容格与位置格相乘，才能使用这份配对。',
    add: '相加保持两格，却把内容和位置混在一起。若后面把每一行不加区别地直接相加，交换带来的变化会被加法交换律抵消。'
  };

  var READ_NOTES = {
    sum: '当前读法是把所有对应格直接相加。',
    secondAdd: '当前只读变换后向量的第二格，再直接相加。',
    secondSquare: '平方让 (e+p)² 里出现 2ep，内容和位置的配对有机会影响结果。它只是验证读法，不是完整语言模型。',
    epProduct: '当前读法专门让第二格内容乘上最后一格位置数，再把两行结果相加。它只适用于把位置单独接在最后的拼接形式。'
  };

  function initOrderLab() {
    var root = document.getElementById('orderExam');
    if (!root) return;

    var state = defaultOptions();
    var swapButton = document.getElementById('xeSwap');
    var resetButton = document.getElementById('xeReset');
    var modeSelect = document.getElementById('xeMode');
    var p30 = document.getElementById('xeP30');
    var p31 = document.getElementById('xeP31');
    var p200 = document.getElementById('xeP200');
    var p201 = document.getElementById('xeP201');
    var productButton = root.querySelector('[data-read="epProduct"]');

    function syncInputs() {
      var rowMode = state.posMode === 'row';
      p30.value = state.p30;
      p31.value = state.p31;
      p200.value = state.p200;
      p201.value = state.p201;
      p30.disabled = true;
      p31.disabled = rowMode;
      p200.disabled = false;
      p201.disabled = false;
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
      return item.name + ' ' + formatVector(item.e) + ' → ' + formatVector(item.row);
    }

    function valueText(value) {
      if (state.read === 'sum') return '逐格求和：' + formatVector(value);
      if (state.read === 'secondAdd') return '第二格之和：' + formatNumber(value);
      if (state.read === 'secondSquare') return '第二格平方和：' + formatNumber(value);
      return '内容格×位置格之和：' + formatNumber(value);
    }

    function renderCard(rowsEl, outEl, card) {
      rowsEl.innerHTML = card.rows.map(function (item) {
        return '<div>' + rowText(item) + '</div>';
      }).join('');
      outEl.textContent = valueText(card.value);
    }

    function render() {
      var result = computePair(state);
      document.getElementById('xeTitleA').textContent = state.swapped ? '交换后的句子：妹妹在第3位，小明在第20位' : '原句：小明在第3位，妹妹在第20位';
      renderCard(document.getElementById('xeRows'), document.getElementById('xeReadout'), result.a);
      renderCard(document.getElementById('xeCompareRows'), document.getElementById('xeCompareReadout'), result.b);

      var verdict = document.getElementById('xeVerdict');
      verdict.className = 'xe-verdict ' + (result.same ? 'xe-fail' : 'xe-pass');
      verdict.textContent = result.same ? '这次读法没有区分开。' : '这次读法得到了不同结果。';
      document.getElementById('xeNote').textContent = NOTES[state.method] + ' ' + READ_NOTES[state.read];

      root.querySelectorAll('[data-method]').forEach(function (btn) {
        btn.classList.toggle('active', btn.dataset.method === state.method);
      });
      root.querySelectorAll('[data-read]').forEach(function (btn) {
        btn.classList.toggle('active', btn.dataset.read === state.read);
      });
      modeSelect.value = state.posMode;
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

    swapButton.addEventListener('click', function () {
      state.swapped = !state.swapped;
      render();
    });

    resetButton.addEventListener('click', function () {
      state = defaultOptions();
      render();
    });

    modeSelect.addEventListener('change', function () {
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
        if (state.posMode === 'custom') modeSelect.value = 'custom';
        readInputs();
        render();
      });
    });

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
    editor.className = 'xe-py-editor';
    editor.spellcheck = false;
    editor.value = original;
    var output = document.createElement('pre');
    output.className = 'xe-py-output';
    output.textContent = '点“运行”后，结果显示在这里。';

    pre.replaceWith(wrap);
    wrap.append(toolbar, editor, output);

    reset.addEventListener('click', function () {
      editor.value = original;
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

  function init() {
    initOrderLab();
    initPythonRunner();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  return { defaultOptions: defaultOptions, computePair: computePair, formatVector: formatVector };
});
