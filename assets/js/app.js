/* Главная страница: фильтры, поиск и каталог работ */

(function () {
  "use strict";

  var PHYS = window.PHYS;
  if (!PHYS) return;

  var kits = PHYS.kits;
  var labs = PHYS.labs;
  var kitById = {};
  kits.forEach(function (k) { kitById[k.id] = k; });

  var state = { kit: 0, type: "all", query: "" };

  var listEl = document.getElementById("lab-list");
  var countEl = document.getElementById("result-count");
  var chipsEl = document.getElementById("kit-filter");
  var typeEl = document.getElementById("type-filter");
  var searchEl = document.getElementById("search");
  var kitGridEl = document.getElementById("kit-grid");

  var TYPE_LABEL = {
    measure: "измерение",
    study: "исследование"
  };

  var ICONS = {
    1: '<path d="M5 4h14l-1.6 16H6.6z"/><path d="M6 13.5c2-1.4 4-1.4 6 0s4 1.4 6 0"/><path d="M9 7h6"/>',
    2: '<path d="M12 3v2.5"/><path d="M8 5.5h8l-8 2.6 8 2.6-8 2.6 8 2.6H8"/><path d="M12 18.5V21"/>',
    3: '<path d="M3 12h3.5l1.4-3 2 6 2-6 2 6 1.6-3H21"/>',
    4: '<ellipse cx="12" cy="12" rx="4.2" ry="8"/><path d="M2 12h3.5M18.5 12H22"/>',
    5: '<path d="M8 3h8"/><path d="M12 3v9"/><circle cx="12" cy="16.5" r="4"/>',
    6: '<path d="M2.5 14h19"/><path d="M12 14l-4.5 7h9z"/><path d="M7 14V9h4"/>',
    7: '<path d="M6 5h12v12a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z"/><path d="M9.5 5V2.5M14.5 5V2.5"/><path d="M6 10h12"/>'
  };

  function esc(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function matches(lab) {
    if (state.kit && lab.kit !== state.kit) return false;
    if (state.type !== "all" && lab.type !== state.type) return false;
    var q = state.query;
    if (!q) return true;
    var kit = kitById[lab.kit];
    var hay = [
      lab.title, lab.goal, lab.formula, kit.name, kit.short,
      lab.equipment.join(" ")
    ].join(" ").toLowerCase();
    return q.split(/\s+/).every(function (word) {
      return hay.indexOf(word) !== -1;
    });
  }

  function stepsWord(n) {
    var d = n % 10;
    var dd = n % 100;
    if (d === 1 && dd !== 11) return "шаг";
    if (d >= 2 && d <= 4 && (dd < 12 || dd > 14)) return "шага";
    return "шагов";
  }

  function dots(level) {
    var html = '<span class="dots" title="Сложность: ' + level + ' из 3" aria-label="Сложность ' + level + ' из 3">';
    for (var i = 1; i <= 3; i++) html += '<i class="' + (i <= level ? "on" : "") + '"></i>';
    return html + "</span>";
  }

  function cardHTML(lab) {
    var kit = kitById[lab.kit];
    var num = String(lab.n).padStart(2, "0");
    return (
      '<a class="lab-card" href="lab.html?id=' + encodeURIComponent(lab.id) + '" style="--k:' + kit.color + '">' +
        '<div class="card-top">' +
          '<span class="kit-badge">К' + kit.id + " · " + num + "</span>" +
          '<span class="type-pill ' + lab.type + '">' + TYPE_LABEL[lab.type] + "</span>" +
        "</div>" +
        "<h3>" + esc(lab.title) + "</h3>" +
        '<span class="card-formula">' + esc(lab.formula) + "</span>" +
        '<div class="card-meta">' +
          "<span>" + lab.steps.length + " " + stepsWord(lab.steps.length) + " · " + esc(lab.measured[0].split("—")[0].trim()) + "</span>" +
          dots(lab.difficulty) +
        "</div>" +
      "</a>"
    );
  }

  function render() {
    var total = 0;
    var html = "";

    kits.forEach(function (kit) {
      if (state.kit && kit.id !== state.kit) return;
      var items = labs.filter(function (lab) { return lab.kit === kit.id && matches(lab); });
      if (!items.length) return;
      total += items.length;

      html +=
        '<section class="kit-block" style="--k:' + kit.color + '">' +
          '<div class="kit-head">' +
            '<span class="kit-icon" aria-hidden="true"><svg viewBox="0 0 24 24">' + ICONS[kit.id] + "</svg></span>" +
            '<h2 class="kit-title"><span>Комплект №' + kit.id + " · " + esc(kit.short) + "</span>" + esc(kit.name) + "</h2>" +
            '<span class="kit-count">' + String(items.length).padStart(2, "0") + " раб.</span>" +
            '<p class="kit-desc">' + esc(kit.desc) + "</p>" +
          "</div>" +
          '<div class="cards">' + items.map(cardHTML).join("") + "</div>" +
        "</section>";
    });

    if (!total) {
      html = '<div class="empty"><b>Ничего не нашлось</b>' +
        "Попробуйте другое слово — например, «пружина», «линза» или «ток».</div>";
    }

    listEl.innerHTML = html;

    var words = ["работ", "работа", "работы"];
    var label = total % 100 === 11 || total % 10 > 4 || total % 10 === 0 || (total % 100 >= 12 && total % 100 <= 14)
      ? words[0]
      : (total % 10 === 1 ? words[1] : words[2]);
    countEl.textContent = state.kit || state.type !== "all" || state.query
      ? "Показано " + total + " " + label + " из " + labs.length
      : "Все " + labs.length + " " + label + " · выберите комплект или найдите нужную";
  }

  function buildKitChips() {
    var frag = document.createDocumentFragment();

    var all = document.createElement("button");
    all.type = "button";
    all.className = "chip chip-all is-active";
    all.dataset.kit = "0";
    all.textContent = "Все комплекты";
    all.setAttribute("aria-pressed", "true");
    frag.appendChild(all);

    kits.forEach(function (kit) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.dataset.kit = String(kit.id);
      b.style.setProperty("--k", kit.color);
      b.textContent = "К" + kit.id + " · " + kit.short;
      b.setAttribute("aria-pressed", "false");
      frag.appendChild(b);
    });

    chipsEl.appendChild(frag);

    chipsEl.addEventListener("click", function (e) {
      var btn = e.target.closest(".chip");
      if (!btn) return;
      state.kit = Number(btn.dataset.kit);
      setActive(chipsEl.querySelectorAll(".chip"), btn);
      render();
    });
  }

  function setActive(nodes, active) {
    Array.prototype.forEach.call(nodes, function (n) {
      n.classList.toggle("is-active", n === active);
      n.setAttribute("aria-pressed", n === active ? "true" : "false");
    });
  }

  function buildTypeFilter() {
    typeEl.addEventListener("click", function (e) {
      var btn = e.target.closest("button");
      if (!btn) return;
      state.type = btn.dataset.type;
      setActive(typeEl.querySelectorAll("button"), btn);
      render();
    });
  }

  function buildKitGrid() {
    kitGridEl.innerHTML = kits.map(function (kit) {
      var n = labs.filter(function (l) { return l.kit === kit.id; }).length;
      return '<button type="button" class="kit-tile" data-kit="' + kit.id + '" style="--k:' + kit.color + '">' +
        '<span class="num">Комплект №' + kit.id + "</span>" +
        "<b>" + esc(kit.name) + "</b>" +
        "<span>" + n + " работ · " + esc(kit.short) + "</span>" +
      "</button>";
    }).join("");

    kitGridEl.addEventListener("click", function (e) {
      var tile = e.target.closest(".kit-tile");
      if (!tile) return;
      var id = Number(tile.dataset.kit);
      state.kit = id;
      state.type = "all";
      state.query = "";
      searchEl.value = "";
      setActive(chipsEl.querySelectorAll(".chip"), chipsEl.querySelector('.chip[data-kit="' + id + '"]'));
      setActive(typeEl.querySelectorAll("button"), typeEl.querySelector('[data-type="all"]'));
      render();
      document.getElementById("labs").scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function bindSearch() {
    var timer;
    searchEl.addEventListener("input", function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        state.query = searchEl.value.trim().toLowerCase();
        render();
      }, 90);
    });
  }

  buildKitChips();
  buildTypeFilter();
  buildKitGrid();
  bindSearch();
  render();
})();
