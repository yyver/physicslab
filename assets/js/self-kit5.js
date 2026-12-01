/* Режим «Самостоятельная работа», комплект 5 (задание №17 ОГЭ). */

(function () {
  'use strict';

  var G = 9.8;
  var N_OSC = 10;
  var LENGTHS = [0.20, 0.40, 0.60, 0.80];
  var RULER_DIV = 0.01;
  var TIME_DIV = 0.01;

  function periodOf(l) { return 2 * Math.PI * Math.sqrt(l / G); }
  function F(k, label, unit, div, t) { return { k: k, label: label, unit: unit, div: div, t: t }; }
  function R(key, label, unit, calc, t, tol) {
    return { key: key, label: label, unit: unit, calc: calc, t: t, tol: tol };
  }
  function truth(S) { return S && S.measure ? S.measure() : {}; }

  var SPEC = {
    'k5-1': {
      note: 'Отпустите брусок, дождитесь остановки секундомера и запишите путь s и время t.',
      fields: [
        F('s', 'Путь s', 'м', RULER_DIV, function (T) { return Math.round(T.s * 100) / 100; }),
        F('t', 'Время t', 'с', TIME_DIV, function (T) { return Math.round(T.t * 100) / 100; })
      ],
      results: [R('v', 'v = s / t', 'м/с', function (v) { return v.s / v.t; }, function (T) { return T.s / T.t; }, 0.03)]
    },
    'k5-2': {
      note: 'Отпустите брусок и измерьте путь s и время t движения из состояния покоя.',
      fields: [
        F('s', 'Путь s', 'м', RULER_DIV, function (T) { return Math.round(T.s * 100) / 100; }),
        F('t', 'Время t', 'с', TIME_DIV, function (T) { return Math.round(T.t * 100) / 100; })
      ],
      results: [R('a', 'a = 2s / t²', 'м/с²', function (v) { return 2 * v.s / (v.t * v.t); },
        function (T) { return 2 * T.s / (T.t * T.t); }, 0.05)]
    },
    'k5-3': {
      note: 'Отклоните груз и отпустите. Таймер отмерит время 10 колебаний.',
      fields: [F('t', 'Время 10 колебаний', 'с', TIME_DIV, function (T) { return Math.round(T.t * 100) / 100; })],
      results: [
        R('T', 'T = t / 10', 'с', function (v) { return v.t / N_OSC; }, function (T) { return T.t / N_OSC; }, 0.02),
        R('nu', 'ν = 10 / t', 'Гц', function (v) { return N_OSC / v.t; }, function (T) { return N_OSC / T.t; }, 0.03)
      ]
    },
    'k5-4': {
      note: 'Измерьте время 10 колебаний для длин 20, 40, 60 и 80 см.',
      fields: [],
      results: [],
      conclusion: { options: ['T² пропорционален длине нити', 'T не зависит от длины', 'T уменьшается при увеличении длины'], right: 0 }
    }
  };

  LENGTHS.forEach(function (l, i) {
    SPEC['k5-4'].fields.push(F('l' + (i + 1), 'Длина l' + (i + 1), 'м', RULER_DIV, function () { return l; }));
    SPEC['k5-4'].fields.push(F('t' + (i + 1), 'Время 10T при ' + (l * 100) + ' см', 'с', TIME_DIV,
      function () { return Math.round(N_OSC * periodOf(l) * 100) / 100; }));
    SPEC['k5-4'].results.push(R('T' + (i + 1), 'T' + (i + 1) + ' = t' + (i + 1) + ' / 10', 'с',
      (function (idx) { return function (v) { return v['t' + (idx + 1)] / N_OSC; }; })(i),
      function () { return periodOf(l); }, 0.02));
  });

  function num(s) { return parseFloat(String(s).replace(',', '.')); }
  function decimals(s) {
    var t = String(s).trim().replace(',', '.');
    var i = t.indexOf('.');
    return i < 0 ? 0 : t.length - i - 1;
  }
  function opts(list) { return list.map(function (t, i) { return `<option value="${i}">${t}</option>`; }).join(''); }

  function validFor(id, T) {
    if (id === 'k5-4') {
      return LENGTHS.every(function (l) { return T.history && T.history[l.toFixed(2)]; });
    }
    return !!T.ready;
  }

  function check(id, sim, inp) {
    var sp = SPEC[id], T = truth(sim), items = [], readOk = true, errOk = true, vals = {};
    if (!sp) return { points: 0, max: 3, blocked: true, items: [{ ok: false, text: 'Для этой работы режим пока не готов.' }] };
    if (!validFor(id, T)) {
      var msg = id === 'k5-4' ? 'Измерьте время для всех четырёх длин нити.' : 'Сначала завершите опыт и остановите секундомер.';
      return { points: 0, max: 3, blocked: true, items: [{ ok: false, text: msg }] };
    }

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
        items.push({ ok: false, text: f.label + ': не указана абсолютная погрешность, −1 балл.' });
      }
      if (!noErr && decimals(e.xs) !== decimals(e.es)) {
        errOk = false;
        items.push({ ok: false, text: f.label + ': значение и погрешность записывают до одного разряда.' });
      }
      var d = f.div;
      if (Math.abs(e.x - f.t(T)) > d + 1e-9) {
        readOk = false;
        items.push({ ok: false, text: f.label + ': показание не совпадает с прибором. Считайте ещё раз.' });
      }
      if (!noErr && (e.err < d * 0.5 - 1e-9 || e.err > d * 1.5 + 1e-9)) {
        errOk = false;
        items.push({ ok: false, text: f.label + ': погрешность равна цене деления прибора (' + String(d).replace('.', ',') + ').' });
      }
    });

    var finalOk = true;
    if (readOk && sp.results) {
      sp.results.forEach(function (r) {
        var rs = inp.results[r.key], calc = r.calc(vals, T);
        if (!isFinite(rs) || Math.abs(rs - calc) > Math.max(0.02, 0.03 * Math.abs(calc)) + 1e-9) {
          finalOk = false;
          items.push({ ok: false, text: r.label + ': результат не сходится с расчётом.' });
        } else if (Math.abs(rs - r.t(T)) > r.tol) {
          finalOk = false;
          items.push({ ok: false, text: r.label + ': расчёт верен, но результат далёк от измерений.' });
        }
      });
    }
    if (readOk && sp.conclusion && inp.conclusion !== sp.conclusion.right) {
      finalOk = false;
      items.push({ ok: false, text: 'Вывод не соответствует измерениям.' });
    }
    var points = 0;
    if (!readOk) {
      items.push({ ok: false, text: 'Ошибка в прямом измерении: по критериям №17 за задание 0 баллов.' });
    } else {
      points = 1 + (errOk ? 1 : 0) + (finalOk ? 1 : 0);
      if (!items.length) items.push({ ok: true, text: 'Всё верно: измерения, погрешности и расчёт.' });
    }
    return { points: points, max: 3, items: items };
  }

  function buildUI(body, sim, id) {
    var sp = SPEC[id];
    if (!sp) {
      body.innerHTML = '<p class="exam-note">Для этой работы режим самостоятельной работы появится позже.</p>';
      return;
    }
    var h = `<p class="exam-note">${sp.note ? sp.note + ' ' : ''}Запишите значения и абсолютную погрешность прямого измерения, затем нажмите «Проверить».</p>`;
    h += '<table class="sim-table"><thead><tr><th>Величина</th><th>Значение</th><th>± погрешность</th></tr></thead><tbody>';
    sp.fields.forEach(function (f) {
      h += `<tr><td>${f.label}, ${f.unit}</td><td><input type="text" inputmode="decimal" size="7" data-v="${f.k}"></td><td><input type="text" inputmode="decimal" size="7" data-e="${f.k}"></td></tr>`;
    });
    h += '</tbody></table>';
    sp.results.forEach(function (r) {
      h += `<label class="sim-readout"><span>${r.label}${r.unit ? ', ' + r.unit : ''}</span><input type="text" inputmode="decimal" size="8" data-r="${r.key}"></label>`;
    });
    if (sp.conclusion) {
      h += `<label class="sim-readout"><span>Вывод</span><select data-c="1"><option value="">— выберите —</option>${opts(sp.conclusion.options)}</select></label>`;
    }
    body.innerHTML = h;
    var actions = document.createElement('div');
    actions.style.cssText = 'display:flex;gap:8px;margin-top:12px';
    var checkBtn = document.createElement('button');
    checkBtn.type = 'button'; checkBtn.className = 'sim-btn primary'; checkBtn.id = 'sw-check'; checkBtn.textContent = 'Проверить';
    var clear = document.createElement('button');
    clear.type = 'button'; clear.className = 'sim-btn'; clear.id = 'sw-clear'; clear.textContent = 'Очистить';
    actions.appendChild(checkBtn);
    actions.appendChild(clear);
    body.appendChild(actions);
    var out = document.createElement('div');
    out.id = 'sw-out';
    out.setAttribute('aria-live', 'polite');
    out.style.marginTop = '12px';
    body.appendChild(out);

    checkBtn.addEventListener('click', function () {
      var inp = { vals: {}, results: {}, conclusion: -1 };
      sp.fields.forEach(function (f) {
        var xs = body.querySelector('[data-v="' + f.k + '"]').value;
        var es = body.querySelector('[data-e="' + f.k + '"]').value;
        inp.vals[f.k] = { x: num(xs), err: num(es), xs: xs, es: es };
      });
      sp.results.forEach(function (r) {
        inp.results[r.key] = num(body.querySelector('[data-r="' + r.key + '"]').value);
      });
      var c = body.querySelector('[data-c]');
      if (c) inp.conclusion = c.value === '' ? -1 : parseInt(c.value, 10);
      var res = check(id, sim, inp);
      var head = res.blocked ? 'Проверка невозможна' : 'Баллы: ' + res.points + ' из ' + res.max;
      var html = '<b>' + head + '</b><ul style="margin:8px 0 0;padding-left:18px">';
      res.items.forEach(function (it) { html += '<li>' + (it.ok ? '✓ ' : '✗ ') + it.text + '</li>'; });
      out.innerHTML = html + '</ul>';
    });
    clear.addEventListener('click', function () {
      body.querySelectorAll('input').forEach(function (input) { input.value = ''; });
      body.querySelectorAll('select').forEach(function (select) { select.value = ''; });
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

  window.SelfKit5 = { mount: mount, check: check };
})();
