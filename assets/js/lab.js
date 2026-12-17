/* Страница отдельной лабораторной работы */

(function () {
  "use strict";

  var PHYS = window.PHYS;
  var labs = PHYS.labs;
  var kits = PHYS.kits;

  var params = new URLSearchParams(window.location.search);
  var id = params.get("id");
  var lab = labs.filter(function (l) { return l.id === id; })[0];

  var article = document.getElementById("lab");
  var notFound = document.getElementById("not-found");

  if (!lab) {
    notFound.hidden = false;
    document.title = "Работа не найдена · ОГЭ физика";
    return;
  }

  var kit = kits.filter(function (k) { return k.id === lab.kit; })[0];
  var TYPE_LABEL = { measure: "косвенное измерение", study: "исследование зависимости" };
  var LEVEL_LABEL = { 1: "базовая", 2: "средняя", 3: "высокая" };

  function esc(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  document.title = lab.title + " · ОГЭ физика";

  document.getElementById("crumb-kit").textContent =
    "Комплект №" + kit.id + " · " + kit.short;

  document.getElementById("lab-kicker").innerHTML =
    '<span class="kit-badge">Работа ' + kit.id + '.' + lab.n + '</span>' +
    '<span class="type-pill ' + lab.type + '">' + TYPE_LABEL[lab.type] + "</span>";

  document.getElementById("lab-title").textContent = lab.title;
  document.getElementById("lab-goal").textContent = lab.goal;
  document.getElementById("lab-formula").innerHTML = esc(lab.formula).replace(/_([a-zа-яё]+)/gi, '<sub>$1</sub>');

  document.getElementById("lab-equipment").innerHTML = lab.equipment
    .map(function (item) { return "<li>" + esc(item) + "</li>"; })
    .join("");

  document.getElementById("lab-steps").innerHTML = lab.steps
    .map(function (step) { return "<li><span>" + esc(step) + "</span></li>"; })
    .join("");

  document.getElementById("lab-answer").textContent = lab.answer;

  document.getElementById("fact-kit").textContent = "№" + kit.id + " · " + kit.short;
  document.getElementById("fact-type").textContent = TYPE_LABEL[lab.type];
  document.getElementById("fact-measured").textContent = lab.measured.join("; ");
  document.getElementById("fact-level").textContent = LEVEL_LABEL[lab.difficulty];

  var slot = document.getElementById("sim-slot");

  var index = labs.indexOf(lab);
  var prev = labs[index - 1];
  var next = labs[index + 1];
  var nav = document.getElementById("prevnext");
  var parts = [];

  if (prev) {
    parts.push(
      '<a class="prevnext-link prev" href="lab.html?id=' + encodeURIComponent(prev.id) + '">' +
        "<small>← Предыдущая</small><span>" + esc(prev.title) + "</span>" +
      "</a>"
    );
  } else {
    parts.push("<span></span>");
  }

  if (next) {
    parts.push(
      '<a class="prevnext-link next" href="lab.html?id=' + encodeURIComponent(next.id) + '">' +
        "<small>Следующая →</small><span>" + esc(next.title) + "</span>" +
      "</a>"
    );
  }

  nav.innerHTML = parts.join("");

  article.hidden = false;

  // Классические скрипты работают и при открытии через file://.
  function load(name) {
    return new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = 'assets/js/' + name + '.js';
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  var stage = document.getElementById('sim-stage');
  var expand = document.getElementById('expand');
  function focusScene(on) {
    document.body.classList.toggle('expanded', on);
    expand.setAttribute('aria-pressed', on);
    expand.title = on ? 'Свернуть установку' : 'Развернуть установку';
    expand.setAttribute('aria-label', expand.title);
    document.querySelectorAll('.site-header,.breadcrumb,.lab-head,.self-work,.lab-grid,.prevnext').forEach(function (node) {
      node.inert = on;
    });
    if (on) stage.scrollTop = 0;
  }
  expand.addEventListener('click', function () {
    focusScene(!document.body.classList.contains('expanded'));
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') focusScene(false);
  });

  const modules = [load('sim-kit' + kit.id + '-3d'), load('self-kit' + kit.id)];
  if ([1, 2, 6].includes(kit.id)) modules.push(load('dynamometer'));
  Promise.all(modules)
    .then(function () {
      var sim = window['SimKit' + kit.id].mount(stage, lab);
      Bench.attach(stage, lab, sim);
      if (sim.dynamometers) {
        stage.classList.add('with-force-meter');
        Dynamometer.mount(stage, sim);
      }
      window['SelfKit' + kit.id].mount(sim, lab);
    }).catch(function (error) {
      console.error(error);
      slot.textContent = 'Не удалось открыть установку. Проверьте файлы комплекта №' + kit.id + ' в папке assets/js.';
      slot.hidden = false;
      stage.before(slot);
      expand.hidden = true;
    });
})();
