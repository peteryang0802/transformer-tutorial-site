/* 第一册阅读分层：主线留在页面上，深入内容按需展开。
 * 只做折叠、排序和状态记忆；不重建实验，不清理输入。 */
(function () {
  'use strict';

  var chapter = (location.pathname.match(/chapter-(\d+)\.html/) || [])[1] || 'unknown';
  var STORE_KEY = 'transformer-reading-mode-v1:' + chapter;
  var DRAFT_KEY = 'transformer-python-draft-v1:' + chapter;
  var state = {};

  try {
    state = JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {};
  } catch (e) { state = {}; }

  function saveState() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  function slug(text, fallback) {
    var s = String(text || '').trim().toLowerCase()
      .replace(/<[^>]*>/g, '')
      .replace(/[\s\u3000]+/g, '-')
      .replace(/[^\w\u4e00-\u9fa5\-]+/g, '')
      .slice(0, 42);
    return s || fallback || 'block';
  }

  function ensureKey(detail, index) {
    if (!detail.dataset.readingKey) {
      var summary = detail.querySelector('summary');
      detail.dataset.readingKey = slug(summary ? summary.textContent : detail.id, 'd') + '-' + index;
    }
    return detail.dataset.readingKey;
  }

  function setOpen(detail, open, remember) {
    detail.open = !!open;
    detail.classList.toggle('is-open', !!open);
    if (remember) {
      state[detail.dataset.readingKey] = !!open;
      saveState();
    }
  }

  function makeSummary(kind, tag, title, meta) {
    var summary = document.createElement('summary');
    summary.className = 'reading-summary';
    var left = document.createElement('span');
    left.className = 'reading-summary-text';
    var kicker = document.createElement('span');
    kicker.className = 'reading-kind reading-kind-' + kind;
    kicker.textContent = tag;
    var name = document.createElement('strong');
    name.textContent = title || '展开深入内容';
    left.appendChild(kicker);
    left.appendChild(name);
    if (meta) {
      var small = document.createElement('small');
      small.textContent = meta;
      left.appendChild(small);
    }
    var arrow = document.createElement('span');
    arrow.className = 'reading-arrow';
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '▸';
    summary.appendChild(left);
    summary.appendChild(arrow);
    return summary;
  }

  function hideHeading(node) {
    if (node) node.hidden = true;
  }

  function wrapAside(aside, kind, tag, title, meta) {
    if (!aside || aside.closest('details.reading-group')) return null;
    var detail = document.createElement('details');
    detail.className = 'collapse math-card reading-group reading-' + kind;
    detail.dataset.readingKind = kind;
    if (aside.id) detail.dataset.readingId = aside.id;
    detail.appendChild(makeSummary(kind, tag, title, meta));
    var body = document.createElement('div');
    body.className = 'collapse-content reading-group-body';
    aside.parentNode.insertBefore(detail, aside);
    body.appendChild(aside);
    detail.appendChild(body);
    return detail;
  }

  function classifyAsides() {
    document.querySelectorAll('aside.transfer-card').forEach(function (aside) {
      var label = aside.querySelector('.qlabel');
      var h3 = aside.querySelector('h3');
      var rawLabel = (label ? label.textContent : '').trim();
      var isChallenge = /迁移|挑战|思考|练习/.test(rawLabel);
      var tag = isChallenge ? '课后挑战' : '延伸阅读';
      var title = h3 ? h3.textContent.trim() : (isChallenge ? '留一道课后挑战' : '额外阅读');
      hideHeading(label);
      hideHeading(h3);
      wrapAside(aside, isChallenge ? 'challenge' : 'extra', tag, title,
        isChallenge ? '先自己想，再展开提示和答案' : '可选内容，不影响继续读下一篇');
    });

    document.querySelectorAll('aside.math-boundary').forEach(function (aside) {
      if (aside.dataset.reading === 'core') return;
      var h3 = aside.querySelector('h3');
      var title = h3 ? h3.textContent.replace(/^边界[:：]?\s*/, '').trim() : '数学边界与适用范围';
      hideHeading(h3);
      wrapAside(aside, 'proof', '边界与证明', title, '想确认前提、反例和严格范围时再展开');
    });
  }

  function moveSummaryBeforeExplore() {
    var summary = document.querySelector('.chapter-summary');
    if (!summary) return;

    var closing = document.querySelector('.closing-words');
    var epilogue = document.querySelector('section.epilogue');
    var stations = document.querySelectorAll('section.station');
    var lastStation = stations.length ? stations[stations.length - 1] : null;
    var coreEnd = epilogue || lastStation;

    if (closing && coreEnd && !coreEnd.contains(closing)) {
      coreEnd.parentNode.insertBefore(closing, coreEnd.nextSibling);
      closing.parentNode.insertBefore(summary, closing.nextSibling);
    } else if (coreEnd && !coreEnd.contains(summary)) {
      coreEnd.parentNode.insertBefore(summary, coreEnd.nextSibling);
    }

    var navBars = document.querySelectorAll('nav.nav-bar');
    var nav = navBars.length ? navBars[navBars.length - 1] : null;
    var links = nav ? nav.querySelectorAll('a[href]') : [];
    var next = links.length ? links[links.length - 1] : null;
    if (next && !summary.querySelector('.reading-next-link')) {
      var row = document.createElement('p');
      row.className = 'reading-next-row';
      var a = document.createElement('a');
      a.className = 'run-btn reading-next-link';
      a.href = next.getAttribute('href');
      a.textContent = next.textContent.trim() || '继续';
      row.appendChild(a);
      summary.appendChild(row);
    }

    if (nav) {
      var hasExploreContent = false;
      var node = summary.nextElementSibling;
      while (node && node !== nav) {
        if (node.tagName !== 'SCRIPT' && node.textContent.trim()) {
          hasExploreContent = true;
          break;
        }
        node = node.nextElementSibling;
      }
      if (hasExploreContent && !document.getElementById('readingExploreDivider')) {
        var divider = document.createElement('div');
        divider.className = 'reading-explore-divider';
        divider.id = 'readingExploreDivider';
        divider.innerHTML = '<span>还想再研究一下？</span><small>下面这些都可以按需展开，不影响走完主线。</small>';
        summary.parentNode.insertBefore(divider, summary.nextSibling);
      }
    }
  }

  function wrapResearchLab() {
    var mount = document.getElementById('researchLabMount');
    if (!mount || mount.closest('details.reading-lab-card')) return;
    var lab = mount.querySelector('#researchLab') || mount.firstElementChild;
    if (!lab) return;

    var h2 = lab.querySelector('.rl-head h2');
    var title = h2 ? h2.textContent.trim() : '动手研究台';
    var detail = document.createElement('details');
    detail.className = 'collapse reading-group reading-lab-card';
    detail.dataset.readingId = 'chapter-research-lab';
    detail.appendChild(makeSummary('lab', '本章实验室', title,
      '改参数、反推目标、拆零件、跑 Python、保存实验记录；约 10 分钟'));
    var body = document.createElement('div');
    body.className = 'reading-lab-body';
    mount.parentNode.insertBefore(detail, mount);
    body.appendChild(mount);
    detail.appendChild(body);
  }

  function initDetails() {
    var details = Array.prototype.slice.call(document.querySelectorAll('details'));
    details.forEach(function (detail, i) {
      if (detail.closest('.reading-summary')) return;
      detail.classList.add('reading-managed');
      var summary = detail.querySelector('summary');
      var summaryText = summary ? summary.textContent : '';
      if (/python|代码|可运行/i.test(summaryText) || detail.querySelector('pre code,textarea.rl-python-editor,textarea.xe-py-editor')) {
        detail.classList.add('reading-python');
      }
      var key = ensureKey(detail, i);
      if (detail.dataset.readingBound === '1') return;
      detail.dataset.readingBound = '1';
      var saved = state[key];
      if (typeof saved === 'boolean') {
        setOpen(detail, saved, false);
      } else if (detail.hasAttribute('data-reading-core')) {
        setOpen(detail, true, false);
      } else {
        detail.removeAttribute('open');
        setOpen(detail, false, false);
      }
      detail.addEventListener('toggle', function () {
        setOpen(detail, detail.open, true);
      });
    });
  }

  function initToolbar() {
    var guide = document.querySelector('.chapter-guide');
    if (!guide || document.getElementById('readingToolbar')) return;
    var bar = document.createElement('div');
    bar.className = 'reading-toolbar';
    bar.id = 'readingToolbar';
    bar.innerHTML = '<span class="reading-toolbar-label">阅读设置</span>';
    var openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'reading-tool-btn';
    openBtn.textContent = '展开全部深入内容';
    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'reading-tool-btn';
    closeBtn.textContent = '收起全部';
    var count = document.createElement('span');
    count.className = 'reading-optional-count';
    count.id = 'readingOptionalCount';
    bar.appendChild(openBtn);
    bar.appendChild(closeBtn);
    bar.appendChild(count);
    openBtn.addEventListener('click', function () {
      document.querySelectorAll('details.reading-managed').forEach(function (d) { setOpen(d, true, true); });
    });
    closeBtn.addEventListener('click', function () {
      document.querySelectorAll('details.reading-managed').forEach(function (d) { setOpen(d, false, true); });
    });
    count.textContent = '深入内容可按需展开';
    guide.appendChild(bar);
  }

  function expandToTarget(hash) {
    if (!hash || hash.length < 2) return;
    var id = decodeURIComponent(hash.slice(1));
    var target = document.getElementById(id) || document.querySelector(hash);
    if (!target) return;
    var current = target.closest('details');
    while (current) {
      setOpen(current, true, true);
      current = current.parentElement ? current.parentElement.closest('details') : null;
    }
    window.setTimeout(function () {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  }

  function persistPythonDrafts() {
    var editors = document.querySelectorAll('.rl-python-editor, .xe-py-editor');
    var drafts = {};
    try { drafts = JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}') || {}; } catch (e) {}

    editors.forEach(function (editor, index) {
      if (editor.dataset.draftBound === '1') return;
      editor.dataset.draftBound = '1';
      var key = editor.id || editor.dataset.editorKey || ('editor-' + index);
      if (drafts[key]) {
        editor.value = drafts[key];
        editor.dataset.edited = '1';
        editor.dataset.baseGenerated = '';
      }
      var timer = null;
      editor.addEventListener('input', function () {
        editor.dataset.edited = '1';
        clearTimeout(timer);
        timer = setTimeout(function () {
          drafts[key] = editor.value;
          try { localStorage.setItem(DRAFT_KEY, JSON.stringify(drafts)); } catch (e) {}
        }, 250);
      });
    });
  }

  function init() {
    classifyAsides();
    moveSummaryBeforeExplore();
    wrapResearchLab();
    initDetails();
    initToolbar();
    var countNode = document.getElementById('readingOptionalCount');
    if (countNode) {
      countNode.textContent = document.querySelectorAll('details.reading-managed').length +
        ' 项深入内容，均为可选；主线进度只看上面的小节完成点。';
    }
    persistPythonDrafts();
    if (location.hash) expandToTarget(location.hash);
    window.addEventListener('hashchange', function () { expandToTarget(location.hash); });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  /* 研究台由各章脚本同步挂载；若个别章节稍慢，再补包一次。 */
  window.setTimeout(function () {
    if (!document.querySelector('details.reading-lab-card')) wrapResearchLab();
    initDetails();
    persistPythonDrafts();
  }, 1200);
})();
