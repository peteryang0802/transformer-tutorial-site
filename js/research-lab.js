/* 第一册五层动手研究台
 * L1 看过程：回到原有分步演示
 * L2 拖滑块 / L3 精调参数：同一组状态，滑块和数字框同步
 * L4 拆零件：关闭某个算法部件，做对照
 * L5 提假设：先记录自己的题和预测，再用当前状态验证
 * 纯静态、无依赖。状态只存本机浏览器。
 */
(function () {
  'use strict';

  var STATE_KEY = 'transformer-research-lab-v1';
  var DONE_KEY = 'transformer-research-layers-v1';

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

  function fmt(n, digits) {
    if (typeof n !== 'number' || !isFinite(n)) return '—';
    var d = digits === undefined ? 3 : digits;
    if (Math.abs(n) < 0.5 * Math.pow(10, -d)) n = 0;
    return Number(n.toFixed(d)).toString();
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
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
    var m = Math.max.apply(null, xs);
    var ex = xs.map(function (x) { return Math.exp((x - m) / t); });
    var sum = ex.reduce(function (a, b) { return a + b; }, 0);
    return ex.map(function (x) { return x / sum; });
  }

  function dot(a, b) {
    return a.reduce(function (s, x, i) { return s + x * b[i]; }, 0);
  }

  function markLayer(chapter, level) {
    var done = loadJSON(DONE_KEY, {});
    done[chapter] = done[chapter] || {};
    done[chapter][level] = true;
    saveJSON(DONE_KEY, done);
    document.querySelectorAll('[data-rl-level="' + level + '"][data-rl-chapter="' + chapter + '"]')
      .forEach(function (node) { node.classList.add('is-done'); });
  }

  function layerHead(level, title, hint, chapter) {
    return h('div', { class: 'rl-layer-head' }, [
      h('span', { class: 'rl-level', 'data-rl-level': level, 'data-rl-chapter': chapter }, 'L' + level),
      h('div', {}, [h('strong', {}, title), hint ? h('p', {}, hint) : null])
    ]);
  }

  function mount(cfg) {
    var old = document.getElementById('researchLab');
    if (old) old.remove();

    var savedAll = loadJSON(STATE_KEY, {});
    var saved = savedAll[cfg.id] || {};
    var state = { params: {}, abl: {}, notes: saved.notes || {}, challengeDone: !!saved.challengeDone };
    (cfg.params || []).forEach(function (p) {
      state.params[p.key] = saved.params && saved.params[p.key] !== undefined ? saved.params[p.key] : p.value;
    });
    (cfg.ablations || []).forEach(function (a) {
      state.abl[a.key] = saved.abl && saved.abl[a.key] !== undefined ? saved.abl[a.key] : !!a.value;
    });

    function persist() {
      savedAll[cfg.id] = { params: state.params, abl: state.abl, notes: state.notes, challengeDone: state.challengeDone };
      saveJSON(STATE_KEY, savedAll);
    }

    var output = h('div', { class: 'rl-output', 'aria-live': 'polite' });
    var codePre = h('pre', { class: 'rl-code-pre' });
    var feedback = h('div', { class: 'rl-feedback', 'aria-live': 'polite' });

    function renderOutput() {
      var result;
      try {
        result = cfg.compute ? cfg.compute(state) : {};
      } catch (err) {
        result = { html: '<p class="rl-error">这组数算不下去：' + esc(err.message) + '</p>' };
      }
      output.innerHTML = result.html || '';
      if (cfg.code) codePre.textContent = cfg.code(state, result);
    }

    var root = h('section', { class: 'rlab', id: 'researchLab', 'aria-label': cfg.title || '动手研究台' });

    root.appendChild(h('header', { class: 'rl-head' }, [
      h('div', { class: 'rl-kicker' }, '五层动手台 · 先猜，再改，再拆'),
      h('h2', {}, cfg.title || '把这一段拿到手里试'),
      h('p', {}, cfg.intro || '上面的慢放负责讲清楚。这里可以改数、拆掉零件，再拿自己的问题验一次。')
    ]));

    /* L1 */
    var l1 = h('div', { class: 'rl-layer rl-l1' });
    l1.appendChild(layerHead(1, '看一遍计算过程', '如果还没跟上，先回到上面的分步演示。', cfg.id));
    var watchTarget = cfg.watch ? document.querySelector(cfg.watch) : document.querySelector('.demo-card,.step-player,.math-lab');
    if (watchTarget) {
      l1.appendChild(h('button', {
        class: 'rl-btn secondary',
        onclick: function () {
          watchTarget.scrollIntoView({ behavior: 'smooth', block: 'center' });
          markLayer(cfg.id, 1);
        }
      }, cfg.watchLabel || '回到上面的演示'));
    } else {
      l1.appendChild(h('p', { class: 'rl-muted' }, '这一篇以正文推导为主。'));
    }
    root.appendChild(l1);

    /* L2 + L3 */
    var l23 = h('div', { class: 'rl-layer rl-l23' });
    var head23 = layerHead(2, '拖滑块看变化，也可以直接填数', '拖动是第二层；把数字改成你想试的值，是第三层。', cfg.id);
    var l3Badge = h('span', { class: 'rl-level l3', 'data-rl-level': 3, 'data-rl-chapter': cfg.id }, 'L3');
    head23.insertBefore(l3Badge, head23.querySelector('strong'));
    l23.appendChild(head23);
    var controls = h('div', { class: 'rl-controls' });
    (cfg.params || []).forEach(function (p) {
      var row = h('label', { class: 'rl-control' });
      row.appendChild(h('span', { class: 'rl-control-label' }, [
        document.createTextNode(p.label),
        h('output', {}, fmt(state.params[p.key], p.digits))
      ]));

      if (p.options) {
        var select = h('select', {
          'aria-label': p.label,
          onchange: function (e) {
            state.params[p.key] = isNaN(Number(e.target.value)) ? e.target.value : Number(e.target.value);
            sync(); persist(); renderOutput(); markLayer(cfg.id, 3);
          }
        }, p.options.map(function (o) {
          var val = typeof o === 'object' ? o.value : o;
          var label = typeof o === 'object' ? o.label : o;
          return h('option', { value: val, selected: String(val) === String(state.params[p.key]) ? 'selected' : null }, label);
        }));
        row.appendChild(select);
      } else {
        var range = h('input', {
          type: 'range', min: p.min, max: p.max, step: p.step || 0.01, value: state.params[p.key],
          'aria-label': p.label,
          oninput: function (e) {
            state.params[p.key] = Number(e.target.value);
            sync(); renderOutput(); markLayer(cfg.id, 2);
          }
        });
        var num = h('input', {
          type: 'number', min: p.min, max: p.max, step: p.step || 0.01, value: state.params[p.key],
          'aria-label': p.label + '（精确输入）',
          onchange: function (e) {
            var v = Number(e.target.value);
            if (!isFinite(v)) return;
            if (p.min !== undefined) v = Math.max(p.min, v);
            if (p.max !== undefined) v = Math.min(p.max, v);
            state.params[p.key] = v;
            sync(); persist(); renderOutput(); markLayer(cfg.id, 3);
          }
        });
        row.appendChild(h('div', { class: 'rl-range-row' }, [range, num]));
      }
      controls.appendChild(row);
    });

    var presetRow = h('div', { class: 'rl-preset-row' });
    (cfg.presets || []).forEach(function (preset) {
      presetRow.appendChild(h('button', {
        class: 'rl-btn ghost',
        onclick: function () {
          Object.keys(preset.set || {}).forEach(function (k) { state.params[k] = preset.set[k]; });
          sync(); persist(); renderOutput(); markLayer(cfg.id, 3);
        }
      }, preset.label));
    });
    if (cfg.presets && cfg.presets.length) controls.appendChild(presetRow);
    l23.appendChild(controls);
    l23.appendChild(output);

    if (cfg.code) {
      var details = h('details', { class: 'rl-code' }, [
        h('summary', {}, '看这组操作对应的 Python'),
        codePre,
        h('button', {
          class: 'rl-btn secondary',
          onclick: function () {
            var text = codePre.textContent;
            if (navigator.clipboard) navigator.clipboard.writeText(text);
          }
        }, '复制代码')
      ]);
      l23.appendChild(details);
    }
    root.appendChild(l23);

    /* L4 */
    if (cfg.ablations && cfg.ablations.length) {
      var l4 = h('div', { class: 'rl-layer rl-l4' });
      l4.appendChild(layerHead(4, '拆掉一个零件', '关掉它，再看结果差在哪。这里的“关掉”是教学对照，不一定等于真实实现里的严格消融。', cfg.id));
      var abBox = h('div', { class: 'rl-ablations' });
      cfg.ablations.forEach(function (a) {
        var input = h('input', {
          type: 'checkbox', checked: state.abl[a.key] ? 'checked' : null,
          onchange: function (e) {
            state.abl[a.key] = e.target.checked;
            persist(); renderOutput(); markLayer(cfg.id, 4);
          }
        });
        abBox.appendChild(h('label', { class: 'rl-check' }, [input, h('span', {}, [h('b', {}, a.label), h('small', {}, a.help || '')])]));
      });
      l4.appendChild(abBox);
      root.appendChild(l4);
    }

    /* L5 */
    var l5 = h('div', { class: 'rl-layer rl-l5' });
    l5.appendChild(layerHead(5, '自己出题，自己验证', '把假设写下来，再改参数验证。答错不丢人，猜完才记得住。', cfg.id));
    if (cfg.challenge) {
      var ch = cfg.challenge;
      l5.appendChild(h('div', { class: 'rl-challenge' }, [
        h('p', { class: 'rl-question' }, ch.question),
        ch.applyLabel ? h('button', {
          class: 'rl-btn ghost',
          onclick: function () {
            if (ch.apply) ch.apply(state);
            sync(); persist(); renderOutput();
          }
        }, ch.applyLabel) : null,
        h('button', {
          class: 'rl-btn primary',
          onclick: function () {
            var res = ch.check ? ch.check(state) : { ok: null, text: '把你的判断和当前结果对照一下。' };
            feedback.className = 'rl-feedback ' + (res.ok === true ? 'ok' : res.ok === false ? 'warn' : '');
            feedback.textContent = res.text;
            state.challengeDone = true;
            persist(); markLayer(cfg.id, 5);
          }
        }, ch.button || '检查我的验证结果'),
        feedback,
        ch.hint ? h('details', { class: 'rl-hint' }, [h('summary', {}, '给我一点提示'), h('p', {}, ch.hint)]) : null
      ]));
    }

    var hypothesis = h('textarea', {
      class: 'rl-note', rows: 2, placeholder: '我准备改哪个数？我猜结果会怎样？',
      oninput: function (e) { state.notes.hypothesis = e.target.value; persist(); }
    }, state.notes.hypothesis || '');
    var conclusion = h('textarea', {
      class: 'rl-note', rows: 2, placeholder: '跑完以后，实际看到了什么？我原来的猜测哪里对、哪里错？',
      oninput: function (e) { state.notes.conclusion = e.target.value; persist(); }
    }, state.notes.conclusion || '');
    l5.appendChild(h('label', { class: 'rl-note-label' }, ['我的假设', hypothesis]));
    l5.appendChild(h('label', { class: 'rl-note-label' }, ['验证结论', conclusion]));
    root.appendChild(l5);

    function sync() {
      root.querySelectorAll('.rl-control').forEach(function (label) {
        var range = label.querySelector('input[type="range"]');
        var num = label.querySelector('input[type="number"]');
        var out = label.querySelector('output');
        var key = range ? range.getAttribute('aria-label') : null;
        var p = (cfg.params || []).find(function (x) { return x.label === key; });
        if (!p) return;
        if (range) range.value = state.params[p.key];
        if (num) num.value = state.params[p.key];
        if (out) out.textContent = fmt(state.params[p.key], p.digits);
      });
    }

    var mountNode = document.getElementById('researchLabMount') || document.querySelector('.chapter-summary') || document.querySelector('nav.nav-bar');
    if (mountNode && mountNode.id === 'researchLabMount') mountNode.appendChild(root);
    else if (mountNode && mountNode.classList.contains('chapter-summary')) mountNode.parentNode.insertBefore(root, mountNode);
    else if (mountNode) document.body.insertBefore(root, mountNode);
    else document.body.appendChild(root);

    renderOutput();

    var done = loadJSON(DONE_KEY, {})[cfg.id] || {};
    [1, 2, 3, 4, 5].forEach(function (lv) { if (done[lv]) markLayer(cfg.id, lv); });
  }

  window.ResearchLab = { mount: mount, h: h, fmt: fmt, table: table, bars: bars, softmax: softmax, dot: dot, esc: esc };
})();
