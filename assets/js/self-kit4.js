/* Режим «Самостоятельная работа», комплект 4 (задание №17 ОГЭ). */

(function () {
  'use strict';

  var RULER_DIV = 0.01;

  function F(k, label, unit, div, t) { return { k: k, label: label, unit: unit, div: div, t: t }; }
  function R(key, label, unit, calc, t, tol) {
    return { key: key, label: label, unit: unit, calc: calc, t: t, tol: tol };
  }
  function truth(S) { return S && S.measure ? S.measure() : {}; }

  var SPEC = {
    'k4-1': {
      note: 'Перемещайте экран до резкого изображения удалённого источника.',
      fields: [F('F', 'Расстояние линза — экран F', 'м', RULER_DIV, function (T) { return T.fRounded; })],
      results: [R('D', 'D = 1 / F', 'дптр', function (v) { return 1 / v.F; },
        function (T) { return 1 / T.fRounded; }, 0.6)]
    },
    'k4-2': {
      note: 'Получите резкое изображение и измерьте расстояния d и f.',
      fields: [
        F('d', 'Расстояние предмет — линза d', 'м', RULER_DIV, function (T) { return T.dRounded; }),
        F('f', 'Расстояние линза — экран f', 'м', RULER_DIV, function (T) { return T.fRounded; })
      ],
      results: [
        R('F', 'F = d · f / (d + f)', 'м', function (v) { return v.d * v.f / (v.d + v.f); },
          function (T) { return T.dRounded * T.fRounded / (T.dRounded + T.fRounded); }, 0.015),
        R('D', 'D = 1 / F', 'дптр', function (v) { return (v.d + v.f) / (v.d * v.f); },
          function (T) { return (T.dRounded + T.fRounded) / (T.dRounded * T.fRounded); }, 0.6)
      ]
    },
    'k4-3': {
      note: 'Снимите d и f для d > 2F и F < d < 2F, затем отметьте d для случая d < F.',
      fields: [
        F('d1', 'd при d > 2F', 'м', RULER_DIV, function (T) { return T.history && T.history.far ? Math.round(T.history.far.d * 100) / 100 : 0; }),
        F('f1', 'f при d > 2F', 'м', RULER_DIV, function (T) { return T.history && T.history.far ? Math.round(T.history.far.f * 100) / 100 : 0; }),
        F('d2', 'd при F < d < 2F', 'м', RULER_DIV, function (T) { return T.history && T.history.mid ? Math.round(T.history.mid.d * 100) / 100 : 0; }),
        F('f2', 'f при F < d < 2F', 'м', RULER_DIV, function (T) { return T.history && T.history.mid ? Math.round(T.history.mid.f * 100) / 100 : 0; }),
        F('d3', 'd при d < F', 'м', RULER_DIV, function (T) { return T.history && T.history.near ? Math.round(T.history.near.d * 100) / 100 : 0; })
      ],
      results: [
        R('G1', 'Γ₁ = f₁ / d₁', '', function (v) { return v.f1 / v.d1; },
          function (T) { return T.history && T.history.far ? Math.abs(T.history.far.f / T.history.far.d) : 0; }, 0.2),
        R('G2', 'Γ₂ = f₂ / d₂', '', function (v) { return v.f2 / v.d2; },
          function (T) { return T.history && T.history.mid ? Math.abs(T.history.mid.f / T.history.mid.d) : 0; }, 0.2)
      ],
      conclusion: { options: ['d > 2F — уменьшенное; F < d < 2F — увеличенное; d < F — мнимое', 'Во всех случаях изображение одинаковое', 'При d < F изображение действительное'], right: 0 }
    }
  };

  function num(s) { return parseFloat(String(s).replace(',', '.')); }
  function decimals(s) {
    var t = String(s).trim().replace(',', '.');
    var i = t.indexOf('.');
    return i < 0 ? 0 : t.length - i - 1;
  }
  function opts(list) { return list.map(function (t, i) { return `<option value="${i}">${t}</option>`; }).join(''); }

  function validFor(id, T) {
    if (!T) return false;
    if (id === 'k4-1' || id === 'k4-2') return !!T.sharp;
    if (id === 'k4-3') return !!(T.flags && T.flags.far && T.flags.mid && T.flags.near);
    return false;
  }

  function check(id, sim, inp) {
    var sp = SPEC[id], T = truth(sim), items = [], readOk = true, errOk = true, vals = {};
    if (!sp) return { points: 0, max: 3, blocked: true, items: [{ ok: false, text: 'Для этой работы режим пока не готов.' }] };
    if (!validFor(id, T)) {
      var msg = id === 'k4-3' ? 'Пройдите все три случая: d > 2F, F < d < 2F и d < F.' : 'Сначала получите резкое изображение на экране.';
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
        items.push({ ok: false, text: f.label + ': показание не совпадает со шкалой. Считайте ещё раз.' });
      }
      if (!noErr && (e.err < d * 0.5 - 1e-9 || e.err > d * 1.5 + 1e-9)) {
        errOk = false;
        items.push({ ok: false, text: f.label + ': погрешность равна цене деления шкалы (' + String(d).replace('.', ',') + ' м).' });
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
      items.push({ ok: false, text: 'Вывод не соответствует наблюдениям.' });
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
    var h = `<p class="exam-note">${sp.note ? sp.note + ' ' : ''}Запишите показания по шкале и абсолютную погрешность, затем нажмите «Проверить».</p>`;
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

  window.SelfKit4 = { mount: mount, check: check };
})();
