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
      b.textContent = t === 'dark' ? '☀' : '☾';
      b.title = t === 'dark' ? 'Светлая тема' : 'Тёмная тема';
    }
    document.dispatchEvent(new CustomEvent('themechange', { detail: t }));
  }

  apply(current());

  document.addEventListener('DOMContentLoaded', function () {
    var nav = document.querySelector('.site-nav');
    var b = document.createElement('button');
    b.type = 'button';
    b.id = 'theme-toggle';
    b.className = 'theme-toggle';
    b.setAttribute('aria-label', 'Переключить тему');
    (nav || document.body).appendChild(b);
    b.addEventListener('click', function () {
      var t = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      save(t);
      apply(t);
    });
    apply(root.getAttribute('data-theme'));
  });
})();
