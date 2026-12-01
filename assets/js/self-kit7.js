/* Режим «Самостоятельная работа», комплект 7 (задание №17 ОГЭ). */

(function () {
  'use strict';

  var C_WATER = 4200;
  var MASS_DIV = 0.001;
  var TEMP_DIV = 1;

  function F(k, label, unit, div, t) { return { k: k, label: label, unit: unit, div: div, t: t }; }
  function R(key, label, unit, calc, t, tol) {
    return { key: key, label: label, unit: unit, calc: calc, t: t, tol: tol };
  }
  function truth(S) { return S && S.measure ? S.measure() : {}; }

  var SPEC = {
    'k7-1': {
      note: 'Перенесите металлический цилиндр в калориметр и дождитесь теплового равновесия.',
      fields: [
        F('m1', 'Масса металла', 'кг', MASS_DIV, function (T) { return T.m1Rounded; }),
        F('m2', 'Масса воды', 'кг', MASS_DIV, function (T) { return T.m2Rounded; }),
        F('t1', 'Начальная температура воды', '°C', TEMP_DIV, function (T) { return T.t1Rounded; }),
        F('t2', 'Начальная температура металла', '°C', TEMP_DIV, function (T) { return T.t2Rounded; }),
        F('tf', 'Конечная температура', '°C', TEMP_DIV, function (T) { return T.finalRounded; })
      ],
      results: [R('c', 'c = c_в · m_в · (t_f − t₁) / [m_м · (t₂ − t_f)]', 'Дж/(кг·°C)',
        function (v) { return C_WATER * v.m2 * (v.tf - v.t1) / (v.m1 * (v.t2 - v.tf)); },
        function (T) { return C_WATER * T.m2Rounded * (T.finalRounded - T.t1Rounded) / (T.m1Rounded * (T.t2Rounded - T.finalRounded)); }, 150)]
    },
    'k7-2': {
      note: 'Перелейте горячую воду в калориметр и дождитесь теплового равновесия.',
      fields: [
        F('m1', 'Масса холодной воды', 'кг', MASS_DIV, function (T) { return T.m1Rounded; }),
        F('m2', 'Масса горячей воды', 'кг', MASS_DIV, function (T) { return T.m2Rounded; }),
        F('t1', 'Начальная температура холодной', '°C', TEMP_DIV, function (T) { return T.t1Rounded; }),
        F('t2', 'Начальная температура горячей', '°C', TEMP_DIV, function (T) { return T.t2Rounded; }),
        F('tf', 'Конечная температура', '°C', TEMP_DIV, function (T) { return T.finalRounded; })
      ],
      results: [
        R('Qc', 'Q_получ = c·m₁·(t_f − t₁)', 'Дж', function (v) { return C_WATER * v.m1 * (v.tf - v.t1); },
          function (T) { return C_WATER * T.m1Rounded * (T.finalRounded - T.t1Rounded); }, 350),
        R('Qh', 'Q_отд = c·m₂·(t₂ − t_f)', 'Дж', function (v) { return C_WATER * v.m2 * (v.t2 - v.tf); },
          function (T) { return C_WATER * T.m2Rounded * (T.t2Rounded - T.finalRounded); }, 350)
      ],
      conclusion: { options: ['Q_отд ≈ Q_получ', 'Горячая вода получает теплоту', 'Теплота исчезает при смешивании'], right: 0 }
    }
  };

  function num(s) { return parseFloat(String(s).replace(',', '.')); }
  function decimals(s) {
    var t = String(s).trim().replace(',', '.');
    var i = t.indexOf('.');
    return i < 0 ? 0 : t.length - i - 1;
  }
  function opts(list) { return list.map(function (t, i) { return `<option value="${i}">${t}</option>`; }).join(''); }

  function check(id, sim, inp) {
    var sp = SPEC[id], T = truth(sim), items = [], readOk = true, errOk = true, vals = {};
    if (!sp) return { points: 0, max: 3, blocked: true, items: [{ ok: false, text: 'Для этой работы режим пока не готов.' }] };
    if (!T.ready) return { points: 0, max: 3, blocked: true, items: [{ ok: false, text: 'Сначала завершите теплообмен и дождитесь равновесия.' }] };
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
        items.push({ ok: false, text: f.label + ': показание не совпадает с прибором.' });
      }
      if (!noErr && (e.err < d * 0.5 - 1e-9 || e.err > d * 1.5 + 1e-9)) {
        errOk = false;
        items.push({ ok: false, text: f.label + ': погрешность равна цене деления прибора.' });
      }
    });
    var finalOk = true;
    if (readOk && sp.results) {
      sp.results.forEach(function (r) {
        var rs = inp.results[r.key], calc = r.calc(vals, T);
        if (!isFinite(rs) || Math.abs(rs - calc) > Math.max(0.02, 0.04 * Math.abs(calc)) + 1e-9) {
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
    if (!sp) { body.innerHTML = '<p class="exam-note">Для этой работы режим пока не готов.</p>'; return; }
    var h = `<p class="exam-note">${sp.note} Запишите измеренные значения и абсолютные погрешности.</p>`;
    h += '<table class="sim-table"><thead><tr><th>Величина</th><th>Значение</th><th>± погрешность</th></tr></thead><tbody>';
    sp.fields.forEach(function (f) {
      h += `<tr><td>${f.label}, ${f.unit}</td><td><input type="text" inputmode="decimal" size="7" data-v="${f.k}"></td><td><input type="text" inputmode="decimal" size="7" data-e="${f.k}"></td></tr>`;
    });
    h += '</tbody></table>';
    sp.results.forEach(function (r) {
      h += `<label class="sim-readout"><span>${r.label}, ${r.unit}</span><input type="text" inputmode="decimal" size="9" data-r="${r.key}"></label>`;
    });
    if (sp.conclusion) h += `<label class="sim-readout"><span>Вывод</span><select data-c="1"><option value="">— выберите —</option>${opts(sp.conclusion.options)}</select></label>`;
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
    out.id = 'sw-out'; out.setAttribute('aria-live', 'polite'); out.style.marginTop = '12px';
    body.appendChild(out);
    checkBtn.addEventListener('click', function () {
      var inp = { vals: {}, results: {}, conclusion: -1 };
      sp.fields.forEach(function (f) {
        var xs = body.querySelector('[data-v="' + f.k + '"]').value;
        var es = body.querySelector('[data-e="' + f.k + '"]').value;
        inp.vals[f.k] = { x: num(xs), err: num(es), xs: xs, es: es };
      });
      sp.results.forEach(function (r) { inp.results[r.key] = num(body.querySelector('[data-r="' + r.key + '"]').value); });
      var c = body.querySelector('[data-c]');
      if (c) inp.conclusion = c.value === '' ? -1 : parseInt(c.value, 10);
      var res = check(id, sim, inp);
      var html = '<b>' + (res.blocked ? 'Проверка невозможна' : 'Баллы: ' + res.points + ' из ' + res.max) + '</b><ul style="margin:8px 0 0;padding-left:18px">';
      res.items.forEach(function (it) { html += '<li>' + (it.ok ? '✓ ' : '✗ ') + it.text + '</li>'; });
      out.innerHTML = html + '</ul>';
    });
    clear.addEventListener('click', function () {
      body.querySelectorAll('input').forEach(function (x) { x.value = ''; });
      body.querySelectorAll('select').forEach(function (x) { x.value = ''; });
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

  window.SelfKit7 = { mount: mount, check: check };
})();
