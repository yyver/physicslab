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
    '<span class="kit-badge" style="--k:' + kit.color + '">К' + kit.id +
    " · работа " + String(lab.n).padStart(2, "0") + "</span>" +
    '<span class="type-pill ' + lab.type + '">' + TYPE_LABEL[lab.type] + "</span>";

  document.getElementById("lab-title").textContent = lab.title;
  document.getElementById("lab-goal").textContent = lab.goal;
  document.getElementById("lab-formula").textContent = lab.formula;
  document.getElementById("lab-formula").style.setProperty("--k", kit.color);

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
  slot.style.setProperty("--k", kit.color);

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

  /* 3D-модель: общая сцена для всех работ комплекта 1 */
  if (lab.kit === 1 && window.SimKit1) {
    var stage = document.getElementById("sim-stage");
    if (stage) {
      var sim = window.SimKit1.mount(stage, lab);
      if (window.SelfKit1) window.SelfKit1.mount(sim, lab);
      slot.hidden = true;
    }
  }

  /* Сцена и самостоятельная работа комплекта 2. */
  if (lab.kit === 2 && window.SimKit2) {
    var stage2 = document.getElementById('sim-stage');
    if (stage2) {
      var sim2 = window.SimKit2.mount(stage2, lab);
      if (window.SelfKit2) window.SelfKit2.mount(sim2, lab);
      slot.hidden = true;
    }
  }

  /* Сцена и самостоятельная работа комплекта 6. */
  if (lab.kit === 6 && window.SimKit6) {
    var stage6 = document.getElementById('sim-stage');
    if (stage6) {
      var sim6 = window.SimKit6.mount(stage6, lab);
      if (window.SelfKit6) window.SelfKit6.mount(sim6, lab);
      slot.hidden = true;
    }
  }

  /* Конструктор цепи и самостоятельная работа комплекта 3. */
  if (lab.kit === 3 && window.SimKit3) {
    var stage3 = document.getElementById('sim-stage');
    if (stage3) {
      var sim3 = window.SimKit3.mount(stage3, lab);
      if (window.SelfKit3) window.SelfKit3.mount(sim3, lab);
      slot.hidden = true;
    }
  }

  /* Оптическая скамья и самостоятельная работа комплекта 4. */
  if (lab.kit === 4 && window.SimKit4) {
    var stage4 = document.getElementById('sim-stage');
    if (stage4) {
      var sim4 = window.SimKit4.mount(stage4, lab);
      if (window.SelfKit4) window.SelfKit4.mount(sim4, lab);
      slot.hidden = true;
    }
  }

  /* Кинематика, маятник и самостоятельная работа комплекта 5. */
  if (lab.kit === 5 && window.SimKit5) {
    var stage5 = document.getElementById('sim-stage');
    if (stage5) {
      var sim5 = window.SimKit5.mount(stage5, lab);
      if (window.SelfKit5) window.SelfKit5.mount(sim5, lab);
      slot.hidden = true;
    }
  }

  /* Калориметр, теплообмен и самостоятельная работа комплекта 7. */
  if (lab.kit === 7 && window.SimKit7) {
    var stage7 = document.getElementById('sim-stage');
    if (stage7) {
      var sim7 = window.SimKit7.mount(stage7, lab);
      if (window.SelfKit7) window.SelfKit7.mount(sim7, lab);
      slot.hidden = true;
    }
  }
})();
