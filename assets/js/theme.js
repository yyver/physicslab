/* Переключатель темы: светлая / тёмная. Выбор хранится в localStorage, по умолчанию берётся тема системы. */
(function () {
  'use strict';
  var KEY = 'theme';
  var root = document.documentElement;
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function stored() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function save(v) {
    try { localStorage.setItem(KEY, v); } catch (e) { /* хранилище недоступно */ }
  }
  function current() {
    var s = stored();
    if (s === 'dark' || s === 'light') return s;
    return mq && mq.matches ? 'dark' : 'light';
  }

  function apply(t) {
    root.setAttribute('data-theme', t);
    var b = document.getElementById('theme-toggle');
    if (b) {
      b.setAttribute('aria-pressed', t === 'dark' ? 'true' : 'false');
      b.innerHTML = '<svg class="icon" viewBox="0 0 24 24">' + (t === 'dark'
        ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>'
        : '<path d="M20.7 14A9 9 0 0 1 10 3.3 9 9 0 1 0 20.7 14Z"/>') + '</svg>';
      b.title = t === 'dark' ? 'Светлая тема' : 'Тёмная тема';
    }
    document.dispatchEvent(new CustomEvent('themechange', { detail: t }));
  }

  apply(current());

  document.addEventListener('DOMContentLoaded', function () {
    var b = document.getElementById('theme-toggle');
    var menu = document.getElementById('menu-toggle');
    var nav = document.getElementById('nav');
    function setMenu(open) {
      menu.setAttribute('aria-expanded', open);
      nav.classList.toggle('open', open);
    }
    menu.addEventListener('click', function () { setMenu(!nav.classList.contains('open')); });
    document.addEventListener('click', function (e) { if (!menu.contains(e.target)) setMenu(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
    b.addEventListener('click', function () {
      var t = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      save(t);
      apply(t);
    });
    apply(root.getAttribute('data-theme'));
  });
})();
