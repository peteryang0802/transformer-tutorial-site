/* 自动按文件名挂载第一册研究台。 */
(function () {
  'use strict';
  function chapterId() {
    var file = location.pathname.split('/').pop() || 'index.html';
    if (file === 'index.html' || file === '') return 'preface';
    return file.replace(/\.html?$/, '');
  }

  function boot() {
    var id = chapterId();
    try {
      var cfg = window.ResearchLabDefs && window.ResearchLabDefs[id];
      if (cfg && cfg.mount !== false && window.ResearchLab) window.ResearchLab.mount(id, cfg);
    } catch (err) {
      console.error('研究台启动失败：' + id, err);
      var mount = document.getElementById('researchLabMount');
      if (mount) mount.innerHTML = '<p class="rl-error">研究台启动失败：' + String(err.message || err) + '</p>';
    }

    try {
      if (id === 'chapter-18' && window.mountCh18Playground) {
        var node = document.getElementById('ch18PlaygroundMount');
        if (node) window.mountCh18Playground(node);
      }
    } catch (err) {
      console.error('第18篇完整实验台启动失败', err);
      var node18 = document.getElementById('ch18PlaygroundMount');
      if (node18) node18.innerHTML = '<p class="rl-error">完整生成实验台启动失败：' + String(err.message || err) + '</p>';
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
