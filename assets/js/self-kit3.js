/* Режим «Самостоятельная работа», комплект 3 (задание №17 ОГЭ). */

(function () {
  'use strict';

  var AMM_DIV = 0.1;
  var VOLT_DIV = 0.2;
  var TIME_DIV = 0.1;

  function F(k, label, unit, div, t) { return { k: k, label: label, unit: unit, div: div, t: t }; }
  function R(key, label, unit, calc, t, tol) {
    return { key: key, label: label, unit: unit, calc: calc, t: t, tol: tol };
  }
  function truth(S) { return S && S.measure ? S.measure() : {}; }
  function basicValue(T, key) {
    if (T.validBasic && isFinite(T[key])) return T[key];
    if (T.lastBasic && isFinite(T.lastBasic[key])) return T.lastBasic[key];
    return 0;
  }

  var SPEC = {
    'k3-1': {
      note: 'Соберите цепь с амперметром последовательно и вольтметром параллельно R₁.',
      fields: [
        F('I', 'Сила тока I', 'А', AMM_DIV, function (T) { return T.ammeterI; }),
        F('U', 'Напряжение U', 'В', VOLT_DIV, function (T) { return T.voltmeterU; })
      ],
      results: [R('R', 'R = U / I', 'Ом', function (v) { return v.U / v.I; },
        function (T) { return T.voltmeterU / T.ammeterI; }, 1.0)]
    },
    'k3-2': {
      note: 'Соберите цепь с амперметром и вольтметром и снимите установившиеся показания.',
      fields: [
        F('I', 'Сила тока I', 'А', AMM_DIV, function (T) { return T.ammeterI; }),
        F('U', 'Напряжение U', 'В', VOLT_DIV, function (T) { return T.voltmeterU; })
      ],
      results: [R('P', 'P = U · I', 'Вт', function (v) { return v.U * v.I; },
        function (T) { return T.voltmeterU * T.ammeterI; }, 0.3)]
    },
    'k3-3': {
      note: 'Замкните ключ, выдержите цепь включённой и остановите время, разомкнув ключ.',
      fields: [
        F('I', 'Сила тока I', 'А', AMM_DIV, function (T) { return basicValue(T, 'ammeterI'); }),
        F('U', 'Напряжение U', 'В', VOLT_DIV, function (T) { return basicValue(T, 'voltmeterU'); }),
        F('t', 'Время работы t', 'с', TIME_DIV, function (T) { return Math.round(T.elapsed * 10) / 10; })
      ],
      results: [R('A', 'A = U · I · t', 'Дж', function (v) { return v.U * v.I * v.t; },
        function (T) { return basicValue(T, 'voltmeterU') * basicValue(T, 'ammeterI') * T.elapsed; }, 2.0)]
    },
    'k3-4': {
      note: 'Соберите цепь с реостатом. Снимите показания при 2 Ом и при 10 Ом.',
      fields: [
        F('U1', 'Напряжение U при 2 Ом', 'В', VOLT_DIV, function () { return 5.0; }),
        F('I1', 'Сила тока I при 2 Ом', 'А', AMM_DIV, function () { return 0.5; }),
        F('U2', 'Напряжение U при 10 Ом', 'В', VOLT_DIV, function () { return 3.0; }),
        F('I2', 'Сила тока I при 10 Ом', 'А', AMM_DIV, function () { return 0.3; })
      ],
      results: [
        R('R1', 'R₁ = U₁ / I₁', 'Ом', function (v) { return v.U1 / v.I1; }, function () { return 10.0; }, 1.0),
        R('R2', 'R₂ = U₂ / I₂', 'Ом', function (v) { return v.U2 / v.I2; }, function () { return 10.0; }, 1.0)
      ],
      conclusion: { options: ['При постоянном R сила тока прямо пропорциональна напряжению', 'Сила тока не зависит от напряжения', 'При росте напряжения сопротивление резко падает'], right: 0 }
    },
    'k3-5': {
      note: 'Соедините R₁ и R₂ последовательно. Вольтметр подключите на оба резистора.',
      fields: [
        F('I', 'Общий ток I', 'А', AMM_DIV, function (T) { return T.ammeterI; }),
        F('U', 'Общее напряжение U', 'В', VOLT_DIV, function (T) { return T.voltmeterU; })
      ],
      results: [R('R', 'R_общ = U / I', 'Ом', function (v) { return v.U / v.I; },
        function (T) { return T.voltmeterU / T.ammeterI; }, 1.0)],
      conclusion: { options: ['R_общ = R₁ + R₂', 'R_общ меньше R₁ и R₂', 'R_общ не зависит от резисторов'], right: 0 }
    },
    'k3-6': {
      note: 'Соедините R₁ и R₂ параллельно. Амперметр — в общую цепь, вольтметр — на участок.',
      fields: [
        F('I', 'Общий ток I', 'А', AMM_DIV, function (T) { return T.ammeterI; }),
        F('U', 'Общее напряжение U', 'В', VOLT_DIV, function (T) { return T.voltmeterU; })
      ],
      results: [R('R', 'R_общ = U / I', 'Ом', function (v) { return v.U / v.I; },
        function (T) { return T.voltmeterU / T.ammeterI; }, 0.6)],
      conclusion: { options: ['R_общ меньше меньшего из сопротивлений', 'R_общ больше суммы резисторов', 'R_общ равно большему сопротивлению'], right: 0 }
    },
    'k3-7': {
      note: 'Снимите напряжения в последовательной цепи, затем токи в параллельной.',
      fields: [
        F('U1', 'Напряжение U₁', 'В', VOLT_DIV, function () { return 4.0; }),
        F('U2', 'Напряжение U₂', 'В', VOLT_DIV, function () { return 2.0; }),
        F('U', 'Общее напряжение U', 'В', VOLT_DIV, function () { return 6.0; }),
        F('I1', 'Ток I₁', 'А', AMM_DIV, function () { return 0.6; }),
        F('I2', 'Ток I₂', 'А', AMM_DIV, function () { return 1.2; }),
        F('I', 'Общий ток I', 'А', AMM_DIV, function () { return 1.8; })
      ],
      results: [
        R('Us', 'U₁ + U₂', 'В', function (v) { return v.U1 + v.U2; }, function () { return 6.0; }, 0.3),
        R('Is', 'I₁ + I₂', 'А', function (v) { return v.I1 + v.I2; }, function () { return 1.8; }, 0.2)
      ],
      conclusion: { options: ['U = U₁ + U₂; I = I₁ + I₂', 'U = U₁ = U₂; I = I₁ = I₂', 'Суммы не выполняются'], right: 0 }
    }
  };

  function num(s) { return parseFloat(String(s).replace(',', '.')); }
  function decimals(s) {
    var t = String(s).trim().replace(',', '.');
    var i = t.indexOf('.');
    return i < 0 ? 0 : t.length - i - 1;
  }
  function opts(list) { return list.map(function (t, i) { return `<option value="${i}">${t}</option>`; }).join(''); }

  function validFor(id, M) {
    if (!M) return false;
    if (id === 'k3-1' || id === 'k3-2') return !!M.validBasic;
    if (id === 'k3-3') return !!(M.flags && M.flags.basic && M.elapsed > 1);
    if (id === 'k3-4') return !!(M.flags && M.flags.rheo2 && M.flags.rheo10);
    if (id === 'k3-5') return !!M.validSeries;
    if (id === 'k3-6') return !!M.validParallel;
    if (id === 'k3-7') return !!(M.flags && M.flags.series && M.flags.parallel);
    return false;
  }

  function blockedText(id) {
    if (id === 'k3-3') return 'Соберите цепь, дайте току поработать и остановите таймер.';
    if (id === 'k3-4') return 'Сначала соберите цепь и снимите данные при 2 Ом и 10 Ом.';
    if (id === 'k3-5') return 'Соберите последовательную цепь с двумя резисторами и приборами.';
    if (id === 'k3-6') return 'Соберите параллельную цепь с двумя резисторами и приборами.';
    if (id === 'k3-7') return 'Соберите обе цепи: последовательную и параллельную.';
    return 'Соберите цепь, подключите приборы и замкните ключ.';
  }

  function check(id, sim, inp) {
    var sp = SPEC[id], T = truth(sim), items = [], readOk = true, errOk = true, vals = {};
    if (!sp) return { points: 0, max: 3, blocked: true, items: [{ ok: false, text: 'Для этой работы режим пока не готов.' }] };
    if (!validFor(id, T)) return { points: 0, max: 3, blocked: true, items: [{ ok: false, text: blockedText(id) }] };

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
        items.push({ ok: false, text: f.label + ': погрешность равна цене деления прибора (' + String(d).replace('.', ',') + ' ' + f.unit + ').' });
      }
    });

    var finalOk = true;
    if (readOk && sp.results) {
      sp.results.forEach(function (r) {
        var rs = inp.results[r.key], calc = r.calc(vals, T);
        if (!isFinite(rs) || Math.abs(rs - calc) > Math.max(0.02, 0.03 * Math.abs(calc)) + 1e-9) {
          finalOk = false;
          items.push({ ok: false, text: r.label + ': результат не сходится с расчётом по вашим значениям.' });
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
      if (!items.length) items.push({ ok: true, text: 'Всё верно: показания, погрешности и расчёт.' });
    }
    return { points: points, max: 3, items: items };
  }

  function buildUI(body, sim, id) {
    var sp = SPEC[id];
    if (!sp) {
      body.innerHTML = '<p class="exam-note">Для этой работы режим самостоятельной работы появится позже.</p>';
      return;
    }
    var h = `<p class="exam-note">${sp.note ? sp.note + ' ' : ''}Запишите показания и абсолютную погрешность прямого измерения, затем нажмите «Проверить».</p>`;
    h += '<table class="sim-table"><thead><tr><th>Величина</th><th>Значение</th><th>± погрешность</th></tr></thead><tbody>';
    sp.fields.forEach(function (f) {
      h += `<tr><td>${f.label}, ${f.unit}</td><td><input type="text" inputmode="decimal" size="7" data-v="${f.k}"></td><td><input type="text" inputmode="decimal" size="7" data-e="${f.k}"></td></tr>`;
    });
    h += '</tbody></table>';
    sp.results.forEach(function (r) {
      h += `<label class="sim-readout"><span>${r.label}, ${r.unit}</span><input type="text" inputmode="decimal" size="8" data-r="${r.key}"></label>`;
    });
    if (sp.conclusion) {
      h += `<label class="sim-readout"><span>Вывод</span><select data-c="1"><option value="">— выберите —</option>${opts(sp.conclusion.options)}</select></label>`;
    }
    body.innerHTML = h;
    var actions = document.createElement('div');
    actions.style.cssText = 'display:flex;gap:8px;margin-top:12px';
    var checkBtn = document.createElement('button');
    checkBtn.type = 'button';
    checkBtn.className = 'sim-btn primary';
    checkBtn.id = 'sw-check';
    checkBtn.textContent = 'Проверить';
    var clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'sim-btn';
    clear.id = 'sw-clear';
    clear.textContent = 'Очистить';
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

  window.SelfKit3 = { mount: mount, check: check };
})();
