/* Режим «Самостоятельная работа», комплект 1 (задание №17 ОГЭ).
   Ученик сам считывает показания сцены, вводит значения с погрешностью,
   сайт проверяет их по формуле и допуску. Секции @@SPEC, @@CHECK, @@UI, @@MOUNT заполняются по очереди. */

(function () {
  'use strict';

  var G = 9.8;
  var SUBSTANCES = [['Пенопласт', 0.03], ['Дерево', 0.4], ['Лёд', 0.917], ['ПВХ', 1.38], ['Кирпич', 1.8], ['Стекло', 2.5], ['Алюминий', 2.7], ['Титан', 4.5], ['Сталь', 7.8], ['Медь', 8.9], ['Свинец', 11.34], ['Золото', 19.3]];
  /* Приборы комплекта №1. ВНИМАНИЕ: значения типовые для лабораторий ОГЭ, сверить с реальными приборами.
     div — цена деления (дискретность), абсолютная погрешность прямого измерения равна div. */
  var INSTR = {
    scales:    { name: 'Электронные весы',    unit: 'г',  limit: 500, div: 1 },
    beaker:    { name: 'Мензурка 250 мл',     unit: 'мл', limit: 250, div: 2 },
    dyn1:      { name: 'Динамометр 1 Н',      unit: 'Н',  limit: 1,   div: 0.02 },
    dyn5:      { name: 'Динамометр 5 Н',      unit: 'Н',  limit: 5,   div: 0.1 }
  };
  /* Переходные константы в единицах сцены (кг, л, Н); будут заменены выбором прибора в режиме «Экзамен» */
  var DM = INSTR.scales.div / 1000, DV = INSTR.beaker.div / 1000, DF = INSTR.dyn5.div;

  /* Истинные значения берутся из состояния сцены: m в кг, V в л (1 кг/л = 1 г/см³), F_A = ρ_в·g·V = 9,8·V Н */
  function truth(S) {
    var m = S.mass, V = S.volume, FA = G * V;
    return { m: m, V: V, rho: m / V, P1: m * G, FA: FA, P2: m * G - FA };
  }
  /* div — число или функция от T. Для силы прибор выбирается по значению: до 1 Н динамометр 1 Н, иначе 5 Н */
  function dynOf(x) { return x <= INSTR.dyn1.limit ? INSTR.dyn1 : INSTR.dyn5; }
  function F(k, label, unit, div, t) { return { k: k, label: label, unit: unit, div: div, t: t }; }
  function fdiv(f, T) { return typeof f.div === 'function' ? f.div(T) : f.div; }
  function forceDiv(t) { return function (T) { return dynOf(t(T)).div; }; }
  function pf(k, label, frac) {
    var t = function (T) { return T.FA * frac; };
    var field = F(k, label, 'Н', forceDiv(t), t);
    // В опытах 1.3–1.5 силу можно получить разностью двух показаний.
    // Динамометры для P₁ и P₂ могут иметь разную цену деления.
    field.difference = function (T) {
      const air = Dynamometer.measure(T.P1, true);
      const wet = Dynamometer.measure(T.P1 - t(T), true);
      if (T.P1 < t(T) || air.overflow || wet.overflow) return null;
      return { value: air.rounded - wet.rounded, error: air.step + wet.step };
    };
    return field;
  }

  var SPEC = {
    'k1-1': {
      fields: [F('m', 'Масса m (весы)', 'г', INSTR.scales.div, function (T) { return T.m * 1000; }), F('V', 'Объём V (мензурка)', 'мл', INSTR.beaker.div, function (T) { return T.V * 1000; })],
      result: { label: 'ρ = m / V', unit: 'г/см³', calc: function (v) { return v.m / v.V; }, t: function (T) { return T.rho; }, tol: function (T) { return Math.max(0.01, T.rho * (INSTR.scales.div / (T.m * 1000) + INSTR.beaker.div / (T.V * 1000))); } },
      substance: true
    },
    'k1-2': {
      needSink: true,
      fields: [F('P1', 'Вес в воздухе P₁', 'Н', forceDiv(function (T) { return T.P1; }), function (T) { return T.P1; }), F('P2', 'Вес в воде P₂', 'Н', forceDiv(function (T) { return T.P2; }), function (T) { return T.P2; })],
      result: { label: 'F_A = P₁ − P₂', unit: 'Н', calc: function (v) { return v.P1 - v.P2; }, t: function (T) { return T.FA; }, tol: function (T) { return dynOf(T.P1).div + dynOf(T.P2).div + 0.01; } }
    },
    'k1-3': {
      fields: [pf('a', 'F_A при погружении на ¼ объёма', 0.25), pf('b', 'F_A при погружении на ½ объёма', 0.5), pf('c', 'F_A при погружении на ¾ объёма', 0.75), pf('d', 'F_A при полном погружении', 1)],
      conclusion: { options: ['F_A прямо пропорциональна V_погр', 'F_A не зависит от V_погр', 'F_A обратно пропорциональна V_погр'], right: 0 }
    },
    'k1-4': {
      fields: [pf('a', 'F_A в пресной воде (1000 кг/м³)', 1), pf('b', 'F_A в подсоленной воде (1200 кг/м³)', 1.2)],
      conclusion: { options: ['В подсоленной воде F_A больше', 'В подсоленной воде F_A меньше', 'F_A одинакова'], right: 0 }
    },
    'k1-5': {
      fields: [pf('a', 'F_A на малой глубине', 1), pf('b', 'F_A на средней глубине', 1), pf('c', 'F_A на большой глубине', 1)],
      conclusion: { options: ['F_A растёт с глубиной', 'F_A не зависит от глубины', 'F_A уменьшается с глубиной'], right: 1 }
    }
  };

  /* Число знаков после запятой в строке ввода: «0,40» → 2, «68» → 0 */
  function decimals(s) {
    var t = String(s).trim().replace(',', '.'), i = t.indexOf('.');
    return i < 0 ? 0 : t.length - i - 1;
  }

  /* inp = { vals: { k: { x, err, xs, es } }, result, substance, conclusion }. Баллы: 1 — показания, 1 — погрешности, 1 — итог.
     Ошибка в прямом измерении обнуляет задание (критерии №17). */
  function check(id, S, inp) {
    var sp = SPEC[id], T = truth(S), items = [];
    if (!sp) return { points: 0, max: 3, items: [{ ok: false, text: 'Для этой работы режим пока не готов.' }] };
    if (sp.needSink && T.P2 < 0) {
      return { points: 0, max: 3, blocked: true, items: [{ ok: false, text: 'Тело плавает: динамометр не покажет вес в воде. Выберите в сцене материал плотнее воды.' }] };
    }
    var readOk = true, errOk = true, vals = {};
    sp.fields.forEach(function (f) {
      var e = inp.vals[f.k];
      if (!e || !isFinite(e.x)) {
        readOk = false; errOk = false;
        items.push({ ok: false, text: f.label + ': заполните значение.' });
        return;
      }
      vals[f.k] = e.x;
      var noErr = !isFinite(e.err);
      if (noErr) {
        errOk = false;
        items.push({ ok: false, text: f.label + ': не указана абсолютная погрешность, по критериям −1 балл.' });
      }
      if (!noErr && decimals(e.xs) !== decimals(e.es)) {
        errOk = false;
        items.push({ ok: false, text: f.label + ': значение округляется до того же разряда, что и погрешность, например (0,40 ± 0,05).' });
      }
      var d = fdiv(f, T);
      var rOk = Math.abs(e.x - f.t(T)) <= d + 1e-9;
      var eOk = e.err >= d * 0.5 - 1e-9 && e.err <= d * 1.5 + 1e-9;
      const measured = f.difference && f.difference(T);
      if (measured && Math.abs(e.x - measured.value) < 1e-9) {
        rOk = true;
        eOk = eOk || Math.abs(e.err - measured.error) < 1e-9;
      }
      if (!rOk) { readOk = false; items.push({ ok: false, text: f.label + ': показание отличается от прибора больше чем на цену деления. Считайте ещё раз.' }); }
      if (!noErr && !eOk) {
        errOk = false;
        const tip = measured ? 'Для разности показаний сложите цены делений двух шкал.' :
          'Погрешность прямого измерения равна цене деления прибора (' + String(d).replace('.', ',') + ' ' + f.unit + ').';
        items.push({ ok: false, text: f.label + '. ' + tip });
      }
    });

    var finalOk = true;
    if (readOk && sp.result) {
      var calc = sp.result.calc(vals), rs = inp.result;
      if (!isFinite(rs) || Math.abs(rs - calc) > 0.03 * Math.abs(calc) + 1e-9) {
        finalOk = false; items.push({ ok: false, text: 'Результат не сходится с расчётом по вашим значениям: проверьте вычисление ' + sp.result.label + '.' });
      } else if (Math.abs(rs - sp.result.t(T)) > sp.result.tol(T)) {
        finalOk = false; items.push({ ok: false, text: 'Расчёт верен, но результат далёк от истинного: ищите неточность в показаниях.' });
      }
    }
    if (readOk && sp.substance) {
      var best = SUBSTANCES.slice().sort(function (a, b) { return Math.abs(a[1] - T.rho) - Math.abs(b[1] - T.rho); })[0];
      if (inp.substance !== best[0]) { finalOk = false; items.push({ ok: false, text: 'Вещество определено неверно: сравните ρ с таблицей плотностей.' }); }
    }
    if (readOk && sp.conclusion && inp.conclusion !== sp.conclusion.right) {
      finalOk = false; items.push({ ok: false, text: 'Вывод не соответствует измерениям: сравните значения в таблице.' });
    }

    var points = 0;
    if (!readOk) {
      items.push({ ok: false, text: 'Ошибка в прямом измерении: по критериям №17 за задание 0 баллов.' });
    } else {
      points = 1 + (errOk ? 1 : 0) + (finalOk ? 1 : 0);
      if (!items.length) items.push({ ok: true, text: 'Всё верно: показания, погрешности и вывод.' });
    }
    return { points: points, max: 3, items: items };
  }

  function num(s) { return parseFloat(String(s).replace(',', '.')); }
  function fmtN(v, d) { return v.toFixed(d).replace('.', ','); }
  function opts(list) { return list.map(function (t, i) { return '<option value="' + i + '">' + t + '</option>'; }).join(''); }

  function buildUI(body, sim, id) {
    var sp = SPEC[id];
    if (!sp) {
      body.innerHTML = '<p class="exam-note">Для этой работы режим самостоятельной работы появится позже.</p>';
      return;
    }
    const tip = sp.fields[0].difference
      ? 'Снимите вес на подвесе при 0% и при нужном погружении. Для силы Архимеда вычтите второе показание из первого. Для погрешности сложите цены делений обеих шкал.'
      : 'Считайте показания в сцене, запишите значения и абсолютную погрешность прямого измерения (равна цене деления прибора) и нажмите «Проверить».';
    var h = '<p class="exam-note">' + tip + '</p>' +
      '<table class="sim-table"><thead><tr><th>Величина</th><th>Значение</th><th>± погрешность</th></tr></thead><tbody>';
    sp.fields.forEach(function (f) {
      h += '<tr><td>' + f.label + ', ' + f.unit + '</td>' +
        '<td><input type="text" inputmode="decimal" size="7" data-v="' + f.k + '"></td>' +
        '<td><input type="text" inputmode="decimal" size="7" data-e="' + f.k + '"></td></tr>';
    });
    h += '</tbody></table>';
    if (sp.result) {
      h += '<label class="sim-readout"><span>' + sp.result.label + ', ' + sp.result.unit + '</span><input type="text" inputmode="decimal" size="8" id="sw-result"></label>';
    }
    if (sp.substance) {
      h += '<label class="sim-readout"><span>Вещество</span><select id="sw-subst"><option value="">— выберите —</option>' +
        SUBSTANCES.map(function (s) { return '<option>' + s[0] + '</option>'; }).join('') + '</select></label>';
    }
    if (sp.conclusion) {
      h += '<label class="sim-readout"><span>Вывод</span><select id="sw-concl"><option value="">— выберите —</option>' + opts(sp.conclusion.options) + '</select></label>';
    }
    h += '<div style="display:flex;gap:8px;margin-top:12px"><button type="button" class="sim-btn primary" id="sw-check">Проверить</button>' +
      '<button type="button" class="sim-btn" id="sw-clear">Очистить</button></div>' +
      '<div id="sw-out" aria-live="polite" style="margin-top:12px"></div>';
    body.innerHTML = h;

    var out = body.querySelector('#sw-out');
    body.querySelector('#sw-check').addEventListener('click', function () {
      var inp = { vals: {}, result: NaN, substance: '', conclusion: -1 };
      sp.fields.forEach(function (f) {
        var xs = body.querySelector('[data-v="' + f.k + '"]').value, es = body.querySelector('[data-e="' + f.k + '"]').value;
        inp.vals[f.k] = { x: num(xs), err: num(es), xs: xs, es: es };
      });
      if (sp.result) inp.result = num(body.querySelector('#sw-result').value);
      if (sp.substance) inp.substance = body.querySelector('#sw-subst').value;
      if (sp.conclusion) {
        var c = body.querySelector('#sw-concl').value;
        inp.conclusion = c === '' ? -1 : parseInt(c, 10);
      }
      var r = check(id, sim, inp);
      var html = '<b>' + (r.blocked ? 'Проверка невозможна' : 'Баллы: ' + r.points + ' из ' + r.max) + '</b><ul style="margin:8px 0 0;padding-left:18px">';
      r.items.forEach(function (it) { html += '<li>' + (it.ok ? '✓ ' : '✗ ') + it.text + '</li>'; });
      out.innerHTML = html + '</ul>';
    });
    body.querySelector('#sw-clear').addEventListener('click', function () {
      body.querySelectorAll('input').forEach(function (i) { i.value = ''; });
      body.querySelectorAll('select').forEach(function (s) { s.value = ''; });
      out.innerHTML = '';
    });
  }

  function mount(sim, lab) {
    var host = document.getElementById('self-work');
    if (!host || !sim) return;
    host.hidden = false;
    host.innerHTML = '<h2>Самостоятельная работа</h2><div id="self-body"></div>';
    buildUI(host.querySelector('#self-body'), sim, lab.id);
  }

  window.SelfKit1 = { mount: mount };
})();
