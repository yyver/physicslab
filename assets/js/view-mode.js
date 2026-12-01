/* Переключатель «Интерактив / Схема». */

(function () {
  'use strict';

  var KEY = 'view-mode';
  var root = document.documentElement;
  function stored() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function save(v) {
    try { localStorage.setItem(KEY, v); } catch (e) {}
  }
  function current() { return stored() === 'schematic' ? 'schematic' : 'interactive'; }
  function apply(mode) {
    root.setAttribute('data-view', mode);
    var b = document.getElementById('view-toggle');
    if (b) {
      b.textContent = mode === 'schematic' ? 'Интерактив' : 'Схема';
      b.title = mode === 'schematic' ? 'Вернуться к интерактивной сцене' : 'Показать схему на белом листе';
      b.setAttribute('aria-pressed', mode === 'schematic' ? 'true' : 'false');
    }
    document.dispatchEvent(new CustomEvent('viewmodechange', { detail: mode }));
  }
  apply(current());
  document.addEventListener('DOMContentLoaded', function () {
    var nav = document.querySelector('.site-nav');
    var b = document.createElement('button');
    b.type = 'button';
    b.id = 'view-toggle';
    b.className = 'theme-toggle view-toggle';
    b.setAttribute('aria-label', 'Переключить интерактив и схему');
    (nav || document.body).appendChild(b);
    b.addEventListener('click', function () {
      var next = root.getAttribute('data-view') === 'schematic' ? 'interactive' : 'schematic';
      save(next);
      apply(next);
    });
    apply(root.getAttribute('data-view'));
  });
})();
