/* Интерактивная сцена комплекта №7: калориметр, термометр и теплообмен. */

(function () {
  'use strict';

  var C_WATER = 4200;
  var METAL = { m: 0.100, t: 100, c: 900, label: 'алюминиевый цилиндр' };
  var WATER = { coldM: 0.150, hotM: 0.100, coldT: 20, hotT: 80 };

  var PAL_LIGHT = {
    bgTop: '#f7f5f0', bgBot: '#dfe2e7', grid: 'rgba(105,116,136,.16)',
    table: '#c8ad8c', tableEdge: 'rgba(75,55,35,.35)', glass: 'rgba(125,190,220,.20)',
    glassEdge: '#4f8aa8', waterCold: 'rgba(80,160,210,.34)', waterHot: 'rgba(220,120,80,.32)',
    metal: '#8b98aa', metalEdge: 'rgba(40,52,70,.35)', ink: '#17202c', mute: '#5b6675',
    red: '#d8453b', blue: '#2f6bd8', green: '#1f8a63', instBg: 'rgba(255,255,255,.84)', tagBg: 'rgba(255,255,255,.95)'
  };
  var PAL_DARK = {
    bgTop: '#1d2430', bgBot: '#141922', grid: 'rgba(150,165,190,.13)',
    table: '#66513d', tableEdge: 'rgba(230,220,205,.22)', glass: 'rgba(95,165,220,.20)',
    glassEdge: '#8ec7ee', waterCold: 'rgba(80,150,220,.34)', waterHot: 'rgba(230,130,90,.34)',
    metal: '#9aa7b8', metalEdge: 'rgba(220,230,245,.25)', ink: '#e8e6df', mute: '#aab4c3',
    red: '#ff6b5e', blue: '#6a9bff', green: '#63d6a8', instBg: 'rgba(26,32,41,.84)', tagBg: 'rgba(26,32,41,.95)'
  };
  var P = PAL_LIGHT;
  function setPal() {
    P = window.isSchematic && window.isSchematic() ? window.schematicPalette(PAL_LIGHT) :
      (document.documentElement.getAttribute('data-theme') === 'dark' ? PAL_DARK : PAL_LIGHT);
  }
  setPal();
  document.addEventListener('themechange', setPal);
  document.addEventListener('viewmodechange', setPal);

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function fmt(v, d) { return Number(v).toFixed(d).replace('.', ','); }

  function mount(stage, lab) {
    stage.hidden = false;
    stage.innerHTML = '<div class="sim-view" id="sim-view"><canvas id="sim-canvas"></canvas></div><aside class="sim-panel" id="sim-panel"></aside>';
    var view = stage.querySelector('#sim-view');
    var panel = stage.querySelector('#sim-panel');
    var canvas = stage.querySelector('#sim-canvas');
    var ctx = canvas.getContext('2d');
    var metalMode = lab.id === 'k7-1';
    var finalT = metalMode ?
      (METAL.c * METAL.m * METAL.t + C_WATER * METAL.m * 20) / (METAL.c * METAL.m + C_WATER * METAL.m) :
      (WATER.coldM * WATER.coldT + WATER.hotM * WATER.hotT) / (WATER.coldM + WATER.hotM);
    var S = {
      lab: lab,
      metalMode: metalMode,
      mixed: false,
      progress: 0,
      currentT: metalMode ? 20 : WATER.coldT,
      finalT: finalT,
      dragging: false,
      dragX: 0,
      dragY: 0
    };
    var W = 800, H = 420, DPR = 1;
    function resize() {
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      W = view.clientWidth || 800;
      H = view.clientHeight || 420;
      canvas.width = Math.round(W * DPR);
      canvas.height = Math.round(H * DPR);
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }
    resize();
    if (window.ResizeObserver) new ResizeObserver(resize).observe(view);
    else window.addEventListener('resize', resize);

    function sync() {
      var m1 = metalMode ? METAL.m : WATER.coldM;
      var m2 = metalMode ? METAL.m : WATER.hotM;
      var t1 = metalMode ? 20 : WATER.coldT;
      var t2 = metalMode ? METAL.t : WATER.hotT;
      S.data = {
        metal: metalMode, m1: m1, m2: m2, t1: t1, t2: t2,
        currentT: S.currentT, finalT: S.finalT, mixed: S.mixed,
        ready: S.progress >= 1,
        m1Rounded: Math.round(m1 * 1000) / 1000,
        m2Rounded: Math.round(m2 * 1000) / 1000,
        t1Rounded: Math.round(t1), t2Rounded: Math.round(t2),
        finalRounded: Math.round(S.currentT)
      };
      return S.data;
    }
    S.measure = function () { return sync(); };
    S.mix = function () {
      if (S.mixed) return;
      S.mixed = true;
      S.progress = 0;
    };
    S.reset = function () {
      S.mixed = false;
      S.progress = 0;
      S.currentT = metalMode ? 20 : WATER.coldT;
      S.dragging = false;
    };
    sync();

    function tag(text, x, y, color) {
      ctx.font = '600 11px ui-monospace, Consolas, monospace';
      var w = ctx.measureText(text).width + 12;
      ctx.fillStyle = P.tagBg;
      ctx.fillRect(x, y - 10, w, 20);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(x, y - 10, w, 20);
      ctx.fillStyle = P.ink;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, x + 6, y);
    }

    function drawBackground() {
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, P.bgTop);
      g.addColorStop(1, P.bgBot);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = P.grid;
      ctx.lineWidth = 1;
      for (var x = 0; x < W; x += 30) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
      }
      for (var y = 0; y < H; y += 30) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }
      ctx.fillStyle = P.table;
      ctx.strokeStyle = P.tableEdge;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(W * 0.08, H * 0.76, W * 0.84, H * 0.05, 8);
      ctx.fill();
      ctx.stroke();
    }

    function vessel(x, y, w, h, hot) {
      ctx.fillStyle = P.glass;
      ctx.strokeStyle = P.glassEdge;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = hot ? P.waterHot : P.waterCold;
      ctx.beginPath();
      ctx.roundRect(x + 3, y + h * 0.34, w - 6, h * 0.60, 5);
      ctx.fill();
      if (window.isSchematic && window.isSchematic()) {
        var wx = x + 3, wy = y + h * 0.34, ww = w - 6, wh = h * 0.60;
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(wx, wy, ww, wh, 5);
        ctx.clip();
        ctx.strokeStyle = 'rgba(0,0,0,.48)';
        ctx.lineWidth = 1;
        for (var sx = wx - wh; sx < wx + ww; sx += 10) {
          ctx.beginPath(); ctx.moveTo(sx, wy + wh); ctx.lineTo(sx + wh, wy); ctx.stroke();
        }
        if (hot) {
          for (var sx2 = wx; sx2 < wx + ww + wh; sx2 += 10) {
            ctx.beginPath(); ctx.moveTo(sx2, wy); ctx.lineTo(sx2 - wh, wy + wh); ctx.stroke();
          }
        }
        ctx.restore();
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + ww, wy);
        ctx.stroke();
      }
    }

    function thermometer(x, y, t) {
      ctx.strokeStyle = P.metalEdge;
      ctx.fillStyle = P.instBg;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(x, y, 22, 112, 10);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = P.red;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + 11, y + 102);
      ctx.lineTo(x + 11, y + 22 + (100 - clamp(t, 0, 100)) * 0.72);
      ctx.stroke();
      ctx.fillStyle = P.ink;
      ctx.font = '700 10px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(fmt(t, 0) + '°', x + 11, y + 120);
    }

    function drawMetalCylinder(x, y) {
      ctx.fillStyle = P.metal;
      ctx.strokeStyle = P.metalEdge;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(x - 18, y - 12, 36, 24, 5);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = P.ink;
      ctx.beginPath();
      ctx.moveTo(x - 9, y - 12);
      ctx.lineTo(x - 9, y + 12);
      ctx.moveTo(x + 9, y - 12);
      ctx.lineTo(x + 9, y + 12);
      ctx.stroke();
    }

    function drawCalorimeter() {
      var x = W * 0.18, y = H * 0.38, w = W * 0.20, h = H * 0.31;
      vessel(x, y, w, h, S.mixed);
      thermometer(x + w * 0.12, y - 30, S.currentT);
      tag('калориметр', x, y - 18, P.mute);
      if (S.metalMode && S.mixed) drawMetalCylinder(x + w / 2, y + h * 0.68);
    }

    function drawHotSource() {
      var x = W * 0.67, y = H * 0.39, w = W * 0.18, h = H * 0.30;
      vessel(x, y, w, h, true);
      thermometer(x + w * 0.70, y - 30, metalMode ? METAL.t : WATER.hotT);
      if (metalMode) {
        var cx = S.dragging ? S.dragX : x + w / 2;
        var cy = S.dragging ? S.dragY : y + 28;
        drawMetalCylinder(cx, cy);
        tag('100 °C', cx + 22, cy, P.red);
      } else {
        tag('горячая вода 80 °C', x - 4, y - 18, P.red);
      }
    }

    S.draw = function () {
      drawBackground();
      drawCalorimeter();
      drawHotSource();
      tag(S.mixed ? (S.progress >= 1 ? 'тепловое равновесие' : 'идёт теплообмен') : 'перенесите горячее тело', W * 0.08, H * 0.12, S.mixed ? P.green : P.blue);
    };

    function localPoint(e) {
      var r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    function hotHit(p) {
      if (S.mixed) return false;
      if (metalMode) {
        var cx = W * 0.76, cy = H * 0.39 + 28;
        return Math.abs(p.x - cx) < 28 && Math.abs(p.y - cy) < 24;
      }
      return p.x > W * 0.67 && p.x < W * 0.85 && p.y > H * 0.39 && p.y < H * 0.69;
    }
    function inCalorimeter(p) {
      return p.x > W * 0.17 && p.x < W * 0.39 && p.y > H * 0.32 && p.y < H * 0.70;
    }
    var drag = null;
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', function (e) {
      var p = localPoint(e);
      if (!hotHit(p)) return;
      drag = { id: e.pointerId };
      S.dragging = true;
      S.dragX = p.x; S.dragY = p.y;
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      e.preventDefault();
    });
    canvas.addEventListener('pointermove', function (e) {
      var p = localPoint(e);
      if (!drag) { canvas.style.cursor = hotHit(p) ? 'grab' : 'default'; return; }
      if (e.pointerId !== drag.id) return;
      S.dragX = p.x; S.dragY = p.y;
      e.preventDefault();
    });
    function endDrag(e) {
      if (!drag || e.pointerId !== drag.id) return;
      var p = localPoint(e);
      if (inCalorimeter(p)) S.mix();
      S.dragging = false;
      drag = null;
      canvas.style.cursor = 'default';
      if (canvas.hasPointerCapture && canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    }
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', function () { drag = null; S.dragging = false; });

    var note = metalMode ? 'Перенесите нагретый металлический цилиндр в калориметр с холодной водой.' : 'Перелейте горячую воду из сосуда в калориметр с холодной водой.';
    panel.innerHTML = `<h3>${metalMode ? 'Теплоёмкость металла' : 'Теплообмен воды'}</h3><p class="exam-note">${note}</p>` +
      '<div class="sim-readout"><span>Состояние</span><b id="ro-status">—</b></div>' +
      `<div class="sim-readout"><span>${metalMode ? 'Масса металла' : 'Холодная вода'}</span><b id="ro-m1">—</b></div>` +
      `<div class="sim-readout"><span>${metalMode ? 'Масса воды' : 'Горячая вода'}</span><b id="ro-m2">—</b></div>` +
      '<div class="sim-readout"><span>Начальная t холодной</span><b id="ro-t1">—</b></div>' +
      `<div class="sim-readout"><span>${metalMode ? 'Начальная t металла' : 'Начальная t горячей'}</span><b id="ro-t2">—</b></div>` +
      '<div class="sim-readout"><span>Температура сейчас</span><b id="ro-cur">—</b></div>' +
      '<div class="sim-readout"><span>Конечная температура</span><b id="ro-final">—</b></div>' +
      `<div class="sim-actions"><button type="button" class="sim-btn primary" id="ui-mix">${metalMode ? 'Опустить цилиндр' : 'Перелить воду'}</button><button type="button" class="sim-btn" id="ui-reset">Сброс</button></div>`;
    function q(id) { return panel.querySelector('#' + id); }
    q('ui-mix').addEventListener('click', function () { S.mix(); });
    q('ui-reset').addEventListener('click', function () { S.reset(); });

    S.updatePanel = function () {
      var d = S.data;
      q('ro-status').textContent = d.ready ? 'тепловое равновесие' : (d.mixed ? 'идёт теплообмен' : 'ожидание');
      q('ro-m1').textContent = fmt(d.m1Rounded, 3) + ' кг';
      q('ro-m2').textContent = fmt(d.m2Rounded, 3) + ' кг';
      q('ro-t1').textContent = fmt(d.t1Rounded, 0) + ' °C';
      q('ro-t2').textContent = fmt(d.t2Rounded, 0) + ' °C';
      q('ro-cur').textContent = fmt(d.currentT, 0) + ' °C';
      q('ro-final').textContent = d.ready ? fmt(d.finalRounded, 0) + ' °C' : '—';
      panel.dataset.ready = d.ready ? '1' : '0';
      panel.dataset.final = d.finalRounded.toFixed(0);
      panel.dataset.m1 = d.m1Rounded.toFixed(3);
      panel.dataset.m2 = d.m2Rounded.toFixed(3);
    };

    var last = performance.now();
    function frame(now) {
      requestAnimationFrame(frame);
      var dt = Math.min((now - last) / 1000, 0.12);
      last = now;
      if (document.hidden) return;
      if (S.mixed && S.progress < 1) {
        S.progress = Math.min(1, S.progress + dt / 2.5);
        var start = metalMode ? 20 : WATER.coldT;
        var e = S.progress * S.progress * (3 - 2 * S.progress);
        S.currentT = start + (S.finalT - start) * e;
      }
      sync();
      S.updatePanel();
      S.draw();
    }
    requestAnimationFrame(frame);
    return S;
  }

  window.SimKit7 = { mount: mount };
})();
