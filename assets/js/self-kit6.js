/* Режим «Самостоятельная работа», комплект 6 (задание №17 ОГЭ). */

(function () {
  'use strict';

  var DYN_DIV = 0.1;
  var RULER_DIV = 0.01;

  function F(k, label, unit, div, t) { return { k: k, label: label, unit: unit, div: div, t: t }; }
  function R(key, label, unit, calc, t, tol) {
    return { key: key, label: label, unit: unit, calc: calc, t: t, tol: tol };
  }

  function truth(S) { return S && S.measure ? S.measure() : {}; }

  var SPEC = {
    'k6-1': {
      note: 'Снимите показание динамометра F₂ и плечо l₂ правого груза.',
      fields: [
        F('F', 'Сила F₂ на правом грузе', 'Н', DYN_DIV, function (T) { return T.F2; }),
        F('l', 'Плечо l₂ правой силы', 'м', RULER_DIV, function (T) { return T.l2; })
      ],
      results: [R('M', 'Момент M₂ = F₂ · l₂', 'Н·м',
        function (v) { return v.F * v.l; },
        function (T) { return T.M2; }, 0.04)]
    },
    'k6-2': {
      note: 'Перетащите гири так, чтобы рычаг пришёл в равновесие, затем снимите силы и плечи.',
      fields: [
        F('F1', 'Сила F₁', 'Н', DYN_DIV, function (T) { return T.F1; }),
        F('l1', 'Плечо l₁', 'м', RULER_DIV, function (T) { return T.l1; }),
        F('F2', 'Сила F₂', 'Н', DYN_DIV, function (T) { return T.F2; }),
        F('l2', 'Плечо l₂', 'м', RULER_DIV, function (T) { return T.l2; })
      ],
      results: [
        R('M1', 'M₁ = F₁ · l₁', 'Н·м', function (v) { return v.F1 * v.l1; }, function (T) { return T.M1; }, 0.04),
        R('M2', 'M₂ = F₂ · l₂', 'Н·м', function (v) { return v.F2 * v.l2; }, function (T) { return T.M2; }, 0.04)
      ],
      conclusion: { options: ['При равновесии моменты сил равны', 'При равновесии моменты всегда различны', 'Момент силы не зависит от плеча'], right: 0 }
    },
    'k6-3': {
      note: 'Выберите груз и поднимите его неподвижным блоком на 0,10–0,30 м.',
      fields: [
        F('F', 'Сила F на свободном конце нити', 'Н', DYN_DIV, function (T) { return T.F; }),
        F('h', 'Высота подъёма h', 'м', RULER_DIV, function (T) { return T.h; })
      ],
      results: [R('A', 'Работа A = F · h', 'Дж',
        function (v) { return v.F * v.h; }, function (T) { return T.A; }, 0.08)],
      conclusion: { options: ['Неподвижный блок не даёт выигрыша в силе', 'Неподвижный блок даёт выигрыш в силе в 2 раза', 'Неподвижный блок уменьшает работу'], right: 0 }
    },
    'k6-4': {
      note: 'Поднимите груз подвижным блоком и снимите силу F и перемещение свободного конца нити s.',
      fields: [
        F('F', 'Сила F на свободном конце нити', 'Н', DYN_DIV, function (T) { return T.F; }),
        F('s', 'Перемещение нити s', 'м', RULER_DIV, function (T) { return T.s; })
      ],
      results: [R('A', 'Работа A = F · s', 'Дж',
        function (v) { return v.F * v.s; }, function (T) { return T.A; }, 0.08)],
      conclusion: { options: ['Подвижный блок даёт выигрыш в силе примерно в 2 раза', 'Подвижный блок не даёт выигрыша в силе', 'Подвижный блок уменьшает работу'], right: 0 }
    },
    'k6-5': {
      note: 'Протяните брусок до верхнего края наклонной плоскости и снимите P, F, h и l.',
      fields: [
        F('P', 'Вес бруска P', 'Н', DYN_DIV, function (T) { return T.P; }),
        F('F', 'Сила тяги F', 'Н', DYN_DIV, function (T) { return T.F; }),
        F('h', 'Высота плоскости h', 'м', RULER_DIV, function (T) { return T.h; }),
        F('l', 'Длина плоскости l', 'м', RULER_DIV, function (T) { return T.l; })
      ],
      results: [
        R('Ap', 'Полезная работа A_пол = P · h', 'Дж', function (v) { return v.P * v.h; }, function (T) { return T.Ap; }, 0.08),
        R('Az', 'Затраченная работа A_затр = F · l', 'Дж', function (v) { return v.F * v.l; }, function (T) { return T.Az; }, 0.08),
        R('eta', 'КПД = A_пол / A_затр · 100%', '%', function (v) { return v.P * v.h / (v.F * v.l) * 100; }, function (T) { return T.eta; }, 3)
      ],
      conclusion: { options: ['КПД меньше 100% из-за трения', 'КПД всегда больше 100%', 'КПД не зависит от силы трения'], right: 0 }
    }
  };

  function num(s) { return parseFloat(String(s).replace(',', '.')); }
  function fdiv(f) { return f.div; }
  function decimals(s) {
    var t = String(s).trim().replace(',', '.');
    var i = t.indexOf('.');
    return i < 0 ? 0 : t.length - i - 1;
  }
  function opts(list) { return list.map(function (t, i) { return `<option value=${i}>${t}</option>`; }).join(''); }

  function check(id, sim, inp) {
    var sp = SPEC[id], T = truth(sim), items = [], readOk = true, errOk = true, vals = {};
    if (!sp) return { points: 0, max: 3, items: [{ ok: false, text: 'Для этой работы режим пока не готов.' }] };

    sp.fields.forEach(function (f) {
      var e = inp.vals[f.k];
      if (!e || !isFinite(e.x)) {
        readOk = false;
        errOk = false;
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
      var d = fdiv(f);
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
          items.push({ ok: false, text: r.label + ': расчёт верен, но результат далёк от показаний сцены.' });
        }
      });
    }

    if (id === 'k6-2' && readOk && Math.abs(vals.F1 * vals.l1 - vals.F2 * vals.l2) > 0.04) {
      finalOk = false;
      items.push({ ok: false, text: 'Рычаг не уравновешен: для вывода добейтесь равенства моментов.' });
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
      body.innerHTML = '<p class=exam-note>Для этой работы режим самостоятельной работы появится позже.</p>';
      return;
    }
    var h = `<p class=exam-note>${sp.note ? sp.note + ' ' : ''}Запишите значения и абсолютную погрешность прямого измерения, затем нажмите «Проверить».</p>`;
    h += '<table class=sim-table><thead><tr><th>Величина</th><th>Значение</th><th>± погрешность</th></tr></thead><tbody>';
    sp.fields.forEach(function (f) {
      h += `<tr><td>${f.label}, ${f.unit}</td><td><input type=text inputmode=decimal size=7 data-v=${f.k}></td><td><input type=text inputmode=decimal size=7 data-e=${f.k}></td></tr>`;
    });
    h += '</tbody></table>';
    sp.results.forEach(function (r) {
      h += `<label class=sim-readout><span>${r.label}, ${r.unit}</span><input type=text inputmode=decimal size=8 data-r=${r.key}></label>`;
    });
    if (sp.conclusion) {
      h += `<label class=sim-readout><span>Вывод</span><select data-c=1><option value=''>— выберите —</option>${opts(sp.conclusion.options)}</select></label>`;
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
      var html = '<b>Баллы: ' + res.points + ' из ' + res.max + '</b><ul style="margin:8px 0 0;padding-left:18px">';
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

  window.SelfKit6 = { mount: mount, check: check };
})();
