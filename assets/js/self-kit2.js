/* Режим «Самостоятельная работа», комплект 2 (задание №17 ОГЭ). */

(function () {
  'use strict';

  var G = 9.8;
  var K = 49;
  var BLOCK = 0.2;
  var MASSES = [0.1, 0.2, 0.3, 0.4];
  var MU = { wood: 0.30, plastic: 0.22, fabric: 0.45 };
  var RULER_DIV = 1;
  var DYN_DIV = 0.1;
  var STOP_DIV = 0.01;

  function extMm(m) { return m * G / K * 1000; }
  function periodOf(m) { return 2 * Math.PI * Math.sqrt(m / K); }
  function F(k, label, unit, div, t) { return { k: k, label: label, unit: unit, div: div, t: t }; }
  function R(key, label, unit, calc, t, tol) { return { key: key, label: label, unit: unit, calc: calc, t: t, tol: tol }; }

  function meanK(v, T) {
    var sum = 0;
    for (var i = 0; i < T.masses.length; i++) sum += T.masses[i] * G / (v['d' + (i + 1)] / 1000);
    return sum / T.masses.length;
  }

  function meanMu(v, T) {
    var sum = 0;
    for (var i = 0; i < T.masses4.length; i++) sum += v['f' + (i + 1)] / (T.masses4[i] * G);
    return sum / T.masses4.length;
  }

  function truth(S) {
    var total = BLOCK + (S.load || 0);
    var masses4 = [BLOCK, BLOCK + 0.1, BLOCK + 0.2, BLOCK + 0.3];
    return {
      k: K,
      mass: S.mass,
      ext: extMm(S.mass),
      force: S.mass * G,
      masses: MASSES,
      extAt: MASSES.map(extMm),
      totalMass: total,
      Fw: MU.wood * total * G,
      Fp: MU.plastic * total * G,
      muW: MU.wood,
      muP: MU.plastic,
      masses4: masses4,
      f4: masses4.map(function (m) { return MU.wood * m * G; }),
      fixedMass: 0.3,
      fWood: MU.wood * 0.3 * G,
      fPlastic: MU.plastic * 0.3 * G,
      fFabric: MU.fabric * 0.3 * G,
      fNarrow: MU.wood * 0.3 * G,
      period: periodOf(S.mass),
      t10: 10 * periodOf(S.mass),
      t10s: MASSES.map(function (m) { return 10 * periodOf(m); }),
      T300: periodOf(0.3)
    };
  }

  var SPEC = {
    'k2-1': {
      note: 'Выберите груз, дождитесь остановки и снимите удлинение пружины по линейке.',
      fields: [F('dl', 'Удлинение Δl при текущем грузе', 'мм', RULER_DIV, function (T) { return T.ext; })],
      results: [R('k', 'k = mg / Δl', 'Н/м',
        function (v, T) { return T.mass * G / (v.dl / 1000); },
        function (T) { return T.k; },
        function () { return 1.5; })]
    },
    'k2-2': {
      note: 'Поочерёдно выбирайте грузы 100, 200, 300 и 400 г и записывайте удлинение.',
      fields: [
        F('d1', 'Δl при 100 г (F = 0,98 Н)', 'мм', RULER_DIV, function (T) { return T.extAt[0]; }),
        F('d2', 'Δl при 200 г (F = 1,96 Н)', 'мм', RULER_DIV, function (T) { return T.extAt[1]; }),
        F('d3', 'Δl при 300 г (F = 2,94 Н)', 'мм', RULER_DIV, function (T) { return T.extAt[2]; }),
        F('d4', 'Δl при 400 г (F = 3,92 Н)', 'мм', RULER_DIV, function (T) { return T.extAt[3]; })
      ],
      results: [R('k', 'k (среднее)', 'Н/м', meanK,
        function (T) { return T.k; },
        function () { return 1.5; })],
      conclusion: { options: ['F_упр прямо пропорциональна Δl', 'F_упр не зависит от Δl', 'F_упр обратно пропорциональна Δl'], right: 0 }
    },
    'k2-3': {
      note: 'Тяните брусок равномерно по дереву и пластику при одной и той же массе.',
      fields: [
        F('Fw', 'F_тр по дереву', 'Н', DYN_DIV, function (T) { return T.Fw; }),
        F('Fp', 'F_тр по пластику', 'Н', DYN_DIV, function (T) { return T.Fp; })
      ],
      results: [
        R('mw', 'μ по дереву', '', function (v, T) { return v.Fw / (T.totalMass * G); },
          function (T) { return T.muW; }, function () { return 0.02; }),
        R('mp', 'μ по пластику', '', function (v, T) { return v.Fp / (T.totalMass * G); },
          function (T) { return T.muP; }, function () { return 0.02; })
      ],
      conclusion: { options: ['μ дерева больше, чем μ пластика', 'μ дерева меньше, чем μ пластика', 'μ одинаков'], right: 0 }
    },
    'k2-4': {
      note: 'Тяните брусок равномерно при разных грузах: без груза, +100, +200 и +300 г.',
      fields: [
        F('f1', 'F_тр, грузы 0 г (m = 200 г)', 'Н', DYN_DIV, function (T) { return T.f4[0]; }),
        F('f2', 'F_тр, грузы 100 г (m = 300 г)', 'Н', DYN_DIV, function (T) { return T.f4[1]; }),
        F('f3', 'F_тр, грузы 200 г (m = 400 г)', 'Н', DYN_DIV, function (T) { return T.f4[2]; }),
        F('f4', 'F_тр, грузы 300 г (m = 500 г)', 'Н', DYN_DIV, function (T) { return T.f4[3]; })
      ],
      results: [R('mu', 'μ (среднее)', '', meanMu,
        function () { return MU.wood; },
        function () { return 0.02; })],
      conclusion: { options: ['F_тр прямо пропорциональна N', 'F_тр не зависит от N', 'F_тр обратно пропорциональна N'], right: 0 }
    },
    'k2-5': {
      note: 'Установите +100 г; для последнего опыта переверните брусок и равномерно потяните за узкую грань.',
      fields: [
        F('Fw', 'F_тр: дерево, широкая грань', 'Н', DYN_DIV, function (T) { return T.fWood; }),
        F('Fp', 'F_тр: пластик, широкая грань', 'Н', DYN_DIV, function (T) { return T.fPlastic; }),
        F('Ff', 'F_тр: ткань, широкая грань', 'Н', DYN_DIV, function (T) { return T.fFabric; }),
        F('Fn', 'F_тр: дерево, узкая грань', 'Н', DYN_DIV, function (T) { return T.fNarrow; })
      ],
      results: [R('mu', 'μ по дереву', '', function (v, T) { return v.Fw / (T.fixedMass * G); },
        function () { return MU.wood; }, function () { return 0.02; })],
      conclusion: { options: ['Зависит от материала, не зависит от площади', 'Зависит от площади, не зависит от материала', 'Зависит и от материала, и от площади'], right: 0 }
    },
    'k2-6': {
      note: 'Потяните груз вниз и отпустите или нажмите «10 колебаний»: таймер запустится автоматически.',
      fields: [F('t', 'Время t для N = 10 колебаний', 'с', STOP_DIV, function (T) { return T.t10; })],
      results: [
        R('T', 'T = t / N', 'с', function (v) { return v.t / 10; },
          function (T) { return T.period; }, function () { return 0.01; }),
        R('nu', 'ν = 1 / T', 'Гц', function (v) { return 10 / v.t; },
          function (T) { return 1 / T.period; }, function () { return 0.05; })
      ]
    },
    'k2-7': {
      note: 'Для каждой массы потяните груз и отпустите: таймер отмерит 10 колебаний.',
      fields: [
        F('t1', 't при 100 г (10 колебаний)', 'с', STOP_DIV, function (T) { return T.t10s[0]; }),
        F('t2', 't при 200 г (10 колебаний)', 'с', STOP_DIV, function (T) { return T.t10s[1]; }),
        F('t3', 't при 300 г (10 колебаний)', 'с', STOP_DIV, function (T) { return T.t10s[2]; }),
        F('t4', 't при 400 г (10 колебаний)', 'с', STOP_DIV, function (T) { return T.t10s[3]; })
      ],
      results: [R('T', 'T при 300 г', 'с', function (v) { return v.t3 / 10; },
        function (T) { return T.T300; }, function () { return 0.01; })],
      conclusion: { options: ['T растёт с массой, T² пропорционален m', 'T не зависит от массы', 'T уменьшается с ростом массы'], right: 0 }
    }
  };

  function fdiv(f, T) { return typeof f.div === 'function' ? f.div(T) : f.div; }
  function num(s) { return parseFloat(String(s).replace(',', '.')); }
  function fmtN(v, d) { return v.toFixed(d).replace('.', ','); }
  function opts(list) { return list.map(function (t, i) { return `<option value='${i}'>${t}</option>`; }).join(''); }

  function decimals(s) {
    var t = String(s).trim().replace(',', '.'), i = t.indexOf('.');
    return i < 0 ? 0 : t.length - i - 1;
  }

  function check(id, S, inp) {
    var sp = SPEC[id], T = truth(S), items = [];
    if (!sp) return { points: 0, max: 3, items: [{ ok: false, text: 'Для этой работы режим пока не готов.' }] };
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
        items.push({ ok: false, text: f.label + ': значение и погрешность записывают до одного разряда, например (0,40 ± 0,05).' });
      }
      var d = fdiv(f, T);
      if (Math.abs(e.x - f.t(T)) > d + 1e-9) {
        readOk = false;
        items.push({ ok: false, text: f.label + ': показание отличается от прибора больше чем на цену деления. Считайте ещё раз.' });
      }
      if (!noErr && (e.err < d * 0.5 - 1e-9 || e.err > d * 1.5 + 1e-9)) {
        errOk = false;
        items.push({ ok: false, text: f.label + ': абсолютная погрешность прямого измерения равна цене деления прибора (' + String(d).replace('.', ',') + ' ' + f.unit + ').' });
      }
    });

    var finalOk = true;
    if (readOk && sp.results) {
      sp.results.forEach(function (r) {
        var rs = inp.results[r.key], calc = r.calc(vals, T);
        if (!isFinite(rs) || Math.abs(rs - calc) > 0.03 * Math.abs(calc) + 1e-9) {
          finalOk = false;
          items.push({ ok: false, text: r.label + ': результат не сходится с расчётом по вашим значениям.' });
        } else if (Math.abs(rs - r.t(T)) > r.tol(T)) {
          finalOk = false;
          items.push({ ok: false, text: r.label + ': расчёт верен, но результат далёк от истинного. Проверьте показания.' });
        }
      });
    }
    if (readOk && sp.conclusion && inp.conclusion !== sp.conclusion.right) {
      finalOk = false;
      items.push({ ok: false, text: 'Вывод не соответствует измерениям: сравните значения в таблице.' });
    }

    var points = 0;
    if (!readOk) {
      items.push({ ok: false, text: 'Ошибка в прямом измерении: по критериям №17 за задание 0 баллов.' });
    } else {
      points = 1 + (errOk ? 1 : 0) + (finalOk ? 1 : 0);
      if (!items.length) items.push({ ok: true, text: 'Всё верно: показания, погрешности, результат и вывод.' });
    }
    return { points: points, max: 3, items: items };
  }

  function buildUI(body, sim, id) {
    var sp = SPEC[id];
    if (!sp) {
      body.innerHTML = '<p class=exam-note>Для этой работы режим самостоятельной работы появится позже.</p>';
      return;
    }
    var note = sp.note ? sp.note + ' ' : '';
    var h = '<p class=exam-note>' + note + 'Считайте показания в сцене, запишите значения и абсолютную погрешность прямого измерения (равна цене деления прибора), затем нажмите «Проверить».</p>' +
      '<table class=sim-table><thead><tr><th>Величина</th><th>Значение</th><th>± погрешность</th></tr></thead><tbody>';
    sp.fields.forEach(function (f) {
      h += '<tr><td>' + f.label + ', ' + f.unit + '</td>' +
        '<td><input type=text inputmode=decimal size=7 data-v=' + f.k + '></td>' +
        '<td><input type=text inputmode=decimal size=7 data-e=' + f.k + '></td></tr>';
    });
    h += '</tbody></table>';
    if (sp.results) {
      sp.results.forEach(function (r) {
        var unit = r.unit ? ', ' + r.unit : '';
        h += `<label class='sim-readout'><span>${r.label}${unit}</span><input type='text' inputmode='decimal' size='8' data-r='${r.key}'></label>`;
      });
    }
    if (sp.conclusion) {
      h += `<label class='sim-readout'><span>Вывод</span><select data-c='1'><option value=''>— выберите —</option>${opts(sp.conclusion.options)}</select></label>`;
    }
    h += `<div style='display:flex;gap:8px;margin-top:12px'><button type='button' class='sim-btn primary' id='sw-check'>Проверить</button>` +
      `<button type='button' class='sim-btn' id='sw-clear'>Очистить</button></div>` +
      `<div id='sw-out' aria-live='polite' style='margin-top:12px'></div>`;
    body.innerHTML = h;

    var out = body.querySelector('#sw-out');
    body.querySelector('#sw-check').addEventListener('click', function () {
      var inp = { vals: {}, results: {}, conclusion: -1 };
      sp.fields.forEach(function (f) {
        var xs = body.querySelector('[data-v=' + f.k + ']').value;
        var es = body.querySelector('[data-e=' + f.k + ']').value;
        inp.vals[f.k] = { x: num(xs), err: num(es), xs: xs, es: es };
      });
      if (sp.results) {
        sp.results.forEach(function (r) {
          inp.results[r.key] = num(body.querySelector('[data-r=' + r.key + ']').value);
        });
      }
      if (sp.conclusion) {
        var c = body.querySelector('[data-c]').value;
        inp.conclusion = c === '' ? -1 : parseInt(c, 10);
      }
      var result = check(id, sim, inp);
      var html = '<b>' + (result.blocked ? 'Проверка невозможна' : 'Баллы: ' + result.points + ' из ' + result.max) + '</b>' +
        `<ul style='margin:8px 0 0;padding-left:18px'>`;
      result.items.forEach(function (it) { html += '<li>' + (it.ok ? '✓ ' : '✗ ') + it.text + '</li>'; });
      out.innerHTML = html + '</ul>';
    });
    body.querySelector('#sw-clear').addEventListener('click', function () {
      body.querySelectorAll('input').forEach(function (input) { input.value = ''; });
      body.querySelectorAll('select').forEach(function (select) { select.value = ''; });
      out.innerHTML = '';
    });
  }

  function mount(sim, lab) {
    var host = document.getElementById('self-work');
    if (!host || !sim) return;
    host.hidden = false;
    host.innerHTML = '<h2>Самостоятельная работа</h2><div id=self-body></div>';
    buildUI(host.querySelector('#self-body'), sim, lab.id);
  }

  window.SelfKit2 = { mount: mount, check: check };
})();
