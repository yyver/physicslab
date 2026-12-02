/* Интерактивная сцена комплекта №5: кинематика на наклонной направляющей и нитяной маятник. */

(function () {
  'use strict';

  var G = 9.8;
  var TRACK_L = 0.60;
  var TRACK_ANGLE = 10 * Math.PI / 180;
  var TRACK_MU = 0.05;
  var TRACK_A = G * (Math.sin(TRACK_ANGLE) - TRACK_MU * Math.cos(TRACK_ANGLE));
  var OSC_N = 10;
  var TIME_SCALE = 4;
  var LENGTHS = [0.20, 0.40, 0.60, 0.80];

  var PAL_LIGHT = {
    bgTop: '#f6f4ef', bgBot: '#dfe1e5', grid: 'rgba(105,116,136,.16)',
    wood: '#bc925f', woodEdge: 'rgba(75,51,28,.45)', metal: '#6f7c8c', metalEdge: 'rgba(35,46,60,.35)',
    block: '#d8b07d', blockEdge: 'rgba(70,45,20,.45)', string: '#6b5a44', bob: '#7d8999',
    ink: '#17202c', mute: '#5b6675', tagBg: 'rgba(255,255,255,.94)', instBg: 'rgba(255,255,255,.84)',
    pointer: '#d8453b', green: '#1f8a63', warn: '#c35a17', axis: 'rgba(80,95,115,.35)'
  };
  var PAL_DARK = {
    bgTop: '#1d2430', bgBot: '#141922', grid: 'rgba(150,165,190,.13)',
    wood: '#80613f', woodEdge: 'rgba(0,0,0,.5)', metal: '#8b98aa', metalEdge: 'rgba(220,230,245,.22)',
    block: '#a9855d', blockEdge: 'rgba(0,0,0,.5)', string: '#d3c2aa', bob: '#9aa7b8',
    ink: '#e8e6df', mute: '#aab4c3', tagBg: 'rgba(26,32,41,.95)', instBg: 'rgba(26,32,41,.84)',
    pointer: '#ff6b5e', green: '#63d6a8', warn: '#ffb066', axis: 'rgba(190,205,225,.28)'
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
  function periodOf(l) { return 2 * Math.PI * Math.sqrt(l / G); }

  function mount(stage, lab) {
    stage.hidden = false;
    stage.innerHTML = '<div class="sim-view" id="sim-view"><canvas id="sim-canvas"></canvas></div><aside class="sim-panel" id="sim-panel"></aside>';
    var view = stage.querySelector('#sim-view');
    var panel = stage.querySelector('#sim-panel');
    var canvas = stage.querySelector('#sim-canvas');
    var ctx = canvas.getContext('2d');
    var mode = (lab.id === 'k5-3' || lab.id === 'k5-4') ? 'pendulum' : 'incline';
    var S = {
      lab: lab,
      mode: mode,
      incline: { u: 0, running: false, v: 0, t: 0, lastS: 0, lastT: 0, runStart: 0 },
      pendulum: { length: 0.40, angle: 0, angle0: 0, running: false, simT: 0, history: {} },
      data: null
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

    function trackPoint(u) {
      var a = { x: W * 0.13, y: H * 0.28 }, b = { x: W * 0.87, y: H * 0.68 };
      var t = clamp(u / TRACK_L, 0, 1);
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, a: a, b: b };
    }
    function pivot() { return { x: W * 0.50, y: H * 0.16 }; }
    function lengthPx(l) { return (H * 0.62) * l / 0.80; }
    function bobPos() {
      var p = pivot(), lp = lengthPx(S.pendulum.length);
      return { x: p.x + Math.sin(S.pendulum.angle) * lp, y: p.y + Math.cos(S.pendulum.angle) * lp, p: p, lp: lp };
    }

    function sync() {
      if (mode === 'incline') {
        var I = S.incline;
        S.data = {
          mode: mode, s: I.lastS, t: I.lastT, v: I.lastS / (I.lastT || 1),
          acc: I.lastT ? 2 * I.lastS / (I.lastT * I.lastT) : 0,
          running: I.running, currentT: I.t, currentV: I.v,
          ready: I.lastT > 0.05
        };
      } else {
        var Pn = S.pendulum, h = Pn.history[Pn.length.toFixed(2)];
        S.data = {
          mode: mode, length: Pn.length, angle: Pn.angle, running: Pn.running,
          t: h ? h.t : 0, period: h ? h.t / OSC_N : 0,
          history: Pn.history, currentT: Pn.running ? Pn.simT : 0,
          ready: !!h
        };
      }
      return S.data;
    }

    S.measure = function () { return sync(); };
    S.startIncline = function () {
      var I = S.incline;
      if (I.running || I.u >= TRACK_L - 0.02) return;
      I.runStart = I.u;
      I.t = 0; I.v = 0; I.running = true;
    };
    S.resetIncline = function () {
      var I = S.incline;
      I.u = 0; I.running = false; I.v = 0; I.t = 0; I.lastS = 0; I.lastT = 0;
    };
    S.setLength = function (l) {
      if (S.pendulum.running) return;
      S.pendulum.length = clamp(l, 0.2, 0.8);
      S.pendulum.angle = 0;
      S.pendulum.simT = 0;
    };
    S.resetPendulum = function () {
      S.pendulum.angle = 0;
      S.pendulum.angle0 = 0;
      S.pendulum.running = false;
      S.pendulum.simT = 0;
    };
    sync();

    function tag(text, x, y, color, align) {
      ctx.font = '600 11px ui-monospace, Consolas, monospace';
      var w = ctx.measureText(text).width + 12;
      var x0 = align === 'right' ? x - w : x;
      ctx.fillStyle = P.tagBg;
      ctx.fillRect(x0, y - 10, w, 20);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(x0, y - 10, w, 20);
      ctx.fillStyle = P.ink;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, x0 + 6, y);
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
    }

    function drawTimer(t) {
      var x = 20, y = 18, w = 158, h = 62;
      ctx.fillStyle = P.instBg;
      ctx.strokeStyle = P.metalEdge;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = P.mute;
      ctx.font = '600 10px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(mode === 'pendulum' ? 'Секундомер · N = 10' : 'Секундомер', x + 10, y + 15);
      ctx.fillStyle = P.ink;
      ctx.font = '700 23px ui-monospace, Consolas, monospace';
      ctx.fillText(fmt(t, 2) + ' с', x + 10, y + 40);
    }

    function drawIncline() {
      var I = S.incline, q = trackPoint(I.u), a = q.a, b = q.b;
      ctx.strokeStyle = P.wood;
      ctx.lineWidth = Math.max(14, H * 0.035);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.strokeStyle = P.woodEdge;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.strokeStyle = P.metal;
      ctx.lineWidth = Math.max(4, H * 0.012);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(a.x, H * 0.74);
      ctx.lineTo(b.x, H * 0.74);
      ctx.stroke();
      var ang = Math.atan2(b.y - a.y, b.x - a.x);
      var nx = -Math.sin(ang), ny = Math.cos(ang);
      ctx.strokeStyle = P.mute;
      ctx.fillStyle = P.mute;
      ctx.lineWidth = 1;
      ctx.font = '600 9px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (var cm = 0; cm <= 60; cm += 5) {
        var tp = trackPoint(cm / 100);
        var len = cm % 10 === 0 ? 9 : 4;
        ctx.beginPath();
        ctx.moveTo(tp.x + nx * 13, tp.y + ny * 13);
        ctx.lineTo(tp.x + nx * (13 + len), tp.y + ny * (13 + len));
        ctx.stroke();
        if (cm % 10 === 0) ctx.fillText(String(cm), tp.x + nx * 34, tp.y + ny * 34);
      }
      var bw = Math.max(34, W * 0.060), bh = Math.max(20, H * 0.045);
      ctx.save();
      ctx.translate(q.x - nx * 13, q.y - ny * 13);
      ctx.rotate(ang);
      ctx.fillStyle = P.block;
      ctx.strokeStyle = P.blockEdge;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      var s = TRACK_L - I.u;
      tag('s = ' + fmt(s, 2) + ' м', (q.x + b.x) / 2 + 10, (q.y + b.y) / 2 + 26, P.mute);
      drawTimer(I.running ? I.t : (I.lastT || 0));
      if (I.running) tag('v = ' + fmt(I.v, 2) + ' м/с', q.x + 18, q.y - 22, P.green);
      else if (I.lastT) tag('готово: t = ' + fmt(I.lastT, 2) + ' с', q.x + 18, q.y - 22, P.green);
      else tag('потяните брусок и отпустите', q.x + 18, q.y - 22, P.pointer);
    }

    function drawPendulum() {
      var Pn = S.pendulum, b = bobPos(), p = b.p;
      var schem = window.isSchematic && window.isSchematic();
      ctx.strokeStyle = P.metal;
      ctx.lineWidth = Math.max(5, H * 0.013);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x, H * 0.08);
      ctx.moveTo(p.x - W * 0.16, H * 0.08);
      ctx.lineTo(p.x + W * 0.16, H * 0.08);
      ctx.stroke();
      ctx.fillStyle = P.metal;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(5, H * 0.012), 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = schem ? 6 : 4;
      ctx.stroke();
      ctx.strokeStyle = P.string;
      ctx.lineWidth = schem ? 3.2 : 2.4;
      ctx.stroke();
      ctx.restore();
      var rb = Math.max(13, W * 0.024);
      ctx.fillStyle = P.bob;
      ctx.strokeStyle = P.blockEdge;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(b.x, b.y, rb, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = P.axis;
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x, p.y + b.lp + 18);
      ctx.stroke();
      ctx.setLineDash([]);
      tag('l = ' + fmt(Pn.length, 2) + ' м', p.x + 12, p.y + b.lp * 0.55, P.mute);
      ctx.strokeStyle = P.pointer;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, b.lp, Math.PI / 2 - 0.28, Math.PI / 2 + 0.28);
      ctx.stroke();
      var timer = Pn.running ? Pn.simT : (Pn.history[Pn.length.toFixed(2)] ? Pn.history[Pn.length.toFixed(2)].t : 0);
      drawTimer(timer);
      tag('груз можно отклонить и отпустить', p.x + 12, H * 0.93, P.pointer);
    }

    S.draw = function () {
      drawBackground();
      if (mode === 'incline') drawIncline();
      else drawPendulum();
    };

    function localPoint(e) {
      var r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    function hitInclineBlock(p) {
      var q = trackPoint(S.incline.u);
      return Math.abs(p.x - q.x) < 28 && Math.abs(p.y - q.y) < 28;
    }
    function hitBob(p) {
      var b = bobPos();
      return Math.hypot(p.x - b.x, p.y - b.y) < 28;
    }
    function trackUFromPoint(p) {
      var q = trackPoint(0), a = q.a, b = q.b;
      var dx = b.x - a.x, dy = b.y - a.y;
      var t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
      return clamp(t, 0, 1) * TRACK_L;
    }

    var drag = null;
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', function (e) {
      var p = localPoint(e);
      if (mode === 'incline') {
        if (S.incline.running || !hitInclineBlock(p)) return;
        drag = { kind: 'incline', id: e.pointerId };
        S.incline.u = clamp(trackUFromPoint(p), 0, TRACK_L - 0.02);
        S.incline.v = 0; S.incline.t = 0;
      } else {
        if (!hitBob(p)) return;
        drag = { kind: 'bob', id: e.pointerId };
      }
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      e.preventDefault();
    });
    canvas.addEventListener('pointermove', function (e) {
      var p = localPoint(e);
      if (!drag) {
        canvas.style.cursor = (mode === 'incline' ? hitInclineBlock(p) : hitBob(p)) ? 'grab' : 'default';
        return;
      }
      if (e.pointerId !== drag.id) return;
      if (drag.kind === 'incline') {
        S.incline.u = clamp(trackUFromPoint(p), 0, TRACK_L - 0.02);
        S.incline.v = 0; S.incline.t = 0;
      } else if (!S.pendulum.running) {
        var pv = pivot();
        S.pendulum.angle = clamp(Math.atan2(p.x - pv.x, p.y - pv.y), -0.28, 0.28);
      }
      sync();
      canvas.style.cursor = 'grabbing';
      e.preventDefault();
    });
    function endDrag(e) {
      if (!drag || e.pointerId !== drag.id) return;
      if (drag.kind === 'incline') {
        if (S.incline.u < TRACK_L - 0.03) S.startIncline();
      } else if (Math.abs(S.pendulum.angle) > 0.04) {
        S.pendulum.angle0 = S.pendulum.angle;
        S.pendulum.running = true;
        S.pendulum.simT = 0;
      }
      drag = null;
      canvas.style.cursor = 'default';
      if (canvas.hasPointerCapture && canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    }
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', function () { drag = null; canvas.style.cursor = 'default'; });

    var note = mode === 'incline' ? 'Потяните брусок вдоль направляющей и отпустите. Секундомер остановится внизу.' : 'Выберите длину нити, отклоните груз и отпустите. Таймер отмерит 10 колебаний.';
    panel.innerHTML = `<h3>${mode === 'incline' ? 'Наклонная направляющая' : 'Нитяной маятник'}</h3><p class="exam-note">${note}</p>` +
      '<div class="sim-readout"><span>Состояние</span><b id="ro-status">—</b></div>' +
      (mode === 'incline' ?
        '<div class="sim-readout"><span>Путь s</span><b id="ro-s">—</b></div><div class="sim-readout"><span>Время t</span><b id="ro-t">—</b></div><div class="sim-readout"><span>Скорость v</span><b id="ro-v">—</b></div><div class="sim-readout"><span>Ускорение a</span><b id="ro-a">—</b></div>' +
        '<div class="sim-actions"><button type="button" class="sim-btn primary" id="ui-release">Отпустить</button><button type="button" class="sim-btn" id="ui-reset">Сброс</button></div>' :
        '<div class="sim-readout"><span>Длина l</span><b id="ro-l">—</b></div><div class="sim-readout"><span>Время 10T</span><b id="ro-t">—</b></div><div class="sim-readout"><span>Период T</span><b id="ro-period">—</b></div><div class="sim-readout"><span>Частота ν</span><b id="ro-nu">—</b></div><div id="ui-lengths" class="sim-actions"></div><button type="button" class="sim-btn" id="ui-reset">Сброс</button>');

    function q(id) { return panel.querySelector('#' + id); }
    if (mode === 'incline') {
      q('ui-release').addEventListener('click', function () { S.startIncline(); });
      q('ui-reset').addEventListener('click', function () { S.resetIncline(); });
    } else {
      var lb = q('ui-lengths');
      LENGTHS.forEach(function (l) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'sim-btn' + (Math.abs(S.pendulum.length - l) < 1e-9 ? ' primary' : '');
        b.style.padding = '5px 8px'; b.style.fontSize = '12px';
        b.textContent = fmt(l * 100, 0) + ' см';
        b.addEventListener('click', function () {
          S.setLength(l);
          Array.from(lb.children).forEach(function (x) { x.classList.toggle('primary', x === b); });
        });
        lb.appendChild(b);
      });
      q('ui-reset').addEventListener('click', function () { S.resetPendulum(); });
    }

    S.updatePanel = function () {
      var d = S.data;
      if (mode === 'incline') {
        q('ro-status').textContent = d.running ? 'брусок движется' : (d.ready ? 'измерение готово' : 'отпустите брусок');
        q('ro-s').textContent = fmt(d.ready ? d.s : TRACK_L - S.incline.u, 2) + ' м';
        q('ro-t').textContent = fmt(d.running ? d.currentT : (d.ready ? d.t : 0), 2) + ' с';
        q('ro-v').textContent = fmt(d.running ? d.currentV : (d.ready ? d.v : 0), 2) + ' м/с';
        q('ro-a').textContent = d.ready ? fmt(d.acc, 2) + ' м/с²' : '—';
        panel.dataset.ready = d.ready ? '1' : '0';
        panel.dataset.t = (d.ready ? d.t : 0).toFixed(3);
        panel.dataset.s = (d.ready ? d.s : 0).toFixed(3);
      } else {
        var pn = S.pendulum, h = pn.history[pn.length.toFixed(2)];
        q('ro-status').textContent = pn.running ? 'идут 10 колебаний' : (h ? 'измерение готово' : 'отклоните груз');
        q('ro-l').textContent = fmt(pn.length, 2) + ' м';
        q('ro-t').textContent = fmt(pn.running ? pn.simT : (h ? h.t : 0), 2) + ' с';
        q('ro-period').textContent = h ? fmt(h.t / 10, 3) + ' с' : '—';
        q('ro-nu').textContent = h ? fmt(10 / h.t, 3) + ' Гц' : '—';
        panel.dataset.ready = h ? '1' : '0';
        panel.dataset.t = (h ? h.t : 0).toFixed(3);
        panel.dataset.length = pn.length.toFixed(2);
      }
    };

    var last = performance.now();
    function frame(now) {
      requestAnimationFrame(frame);
      var dt = Math.min((now - last) / 1000, 0.12);
      last = now;
      if (document.hidden) return;
      if (mode === 'incline' && S.incline.running) {
        var I = S.incline;
        I.t += dt;
        I.v += TRACK_A * dt;
        I.u += I.v * dt;
        if (I.u >= TRACK_L) {
          I.u = TRACK_L; I.running = false;
          I.lastS = TRACK_L - I.runStart;
          I.lastT = I.t;
        }
      } else if (mode === 'pendulum' && S.pendulum.running) {
        var Pn = S.pendulum;
        Pn.simT += dt * TIME_SCALE;
        var T = periodOf(Pn.length), target = OSC_N * T;
        if (Pn.simT >= target) {
          Pn.simT = target;
          Pn.running = false;
          Pn.history[Pn.length.toFixed(2)] = { t: target, period: T };
        }
        var w = Math.sqrt(G / Pn.length);
        Pn.angle = Pn.angle0 * Math.cos(w * Pn.simT);
      }
      sync();
      S.updatePanel();
      S.draw();
    }
    requestAnimationFrame(frame);
    return S;
  }

  window.SimKit5 = { mount: mount };
})();
