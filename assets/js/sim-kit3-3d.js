/* Конструктор электрических цепей комплекта №3.
   Перетаскивание элементов, ручное соединение клемм и расчёт цепи на Canvas 2D. */

(function () {
  'use strict';

  var SOURCE_V = 6;
  var AMM_DIV = 0.1;
  var VOLT_DIV = 0.2;
  var R1_VALUE = 10;
  var R2_VALUE = 5;

  var PAL_LIGHT = {
    bgTop: '#f5f6f8', bgBot: '#dfe3e9', grid: 'rgba(105,116,136,.18)',
    board: 'rgba(255,255,255,.42)', boardEdge: 'rgba(75,88,108,.20)',
    wire: '#39485c', wireGlow: 'rgba(255,255,255,.78)', copper: '#b8752f',
    comp: '#fffdf8', compEdge: 'rgba(42,55,75,.35)', ink: '#17202c', mute: '#5b6675',
    source: '#dcebff', resistor: '#e7f2df', meter: '#fff4d5', switch: '#f3e7ff', rheo: '#ffe6df',
    accent: '#2f6bd8', red: '#d8453b', green: '#1f8a63', selected: '#2f6bd8', warn: '#c85616'
  };
  var PAL_DARK = {
    bgTop: '#1d2430', bgBot: '#141922', grid: 'rgba(150,165,190,.13)',
    board: 'rgba(35,44,57,.55)', boardEdge: 'rgba(200,215,240,.16)',
    wire: '#c6d1e2', wireGlow: 'rgba(20,28,40,.75)', copper: '#e0a050',
    comp: '#242d39', compEdge: 'rgba(205,220,245,.25)', ink: '#e8e6df', mute: '#aab4c3',
    source: '#243a55', resistor: '#2b3d2c', meter: '#4a3d22', switch: '#382a48', rheo: '#4a302a',
    accent: '#6a9bff', red: '#ff6b5e', green: '#63d6a8', selected: '#6a9bff', warn: '#ffb066'
  };
  var P = PAL_LIGHT;
  function setPal() {
    P = window.isSchematic && window.isSchematic() ? window.schematicPalette(PAL_LIGHT) :
      (document.documentElement.getAttribute('data-theme') === 'dark' ? PAL_DARK : PAL_LIGHT);
  }
  setPal();
  document.addEventListener('themechange', setPal);
  document.addEventListener('viewmodechange', setPal);

  var PALETTE = ['source', 'switch', 'ammeter', 'voltmeter', 'resistor1', 'resistor2', 'rheostat'];
  var TYPES = {
    source:    { short: 'Ист.', label: 'Источник 6 В', color: 'source' },
    switch:    { short: 'Ключ', label: 'Ключ', color: 'switch' },
    ammeter:   { short: 'A', label: 'Амперметр', color: 'meter' },
    voltmeter: { short: 'V', label: 'Вольтметр', color: 'meter' },
    resistor1: { short: 'R₁', label: 'Резистор R₁ = 10 Ом', color: 'resistor' },
    resistor2: { short: 'R₂', label: 'Резистор R₂ = 5 Ом', color: 'resistor' },
    rheostat:  { short: 'Реост.', label: 'Реостат', color: 'rheo' }
  };

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function fmt(v, d) { return Number(v).toFixed(d).replace('.', ','); }
  function roundTo(v, step) { return Math.round(v / step) * step; }
  function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

  function UnionFind() { this.p = {}; }
  UnionFind.prototype.add = function (x) { if (!(x in this.p)) this.p[x] = x; };
  UnionFind.prototype.find = function (x) {
    if (!(x in this.p)) this.p[x] = x;
    if (this.p[x] !== x) this.p[x] = this.find(this.p[x]);
    return this.p[x];
  };
  UnionFind.prototype.union = function (a, b) {
    var ra = this.find(a), rb = this.find(b);
    if (ra !== rb) this.p[rb] = ra;
  };

  function solveLinear(A, b) {
    var n = b.length, i, j, k;
    for (i = 0; i < n; i++) {
      var pivot = i;
      for (j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[pivot][i])) pivot = j;
      if (Math.abs(A[pivot][i]) < 1e-10) return null;
      if (pivot !== i) {
        var row = A[i]; A[i] = A[pivot]; A[pivot] = row;
        var tv = b[i]; b[i] = b[pivot]; b[pivot] = tv;
      }
      for (j = i + 1; j < n; j++) {
        var f = A[j][i] / A[i][i];
        if (!f) continue;
        for (k = i; k < n; k++) A[j][k] -= f * A[i][k];
        b[j] -= f * b[i];
      }
    }
    var x = new Array(n);
    for (i = n - 1; i >= 0; i--) {
      var s = b[i];
      for (j = i + 1; j < n; j++) s -= A[i][j] * x[j];
      x[i] = s / A[i][i];
    }
    return x;
  }

  function mount(stage, lab) {
    stage.hidden = false;
    stage.innerHTML = '<div class="sim-view" id="sim-view"><canvas id="sim-canvas"></canvas></div><aside class="sim-panel" id="sim-panel"></aside>';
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

    var S = {
      lab: lab,
      components: [],
      wires: [],
      nextId: 1,
      selectedComp: null,
      selectedWire: null,
      rheostat: 10,
      elapsed: 0,
      lastBasic: null,
      flags: { basic: false, series: false, parallel: false, rheo2: false, rheo10: false },
      M: null
    };
    var W = 800, H = 460, DPR = 1;
    var board = { x0: 0.035, y0: 0.225, x1: 0.965, y1: 0.955 };
    function resize() {
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      W = view.clientWidth || 800;
      H = view.clientHeight || 460;
      canvas.width = Math.round(W * DPR);
      canvas.height = Math.round(H * DPR);
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }
    resize();
    if (window.ResizeObserver) new ResizeObserver(resize).observe(view);
    else window.addEventListener('resize', resize);

    function compSize() {
      return { w: clamp(W * 0.17, 58, 128), h: clamp(H * 0.115, 32, 56) };
    }
    function rectOf(c) {
      var s = compSize();
      var cx = c.nx * W, cy = c.ny * H;
      return { x: cx - s.w / 2, y: cy - s.h / 2, w: s.w, h: s.h, cx: cx, cy: cy };
    }
    function terminalOf(c, port) {
      var r = rectOf(c);
      return { x: port === 0 ? r.x : r.x + r.w, y: r.cy };
    }
    function terminalKey(ref) { return ref.id + ':' + ref.port; }
    function compById(id) { return S.components.filter(function (c) { return c.id === id; })[0]; }
    function typeExists(type) { return S.components.filter(function (c) { return c.type === type; })[0]; }
    function addComponent(type, nx, ny) {
      var existing = typeExists(type);
      if (existing) { S.selectedComp = existing.id; S.selectedWire = null; return existing; }
      var c = { id: S.nextId++, type: type, nx: clamp(nx, board.x0 + 0.04, board.x1 - 0.04), ny: clamp(ny, board.y0 + 0.04, board.y1 - 0.04), closed: type === 'switch' ? false : true };
      S.components.push(c);
      S.selectedComp = c.id;
      S.selectedWire = null;
      return c;
    }
    function removeComponent(id) {
      S.components = S.components.filter(function (c) { return c.id !== id; });
      S.wires = S.wires.filter(function (w) { return w.a.id !== id && w.b.id !== id; });
      if (S.selectedComp === id) S.selectedComp = null;
      S.selectedWire = null;
    }
    function clearBoard() {
      S.components = []; S.wires = []; S.selectedComp = null; S.selectedWire = null;
    }
    S.addComponent = addComponent;
    S.removeComponent = removeComponent;
    S.clearBoard = clearBoard;

    function effectiveResistance(c) {
      if (!c) return Infinity;
      if (c.type === 'source') return 0;
      if (c.type === 'switch') return c.closed ? 0.002 : 1e12;
      if (c.type === 'ammeter') return 0.01;
      if (c.type === 'voltmeter') return 1e7;
      if (c.type === 'resistor1') return R1_VALUE;
      if (c.type === 'resistor2') return R2_VALUE;
      if (c.type === 'rheostat') return clamp(S.rheostat, 0.5, 20);
      return Infinity;
    }

    function zeroMeasurements() {
      return {
        closed: false, short: false, status: 'Соберите цепь', hasSource: false, hasSwitch: false,
        ammeterI: 0, voltmeterU: 0, r1I: 0, r1U: 0, r2I: 0, r2U: 0,
        validBasic: false, validSeries: false, validParallel: false,
        ammeterRaw: 0, voltmeterRaw: 0, r1IRaw: 0, r1URaw: 0, r2IRaw: 0, r2URaw: 0,
        sourceI: 0, elapsed: S.elapsed, flags: S.flags, lastBasic: S.lastBasic
      };
    }

    function evaluateCircuit() {
      var M = zeroMeasurements();
      var src = S.components.filter(function (c) { return c.type === 'source'; })[0];
      M.hasSource = !!src;
      M.hasSwitch = !!S.components.filter(function (c) { return c.type === 'switch'; })[0];
      if (!src) return M;

      var uf = new UnionFind();
      S.components.forEach(function (c) { uf.add(c.id + ':0'); uf.add(c.id + ':1'); });
      S.wires.forEach(function (w) { uf.union(terminalKey(w.a), terminalKey(w.b)); });
      S.components.forEach(function (c) {
        c._r0 = uf.find(c.id + ':0');
        c._r1 = uf.find(c.id + ':1');
      });

      var sa = src._r0, sb = src._r1;
      if (sa === sb) {
        M.closed = true;
        M.short = true;
        M.status = 'Короткое замыкание';
        return M;
      }

      var adj = {};
      function addEdge(a, b) {
        (adj[a] || (adj[a] = [])).push(b);
        (adj[b] || (adj[b] = [])).push(a);
      }
      S.components.forEach(function (c) {
        if (c.type === 'source') return;
        if (effectiveResistance(c) < 1e5) addEdge(c._r0, c._r1);
      });
      function reach(start) {
        var seen = {}, stack = [start], out = {};
        seen[start] = true;
        while (stack.length) {
          var x = stack.pop();
          out[x] = true;
          (adj[x] || []).forEach(function (y) {
            if (!seen[y]) { seen[y] = true; stack.push(y); }
          });
        }
        return out;
      }
      var ra = reach(sa), rb = reach(sb);
      M.closed = !!ra[sb] || !!rb[sa];
      if (!M.closed) {
        M.status = 'Цепь разомкнута';
        return M;
      }

      var roots = {};
      roots[sa] = roots[sb] = true;
      Object.keys(ra).forEach(function (r) { roots[r] = true; });
      Object.keys(rb).forEach(function (r) { roots[r] = true; });
      var gnd = sb, nodeIndex = {}, count = 0;
      Object.keys(roots).forEach(function (r) { if (r !== gnd) nodeIndex[r] = count++; });
      var nvar = count + 1, sourceCurrentIndex = nvar - 1;
      var A = [], b = [];
      for (var i = 0; i < nvar; i++) {
        A.push(new Array(nvar).fill(0));
        b.push(0);
      }
      function idx(root) { return root === gnd ? -1 : (root in nodeIndex ? nodeIndex[root] : null); }
      function stampG(g, r1, r2) {
        var a = idx(r1), c = idx(r2);
        if (a === null || c === null) return;
        if (a >= 0) A[a][a] += g;
        if (c >= 0) A[c][c] += g;
        if (a >= 0 && c >= 0) { A[a][c] -= g; A[c][a] -= g; }
      }
      S.components.forEach(function (c) {
        if (c.type === 'source') return;
        var r = effectiveResistance(c);
        if (!isFinite(r) || r <= 0) return;
        stampG(1 / r, c._r0, c._r1);
      });
      var p = idx(sa), n = idx(sb), k = sourceCurrentIndex;
      if (p >= 0) A[p][k] += 1;
      if (n >= 0) A[n][k] -= 1;
      if (p >= 0) A[k][p] += 1;
      if (n >= 0) A[k][n] -= 1;
      b[k] = SOURCE_V;
      var sol = solveLinear(A, b);
      if (!sol) { M.status = 'Ошибка схемы'; return M; }
      function volt(root) {
        if (root === gnd) return 0;
        var ix = nodeIndex[root];
        return ix === undefined ? 0 : sol[ix];
      }
      function currentOf(c) {
        var r = effectiveResistance(c);
        return isFinite(r) && r > 0 ? (volt(c._r0) - volt(c._r1)) / r : 0;
      }

      function first(type) { return S.components.filter(function (c) { return c.type === type; })[0]; }
      var am = first('ammeter'), vm = first('voltmeter'), r1 = first('resistor1'), r2 = first('resistor2');
      M.sourceI = Math.abs(sol[k]);
      if (am) { M.ammeterRaw = Math.abs(currentOf(am)); M.ammeterI = roundTo(M.ammeterRaw, AMM_DIV); }
      if (vm) { M.voltmeterRaw = Math.abs(volt(vm._r0) - volt(vm._r1)); M.voltmeterU = roundTo(M.voltmeterRaw, VOLT_DIV); }
      if (r1) { M.r1IRaw = Math.abs(currentOf(r1)); M.r1URaw = Math.abs(volt(r1._r0) - volt(r1._r1)); M.r1I = roundTo(M.r1IRaw, AMM_DIV); M.r1U = roundTo(M.r1URaw, VOLT_DIV); }
      if (r2) { M.r2IRaw = Math.abs(currentOf(r2)); M.r2URaw = Math.abs(volt(r2._r0) - volt(r2._r1)); M.r2I = roundTo(M.r2IRaw, AMM_DIV); M.r2U = roundTo(M.r2URaw, VOLT_DIV); }

      M.short = M.sourceI > 5;
      if (M.short) {
        M.status = 'Короткое замыкание';
        return M;
      }
      var vmCurrent = vm ? Math.abs(currentOf(vm)) : Infinity;
      M.validBasic = !!(M.hasSwitch && am && vm && r1 &&
        M.r1IRaw > 0.02 &&
        Math.abs(M.ammeterRaw - M.sourceI) < 0.03 &&
        Math.abs(M.voltmeterRaw - M.r1URaw) < 0.10 &&
        vmCurrent < 0.002);
      M.validSeries = !!(M.hasSwitch && am && vm && r1 && r2 &&
        Math.abs(M.r1IRaw - M.r2IRaw) < 0.02 && M.r1IRaw > 0.02 &&
        Math.abs(M.ammeterRaw - M.r1IRaw) < 0.02 &&
        Math.abs(M.voltmeterRaw - (M.r1URaw + M.r2URaw)) < 0.12);
      M.validParallel = !!(M.hasSwitch && am && vm && r1 && r2 &&
        Math.abs(M.r1URaw - M.r2URaw) < 0.05 && M.r1URaw > 0.10 &&
        Math.abs(M.ammeterRaw - (M.r1IRaw + M.r2IRaw)) < 0.05 &&
        Math.abs(M.voltmeterRaw - M.r1URaw) < 0.10);
      if (M.validSeries) S.flags.series = true;
      if (M.validParallel) S.flags.parallel = true;
      if (M.validBasic) {
        S.flags.basic = true;
        S.lastBasic = {
          ammeterI: M.ammeterI, voltmeterU: M.voltmeterU,
          r1I: M.r1I, r1U: M.r1U, r2I: M.r2I, r2U: M.r2U
        };
        if (Math.abs(S.rheostat - 2) < 0.05) S.flags.rheo2 = true;
        if (Math.abs(S.rheostat - 10) < 0.05) S.flags.rheo10 = true;
      }
      if (lab.id === 'k3-5') M.status = M.validSeries ? 'Последовательная цепь собрана' : 'Проверьте цепь и приборы';
      else if (lab.id === 'k3-6') M.status = M.validParallel ? 'Параллельная цепь собрана' : 'Проверьте цепь и приборы';
      else if (lab.id === 'k3-7') M.status = (S.flags.series || S.flags.parallel) ? 'Схема собрана' : 'Проверьте цепь и приборы';
      else M.status = M.validBasic ? 'Цепь собрана' : 'Проверьте цепь и приборы';
      M.flags = S.flags;
      M.lastBasic = S.lastBasic;
      return M;
    }

    S.evaluate = evaluateCircuit;
    S.measure = function () { var M = evaluateCircuit(); M.elapsed = S.elapsed; return M; };

    function paletteRects() {
      var n = PALETTE.length, gap = 4, x0 = 8, y0 = 8;
      var h = clamp(H * 0.13, 34, 54);
      var w = (W - x0 * 2 - gap * (n - 1)) / n;
      return PALETTE.map(function (type, i) {
        return { type: type, x: x0 + i * (w + gap), y: y0, w: w, h: h };
      });
    }

    function drawBackground() {
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, P.bgTop);
      g.addColorStop(1, P.bgBot);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      var bx = board.x0 * W, by = board.y0 * H, bw = (board.x1 - board.x0) * W, bh = (board.y1 - board.y0) * H;
      ctx.strokeStyle = P.grid;
      ctx.lineWidth = 1;
      for (var x = bx; x <= bx + bw; x += 28) {
        ctx.beginPath(); ctx.moveTo(x, by); ctx.lineTo(x, by + bh); ctx.stroke();
      }
      for (var y = by; y <= by + bh; y += 28) {
        ctx.beginPath(); ctx.moveTo(bx, y); ctx.lineTo(bx + bw, y); ctx.stroke();
      }
      ctx.fillStyle = P.board;
      ctx.strokeStyle = P.boardEdge;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = P.mute;
      ctx.font = '600 10px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('Поле сборки', bx + 12, by + 9);
      if (!S.components.length) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '600 13px "Segoe UI", sans-serif';
        ctx.fillStyle = P.mute;
        ctx.fillText('Перетащите элементы из палитры', bx + bw / 2, by + bh * 0.45);
        ctx.font = '12px "Segoe UI", sans-serif';
        ctx.fillText('Затем соедините клеммы проводами', bx + bw / 2, by + bh * 0.45 + 22);
      }
    }

    function drawPalette() {
      paletteRects().forEach(function (item) {
        var t = TYPES[item.type];
        ctx.fillStyle = P.comp;
        ctx.strokeStyle = P.compEdge;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(item.x, item.y, item.w, item.h, 9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = P[t.color];
        ctx.beginPath();
        ctx.roundRect(item.x + 5, item.y + 5, item.w - 10, item.h - 10, 6);
        ctx.fill();
        ctx.fillStyle = P.ink;
        ctx.font = '700 ' + clamp(item.w * 0.20, 9, 13) + 'px ui-monospace, Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(t.short, item.x + item.w / 2, item.y + item.h / 2);
      });
    }

    function wireCurve(w, index) {
      var a = compById(w.a.id), b = compById(w.b.id);
      if (!a || !b) return null;
      var pa = terminalOf(a, w.a.port), pb = terminalOf(b, w.b.port);
      var mx = (pa.x + pb.x) / 2, my = (pa.y + pb.y) / 2;
      var dx = pb.x - pa.x, dy = pb.y - pa.y, len = Math.hypot(dx, dy) || 1;
      var bend = ((index % 5) - 2) * Math.min(13, len * 0.08);
      return { a: pa, b: pb, cx: mx - dy / len * bend, cy: my + dx / len * bend };
    }

    function strokeWire(curve, selected) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(curve.a.x, curve.a.y);
      ctx.quadraticCurveTo(curve.cx, curve.cy, curve.b.x, curve.b.y);
      ctx.strokeStyle = P.wireGlow;
      ctx.lineWidth = selected ? 6 : 5;
      ctx.stroke();
      ctx.strokeStyle = selected ? P.red : P.wire;
      ctx.lineWidth = selected ? 3.2 : 2.3;
      ctx.stroke();
      ctx.restore();
    }

    function drawWires() {
      S.wires.forEach(function (w, i) {
        var curve = wireCurve(w, i);
        if (curve) strokeWire(curve, S.selectedWire === i);
      });
    }

    function drawBattery(x, y, w, h) {
      var cx = x + w / 2, cy = y + h / 2;
      ctx.strokeStyle = P.ink;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy - 13); ctx.lineTo(cx - 12, cy + 13);
      ctx.moveTo(cx - 6, cy - 19); ctx.lineTo(cx - 6, cy + 19);
      ctx.moveTo(cx + 3, cy - 13); ctx.lineTo(cx + 3, cy + 13);
      ctx.moveTo(cx + 9, cy - 19); ctx.lineTo(cx + 9, cy + 19);
      ctx.stroke();
      ctx.font = '700 11px ui-monospace, Consolas, monospace';
      ctx.fillStyle = P.ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+', cx - 19, cy - 9);
      ctx.fillText('−', cx + 16, cy - 9);
    }

    function drawResistorSymbol(x, y, w, h) {
      var cx = x + w / 2, cy = y + h / 2;
      ctx.strokeStyle = P.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 28, cy);
      for (var i = 0; i < 6; i++) ctx.lineTo(cx - 22 + i * 8, cy + (i % 2 ? -10 : 10));
      ctx.lineTo(cx + 28, cy);
      ctx.stroke();
    }

    function drawMeter(c, r) {
      var isA = c.type === 'ammeter';
      var value = isA ? (S.M ? S.M.ammeterI : 0) : (S.M ? S.M.voltmeterU : 0);
      var unit = isA ? 'А' : 'В';
      var cx = r.cx, cy = r.cy - 4;
      ctx.fillStyle = P.meter;
      ctx.strokeStyle = P.compEdge;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.min(r.w, r.h) * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = P.ink;
      ctx.font = '700 13px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isA ? 'A' : 'V', cx, cy - 5);
      ctx.font = '700 10px ui-monospace, Consolas, monospace';
      ctx.fillText(fmt(value, 1) + ' ' + unit, cx, cy + 10);
    }

    function drawComponent(c) {
      var r = rectOf(c);
      var selected = S.selectedComp === c.id;
      ctx.fillStyle = P[TYPES[c.type].color];
      ctx.strokeStyle = selected ? P.selected : P.compEdge;
      ctx.lineWidth = selected ? 2.6 : 1.3;
      ctx.beginPath();
      ctx.roundRect(r.x, r.y, r.w, r.h, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = P.ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (c.type === 'source') {
        drawBattery(r.x, r.y, r.w, r.h);
        ctx.font = '700 10px ui-monospace, Consolas, monospace';
        ctx.fillText('6 В', r.cx, r.y + r.h - 7);
      } else if (c.type === 'switch') {
        var y0 = r.cy + (c.closed ? 0 : -10);
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(r.x + 10, r.cy + 10);
        ctx.lineTo(r.x + r.w * 0.42, c.closed ? r.cy + 10 : y0 - 4);
        ctx.lineTo(r.x + r.w - 10, r.cy + 10);
        ctx.stroke();
        ctx.font = '700 9px ui-monospace, Consolas, monospace';
        ctx.fillText(c.closed ? 'замкнут' : 'разомкнут', r.cx, r.y + 10);
      } else if (c.type === 'ammeter' || c.type === 'voltmeter') {
        drawMeter(c, r);
      } else if (c.type === 'resistor1' || c.type === 'resistor2') {
        drawResistorSymbol(r.x, r.y, r.w, r.h);
        ctx.font = '700 10px ui-monospace, Consolas, monospace';
        ctx.fillText(c.type === 'resistor1' ? 'R₁ 10 Ом' : 'R₂ 5 Ом', r.cx, r.y + r.h - 8);
      } else {
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(r.x + 9, r.cy);
        ctx.lineTo(r.x + r.w - 9, r.cy);
        ctx.moveTo(r.x + 14, r.cy - 9); ctx.lineTo(r.x + r.w - 14, r.cy + 9);
        ctx.stroke();
        ctx.font = '700 9px ui-monospace, Consolas, monospace';
        ctx.fillText(fmt(S.rheostat, 0) + ' Ом', r.cx, r.y + r.h - 8);
      }
      [0, 1].forEach(function (port) {
        var p = terminalOf(c, port);
        ctx.fillStyle = P.copper;
        ctx.strokeStyle = P.ink;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
    }

    function drawComponents() {
      S.components.forEach(drawComponent);
    }

    function localPoint(e) {
      var r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    function hitPalette(p) {
      return paletteRects().filter(function (r) {
        return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
      })[0] || null;
    }
    function hitTerminal(p) {
      var best = null, bd = 15;
      S.components.forEach(function (c) {
        [0, 1].forEach(function (port) {
          var t = terminalOf(c, port), d = dist(p.x, p.y, t.x, t.y);
          if (d < bd) { bd = d; best = { id: c.id, port: port }; }
        });
      });
      return best;
    }
    function hitComponent(p) {
      for (var i = S.components.length - 1; i >= 0; i--) {
        var r = rectOf(S.components[i]);
        if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) return S.components[i];
      }
      return null;
    }
    function hitWireIndex(p) {
      for (var i = S.wires.length - 1; i >= 0; i--) {
        var c = wireCurve(S.wires[i], i);
        if (!c) continue;
        for (var t = 0; t <= 1; t += 0.05) {
          var x = Math.pow(1 - t, 2) * c.a.x + 2 * (1 - t) * t * c.cx + t * t * c.b.x;
          var y = Math.pow(1 - t, 2) * c.a.y + 2 * (1 - t) * t * c.cy + t * t * c.b.y;
          if (dist(p.x, p.y, x, y) < 7) return i;
        }
      }
      return -1;
    }

    var drag = null;
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', function (e) {
      var p = localPoint(e);
      var pal = hitPalette(p);
      if (pal) {
        var existed = !!typeExists(pal.type);
        var c = addComponent(pal.type, p.x / W, p.y / H);
        if (existed) { S.selectedComp = c.id; return; }
        drag = { kind: 'component', id: c.id, startX: p.x, startY: p.y, offX: 0, offY: 0, moved: false, fromPalette: true };
        try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
        e.preventDefault();
        return;
      }
      var term = hitTerminal(p);
      if (term) {
        drag = { kind: 'wire', from: term, x: p.x, y: p.y };
        try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
        e.preventDefault();
        return;
      }
      var comp = hitComponent(p);
      if (comp) {
        S.selectedComp = comp.id;
        S.selectedWire = null;
        var r = rectOf(comp);
        drag = { kind: 'component', id: comp.id, startX: p.x, startY: p.y, offX: p.x - r.cx, offY: p.y - r.cy, moved: false, fromPalette: false };
        try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
        e.preventDefault();
        return;
      }
      var wi = hitWireIndex(p);
      if (wi >= 0) { S.selectedWire = wi; S.selectedComp = null; return; }
      S.selectedComp = null;
      S.selectedWire = null;
    });

    canvas.addEventListener('pointermove', function (e) {
      var p = localPoint(e);
      if (!drag) {
        if (hitPalette(p)) canvas.style.cursor = 'copy';
        else if (hitTerminal(p)) canvas.style.cursor = 'crosshair';
        else if (hitComponent(p)) canvas.style.cursor = 'grab';
        else if (hitWireIndex(p) >= 0) canvas.style.cursor = 'pointer';
        else canvas.style.cursor = 'default';
        return;
      }
      if (drag.kind === 'component') {
        if (dist(p.x, p.y, drag.startX, drag.startY) > 4) drag.moved = true;
        var c = compById(drag.id);
        if (!c) return;
        c.nx = clamp((p.x - drag.offX) / W, board.x0 + 0.02, board.x1 - 0.02);
        c.ny = clamp((p.y - drag.offY) / H, board.y0 + 0.02, board.y1 - 0.02);
        canvas.style.cursor = 'grabbing';
      } else if (drag.kind === 'wire') {
        drag.x = p.x;
        drag.y = p.y;
      }
      e.preventDefault();
    });

    function endPointer(e) {
      var p = localPoint(e);
      if (!drag) return;
      if (drag.kind === 'component') {
        var c = compById(drag.id);
        if (c && drag.fromPalette && !drag.moved) {
          c.nx = (board.x0 + board.x1) / 2;
          c.ny = (board.y0 + board.y1) / 2 + S.components.length * 0.01;
        }
        if (c && drag.fromPalette && !drag.moved && (p.y < board.y0 * H || p.y > board.y1 * H)) removeComponent(c.id);
        if (c && !drag.moved && c.type === 'switch') c.closed = !c.closed;
      } else if (drag.kind === 'wire') {
        var to = hitTerminal(p);
        if (to && (to.id !== drag.from.id || to.port !== drag.from.port)) {
          var exists = S.wires.some(function (w) {
            return (w.a.id === drag.from.id && w.a.port === drag.from.port && w.b.id === to.id && w.b.port === to.port) ||
              (w.b.id === drag.from.id && w.b.port === drag.from.port && w.a.id === to.id && w.a.port === to.port);
          });
          if (!exists) {
            S.wires.push({ a: drag.from, b: to });
            S.selectedWire = S.wires.length - 1;
            S.selectedComp = null;
          }
        }
      }
      drag = null;
      canvas.style.cursor = 'default';
      if (canvas.hasPointerCapture && canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    }
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', function () { drag = null; canvas.style.cursor = 'default'; });

    S.draw = function () {
      drawBackground();
      drawPalette();
      drawWires();
      drawComponents();
      if (drag && drag.kind === 'wire') {
        var from = terminalOf(compById(drag.from.id), drag.from.port);
        strokeWire({ a: from, b: { x: drag.x, y: drag.y }, cx: (drag.x + from.x) / 2, cy: (drag.y + from.y) / 2 }, true);
      }
    };

    var notes = {
      'k3-1': 'Соберите: источник, ключ, амперметр и R₁ последовательно; вольтметр — параллельно R₁.',
      'k3-2': 'Соберите цепь с амперметром последовательно и вольтметром параллельно R₁.',
      'k3-3': 'Соберите цепь, замкните ключ и определите время работы по таймеру.',
      'k3-4': 'Добавьте реостат последовательно. Снимите пары U и I при 2 Ом и 10 Ом.',
      'k3-5': 'Соедините R₁ и R₂ последовательно; амперметр — в общую цепь, вольтметр — на оба резистора.',
      'k3-6': 'Соедините R₁ и R₂ параллельно; амперметр — в общую цепь, вольтметр — на участок.',
      'k3-7': 'Соберите обе схемы: сначала последовательную, затем параллельную, и запишите измерения.'
    };
    panel.innerHTML = `<h3>Сборка цепи</h3><p class="exam-note">${notes[lab.id] || ''}<br>Перетащите элементы из палитры. Провод тяните от одной клеммы к другой.</p>` +
      '<div class="sim-readout"><span>Состояние</span><b id="ro-status">—</b></div>' +
      '<div class="sim-readout"><span>Амперметр I</span><b id="ro-i">—</b></div>' +
      '<div class="sim-readout"><span>Вольтметр U</span><b id="ro-u">—</b></div>' +
      '<div class="sim-readout"><span>R₁: U / I</span><b id="ro-r1">—</b></div>' +
      '<div class="sim-readout"><span>R₂: U / I</span><b id="ro-r2">—</b></div>' +
      '<div class="sim-readout"><span>Выбрано</span><b id="ro-sel">ничего</b></div>' +
      '<label class="sim-readout"><span>Реостат</span><b id="ro-rheo"></b></label>' +
      '<input type="range" id="ui-rheo" min="1" max="20" step="1" value="10" style="width:100%">' +
      '<div class="sim-actions"><button type="button" class="sim-btn" id="ui-del-comp">Удалить элемент</button>' +
      '<button type="button" class="sim-btn" id="ui-del-wire">Удалить провод</button>' +
      '<button type="button" class="sim-btn" id="ui-clear">Очистить</button>';
    if (lab.id === 'k3-3') panel.innerHTML += '<button type="button" class="sim-btn" id="ui-timer">Сброс времени</button>';
    panel.innerHTML += '</div>';

    function q(id) { return panel.querySelector('#' + id); }
    q('ui-rheo').addEventListener('input', function () { S.rheostat = parseFloat(this.value); q('ro-rheo').textContent = fmt(S.rheostat, 0) + ' Ом'; });
    q('ui-del-comp').addEventListener('click', function () { if (S.selectedComp) removeComponent(S.selectedComp); });
    q('ui-del-wire').addEventListener('click', function () {
      if (S.selectedWire != null) {
        S.wires.splice(S.selectedWire, 1);
        S.selectedWire = null;
      }
    });
    q('ui-clear').addEventListener('click', function () { clearBoard(); });
    if (q('ui-timer')) q('ui-timer').addEventListener('click', function () { S.elapsed = 0; });

    S.updatePanel = function () {
      var M = S.M || evaluateCircuit();
      q('ro-status').textContent = M.status;
      q('ro-status').style.color = M.status === 'Короткое замыкание' ? 'var(--accent-ink)' : 'var(--ink)';
      q('ro-i').textContent = typeExists('ammeter') ? fmt(M.ammeterI, 1) + ' А' : '—';
      q('ro-u').textContent = typeExists('voltmeter') ? fmt(M.voltmeterU, 1) + ' В' : '—';
      q('ro-r1').textContent = typeExists('resistor1') ? fmt(M.r1U, 1) + ' В / ' + fmt(M.r1I, 1) + ' А' : '—';
      q('ro-r2').textContent = typeExists('resistor2') ? fmt(M.r2U, 1) + ' В / ' + fmt(M.r2I, 1) + ' А' : '—';
      q('ro-rheo').textContent = fmt(S.rheostat, 0) + ' Ом';
      var sel = 'ничего';
      if (S.selectedComp) { var c = compById(S.selectedComp); if (c) sel = TYPES[c.type].label; }
      else if (S.selectedWire != null) sel = 'провод №' + (S.selectedWire + 1);
      q('ro-sel').textContent = sel;
      panel.dataset.components = String(S.components.length);
      panel.dataset.wires = String(S.wires.length);
      if (q('ui-timer')) {
        if (!q('ro-time')) {
          var d = document.createElement('div');
          d.className = 'sim-readout';
          d.innerHTML = '<span>Время t</span><b id="ro-time"></b>';
          q('ui-timer').parentNode.insertBefore(d, q('ui-timer'));
        }
        q('ro-time').textContent = fmt(S.elapsed, 1) + ' с';
      }
    };

    var last = performance.now();
    function frame(now) {
      requestAnimationFrame(frame);
      var dt = Math.min((now - last) / 1000, 0.2);
      last = now;
      if (document.hidden) return;
      var M = evaluateCircuit();
      if (lab.id === 'k3-3' && M.closed && !M.short && M.r1IRaw > 0.02) S.elapsed += dt;
      M.elapsed = S.elapsed;
      S.M = M;
      S.updatePanel();
      S.draw();
    }
    requestAnimationFrame(frame);
    return S;
  }

  window.SimKit3 = { mount: mount };
})();
