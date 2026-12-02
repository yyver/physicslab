/* Интерактивная сцена комплекта №6: рычаг, блоки и наклонная плоскость.
   Canvas 2D без внешних библиотек. */

(function () {
  'use strict';

  var G = 9.8;
  var DYN_DIV = 0.1;
  var RULER_DIV = 0.01;

  var PAL_LIGHT = {
    bgTop: '#f5f6f8', bgBot: '#dfe3e9', grid: 'rgba(105,116,136,.18)',
    table: '#c7ad8d', tableEdge: 'rgba(78,62,43,.42)',
    metal: '#9ba8b8', metalDark: '#657180', metalEdge: 'rgba(38,48,63,.38)',
    wood: '#bf9564', woodEdge: 'rgba(66,45,24,.45)', block: '#d4b387',
    rope: '#6e5b45', weight: '#7d8999', weightEdge: 'rgba(20,28,40,.45)',
    tagBg: 'rgba(255,255,255,.95)', instBg: 'rgba(255,255,255,.84)', instEdge: 'rgba(40,52,75,.78)',
    pointer: '#d8453b', ink: '#1a2230', mute: '#4d5d73', blue: '#2f6bd8', red: '#d8453b', green: '#1f8a63'
  };
  var PAL_DARK = {
    bgTop: '#1d2430', bgBot: '#141922', grid: 'rgba(150,165,190,.13)',
    table: '#66513d', tableEdge: 'rgba(230,220,205,.25)',
    metal: '#6d7888', metalDark: '#424d5d', metalEdge: 'rgba(220,230,245,.25)',
    wood: '#805e3d', woodEdge: 'rgba(0,0,0,.5)', block: '#a9855d',
    rope: '#b9a58d', weight: '#596678', weightEdge: 'rgba(0,0,0,.55)',
    tagBg: 'rgba(26,32,41,.95)', instBg: 'rgba(26,32,41,.84)', instEdge: 'rgba(190,205,230,.8)',
    pointer: '#ff6b5e', ink: '#e8e6df', mute: '#aab4c3', blue: '#6a9bff', red: '#ff6b5e', green: '#63d6a8'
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
  function roundTo(v, step) { return Math.round(v / step) * step; }

  function mount(stage, lab) {
    stage.hidden = false;
    stage.innerHTML = '<div class=sim-view id=sim-view><canvas id=sim-canvas></canvas></div><aside class=sim-panel id=sim-panel></aside>';
    var view = stage.querySelector('#sim-view');
    var panel = stage.querySelector('#sim-panel');
    var canvas = stage.querySelector('#sim-canvas');
    var ctx = canvas.getContext('2d');
    if (!ctx.roundRect) {
      ctx.roundRect = function (x, y, w, h, r) {
        var rr = Math.min(r, w / 2, h / 2);
        this.moveTo(x + rr, y);
        this.lineTo(x + w - rr, y);
        this.quadraticCurveTo(x + w, y, x + w, y + rr);
        this.lineTo(x + w, y + h - rr);
        this.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
        this.lineTo(x + rr, y + h);
        this.quadraticCurveTo(x, y + h, x, y + h - rr);
        this.lineTo(x, y + rr);
        this.quadraticCurveTo(x, y, x + rr, y);
        this.closePath();
      };
    }

    var mode = (lab.id === 'k6-1' || lab.id === 'k6-2') ? 'lever' :
      (lab.id === 'k6-3' ? 'fixed' : (lab.id === 'k6-4' ? 'movable' : 'incline'));
    var S = {
      lab: lab,
      mode: mode,
      lever: { mL: 0.2, mR: 0.2, l1: 0.20, l2: 0.30, F1: 0, F2: 0, M1: 0, M2: 0, balanced: false, angle: 0, target: 0 },
      pulley: { mass: 0.2, travel: 0, F: 0, h: 0, s: 0, A: 0 },
      incline: { mass: 0.3, travel: 0, P: 0, F: 0, h: 0.30, l: 0.80, Ap: 0, Az: 0, eta: 0 },
      data: {}
    };

    var W = 800, H = 420, DPR = 1, scale = 330, groundY = 388;
    function resize() {
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      W = view.clientWidth || 800;
      H = view.clientHeight || 420;
      canvas.width = Math.round(W * DPR);
      canvas.height = Math.round(H * DPR);
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      scale = Math.min((W - 70) / 1.0, (H - 60) / 0.90);
      groundY = H - 30;
    }
    resize();
    if (window.ResizeObserver) new ResizeObserver(resize).observe(view);
    else window.addEventListener('resize', resize);

    function sx(x) { return W / 2 + x * scale; }
    function sy(y) { return groundY - y * scale; }
    function px(v) { return v * scale; }

    function sync() {
      var d;
      if (mode === 'lever') {
        var L = S.lever;
        L.F1 = roundTo(L.mL * G, DYN_DIV);
        L.F2 = roundTo(L.mR * G, DYN_DIV);
        L.M1 = L.F1 * L.l1;
        L.M2 = L.F2 * L.l2;
        L.balanced = Math.abs(L.M2 - L.M1) <= 0.035;
        L.target = clamp((L.M2 - L.M1) / Math.max(0.20, L.M1 + L.M2) * 0.12, -0.075, 0.075);
        d = { mode: mode, F1: L.F1, l1: L.l1, M1: L.M1, F2: L.F2, l2: L.l2, M2: L.M2, balanced: L.balanced };
      } else if (mode === 'fixed') {
        var Fp = S.pulley;
        Fp.h = clamp(Fp.travel, 0, 0.30);
        Fp.F = roundTo(Fp.mass * G * 1.04, DYN_DIV);
        Fp.A = Fp.F * Fp.h;
        d = { mode: mode, mass: Fp.mass, P: Fp.mass * G, F: Fp.F, h: Fp.h, A: Fp.A };
      } else if (mode === 'movable') {
        var Mv = S.pulley;
        Mv.s = clamp(Mv.travel, 0, 0.60);
        Mv.h = Mv.s / 2;
        Mv.F = roundTo(Mv.mass * G / 2, DYN_DIV);
        Mv.A = Mv.F * Mv.s;
        d = { mode: mode, mass: Mv.mass, P: Mv.mass * G, F: Mv.F, s: Mv.s, h: Mv.h, A: Mv.A };
      } else {
        var I = S.incline;
        I.P = roundTo(I.mass * G, DYN_DIV);
        var a = Math.atan2(I.h, I.l);
        I.F = roundTo(I.P * (Math.sin(a) + 0.20 * Math.cos(a)), DYN_DIV);
        I.Ap = I.P * I.h;
        I.Az = I.F * I.l;
        I.eta = I.Ap / I.Az * 100;
        d = { mode: mode, P: I.P, F: I.F, h: I.h, l: I.l, Ap: I.Ap, Az: I.Az, eta: I.eta };
      }
      S.data = d;
      return d;
    }

    S.measure = function () { sync(); return Object.assign({}, S.data); };
    S.setLeverMass = function (side, m) { S.lever[side === 'left' ? 'mL' : 'mR'] = clamp(m, 0.1, 0.3); sync(); };
    S.setPulleyMass = function (m) { S.pulley.mass = clamp(m, 0.1, 0.4); sync(); };
    S.setPulleyTravel = function (v) { S.pulley.travel = clamp(v, 0, mode === 'fixed' ? 0.30 : 0.60); sync(); };
    S.setInclineTravel = function (v) { S.incline.travel = clamp(v, 0, 1); sync(); };
    S.reset = function () {
      if (mode === 'lever') { S.lever.mL = 0.2; S.lever.mR = 0.2; S.lever.l1 = 0.20; S.lever.l2 = 0.30; }
      else if (mode === 'incline') S.incline.travel = 0;
      else S.pulley.travel = 0;
      sync();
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

    function arrow(x1, y1, x2, y2, color) {
      var a = Math.atan2(y2 - y1, x2 - x1);
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - 9 * Math.cos(a - 0.42), y2 - 9 * Math.sin(a - 0.42));
      ctx.lineTo(x2 - 9 * Math.cos(a + 0.42), y2 - 9 * Math.sin(a + 0.42));
      ctx.closePath();
      ctx.fill();
    }

    function drawBackground() {
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, P.bgTop);
      g.addColorStop(1, P.bgBot);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = P.grid;
      ctx.lineWidth = 1;
      for (var i = -5; i <= 5; i++) {
        var x = sx(i * 0.1);
        ctx.beginPath();
        ctx.moveTo(x, sy(0.02));
        ctx.lineTo(x, sy(0.82));
        ctx.stroke();
      }
      for (var j = 0; j <= 8; j++) {
        var y = sy(j * 0.1);
        ctx.beginPath();
        ctx.moveTo(sx(-0.55), y);
        ctx.lineTo(sx(0.55), y);
        ctx.stroke();
      }
      ctx.fillStyle = P.table;
      ctx.strokeStyle = P.tableEdge;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(sx(-0.55), sy(0), px(1.10), Math.max(18, px(0.055)), 8);
      ctx.fill();
      ctx.stroke();
    }

    function drawStand(x, topY, baseW) {
      var bx = sx(x);
      ctx.strokeStyle = P.metalDark;
      ctx.lineWidth = Math.max(5, px(0.015));
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bx, sy(0.03));
      ctx.lineTo(bx, sy(topY));
      ctx.stroke();
      ctx.fillStyle = P.metalDark;
      ctx.fillRect(bx - px(baseW || 0.16) / 2, sy(0.055), px(baseW || 0.16), Math.max(7, px(0.018)));
    }

    function leverY(x) { return 0.55 - Math.tan(S.lever.angle) * x; }
    function leverWeight(side) {
      var L = S.lever;
      var x = side === 'left' ? -L.l1 : L.l2;
      var bx = px(0.068);
      var cy = sy(leverY(x)) + Math.max(34, px(0.095));
      return { x: x, cx: sx(x), cy: cy, box: bx, side: side };
    }

    function drawLever() {
      var left = sx(-0.45), right = sx(0.45);
      drawStand(0, 0.55, 0.20);
      ctx.fillStyle = P.metalDark;
      ctx.beginPath();
      ctx.moveTo(sx(-0.075), sy(0.54));
      ctx.lineTo(sx(0.075), sy(0.54));
      ctx.lineTo(sx(0), sy(0.44));
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = P.metal;
      ctx.lineWidth = Math.max(10, px(0.028));
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(left, sy(leverY(-0.45)));
      ctx.lineTo(right, sy(leverY(0.45)));
      ctx.stroke();
      ctx.strokeStyle = P.metalEdge;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.strokeStyle = P.mute;
      ctx.lineWidth = 1;
      ctx.font = '600 9px ui-monospace, Consolas, monospace';
      ctx.fillStyle = P.mute;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (var cm = -40; cm <= 40; cm += 5) {
        var xx = cm / 100;
        var x0 = sx(xx), y0 = sy(leverY(xx)) + 8;
        var len = cm % 20 === 0 ? 8 : (cm % 10 === 0 ? 5 : 3);
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x0, y0 + len);
        ctx.stroke();
        if (cm % 20 === 0) ctx.fillText(String(Math.abs(cm)), x0, y0 + 10);
      }

      ['left', 'right'].forEach(function (side) {
        var w = leverWeight(side);
        var beamY = sy(leverY(w.x));
        ctx.save();
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(w.cx, beamY);
        ctx.lineTo(w.cx, w.cy - w.box / 2);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4.2;
        ctx.stroke();
        ctx.strokeStyle = P.rope;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = side === 'left' ? P.weight : P.block;
        ctx.strokeStyle = P.weightEdge;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(w.cx - w.box / 2, w.cy - w.box / 2, w.box, w.box, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = P.ink;
        ctx.font = '700 10px ui-monospace, Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(fmt((side === 'left' ? S.lever.mL : S.lever.mR) * 1000, 0) + ' г', w.cx, w.cy);
        var force = side === 'left' ? S.lever.F1 : S.lever.F2;
        arrow(w.cx, w.cy + w.box / 2 + 4, w.cx, w.cy + w.box / 2 + Math.max(22, px(0.055)), P.red);
        tag('F' + (side === 'left' ? '₁' : '₂') + ' = ' + fmt(force, 1) + ' Н', w.cx + 8, w.cy + w.box / 2 + 16, P.red);
      });

      var L = S.lever;
      tag('l₁ = ' + fmt(L.l1, 2) + ' м', sx(-L.l1 / 2), sy(leverY(-L.l1 / 2)) - 22, P.mute);
      tag('l₂ = ' + fmt(L.l2, 2) + ' м', sx(L.l2 / 2), sy(leverY(L.l2 / 2)) - 22, P.mute);
      tag(L.balanced ? 'равновесие' : 'моменты не равны', sx(-0.33), sy(0.79), L.balanced ? P.green : P.pointer);
    }

    function fixedPulleyGeom() {
      var p = S.pulley;
      return {
        supportX: -0.40, top: 0.82, cx: 0.00, cy: 0.65, r: 0.072,
        loadX: -0.072, loadY: 0.17 + p.h, handleX: 0.072, handleY: 0.48 - p.h
      };
    }

    function movablePulleyGeom() {
      var p = S.pulley;
      var h = p.s / 2;
      return {
        supportX: -0.42, top: 0.82, cx: -0.08, cy: 0.37 + h, r: 0.074,
        redirectX: 0.20, redirectY: 0.73, redirectR: 0.035,
        handleX: 0.235, handleY: 0.64 - p.s
      };
    }

    function drawPulleyWheel(x, y, r) {
      ctx.fillStyle = P.metal;
      ctx.strokeStyle = P.metalEdge;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx(x), sy(y), px(r), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = P.metalDark;
      ctx.beginPath();
      ctx.arc(sx(x), sy(y), Math.max(3, px(r * 0.24)), 0, Math.PI * 2);
      ctx.fill();
    }

    function drawRopeLine(x1, y1, x2, y2) {
      var ax = sx(x1), ay = sy(y1), bx = sx(x2), by = sy(y2);
      var schem = window.isSchematic && window.isSchematic();
      ctx.save();
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.strokeStyle = P.ink;
      ctx.globalAlpha = schem ? 1 : 0.38;
      ctx.lineWidth = schem ? 4.8 : Math.max(4, px(0.011));
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = P.rope;
      ctx.lineWidth = schem ? 3.2 : Math.max(2.4, px(0.007));
      ctx.stroke();
      if (!schem) {
        ctx.strokeStyle = 'rgba(255,238,210,.62)';
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawRopeArc(x, y, r, start, end) {
      var schem = window.isSchematic && window.isSchematic();
      ctx.save();
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(sx(x), sy(y), px(r), start, end);
      ctx.strokeStyle = P.ink;
      ctx.globalAlpha = schem ? 1 : 0.38;
      ctx.lineWidth = schem ? 4.8 : Math.max(4, px(0.011));
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = P.rope;
      ctx.lineWidth = schem ? 3.2 : Math.max(2.4, px(0.007));
      ctx.stroke();
      if (!schem) {
        ctx.strokeStyle = 'rgba(255,238,210,.62)';
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawWeightAt(x, y, mass, size) {
      var b = Math.max(20, px(size || 0.065));
      ctx.fillStyle = P.weight;
      ctx.strokeStyle = P.weightEdge;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(sx(x) - b / 2, sy(y) - b / 2, b, b, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = P.ink;
      ctx.font = '700 10px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(fmt(mass * 1000, 0) + ' г', sx(x), sy(y));
      return b;
    }

    function drawHandle(x, y, label) {
      var r = Math.max(9, px(0.025));
      ctx.fillStyle = P.pointer;
      ctx.strokeStyle = P.ink;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(sx(x), sy(y), r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      tag(label, sx(x) + r + 7, sy(y), P.pointer);
    }

    function drawPulley() {
      drawStand(-0.40, 0.82, 0.22);
      ctx.strokeStyle = P.metalDark;
      ctx.lineWidth = Math.max(5, px(0.014));
      ctx.beginPath();
      ctx.moveTo(sx(-0.40), sy(0.82));
      ctx.lineTo(sx(0.27), sy(0.82));
      ctx.stroke();

      if (mode === 'fixed') {
        var g = fixedPulleyGeom();
        drawRopeLine(g.loadX, g.loadY + 0.032, g.loadX, g.cy);
        drawRopeArc(g.cx, g.cy, g.r, Math.PI, Math.PI * 2);
        drawRopeLine(g.handleX, g.cy, g.handleX, g.handleY + 0.025);
        drawPulleyWheel(g.cx, g.cy, g.r);
        var wb = drawWeightAt(g.loadX, g.loadY, S.pulley.mass, 0.075);
        arrow(sx(g.loadX), sy(g.loadY) + wb / 2 + 3, sx(g.loadX), sy(g.loadY) + wb / 2 + 27, P.red);
        tag('P = ' + fmt(S.pulley.mass * G, 1) + ' Н', sx(g.loadX) + 7, sy(g.loadY) + wb / 2 + 20, P.red);
        drawHandle(g.handleX, g.handleY, 'F = ' + fmt(S.pulley.F, 1) + ' Н');
        ctx.strokeStyle = P.mute;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(sx(g.loadX - 0.10), sy(0.17));
        ctx.lineTo(sx(g.loadX + 0.10), sy(0.17));
        ctx.stroke();
        ctx.setLineDash([]);
        tag('h = ' + fmt(S.pulley.h, 2) + ' м', sx(g.loadX), sy(0.17) + 19, P.mute);
      } else {
        var gm = movablePulleyGeom();
        drawRopeLine(gm.cx - gm.r, 0.82, gm.cx - gm.r, gm.cy);
        drawRopeArc(gm.cx, gm.cy, gm.r, 0, Math.PI);
        drawRopeLine(gm.cx + gm.r, gm.cy, gm.redirectX - gm.redirectR, gm.redirectY);
        drawRopeArc(gm.redirectX, gm.redirectY, gm.redirectR, Math.PI, Math.PI * 2);
        drawRopeLine(gm.redirectX + gm.redirectR, gm.redirectY, gm.handleX, gm.handleY + 0.025);
        drawPulleyWheel(gm.cx, gm.cy, gm.r);
        drawPulleyWheel(gm.redirectX, gm.redirectY, 0.035);
        var wb2 = drawWeightAt(gm.cx, gm.cy - 0.16, S.pulley.mass, 0.070);
        arrow(sx(gm.cx), sy(gm.cy - 0.16) + wb2 / 2 + 3, sx(gm.cx), sy(gm.cy - 0.16) + wb2 / 2 + 25, P.red);
        tag('P = ' + fmt(S.pulley.mass * G, 1) + ' Н', sx(gm.cx) + 7, sy(gm.cy - 0.16) + wb2 / 2 + 18, P.red);
        drawHandle(gm.handleX, gm.handleY, 'F = ' + fmt(S.pulley.F, 1) + ' Н');
        tag('s = ' + fmt(S.pulley.s, 2) + ' м', sx(gm.handleX) - 8, sy(gm.handleY) - 21, P.mute, 'right');
        tag('h = ' + fmt(S.pulley.s / 2, 2) + ' м', sx(-0.32), sy(0.18), P.mute);
      }
    }

    function inclineGeom() {
      var I = S.incline, t = I.travel;
      return {
        ax: -0.45, ay: 0, bx: 0.35, by: 0, cx: 0.35, cy: I.h,
        x: -0.45 + 0.80 * t, y: t * I.h + 0.045,
        angle: Math.atan2(I.h, I.l)
      };
    }

    function drawIncline() {
      var I = S.incline, q = inclineGeom();
      ctx.fillStyle = P.wood;
      ctx.strokeStyle = P.woodEdge;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx(q.ax), sy(q.ay));
      ctx.lineTo(sx(q.cx), sy(q.cy));
      ctx.lineTo(sx(q.bx), sy(q.by));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = P.tableEdge;
      ctx.lineWidth = Math.max(4, px(0.015));
      ctx.beginPath();
      ctx.moveTo(sx(q.ax), sy(q.ay));
      ctx.lineTo(sx(q.cx), sy(q.cy));
      ctx.stroke();

      var bw = Math.max(34, px(0.10)), bh = Math.max(22, px(0.06));
      ctx.save();
      ctx.translate(sx(q.x), sy(q.y));
      ctx.rotate(-q.angle);
      ctx.fillStyle = P.block;
      ctx.strokeStyle = P.weightEdge;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      var fx1 = sx(q.x), fy1 = sy(q.y);
      var fx2 = sx(q.x + Math.cos(q.angle) * 0.14), fy2 = sy(q.y + Math.sin(q.angle) * 0.14);
      arrow(fx1, fy1, fx2, fy2, P.green);
      tag('F = ' + fmt(I.F, 1) + ' Н', fx2 + 6, fy2 - 12, P.green);
      arrow(fx1, fy1 + bh / 2, fx1, fy1 + bh / 2 + 27, P.red);
      tag('P = ' + fmt(I.P, 1) + ' Н', fx1 + 8, fy1 + bh / 2 + 20, P.red);

      ctx.strokeStyle = P.mute;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(sx(q.cx), sy(0));
      ctx.lineTo(sx(q.cx), sy(q.cy));
      ctx.stroke();
      ctx.setLineDash([]);
      tag('h = ' + fmt(I.h, 2) + ' м', sx(q.cx) + 7, sy(q.cy / 2), P.mute);
      tag('l = ' + fmt(I.l, 2) + ' м', sx(0.0), sy(0) + 22, P.mute);
      tag('η = ' + fmt(I.eta, 1) + ' %', sx(-0.30), sy(0.77), P.blue);
      for (var i = 0; i <= 8; i++) {
        var t = i / 8, x = q.ax + (q.cx - q.ax) * t, y = q.cy * t;
        ctx.strokeStyle = P.mute;
        ctx.beginPath();
        ctx.moveTo(sx(x), sy(y));
        ctx.lineTo(sx(x) + 5, sy(y) - 3);
        ctx.stroke();
      }
    }

    S.draw = function () {
      drawBackground();
      if (mode === 'lever') drawLever();
      else if (mode === 'incline') drawIncline();
      else drawPulley();
    };

    var drag = null;
    function localPoint(e) {
      var r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    function hitTest(e) {
      var p = localPoint(e);
      if (mode === 'lever') {
        for (var i = 0; i < 2; i++) {
          var side = i === 0 ? 'left' : 'right';
          var w = leverWeight(side);
          if (Math.abs(p.x - w.cx) <= w.box / 2 + 10 && Math.abs(p.y - w.cy) <= w.box / 2 + 10) return { kind: 'lever', side: side };
        }
      } else if (mode === 'fixed' || mode === 'movable') {
        var g = mode === 'fixed' ? fixedPulleyGeom() : movablePulleyGeom();
        if (Math.hypot(p.x - sx(g.handleX), p.y - sy(g.handleY)) <= Math.max(16, px(0.05))) return { kind: 'pulley' };
      } else {
        var q = inclineGeom();
        if (Math.hypot(p.x - sx(q.x), p.y - sy(q.y)) <= Math.max(30, px(0.13))) return { kind: 'incline' };
      }
      return null;
    }

    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', function (e) {
      var hit = hitTest(e);
      if (!hit) return;
      var p = localPoint(e);
      drag = { id: e.pointerId, hit: hit, x: p.x, y: p.y };
      if (hit.kind === 'lever') drag.start = hit.side === 'left' ? S.lever.l1 : S.lever.l2;
      else if (hit.kind === 'pulley') drag.start = S.pulley.travel;
      else drag.start = S.incline.travel;
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      canvas.style.cursor = 'grabbing';
      e.preventDefault();
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!drag) {
        canvas.style.cursor = hitTest(e) ? 'grab' : 'default';
        return;
      }
      if (e.pointerId !== drag.id) return;
      var p = localPoint(e), dx = (p.x - drag.x) / scale, dy = (p.y - drag.y) / scale;
      if (drag.hit.kind === 'lever') {
        var v = drag.hit.side === 'left' ? drag.start - dx : drag.start + dx;
        S.lever[drag.hit.side === 'left' ? 'l1' : 'l2'] = clamp(v, 0.08, 0.42);
      } else if (drag.hit.kind === 'pulley') {
        S.setPulleyTravel(drag.start + dy);
      } else {
        S.setInclineTravel(drag.start + dx / 0.80);
      }
      sync();
      e.preventDefault();
    });
    function endDrag(e) {
      if (!drag || e.pointerId !== drag.id) return;
      drag = null;
      canvas.style.cursor = hitTest(e) ? 'grab' : 'default';
      if (canvas.hasPointerCapture && canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    }
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    var panelLever = '<h3>Левый груз</h3><div id=ui-left style=display:flex;gap:6px;flex-wrap:wrap></div>' +
      '<h3>Правый груз</h3><div id=ui-right style=display:flex;gap:6px;flex-wrap:wrap></div>' +
      '<h3>Показания</h3>' +
      '<div class=sim-readout><span>Плечо l₁</span><b id=ro-l1></b></div>' +
      '<div class=sim-readout><span>Сила F₁</span><b id=ro-f1></b></div>' +
      '<div class=sim-readout><span>Момент M₁</span><b id=ro-m1></b></div>' +
      '<div class=sim-readout><span>Плечо l₂</span><b id=ro-l2></b></div>' +
      '<div class=sim-readout><span>Сила F₂</span><b id=ro-f2></b></div>' +
      '<div class=sim-readout><span>Момент M₂</span><b id=ro-m2></b></div>' +
      '<div class=sim-readout><span>Состояние</span><b id=ro-balance></b></div>' +
      '<div style=display:flex;gap:8px;margin-top:10px><button type=button class=sim-btn id=ui-reset>Сброс</button></div>' +
      '<p class=exam-note>Перетаскивайте гири вдоль рычага. Плечо измеряется от оси до линии действия силы.</p>';

    var panelPulley = '<h3>Груз</h3><div id=ui-pmass style=display:flex;gap:6px;flex-wrap:wrap></div>' +
      '<h3>Перемещение</h3><div id=ui-travel style=display:flex;gap:6px;flex-wrap:wrap></div>' +
      '<h3>Показания</h3>' +
      '<div class=sim-readout><span>Масса груза</span><b id=ro-mass></b></div>' +
      '<div class=sim-readout><span>Вес P</span><b id=ro-p></b></div>' +
      '<div class=sim-readout><span>Динамометр F</span><b id=ro-f></b></div>' +
      '<div class=sim-readout><span id=ro-travel-label>Перемещение</span><b id=ro-travel></b></div>' +
      '<div class=sim-readout><span>Высота h</span><b id=ro-h></b></div>' +
      '<div class=sim-readout><span>Работа A</span><b id=ro-a></b></div>' +
      '<div style=display:flex;gap:8px;margin-top:10px><button type=button class=sim-btn id=ui-reset>Сброс</button></div>' +
      '<p class=exam-note>Тяните кольцо динамометра вниз или выбирайте перемещение кнопками.</p>';

    var panelIncline = '<h3>Положение бруска</h3><div id=ui-incline-actions style=display:flex;gap:8px;flex-wrap:wrap>';
    panelIncline += '</div><h3>Показания</h3>';
    panelIncline += '<div class=sim-readout><span>Вес бруска P</span><b id=ro-p></b></div>';
    panelIncline += '<div class=sim-readout><span>Сила тяги F</span><b id=ro-f></b></div>';
    panelIncline += '<div class=sim-readout><span>Длина l</span><b id=ro-l></b></div>';
    panelIncline += '<div class=sim-readout><span>Высота h</span><b id=ro-h></b></div>';
    panelIncline += '<div class=sim-readout><span>Брусок поднят</span><b id=ro-block></b></div>';
    panelIncline += '<div class=sim-readout><span>Полезная работа</span><b id=ro-ap></b></div>';
    panelIncline += '<div class=sim-readout><span>Затраченная работа</span><b id=ro-az></b></div>';
    panelIncline += '<div class=sim-readout><span>КПД η</span><b id=ro-eta></b></div>';
    panelIncline += '<p class=exam-note>Протяните брусок вверх по плоскости мышью или пальцем.</p>';

    panel.innerHTML = mode === 'lever' ? panelLever : (mode === 'incline' ? panelIncline : panelPulley);

    function q(id) { return panel.querySelector('#' + id); }
    function button(host, label, active, onClick) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'sim-btn' + (active ? ' primary' : '');
      b.style.padding = '5px 9px';
      b.style.fontSize = '12px';
      b.textContent = label;
      b.addEventListener('click', onClick);
      host.appendChild(b);
      return b;
    }

    var massValues = [0.1, 0.2, 0.3, 0.4];
    if (mode === 'lever') {
      var leftBox = q('ui-left'), rightBox = q('ui-right'), leftBtns = {}, rightBtns = {};
      [0.1, 0.2, 0.3].forEach(function (m) {
        leftBtns[m] = button(leftBox, fmt(m * 1000, 0) + ' г', Math.abs(m - S.lever.mL) < 1e-9, function () {
          S.setLeverMass('left', m);
          Object.keys(leftBtns).forEach(function (k) { leftBtns[k].classList.toggle('primary', Math.abs(parseFloat(k) - m) < 1e-9); });
        });
        rightBtns[m] = button(rightBox, fmt(m * 1000, 0) + ' г', Math.abs(m - S.lever.mR) < 1e-9, function () {
          S.setLeverMass('right', m);
          Object.keys(rightBtns).forEach(function (k) { rightBtns[k].classList.toggle('primary', Math.abs(parseFloat(k) - m) < 1e-9); });
        });
      });
      q('ui-reset').addEventListener('click', function () {
        S.reset();
        Object.keys(leftBtns).forEach(function (k) { leftBtns[k].classList.toggle('primary', Math.abs(parseFloat(k) - 0.2) < 1e-9); });
        Object.keys(rightBtns).forEach(function (k) { rightBtns[k].classList.toggle('primary', Math.abs(parseFloat(k) - 0.2) < 1e-9); });
      });
    }

    if (mode === 'fixed' || mode === 'movable') {
      var massBox = q('ui-pmass'), travelBox = q('ui-travel'), massBtns = {}, travelBtns = {};
      massValues.forEach(function (m) {
        massBtns[m] = button(massBox, fmt(m * 1000, 0) + ' г', Math.abs(m - S.pulley.mass) < 1e-9, function () {
          S.setPulleyMass(m);
          Object.keys(massBtns).forEach(function (k) { massBtns[k].classList.toggle('primary', Math.abs(parseFloat(k) - m) < 1e-9); });
        });
      });
      var travels = mode === 'fixed' ? [0.10, 0.20, 0.30] : [0.20, 0.40, 0.50];
      travels.forEach(function (v) {
        travelBtns[v] = button(travelBox, fmt(v, 2) + ' м', false, function () {
          S.setPulleyTravel(v);
          Object.keys(travelBtns).forEach(function (k) { travelBtns[k].classList.toggle('primary', Math.abs(parseFloat(k) - v) < 1e-9); });
        });
      });
      q('ui-reset').addEventListener('click', function () {
        S.reset();
        Object.keys(travelBtns).forEach(function (k) { travelBtns[k].classList.remove('primary'); });
      });
      if (mode === 'movable') q('ro-travel-label').textContent = 'Перемещение нити s';
    }

    if (mode === 'incline') {
      var actionBox = q('ui-incline-actions');
      var bottomBtn = button(actionBox, 'К основанию', false, function () { S.setInclineTravel(0); });
      var topBtn = button(actionBox, 'Наверх', true, function () { S.setInclineTravel(1); });
      var resetBtn = button(actionBox, 'Сброс', false, function () { S.reset(); });
      bottomBtn.id = 'ui-bottom';
      topBtn.id = 'ui-top';
      resetBtn.id = 'ui-reset';
    }

    var el = {};
    panel.querySelectorAll('[id^=ro-]').forEach(function (node) { el[node.id] = node; });

    S.updatePanel = function () {
      sync();
      if (mode === 'lever') {
        var L = S.lever;
        if (el['ro-l1']) el['ro-l1'].textContent = fmt(L.l1, 2) + ' м';
        if (el['ro-f1']) el['ro-f1'].textContent = fmt(L.F1, 1) + ' Н';
        if (el['ro-m1']) el['ro-m1'].textContent = fmt(L.M1, 2) + ' Н·м';
        if (el['ro-l2']) el['ro-l2'].textContent = fmt(L.l2, 2) + ' м';
        if (el['ro-f2']) el['ro-f2'].textContent = fmt(L.F2, 1) + ' Н';
        if (el['ro-m2']) el['ro-m2'].textContent = fmt(L.M2, 2) + ' Н·м';
        if (el['ro-balance']) {
          el['ro-balance'].textContent = L.balanced ? 'равновесие' : 'неравновесие';
          el['ro-balance'].style.color = L.balanced ? 'var(--accent-ink)' : 'var(--muted)';
        }
      }
      else if (mode === 'fixed' || mode === 'movable') {
        var D = S.data;
        if (el['ro-mass']) el['ro-mass'].textContent = fmt(S.pulley.mass * 1000, 0) + ' г';
        if (el['ro-p']) el['ro-p'].textContent = fmt(D.P, 1) + ' Н';
        if (el['ro-f']) el['ro-f'].textContent = fmt(D.F, 1) + ' Н';
        if (el['ro-travel']) el['ro-travel'].textContent = fmt(mode === 'fixed' ? D.h : D.s, 2) + ' м';
        if (el['ro-h']) el['ro-h'].textContent = fmt(D.h, 2) + ' м';
        if (el['ro-a']) el['ro-a'].textContent = fmt(D.A, 2) + ' Дж';
      } else {
        var I = S.data;
        if (el['ro-p']) el['ro-p'].textContent = fmt(I.P, 1) + ' Н';
        if (el['ro-f']) el['ro-f'].textContent = fmt(I.F, 1) + ' Н';
        if (el['ro-l']) el['ro-l'].textContent = fmt(I.l, 2) + ' м';
        if (el['ro-h']) el['ro-h'].textContent = fmt(I.h, 2) + ' м';
        if (el['ro-block']) el['ro-block'].textContent = fmt(S.incline.travel * I.h, 2) + ' м';
        if (el['ro-ap']) el['ro-ap'].textContent = fmt(I.Ap, 2) + ' Дж';
        if (el['ro-az']) el['ro-az'].textContent = fmt(I.Az, 2) + ' Дж';
        if (el['ro-eta']) el['ro-eta'].textContent = fmt(I.eta, 1) + ' %';
      }
    };

    S.updatePanel();
    var last = performance.now();
    function frame(now) {
      requestAnimationFrame(frame);
      var dt = Math.min((now - last) / 1000, 0.2);
      last = now;
      if (document.hidden) return;
      if (mode === 'lever' && !drag) S.lever.angle += (S.lever.target - S.lever.angle) * Math.min(1, dt * 9);
      S.updatePanel();
      S.draw();
    }
    requestAnimationFrame(frame);
    return S;
  }

  window.SimKit6 = { mount: mount };
})();
