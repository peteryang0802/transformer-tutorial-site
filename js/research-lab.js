/* 第一册五层动手研究台
 * L1 看过程；L2 观察变化；L3 按目标调参；L4 拆零件；L5 保存可复核的自主实验。
 * 纯静态、无依赖。参数、笔记、基线和实验记录只存本机浏览器。
 */
(function () {
  'use strict';

  var STATE_PREFIX = 'transformer-research-lab-v3:';
  var DONE_PREFIX = 'transformer-research-layers-v3:';
  var LEGACY_STATE_KEY = 'transformer-research-lab-v2';
  var LEGACY_DONE_KEY = 'transformer-research-layers-v2';
  var SITE_VERSION = '20261205-lab5';

  function chapterStateKey(id) { return STATE_PREFIX + id; }
  function chapterDoneKey(id) { return DONE_PREFIX + id; }
  function loadChapterState(id) {
    var current = loadJSON(chapterStateKey(id), null);
    if (current) return current;
    var legacy = loadJSON(LEGACY_STATE_KEY, {});
    return legacy[id] || {};
  }
  function loadChapterDone(id) {
    var current = loadJSON(chapterDoneKey(id), null);
    if (current) return current;
    var legacy = loadJSON(LEGACY_DONE_KEY, {});
    return legacy[id] || {};
  }

  function h(tag, attrs, children) {
    var node = document.createElement(tag);
    attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) {
      if (k === 'class') node.className = attrs[k];
      else if (k === 'html') node.innerHTML = attrs[k];
      else if (k.slice(0, 2) === 'on' && typeof attrs[k] === 'function') {
        node.addEventListener(k.slice(2).toLowerCase(), attrs[k]);
      } else if (attrs[k] !== null && attrs[k] !== undefined) {
        node.setAttribute(k, attrs[k]);
      }
    });
    (Array.isArray(children) ? children : [children]).forEach(function (child) {
      if (child === null || child === undefined || child === false) return;
      node.appendChild(typeof child === 'string' || typeof child === 'number'
        ? document.createTextNode(String(child)) : child);
    });
    return node;
  }

  function loadJSON(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; }
    catch (e) { return fallback; }
  }

  function saveJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }

  var pyodidePromise = null;
  function loadPyodideRuntime() {
    if (window.pyodide) return Promise.resolve(window.pyodide);
    if (pyodidePromise) return pyodidePromise;
    pyodidePromise = new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js';
      script.onload = function () {
        window.loadPyodide({ indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/' })
          .then(function (py) {
            return py.loadPackage(['numpy']).then(function () { return py; });
          })
          .then(resolve)
          .catch(reject);
      };
      script.onerror = function () { reject(new Error('Python 运行环境没有加载成功，请检查网络后重试。')); };
      document.head.appendChild(script);
    });
    return pyodidePromise;
  }

  function fmt(n, digits) {
    if (typeof n !== 'number' || !isFinite(n)) return '—';
    var d = digits === undefined ? 3 : digits;
    if (Math.abs(n) < 0.5 * Math.pow(10, -d)) n = 0;
    return Number(n.toFixed(d)).toString();
  }

  function esc(s) {
    return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function table(headers, rows, cls) {
    return '<div class="rl-table-wrap"><table class="rl-table ' + (cls || '') + '"><thead><tr>' +
      headers.map(function (x) { return '<th>' + esc(x) + '</th>'; }).join('') +
      '</tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr>' + r.map(function (x) {
          if (x && typeof x === 'object' && x.html !== undefined) return '<td>' + x.html + '</td>';
          return '<td>' + esc(x) + '</td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }

  function bars(items) {
    var max = Math.max.apply(null, items.map(function (x) { return Math.abs(x.value); }).concat([1]));
    return '<div class="rl-bars">' + items.map(function (x) {
      var pct = Math.max(2, Math.round(Math.abs(x.value) / max * 100));
      var color = x.color || (x.value < 0 ? '#dc2626' : '#2563eb');
      return '<div class="rl-bar-row"><span>' + esc(x.label) + '</span>' +
        '<div class="rl-track"><i style="width:' + pct + '%;background:' + color + '"></i></div>' +
        '<b>' + esc(x.text === undefined ? fmt(x.value) : x.text) + '</b></div>';
    }).join('') + '</div>';
  }

  function softmax(xs, temperature) {
    var t = temperature === undefined ? 1 : temperature;
    var m = Math.max.apply(null, xs.filter(function (x) { return isFinite(x); }));
    var ex = xs.map(function (x) { return x === -Infinity ? 0 : Math.exp((x - m) / t); });
    var sum = ex.reduce(function (a, b) { return a + b; }, 0);
    return ex.map(function (x) { return sum ? x / sum : 0; });
  }

  function dot(a, b) {
    return a.reduce(function (s, x, i) { return s + x * b[i]; }, 0);
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function markLayer(chapter, level) {
    var done = loadChapterDone(chapter) || {};
    done[level] = true;
    done.updatedAt = new Date().toISOString();
    saveJSON(chapterDoneKey(chapter), done);
    document.querySelectorAll('[data-rl-level="' + level + '"][data-rl-chapter="' + chapter + '"]')
      .forEach(function (node) { node.classList.add('is-done'); });
  }

  function layerHead(level, title, hint, chapter) {
    var titleBox = h('div', {}, [h('strong', {}, title), hint ? h('p', {}, hint) : null]);
    return h('div', { class: 'rl-layer-head' }, [
      h('span', { class: 'rl-level', 'data-rl-level': level, 'data-rl-chapter': chapter }, 'L' + level),
      titleBox
    ]);
  }

  function findWatchTarget(cfg, mountNode) {
    if (cfg.watch) {
      var direct = document.querySelector(cfg.watch);
      if (direct) return direct;
    }
    var scope = mountNode && mountNode.parentElement ? mountNode.parentElement : document;
    var candidates = scope.querySelectorAll('.demo-card,.step-player,.math-lab,.interactive-card,[id$="Demo"],[id$="Lab"],[id$="Walk"]');
    for (var i = candidates.length - 1; i >= 0; i--) {
      var node = candidates[i];
      if (node !== mountNode && node.offsetParent !== null) return node;
    }
    return document.querySelector('.demo-card,.step-player,.math-lab');
  }

  function mount(chapter, maybeCfg) {
    var cfg = typeof chapter === 'string' ? maybeCfg : chapter;
    var id = typeof chapter === 'string' ? chapter : cfg.id;
    if (!cfg || !id) return;
    cfg.id = id;

    var old = document.getElementById('researchLab');
    if (old) old.remove();

    var stateKey = chapterStateKey(id);
    var saved = loadChapterState(id);
    var params = {}, abl = {}, custom = {};
    (cfg.params || []).forEach(function (p) {
      params[p.key] = saved.params && saved.params[p.key] !== undefined ? saved.params[p.key] : p.value;
    });
    (cfg.ablations || []).forEach(function (a) {
      abl[a.key] = saved.abl && saved.abl[a.key] !== undefined ? saved.abl[a.key] : !!a.value;
    });
    (cfg.research && cfg.research.fields || []).forEach(function (f) {
      custom[f.key] = saved.custom && saved.custom[f.key] !== undefined ? saved.custom[f.key] : f.value;
    });

    var state = {
      params: params,
      abl: abl,
      custom: custom,
      notes: saved.notes || {},
      baseline: saved.baseline || null,
      records: Array.isArray(saved.records) ? saved.records : [],
      touched: Array.isArray(saved.touched) ? saved.touched : [],
      flags: saved.flags && typeof saved.flags === 'object' ? saved.flags : {},
      prediction: saved.prediction || null,
      external: saved.external || null,
      goalPassed: !!saved.goalPassed
    };

    function defaultControlState() {
      var d = { params: {}, abl: {}, custom: {} };
      (cfg.params || []).forEach(function (p) { d.params[p.key] = p.value; });
      (cfg.ablations || []).forEach(function (a) { d.abl[a.key] = !!a.value; });
      (cfg.research && cfg.research.fields || []).forEach(function (f) { d.custom[f.key] = f.value; });
      return d;
    }

    function persist() {
      saveJSON(stateKey, {
        version: SITE_VERSION,
        params: state.params,
        abl: state.abl,
        custom: state.custom,
        notes: state.notes,
        baseline: state.baseline,
        records: state.records,
        touched: state.touched,
        flags: state.flags,
        prediction: state.prediction,
        external: state.external,
        goalPassed: state.goalPassed,
        updatedAt: new Date().toISOString()
      });
    }

    function touch(key) {
      if (key && state.touched.indexOf(key) === -1) state.touched.push(key);
    }

    function currentControlSnapshot() {
      return {
        params: clone(state.params),
        abl: clone(state.abl),
        custom: clone(state.custom)
      };
    }

    function sameControls(a, b) {
      return JSON.stringify({ p: a.params, a: a.abl, c: a.custom }) ===
        JSON.stringify({ p: b.params, a: b.abl, c: b.custom });
    }

    function observations(result, observeState) {
      var list = cfg.observe ? cfg.observe(observeState || state, result) : (result && result.obs);
      return Array.isArray(list) ? list.map(function (x) {
        return { label: x.label, value: x.value === undefined ? '—' : String(x.value) };
      }) : [];
    }

    function stateDiff(base) {
      base = base || { params: {}, abl: {}, custom: {} };
      var out = { params: {}, abl: {}, custom: {} };
      ['params', 'abl', 'custom'].forEach(function (group) {
        var current = state[group] || {};
        var oldValues = base[group] || {};
        Object.keys(current).forEach(function (key) {
          var a = oldValues[key], b = current[key];
          if (typeof a === 'object' || typeof b === 'object') {
            if (JSON.stringify(a) !== JSON.stringify(b)) out[group][key] = { from: a, to: b };
          } else if (String(a) !== String(b)) {
            out[group][key] = { from: a, to: b };
          }
        });
      });
      return out;
    }

    function hasDiff(diff) {
      return Object.keys(diff.params).length || Object.keys(diff.abl).length || Object.keys(diff.custom).length;
    }

    function computeState(snapshot) {
      var snap = snapshot || currentControlSnapshot();
      var experimentState = {
        params: clone(snap.params || {}),
        abl: clone(snap.abl || {}),
        custom: clone(snap.custom || {})
      };
      var result = cfg.compute ? cfg.compute(experimentState) : {};
      return { state: experimentState, result: result, obs: observations(result, experimentState) };
    }

    function baselineEvidence() {
      if (!state.baseline) return null;
      var computed = computeState(state.baseline);
      return {
        params: clone(state.baseline.params || {}),
        abl: clone(state.baseline.abl || {}),
        custom: clone(state.baseline.custom || {}),
        obs: state.baseline.obs || computed.obs,
        savedAt: state.baseline.savedAt || null
      };
    }

    var output = h('div', { class: 'rl-output', 'aria-live': 'polite' });
    var codePre = h('pre', { class: 'rl-code-pre' });
    var codeEditor = h('textarea', { class: 'rl-python-editor', spellcheck: 'false', 'aria-label': '可修改的 Python 代码' });
    var codeStatus = h('span', { class: 'rl-code-status green', 'aria-live': 'polite' }, '🟢 当前代码与网页同步');
    var pyOutput = h('pre', { class: 'rl-python-output', hidden: 'hidden' });
    var runPythonButton = h('button', { class: 'rl-btn primary', type: 'button' }, '在浏览器里运行这段 Python');
    function updateCodeStatus() {
      if (!cfg.code) return;
      var generated = codePre.textContent || '';
      if (codeEditor.dataset.edited !== '1' || codeEditor.value === generated) {
        codeStatus.className = 'rl-code-status green';
        codeStatus.textContent = '🟢 当前代码与网页同步';
      } else if (codeEditor.dataset.baseGenerated !== generated) {
        codeStatus.className = 'rl-code-status red';
        codeStatus.textContent = '🔴 网页参数已变化，当前代码还是旧参数或手改版';
      } else {
        codeStatus.className = 'rl-code-status orange';
        codeStatus.textContent = '🟠 当前代码已独立修改；网页参数没有变';
      }
    }
    codeEditor.addEventListener('input', function () {
      codeEditor.dataset.edited = '1';
      updateCodeStatus();
    });
    var goalFeedback = h('div', { class: 'rl-feedback', 'aria-live': 'polite' });
    var researchFeedback = h('div', { class: 'rl-feedback', 'aria-live': 'polite' });
    var compareBody = h('tbody');
    var changeLine = h('p', { class: 'rl-change-line' });
    var recordList = h('div', { class: 'rl-records' });

    var root = h('section', { class: 'rlab', id: 'researchLab', 'aria-label': cfg.title || '动手研究台' });

    root.appendChild(h('header', { class: 'rl-head' }, [
      h('div', { class: 'rl-kicker' }, '五层动手台 · 先猜，再改，再拆，最后留下证据'),
      h('h2', {}, cfg.title || '把这一段拿到手里试'),
      h('p', {}, cfg.intro || '上面的慢放负责讲清楚。这里可以改数、拆掉零件，再拿自己的问题验一次。')
    ]));

    var mountNode = document.getElementById('researchLabMount') ||
      document.querySelector('.chapter-summary') || document.querySelector('nav.nav-bar');

    /* L1 */
    var l1 = h('div', { class: 'rl-layer rl-l1' });
    l1.appendChild(layerHead(1, '看一遍计算过程', '如果还没跟上，先回到上面的分步演示。', id));
    var watchTarget = findWatchTarget(cfg, mountNode);
    if (watchTarget) {
      l1.appendChild(h('button', {
        class: 'rl-btn secondary',
        onclick: function () {
          for (var detail = watchTarget.closest('details'); detail; detail = detail.parentElement.closest('details')) {
            detail.open = true;
          }
          watchTarget.scrollIntoView({ behavior: 'smooth', block: 'center' });
          markLayer(id, 1);
        }
      }, cfg.watchLabel || '回到上面的演示'));
    } else {
      l1.appendChild(h('p', { class: 'rl-muted' }, '这一篇以正文推导为主，可以直接从下面的数字开始。'));
    }
    root.appendChild(l1);

    /* L2 */
    var l23 = h('div', { class: 'rl-layer rl-l23' });
    var head23 = layerHead(2, '拖滑块看变化，也可以精确填数', 'L2 是看见数字跟着手动。L3 要反过来：先定一个想要的结果，再调参数。', id);
    var titleBox = head23.querySelector('div');
    titleBox.insertBefore(h('span', { class: 'rl-level l3', 'data-rl-level': 3, 'data-rl-chapter': id }, 'L3'), titleBox.querySelector('strong'));
    l23.appendChild(head23);
    var modeBadge = h('span', { class: 'rl-mode-badge demo' }, '演示初始值');
    var modeBar = h('div', { class: 'rl-mode-bar' }, [
      modeBadge,
      h('span', {}, '没动手前，这里展示教材预设。改一个参数、开关或自定义题后，会记成你的独立实验状态。')
    ]);
    l23.appendChild(modeBar);

    var controls = h('div', { class: 'rl-controls' });
    var controlRefs = {};
    var customRefs = {};
    (cfg.params || []).forEach(function (p) {
      var row = h('label', { class: 'rl-control' });
      var out = h('output', {}, fmt(state.params[p.key], p.digits));
      row.appendChild(h('span', { class: 'rl-control-label' }, [document.createTextNode(p.label), out]));

      if (p.options) {
        var select = h('select', {
          'data-key': p.key,
          'aria-label': p.label,
          onchange: function (e) {
            state.params[p.key] = isNaN(Number(e.target.value)) ? e.target.value : Number(e.target.value);
            touch(p.key); state.goalPassed = false;
            syncControls(); persist(); renderOutput(); markLayer(id, 2);
          }
        }, p.options.map(function (o) {
          var val = typeof o === 'object' ? o.value : o;
          var label = typeof o === 'object' ? o.label : o;
          return h('option', { value: val, selected: String(val) === String(state.params[p.key]) ? 'selected' : null }, label);
        }));
        row.appendChild(select);
        controlRefs[p.key] = { output: out, select: select, row: row };
      } else {
        var range = h('input', {
          type: 'range', min: p.min, max: p.max, step: p.step || 0.01, value: state.params[p.key],
          'data-key': p.key, 'aria-label': p.label,
          oninput: function (e) {
            var v = Number(e.target.value);
            state.params[p.key] = v;
            touch(p.key); state.goalPassed = false;
            if (num) num.value = v;
            out.textContent = fmt(v, p.digits);
            persist(); renderOutput(); markLayer(id, 2);
          }
        });
        var num = h('input', {
          type: 'number', min: p.min, max: p.max, step: p.step || 0.01, value: state.params[p.key],
          'data-key': p.key, 'aria-label': p.label + '（精确输入）',
          onchange: function (e) {
            var v = Number(e.target.value);
            if (!isFinite(v)) { e.target.value = state.params[p.key]; return; }
            if (p.min !== undefined) v = Math.max(p.min, v);
            if (p.max !== undefined) v = Math.min(p.max, v);
            state.params[p.key] = v;
            touch(p.key); state.goalPassed = false;
            syncControls(); persist(); renderOutput();
          }
        });
        row.appendChild(h('div', { class: 'rl-range-row' }, [range, num]));
        controlRefs[p.key] = { output: out, range: range, number: num, row: row };
      }
      controls.appendChild(row);
    });

    var presetRow = h('div', { class: 'rl-preset-row' });
    (cfg.presets || []).forEach(function (preset) {
      presetRow.appendChild(h('button', {
        class: 'rl-btn ghost',
        onclick: function () {
          Object.keys(preset.set || {}).forEach(function (k) { state.params[k] = preset.set[k]; touch(k); });
          Object.keys(preset.abl || {}).forEach(function (k) { state.abl[k] = preset.abl[k]; touch(k); });
          state.goalPassed = false;
          syncControls(); persist(); renderOutput();
        }
      }, preset.label));
    });
    if (cfg.presets && cfg.presets.length) controls.appendChild(presetRow);
    l23.appendChild(controls);

    var prediction = cfg.prediction || null;
    var predictionBox = h('div', { class: 'rl-prediction' });
    function predictionAnswered() {
      return !prediction || (state.prediction && state.prediction[prediction.key || 'value']);
    }
    function renderPrediction() {
      if (!prediction) return;
      var key = prediction.key || 'value';
      var chosen = state.prediction && state.prediction[key];
      predictionBox.innerHTML = '';
      predictionBox.appendChild(h('b', {}, prediction.question || '先猜一下：改变后结果会怎样？'));
      var row = h('div', { class: 'rl-prediction-options' });
      (prediction.options || ['变大', '变小', '不变', '还不确定']).forEach(function (opt) {
        var value = typeof opt === 'object' ? opt.value : opt;
        var label = typeof opt === 'object' ? opt.label : opt;
        row.appendChild(h('button', {
          type: 'button',
          class: 'rl-btn ' + (chosen === value ? 'primary' : 'ghost'),
          onclick: function () {
            state.prediction = state.prediction || {};
            state.prediction[key] = value;
            state.prediction.at = new Date().toISOString();
            touch('prediction:' + key);
            persist();
            renderPrediction();
            output.hidden = false;
            if (codeDetails) codeDetails.hidden = false;
          }
        }, label));
      });
      predictionBox.appendChild(row);
      if (chosen) predictionBox.appendChild(h('small', {}, prediction.after || '猜完再动手。结果和猜测不一样的地方，就是值得停下来想的位置。'));
    }
    if (prediction) {
      renderPrediction();
      l23.appendChild(predictionBox);
    }
    output.hidden = !predictionAnswered();
    l23.appendChild(output);

    var codeDetails = null;
    if (cfg.code) {
      codeEditor.value = codePre.textContent;
      runPythonButton.addEventListener('click', function () {
        runPythonButton.disabled = true;
        runPythonButton.textContent = 'Python 环境加载中，第一次会稍慢…';
        pyOutput.hidden = false;
        pyOutput.textContent = '正在加载 Python 运行环境…';
        loadPyodideRuntime().then(function (py) {
          var chunks = [];
          py.setStdout({ batched: function (s) { chunks.push(s); } });
          py.setStderr({ batched: function (s) { chunks.push(s); } });
          return py.runPythonAsync(codeEditor.value).then(function () {
            pyOutput.textContent = chunks.join('\n') || '运行结束，没有打印内容。可以在代码末尾加 print(...)。';
          });
        }).catch(function (err) {
          pyOutput.textContent = String(err.message || err);
        }).finally(function () {
          runPythonButton.disabled = false;
          runPythonButton.textContent = '重新运行修改后的 Python';
        });
      });
      codeDetails = h('details', { class: 'rl-code' }, [
        h('summary', {}, '看这组操作对应的 Python（可复制、可修改、可直接运行）'),
        codePre,
        h('div', { class: 'rl-python-actions' }, [
          codeStatus,
          h('button', {
            class: 'rl-btn secondary',
            type: 'button',
            onclick: function (event) {
              var text = codeEditor.value || codePre.textContent;
              if (navigator.clipboard) navigator.clipboard.writeText(text);
              var btn = event.currentTarget;
              var old = btn.textContent;
              btn.textContent = '已复制';
              setTimeout(function () { btn.textContent = old; }, 1200);
            }
          }, '复制代码'),
          h('button', {
            class: 'rl-btn ghost',
            type: 'button',
            onclick: function () {
              codeEditor.value = codePre.textContent;
              codeEditor.dataset.edited = '';
              codeEditor.dataset.baseGenerated = codePre.textContent;
              pyOutput.hidden = true;
              updateCodeStatus();
            }
          }, '恢复成当前网页参数')
        ]),
        codeEditor,
        runPythonButton,
        pyOutput,
        h('small', { class: 'rl-muted' }, '浏览器运行由 Pyodide 提供。代码只在本机执行；需要 NumPy 的完整模型也可以直接跑。')
      ]);
      codeDetails.hidden = !predictionAnswered();
      l23.appendChild(codeDetails);
    }

    var goal = cfg.goal || cfg.challenge;
    var goalQuestionEl = null, goalApplyBtn = null;
    if (goal) {
      goalQuestionEl = h('p', { class: 'rl-question' }, typeof goal.question === 'function' ? goal.question(state) : goal.question);
      goalApplyBtn = goal.applyLabel ? h('button', {
          class: 'rl-btn ghost',
          onclick: function () {
            if (goal.apply) goal.apply(state);
            syncControls(); persist(); renderOutput();
          }
        }, typeof goal.applyLabel === 'function' ? goal.applyLabel(state) : goal.applyLabel) : null;
      l23.appendChild(h('div', { class: 'rl-goal' }, [
        h('h4', {}, 'L3 目标反推'),
        goalQuestionEl,
        goalApplyBtn,
        h('button', {
          class: 'rl-btn primary',
          onclick: function () {
            var result = lastResult || {};
            var res = goal.check ? goal.check(state, result) : { ok: null, text: '把当前数字和目标对照一下。' };
            var unchanged = sameControls(state, defaultControlState());
            if (res.ok === true && unchanged && goal.requireChange !== false && !goal.allowDefault) {
              res = {
                ok: false,
                text: goal.defaultWarn || '你还没有调整参数或开关。先按目标动手试一次，再检查结果。'
              };
            }
            goalFeedback.className = 'rl-feedback ' + (res.ok === true ? 'ok' : res.ok === false ? 'warn' : '');
            goalFeedback.textContent = res.text;
            state.goalPassed = res.ok === true;
            persist();
            if (res.ok === true) {
              markLayer(id, 3);
              // 首页“做对”只认真正通过当前判据的目标；旧版本遗留的 goalPassed 不自动迁移。
              if (typeof markPassed === 'function') {
                markPassed(String(id).replace('chapter-', ''), 'lab-goal');
              }
            }
          }
        }, goal.button || '检查我是否达到目标'),
        goalFeedback,
        goal.hint ? h('details', { class: 'rl-hint' }, [h('summary', {}, '给我一点提示'), h('p', {}, goal.hint)]) : null
      ]));
    }
    root.appendChild(l23);

    /* L4 */
    if (cfg.ablations && cfg.ablations.length) {
      var l4 = h('div', { class: 'rl-layer rl-l4' });
      l4.appendChild(layerHead(4, '拆掉一个零件', '其他条件保持不变，只关掉一个机制。这里的“关掉”是教学对照，不一定等于真实实现里的严格消融。', id));
      var abBox = h('div', { class: 'rl-ablations' });
      (cfg.ablations || []).forEach(function (a) {
        var input = h('input', {
          type: 'checkbox', 'data-key': a.key, checked: state.abl[a.key] ? 'checked' : null,
          onchange: function (e) {
            state.abl[a.key] = e.target.checked;
            if (typeof a.onChange === 'function') a.onChange(state, e.target.checked);
            touch(a.key); state.goalPassed = false;
            syncControls(); persist(); renderOutput(); markLayer(id, 4);
          }
        });
        var row = h('label', { class: 'rl-check' }, [input, h('span', {}, [h('b', {}, a.label), h('small', {}, a.help || '')])]);
        controlRefs[a.key] = { checkbox: input, row: row };
        abBox.appendChild(row);
      });
      l4.appendChild(abBox);
      root.appendChild(l4);
    }

    /* L5 */
    var l5 = h('div', { class: 'rl-layer rl-l5' });
    l5.appendChild(layerHead(5, '自己出题，做一份能复查的实验记录', '先留下原始状态，再改参数或加新例题。写下假设和实际结论，保存后别人只看记录也能复现。', id));

    l5.appendChild(h('div', { class: 'rl-baseline' }, [
      h('div', { class: 'rl-baseline-head' }, [
        h('b', {}, '实验 A：对照基线'),
        h('div', { class: 'rl-preset-row' }, [
          h('button', {
            class: 'rl-btn ghost',
            onclick: function () {
              var d = defaultControlState();
              state.params = d.params; state.abl = d.abl; state.custom = d.custom;
              state.baseline = clone(d);
              state.touched = [];
              state.flags = {};
              state.goalPassed = false;
              state.external = null;
              syncControls(); persist(); renderOutput();
            }
          }, '恢复默认状态'),
          h('button', {
            class: 'rl-btn ghost',
            onclick: function () {
              state.baseline = Object.assign(currentControlSnapshot(), {
                obs: observations(lastResult),
                savedAt: new Date().toISOString()
              });
              persist(); renderCompare();
            }
          }, '把当前状态存为基线')
        ])
      ]),
      changeLine,
      h('div', { class: 'rl-table-wrap' }, [
        h('table', { class: 'rl-table rl-compare' }, [
          h('thead', {}, h('tr', {}, [h('th', {}, '观察对象'), h('th', {}, '实验 A'), h('th', {}, '当前实验 B'), h('th', {}, '是否变化')])),
          compareBody
        ])
      ])
    ]));

    var research = cfg.research || {};
    if (research.intro) l5.appendChild(h('p', { class: 'rl-research-intro' }, research.intro));
    if (research.fields && research.fields.length) {
      var customBox = h('div', { class: 'rl-custom-fields' });
      research.fields.forEach(function (f) {
        var input;
        if (f.options) {
          input = h('select', {
            'data-custom': f.key,
            disabled: f.readonly ? 'disabled' : null,
            onchange: function (e) {
              state.custom[f.key] = isNaN(Number(e.target.value)) ? e.target.value : Number(e.target.value);
              touch(f.key); state.goalPassed = false;
              persist(); renderOutput();
            }
          }, f.options.map(function (o) {
            var val = typeof o === 'object' ? o.value : o;
            var label = typeof o === 'object' ? o.label : o;
            return h('option', { value: val, selected: String(val) === String(state.custom[f.key]) ? 'selected' : null }, label);
          }));
          customRefs[f.key] = input;
        } else {
          input = h('input', {
            type: f.type || 'number', min: f.min, max: f.max, step: f.step, value: state.custom[f.key],
            readonly: f.readonly ? 'readonly' : null,
            'data-custom': f.key,
            oninput: function (e) {
              state.custom[f.key] = f.type === 'text' ? e.target.value : Number(e.target.value);
              touch(f.key); state.goalPassed = false;
              persist(); renderOutput();
            }
          });
        }
        customRefs[f.key] = input;
        customBox.appendChild(h('label', { class: 'rl-custom-field' }, [h('span', {}, f.label), input]));
      });
      l5.appendChild(customBox);
    }

    var hypothesis = h('textarea', {
      class: 'rl-note', rows: 2, placeholder: '我准备改哪个数 / 加什么题？我猜结果会怎样？',
      oninput: function (e) { state.notes.hypothesis = e.target.value; persist(); }
    }, state.notes.hypothesis || '');
    var conclusion = h('textarea', {
      class: 'rl-note', rows: 3, placeholder: '实际看到了什么？和实验 A 比，哪个量变了？我的猜测哪里对、哪里错？',
      oninput: function (e) { state.notes.conclusion = e.target.value; persist(); }
    }, state.notes.conclusion || '');
    l5.appendChild(h('label', { class: 'rl-note-label' }, ['我的假设', hypothesis]));
    l5.appendChild(h('label', { class: 'rl-note-label' }, ['验证结论', conclusion]));
    l5.appendChild(h('div', { class: 'rl-preset-row' }, [
      h('button', {
        class: 'rl-btn primary',
        onclick: function () {
          var diff = stateDiff(state.baseline);
          var changed = hasDiff(diff);
          var hypothesisText = (state.notes.hypothesis || '').trim();
          var conclusionText = (state.notes.conclusion || '').trim();
          var vr = research.validate ? research.validate(state, lastResult, state.baseline) : { ok: true };
          var baselineSnapshot = baselineEvidence();
          var currentSnapshot = {
            params: clone(state.params),
            abl: clone(state.abl),
            custom: clone(state.custom),
            obs: observations(lastResult)
          };

          if (hypothesisText.length < 4 || conclusionText.length < 4) {
            researchFeedback.className = 'rl-feedback warn';
            researchFeedback.textContent = '先把假设和实际结论各写几句。猜错没关系，空着不能算完成一次研究。';
            return;
          }
          if (!changed && !research.allowNoChange) {
            researchFeedback.className = 'rl-feedback warn';
            researchFeedback.textContent = '还没有改变参数、开关或自定义题目。先做一次能和基线区分开的实验。';
            return;
          }
          if (research.requireExternal && !state.external) {
            researchFeedback.className = 'rl-feedback warn';
            researchFeedback.textContent = research.externalMissing || '系统还没有读到你在真实实验台里的操作证据。先在下方实验台跑一次。';
            return;
          }
          if (vr && vr.ok === false) {
            researchFeedback.className = 'rl-feedback warn';
            researchFeedback.textContent = vr.text || '自定义验证还没完成。';
            return;
          }

          state.records.unshift({
            id: 'r' + Date.now() + '-' + Math.random().toString(16).slice(2, 8),
            version: SITE_VERSION,
            chapter: id,
            url: location.href.split('#')[0],
            time: new Date().toISOString(),
            hypothesis: hypothesisText,
            conclusion: conclusionText,
            baseline: baselineSnapshot,
            current: currentSnapshot,
            diff: diff,
            params: clone(state.params),
            abl: clone(state.abl),
            custom: clone(state.custom),
            observations: currentSnapshot.obs,
            external: state.external ? clone(state.external) : null,
            evidence: vr && vr.evidence ? vr.evidence : null
          });
          state.notes.hypothesis = '';
          state.notes.conclusion = '';
          hypothesis.value = '';
          conclusion.value = '';
          persist();
          renderRecords();
          var completeResearch = !vr || vr.complete !== false;
          researchFeedback.className = completeResearch ? 'rl-feedback ok' : 'rl-feedback warn';
          researchFeedback.textContent = vr && vr.text ? vr.text : '已保存这份实验记录。它存在当前浏览器里，刷新后仍可复查。';
          if (completeResearch) markLayer(id, 5);
        }
      }, '保存这次实验记录')
    ]));
    l5.appendChild(researchFeedback);
    l5.appendChild(recordList);
    if (cfg.research) root.appendChild(l5);

    var lastResult = {};

    function updateModeBadge() {
      if (!modeBadge) return;
      var touched = Array.isArray(state.touched) && state.touched.length > 0;
      modeBadge.className = 'rl-mode-badge ' + (touched ? 'practice' : 'demo');
      modeBadge.textContent = touched ? '独立实验状态' : '演示初始值';
    }
    function syncControls() {
      updateModeBadge();
      (cfg.params || []).forEach(function (p) {
        var ref = controlRefs[p.key];
        if (!ref) return;
        if (ref.range) ref.range.value = state.params[p.key];
        if (ref.number) ref.number.value = state.params[p.key];
        if (ref.select) ref.select.value = state.params[p.key];
        if (ref.output) ref.output.textContent = fmt(state.params[p.key], p.digits);
        if (p.show && ref.row) ref.row.hidden = String(state.params[p.show.key]) !== String(p.show.equals);
      });
      (cfg.ablations || []).forEach(function (a) {
        var ref = controlRefs[a.key];
        if (!ref) return;
        ref.checkbox.checked = !!state.abl[a.key];
        if (a.show) {
          ref.row.hidden = String(state.params[a.show.key]) !== String(a.show.equals);
          ref.row.style.display = ref.row.hidden ? 'none' : '';
        }
      });
      if (l4) l4.hidden = cfg.ablations.every(function (a) { return controlRefs[a.key].row.hidden; });
      ((cfg.research && cfg.research.fields) || []).forEach(function (f) {
        var input = customRefs[f.key];
        if (input && document.activeElement !== input) input.value = state.custom[f.key];
      });
    }

    function renderCompare() {
      var baselineResult = null;
      if (state.baseline) {
        if (state.baseline.obs) {
          baselineResult = { obs: state.baseline.obs };
        } else if (cfg.compute) {
          try {
            baselineResult = cfg.compute({
              params: clone(state.baseline.params || {}),
              abl: clone(state.baseline.abl || {}),
              custom: clone(state.baseline.custom || {})
            });
          } catch (err) { baselineResult = { obs: [] }; }
        }
      }
      var baselineState = state.baseline ? {
        params: clone(state.baseline.params || {}),
        abl: clone(state.baseline.abl || {}),
        custom: clone(state.baseline.custom || {})
      } : null;
      var baseObs = state.baseline ? observations(baselineResult || { obs: [] }, baselineState) : [];
      var currentObs = observations(lastResult);
      var labels = [];
      var map = {};
      baseObs.concat(currentObs).forEach(function (row) {
        if (labels.indexOf(row.label) === -1) labels.push(row.label);
        map[row.label] = map[row.label] || { base: '—', current: '—' };
      });
      baseObs.forEach(function (r) { map[r.label].base = r.value; });
      currentObs.forEach(function (r) { map[r.label].current = r.value; });

      compareBody.innerHTML = labels.map(function (label) {
        var item = map[label];
        var changed = String(item.base) !== String(item.current);
        return '<tr' + (changed ? ' class="rl-changed-row"' : '') + '><td>' + esc(label) +
          '</td><td>' + esc(item.base) + '</td><td>' + esc(item.current) +
          '</td><td>' + (changed ? '变了' : '没变') + '</td></tr>';
      }).join('');

      var diff = stateDiff(state.baseline);
      var names = [];
      (cfg.params || []).forEach(function (p) {
        if (diff.params[p.key]) names.push(p.label);
      });
      (cfg.ablations || []).forEach(function (a) {
        if (diff.abl[a.key]) names.push(a.label);
      });
      (research.fields || []).forEach(function (f) {
        if (diff.custom[f.key]) names.push(f.label);
      });
      changeLine.textContent = names.length ? '当前相对基线改动：' + names.join('、') : '当前和基线使用同一组设置。';
    }

    function renderRecords() {
      if (!state.records.length) {
        recordList.innerHTML = '<p class="rl-muted">还没有保存的实验。保存后会列在这里。</p>';
        return;
      }
      recordList.innerHTML = state.records.map(function (r, i) {
        var time = '';
        try { time = new Date(r.time).toLocaleString('zh-CN', { hour12: false }); } catch (e) {}
        var obs = (r.observations || []).slice(0, 6).map(function (x) {
          return '<li>' + esc(x.label) + '：<b>' + esc(x.value) + '</b></li>';
        }).join('');
        var baseObs = ((r.baseline && r.baseline.obs) || []).slice(0, 6).map(function (x) {
          return '<li>' + esc(x.label) + '：<b>' + esc(x.value) + '</b></li>';
        }).join('');
        return '<details class="rl-record" ' + (i === 0 ? 'open' : '') + '><summary>实验记录 ' + (state.records.length - i) + ' · ' + esc(time) + '</summary>' +
          '<p><b>我想验证：</b>' + esc(r.hypothesis) + '</p>' +
          '<p><b>解释：</b>' + esc(r.conclusion) + '</p>' +
          '<div class="rl-record-ab"><div><b>实验 A</b><ul>' + (baseObs || '<li>未保存观测快照</li>') + '</ul></div>' +
          '<div><b>实验 B</b><ul>' + (obs || '<li>未保存观测快照</li>') + '</ul></div></div>' +
          (r.evidence ? '<p class="rl-evidence"><b>客观证据：</b>' + esc(r.evidence) + '</p>' : '') +
          (r.external ? '<p class="rl-evidence"><b>实验台轨迹：</b>' + esc(r.external.summary || JSON.stringify(r.external.data || {})) + '</p>' : '') +
          '<button type="button" class="rl-btn ghost rl-replay" data-replay="' + esc(r.id || i) + '">一键重跑这组 A/B</button>' +
          '</details>';
      }).join('');
    }

    recordList.addEventListener('click', async function (event) {
      var btn = event.target.closest ? event.target.closest('[data-replay]') : null;
      if (!btn) return;
      var key = btn.getAttribute('data-replay');
      var record = state.records.find(function (r, i) { return String(r.id || i) === key; });
      if (!record) return;
      var oldLabel = btn.textContent;
      btn.disabled = true;
      btn.textContent = '正在恢复并复算…';
      var current = record.current || { params: record.params, abl: record.abl, custom: record.custom };
      state.params = clone(current.params || {});
      state.abl = clone(current.abl || {});
      state.custom = clone(current.custom || {});
      state.baseline = record.baseline ? clone(record.baseline) : defaultControlState();
      state.external = record.external ? clone(record.external) : null;
      state.goalPassed = false;
      if (codeEditor) {
        delete codeEditor.dataset.edited;
        delete codeEditor.dataset.baseGenerated;
      }
      syncControls();
      persist();
      renderOutput();
      researchFeedback.className = 'rl-feedback';
      researchFeedback.textContent = '正在恢复这份记录保存时的参数、自定义题和外部实验轨迹。';
      root.scrollIntoView({ behavior: 'smooth', block: 'start' });

      try {
        if (id === 'chapter-18' && window.ch18PlaygroundAPI && state.external && state.external.data && state.external.data.trace) {
          var result = await window.ch18PlaygroundAPI.replay(state.external.data.trace, { tolerance: 1e-6 });
          researchFeedback.className = 'rl-feedback ' + (result.ok ? 'ok' : 'warn');
          researchFeedback.textContent = result.message +
            (result.maxProbDiff != null ? ' 最大概率误差 ' + result.maxProbDiff.toExponential(3) + '。' : '') +
            ((result.mismatches || []).length ? ' ' + result.mismatches.join(' ') : '');
        } else if (id === 'chapter-18') {
          researchFeedback.className = 'rl-feedback warn';
          researchFeedback.textContent = '研究表单已恢复，但这份旧记录没有逐步生成轨迹。请在真实生成台重新操作并保存新记录。';
        } else {
          researchFeedback.className = 'rl-feedback ok';
          researchFeedback.textContent = '已恢复这份记录保存时的参数、自定义题和外部实验轨迹。可以继续改，也可以重新保存。';
        }
      } finally {
        btn.disabled = false;
        btn.textContent = oldLabel;
      }
    });

    function renderOutput() {
      updateModeBadge();
      if (goalQuestionEl && goal && typeof goal.question === 'function') goalQuestionEl.textContent = goal.question(state);
      if (goalApplyBtn && goal && typeof goal.applyLabel === 'function') goalApplyBtn.textContent = goal.applyLabel(state);
      try {
        lastResult = cfg.compute ? cfg.compute(state) : {};
        if (lastResult.visit) {
          var nextFlags = Object.assign({}, state.flags);
          var changedFlag = false;
          Object.keys(lastResult.visit).forEach(function (key) {
            if (lastResult.visit[key] && !nextFlags[key]) { nextFlags[key] = true; changedFlag = true; }
          });
          if (changedFlag) { state.flags = nextFlags; persist(); }
        }
        output.innerHTML = lastResult.html || '';
        if (cfg.code) {
          var generatedCode = cfg.code(state, lastResult);
          codePre.textContent = generatedCode;
          if (document.activeElement !== codeEditor && codeEditor.dataset.edited !== '1') {
            codeEditor.value = generatedCode;
            codeEditor.dataset.baseGenerated = generatedCode;
          }
          updateCodeStatus();
        }
      } catch (err) {
        lastResult = {};
        output.innerHTML = '<p class="rl-error">这组数算不下去：' + esc(err.message) + '</p>';
        if (cfg.code) codePre.textContent = '# 当前参数触发了计算错误：' + err.message;
      }
      renderCompare();
    }

    if (mountNode && mountNode.id === 'researchLabMount') mountNode.appendChild(root);
    else if (mountNode && mountNode.classList && mountNode.classList.contains('chapter-summary')) mountNode.parentNode.insertBefore(root, mountNode);
    else if (mountNode) document.body.insertBefore(root, mountNode);
    else document.body.appendChild(root);

    if (!state.baseline) state.baseline = defaultControlState();
    syncControls();
    renderOutput();
    renderRecords();
    persist();

    var done = loadChapterDone(id) || {};
    [1, 2, 3, 4, 5].forEach(function (lv) {
      if (done[lv]) {
        document.querySelectorAll('[data-rl-level="' + lv + '"][data-rl-chapter="' + id + '"]')
          .forEach(function (node) { node.classList.add('is-done'); });
      }
    });

    window.addEventListener('storage', function (event) {
      if (event.key !== stateKey || !event.newValue) return;
      var incoming;
      try { incoming = JSON.parse(event.newValue); } catch (e) { return; }
      if (document.activeElement && /TEXTAREA|INPUT|SELECT/.test(document.activeElement.tagName)) return;
      state.records = Array.isArray(incoming.records) ? incoming.records : state.records;
      state.baseline = incoming.baseline || state.baseline;
      renderRecords();
      renderCompare();
    });

    document.addEventListener('research-evidence', function (event) {
      var detail = event.detail || {};
      if (detail.chapter !== id) return;
      state.external = {
        at: new Date().toISOString(),
        summary: detail.summary || '',
        data: detail.data || {}
      };
      if (detail.custom) {
        Object.keys(detail.custom).forEach(function (key) {
          state.custom[key] = detail.custom[key];
          touch(key);
          var input = root.querySelector('[data-custom="' + key + '"]');
          if (input) input.value = state.custom[key];
        });
      }
      persist();
      if (detail.feedback) {
        researchFeedback.className = 'rl-feedback ok';
        researchFeedback.textContent = detail.feedback;
      }
    });
  }

  window.ResearchLab = {
    mount: mount, h: h, fmt: fmt, table: table, bars: bars,
    softmax: softmax, dot: dot, esc: esc, clone: clone
  };

  if (typeof document !== 'undefined' && document.querySelectorAll) {
    document.querySelectorAll('.transfer-card textarea[data-save]').forEach(function (ta) {
      var key = 'transformer-transfer-v1:' + ta.dataset.save;
      var card = ta.closest ? ta.closest('.transfer-card') : null;
      var note = card && card.querySelector('.save-note');
      try { ta.value = localStorage.getItem(key) || ta.value || ''; } catch (e) {}
      var timer;
      ta.addEventListener('input', function () {
        clearTimeout(timer);
        if (note) note.textContent = '输入中…';
        timer = setTimeout(function () {
          try { localStorage.setItem(key, ta.value); if (note) note.textContent = '已自动保存在这台浏览器。'; }
          catch (e) { if (note) note.textContent = '浏览器存储不可用，这一段只留在当前页面。'; }
        }, 500);
      });
    });
  }
})();
