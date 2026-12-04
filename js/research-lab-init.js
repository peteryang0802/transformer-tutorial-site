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
    var cfg = window.ResearchLabDefs && window.ResearchLabDefs[id];
    if (cfg && window.ResearchLab) window.ResearchLab.mount(cfg);
    if (id === 'chapter-18' && window.mountCh18Playground) {
      var node = document.getElementById('ch18PlaygroundMount');
      if (node) window.mountCh18Playground(node);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
