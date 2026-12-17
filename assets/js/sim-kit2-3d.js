/* 3D-модель комплекта №2: сила упругости, трение и пружинный маятник.
   Свой рендер на Canvas 2D без внешних библиотек. */

(function () {
  'use strict';

  var G = 9.8;
  var K_SPRING = 49;
  var ZETA = 0.02;
  var SPRING = { top: 0.69, len0: 0.15, radius: 0.018, coils: 12 };
  var MASSES = [0.1, 0.2, 0.3, 0.4];
  var LOADS = [0, 0.1, 0.2, 0.3];
  var BLOCK_MASS = 0.2;
  var SURFACES = {
    wood:    { name: 'дерево',  mu: 0.30, color: '#b98552' },
    plastic: { name: 'пластик', mu: 0.22, color: '#6f9ba8' },
    fabric:  { name: 'ткань',   mu: 0.45, color: '#a56b7a' }
  };

  function extOf(mass) { return mass * G / K_SPRING; }
  function periodOf(mass) { return 2 * Math.PI * Math.sqrt(mass / K_SPRING); }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function fmt(v, d) { return v.toFixed(d).replace('.', ','); }


  var PAL_LIGHT = {
    bgTop: '#f5f6f8', bgBot: '#dfe3e9', floor: 'rgba(130,140,158,.16)', grid: 'rgba(105,116,136,.22)',
    table: '#c7ad8d', tableEdge: 'rgba(78,62,43,.42)',
    metal: '#aab3bf', metalDark: '#657180', metalEdge: 'rgba(38,48,63,.35)',
    spring: '#9aa7b8', weight: '#7d8999', weightEdge: 'rgba(20,28,40,.45)',
    block: '#d4b387', blockEdge: 'rgba(60,42,24,.4)',
    tagBg: 'rgba(255,255,255,.95)', instBg: 'rgba(255,255,255,.82)', instEdge: 'rgba(40,52,75,.78)',
    pointer: '#d8453b', ink: '#1a2230', mute: '#4d5d73', blue: '#2f6bd8', red: '#d8453b', green: '#1f8a63'
  };
  var P = PAL_LIGHT;
  function setPal() { P = window.isSchematic() ? window.schematicPalette(PAL_LIGHT) : PAL_LIGHT; }
  setPal();
  document.addEventListener('themechange', setPal);
  document.addEventListener('viewmodechange', setPal);

  function mount(stage, lab) {
    stage.hidden = false;
    stage.innerHTML = '<div class=sim-view id=sim-view><canvas id=sim-canvas></canvas></div><aside class=sim-panel id=sim-panel></aside>';
    var view = stage.querySelector('#sim-view');
    var panel = stage.querySelector('#sim-panel');
    var canvas = stage.querySelector('#sim-canvas');
    var ctx = canvas.getContext('2d');
    var friction = lab.id === 'k2-3' || lab.id === 'k2-4' || lab.id === 'k2-5';
    var S = {
      lab: lab,
      mode: friction ? 'friction' : 'spring',
      k: K_SPRING,
      mass: 0.2,
      load: lab.id === 'k2-5' ? 0.1 : 0,
      surface: 'wood',
      narrow: false,
      ext: extOf(0.2),
      period: periodOf(0.2),
      autoPull: false,
      blockX: -0.24,
      blockV: 0,
      blockAcc: 0,
      blockMoving: false,
      blockDragging: false,
      pullForce: 0,
      osc: { moving: false, dragging: false, t: 0, x: 0, v: 0, x0: 0, v0: 0, timer: false, timerDone: false, timerT: 0, measured: 0, zeta: ZETA },
      out: {}
    };

    S.dynamometers = friction
      ? [{name:'Тяга', read: () => S.pullForce}]
      : [{name:'Пружина', read: () => Math.max(0, S.fSpring)}];

    var cam = { theta: 0, phi: 0.06, dist: 1.25, fov: 0.82, target: [0, 0.35, 0] };
    if (friction) {
      cam.theta = -0.14; cam.phi = 0.17; cam.dist = 1.12; cam.target = [0, 0.10, 0];
    }
    var W = 800, H = 500, DPR = 1;

    function resize() {
      W = view.clientWidth || 800;
      H = view.clientHeight || 500;
      if(friction) cam.dist=Math.max(.79, H*.984/(W-48));
      DPR = Scene.resolution(W, H);
      canvas.width = Math.round(W * DPR);
      canvas.height = Math.round(H * DPR);
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }
    resize();
    if (window.ResizeObserver) { new ResizeObserver(resize).observe(view); }
    else { window.addEventListener('resize', resize); }

    function project(p) {
      var t = cam.target;
      var ct = Math.cos(cam.theta), st = Math.sin(cam.theta);
      var cp = Math.cos(cam.phi), sp = Math.sin(cam.phi);
      var x = p[0] - t[0], y = p[1] - t[1], z = p[2] - t[2];
      var x1 = x * ct - z * st;
      var z1 = x * st + z * ct;
      var y2 = y * cp + z1 * sp;
      var z2 = -y * sp + z1 * cp;
      var d = cam.dist + z2;
      var f = (H / 2) / Math.tan(cam.fov / 2);
      return { x: W / 2 + x1 * f / d, y: H / 2 - y2 * f / d, z: d, s: f / d };
    }

    function boxVerts(cx, y0, cz, w, h, d) {
      var x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + h;
      return [
        [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1],
        [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]
      ];
    }

    var labels = Scene.labels(ctx, function () { return P; });
    var tag = labels.tag;

    function arrow(x1, y1, x2, y2, color) {
      var ang = Math.atan2(y2 - y1, x2 - x1);
      ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - 10 * Math.cos(ang - 0.4), y2 - 10 * Math.sin(ang - 0.4));
      ctx.lineTo(x2 - 10 * Math.cos(ang + 0.4), y2 - 10 * Math.sin(ang + 0.4));
      ctx.closePath(); ctx.fill();
    }

    const B=Bench;
    function drawBackground() {
      B.background(ctx,W,H);
      const ref=project([0,0,0]);
      const w=Math.min(W*.88,ref.s*.99);
      B.shadow(ctx,W*.51,ref.y+14,w*.64,23);
      if(!friction) B.block(ctx,W*.5-w*.5,ref.y,w,14,'oak',9);
    }

    function springStateAt(x0, v0, t) {
      var w0 = Math.sqrt(S.k / S.mass);
      var z = S.osc.zeta, wd = w0 * Math.sqrt(1 - z * z), a = z * w0;
      var e = Math.exp(-a * t), c = Math.cos(wd * t), s = Math.sin(wd * t);
      var x = e * (x0 * c + ((v0 + a * x0) / wd) * s);
      var v = e * (v0 * c - ((a * v0 + w0 * w0 * x0) / wd) * s);
      return { x: x, v: v };
    }

    function springTd() {
      var w0 = Math.sqrt(S.k / S.mass), z = S.osc.zeta;
      return 2 * Math.PI / (w0 * Math.sqrt(1 - z * z));
    }

    function sync() {
      S.ext = extOf(S.mass);
      S.period = periodOf(S.mass);
      var total = BLOCK_MASS + S.load;
      S.totalMass = total;
      S.N = total * G;
      S.mu = SURFACES[S.surface].mu;
      S.Ftr = S.mu * S.N;
      S.area = S.narrow ? 24 : 60;
      S.cDamp = 2 * S.osc.zeta * Math.sqrt(S.k * S.mass);
      S.extNow = S.ext + S.osc.x;
      S.fWeight = S.mass * G;
      S.fSpring = S.k * S.extNow;
      S.fNet = -S.k * S.osc.x - S.cDamp * S.osc.v;
      S.acc = S.fNet / S.mass;
      S.out = {
        mass: S.mass, extMm: S.extNow * 1000, staticExtMm: S.ext * 1000, xMm: S.osc.x * 1000,
        force: S.fWeight, springForce: S.fSpring, netForce: S.fNet, accel: S.acc, vel: S.osc.v,
        period: S.period, t10: S.osc.timerDone ? S.osc.measured : 10 * S.period,
        totalMass: total, normal: S.N, mu: S.mu, friction: S.Ftr, area: S.area,
        blockV: S.blockV, blockAcc: S.blockAcc, pullForce: S.pullForce
      };
    }

    function startOscillation() {
      S.osc.x = 0.012; S.osc.v = 0; S.osc.x0 = 0.012; S.osc.v0 = 0; S.osc.t = 0;
      S.osc.moving = true; S.osc.dragging = false;
      S.osc.timer = true; S.osc.timerDone = false; S.osc.timerT = 0; S.osc.measured = 0;
    }

    function resetOscillation() {
      S.osc.moving = false; S.osc.dragging = false; S.osc.t = 0;
      S.osc.x = 0; S.osc.v = 0; S.osc.x0 = 0; S.osc.v0 = 0;
      S.osc.timer = false; S.osc.timerDone = false; S.osc.timerT = 0; S.osc.measured = 0;
    }

    function springStep(dt) {
      if (S.osc.dragging) return;
      if (S.osc.moving) {
        S.osc.t += dt;
        var st = springStateAt(S.osc.x0, S.osc.v0, S.osc.t);
        S.osc.x = st.x; S.osc.v = st.v;
        if (!S.osc.timer && Math.abs(S.osc.x)<.00004 && Math.abs(S.osc.v)<.0006) {
          S.osc.x = 0; S.osc.v = 0; S.osc.moving = false;
        }
      }
      if (S.osc.timer) {
        S.osc.timerT = S.osc.t;
        var target = 10 * springTd();
        if (S.osc.timerT >= target) {
          S.osc.timerT = target; S.osc.timerDone = true; S.osc.timer = false; S.osc.measured = target;
        }
      }
    }

    function pullBlock() {
      S.blockX = -0.24;
      S.blockV = 0.12;
      S.blockAcc = 0;
      S.blockMoving = true;
      S.blockDragging = false;
      S.autoPull = true;
      S.pullForce = S.Ftr;
    }

    function blockDims() {
      return { w: S.narrow ? 0.06 : 0.10, d: S.narrow ? 0.04 : 0.06, h: S.narrow ? 0.10 : 0.04 };
    }

    S.setMass = function (m) {
      S.mass = clamp(m, 0.1, 0.4);
      resetOscillation();
      sync();
    };
    S.setSurface = function (key) { if (SURFACES[key]) { S.surface = key; sync(); } };
    S.setLoad = function (v) { S.load = clamp(v, 0, 0.3); sync(); };
    S.setNarrow = function (v) { S.narrow = !!v; sync(); };
    S.startOscillation = startOscillation;
    S.resetOscillation = resetOscillation;
    S.pullBlock = pullBlock;

    var drag = null;
    function blockScreenBox() {
      var d = blockDims(), pts = boxVerts(S.blockX, 0.04, 0, d.w, d.h, d.d).map(project);
      return {
        x0: Math.min.apply(null, pts.map(function (p) { return p.x; })),
        x1: Math.max.apply(null, pts.map(function (p) { return p.x; })),
        y0: Math.min.apply(null, pts.map(function (p) { return p.y; })),
        y1: Math.max.apply(null, pts.map(function (p) { return p.y; }))
      };
    }
    function pickBlock(e) {
      var r = canvas.getBoundingClientRect();
      var px = e.clientX - r.left, py = e.clientY - r.top;
      if (S.mode !== 'friction') return { hit: false, px: px, py: py };
      var b = blockScreenBox();
      return {
        hit: px >= b.x0 - 8 && px <= b.x1 + 8 && py >= b.y0 - 8 && py <= b.y1 + 8,
        px: px, py: py, s: project([S.blockX, 0.08, 0]).s
      };
    }
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', function (e) {
      if (S.mode !== 'friction') return;
      var hit = pickBlock(e);
      if (!hit.hit) return;
      S.autoPull = false;
      S.blockDragging = true;
      S.blockMoving = false;
      S.blockV = 0;
      S.blockAcc = 0;
      S.pullForce = 0;
      drag = { id: e.pointerId, px: hit.px, x: S.blockX, s: hit.s, lastX: S.blockX, lastTime: performance.now() };
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
      e.preventDefault();
    });
    canvas.addEventListener('pointermove', function (e) {
      if (S.mode !== 'friction') return;
      if (!drag) {
        canvas.style.cursor = pickBlock(e).hit ? 'grab' : 'default';
        return;
      }
      if (e.pointerId !== drag.id) return;
      var r = canvas.getBoundingClientRect();
      var dx = (e.clientX - r.left - drag.px) / (drag.s * Math.cos(cam.theta));
      var nx = clamp(drag.x + dx, -0.30, 0.18);
      var now = performance.now(), dts = (now - drag.lastTime) / 1000;
      if (dts > 0.001) {
        var nv = clamp((nx - drag.lastX) / dts, -0.8, 0.8);
        var prev = S.blockV;
        S.blockV = nv;
        S.blockAcc = clamp((nv - prev) / dts, -30, 30);
        S.blockMoving = Math.abs(nv) > 0.005;
        var fdir = nv >= 0 ? 1 : -1;
        var targetForce = Math.abs(S.totalMass * S.blockAcc + fdir * S.Ftr);
        S.pullForce = S.pullForce * 0.65 + targetForce * 0.35;
        drag.lastX = nx;
        drag.lastTime = now;
      }
      S.blockX = nx;
      e.preventDefault();
    });
    function endDrag(e) {
      if (!drag || e.pointerId !== drag.id) return;
      var now = performance.now();
      var v = (now - drag.lastTime > 80) ? 0 : S.blockV;
      drag = null;
      S.blockDragging = false;
      S.blockV = v;
      S.blockMoving = Math.abs(v) > 0.01;
      S.blockAcc = S.blockMoving ? -(v >= 0 ? 1 : -1) * S.mu * G : 0;
      S.pullForce = 0;
      canvas.style.cursor = pickBlock(e).hit ? 'grab' : 'default';
      if (canvas.hasPointerCapture && canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    }
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('pointerleave', function () { if (!drag) canvas.style.cursor = 'default'; });

    var springDrag = null;
    function springWeightBox() {
      var eq = SPRING.top - SPRING.len0 - S.ext - S.osc.x;
      var pts = boxVerts(0.02, eq - 0.055, 0, 0.060, 0.055, 0.060).map(project);
      return {
        x0: Math.min.apply(null, pts.map(function (p) { return p.x; })),
        x1: Math.max.apply(null, pts.map(function (p) { return p.x; })),
        y0: Math.min.apply(null, pts.map(function (p) { return p.y; })),
        y1: Math.max.apply(null, pts.map(function (p) { return p.y; }))
      };
    }
    function pickSpring(e) {
      var r = canvas.getBoundingClientRect();
      var px = e.clientX - r.left, py = e.clientY - r.top;
      if (S.mode !== 'spring') return { hit: false, px: px, py: py };
      var b = springWeightBox();
      return {
        hit: px >= b.x0 - 8 && px <= b.x1 + 8 && py >= b.y0 - 8 && py <= b.y1 + 8,
        px: px, py: py, s: project([0.02, SPRING.top - SPRING.len0 - S.ext - S.osc.x - 0.027, 0]).s
      };
    }
    canvas.addEventListener('pointerdown', function (e) {
      if (S.mode !== 'spring') return;
      var hit = pickSpring(e);
      if (!hit.hit) return;
      S.osc.dragging = true;
      S.osc.moving = false;
      S.osc.timer = false;
      S.osc.timerDone = false;
      S.osc.timerT = 0;
      S.osc.measured = 0;
      S.osc.v = 0;
      springDrag = { id: e.pointerId, py: hit.py, x: S.osc.x, s: hit.s, lastX: S.osc.x, lastTime: performance.now() };
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
      e.preventDefault();
    });
    canvas.addEventListener('pointermove', function (e) {
      if (S.mode !== 'spring') return;
      if (!springDrag) {
        canvas.style.cursor = pickSpring(e).hit ? 'grab' : 'default';
        return;
      }
      if (e.pointerId !== springDrag.id) return;
      var r = canvas.getBoundingClientRect();
      var dy = (e.clientY - r.top - springDrag.py) / springDrag.s;
      var nx = clamp(springDrag.x + dy, -0.04, 0.08);
      var now = performance.now(), dts = (now - springDrag.lastTime) / 1000;
      if (dts > 0.001) S.osc.v = clamp((nx - springDrag.lastX) / dts, -0.5, 0.5);
      S.osc.x = nx;
      springDrag.lastX = nx;
      springDrag.lastTime = now;
      e.preventDefault();
    });
    function endSpringDrag(e) {
      if (!springDrag || e.pointerId !== springDrag.id) return;
      var now = performance.now();
      var x = S.osc.x, v = (now - springDrag.lastTime > 80) ? 0 : S.osc.v;
      springDrag = null;
      S.osc.dragging = false;
      if (Math.abs(x) > 0.001 || Math.abs(v) > 0.01) {
        S.osc.x0 = x; S.osc.v0 = v; S.osc.t = 0; S.osc.moving = true;
        if ((S.lab.id === 'k2-6' || S.lab.id === 'k2-7') && Math.abs(x) > 0.001) {
          S.osc.timer = true; S.osc.timerDone = false; S.osc.timerT = 0; S.osc.measured = 0;
        }
      } else {
        S.osc.x = 0; S.osc.v = 0; S.osc.moving = false;
      }
      canvas.style.cursor = pickSpring(e).hit ? 'grab' : 'default';
      if (canvas.hasPointerCapture && canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    }
    canvas.addEventListener('pointerup', endSpringDrag);
    canvas.addEventListener('pointercancel', endSpringDrag);

    S.sync = sync;
    sync();

    function drawSpringCoil(topY, bottomY) {
      var pts = [], n = SPRING.coils * 24;
      var schem = window.isSchematic && window.isSchematic();
      for (var i = 0; i <= n; i++) {
        var t = i / n;
        var ang = t * SPRING.coils * Math.PI * 2;
        var x = 0.02 + SPRING.radius * Math.cos(ang);
        var z = SPRING.radius * Math.sin(ang);
        var y = topY + (bottomY - topY) * t;
        pts.push(project([x, y, z]));
      }
      var springWidth = Math.max(2.4, Math.min(4.5, project([0, 0, 0]).s * 0.004));
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (var j = 1; j < pts.length; j++) ctx.lineTo(pts[j].x, pts[j].y);
      ctx.strokeStyle = schem?'#ffffff':'#5262734f';
      ctx.lineWidth = springWidth + (schem ? 3.4 : 2.2);
      ctx.stroke();
      const mid=project([.02,topY,0]),R=mid.s*SPRING.radius;
      ctx.strokeStyle = schem?P.spring:B.gradient(ctx,mid.x-R,0,mid.x+R,0,['#192332','#99a6b0','#495462','#111b29','#707c8b']);
      ctx.lineWidth = springWidth;
      ctx.stroke();
      ctx.restore();
    }

    function drawRuler(extMm) {
      var bw = 48, bh = Math.min(H - 78, 340), bx = W - bw - 34, by = 42;
      ctx.save();
      ctx.fillStyle = P.instBg;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = P.instEdge; ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = P.ink;
      ctx.font = '600 11px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText('мм', bx + 4, by - 12);
      for (var v = 0; v <= 200; v++) {
        var y = by + bh - bh * v / 200;
        var len = v % 20 === 0 ? 18 : (v % 10 === 0 ? 11 : 6);
        ctx.beginPath(); ctx.moveTo(bx + bw, y); ctx.lineTo(bx + bw - len, y); ctx.stroke();
        if (v % 20 === 0) ctx.fillText(String(v), bx + 5, y);
      }
      var py = by + bh - bh * clamp(extMm, 0, 200) / 200;
      ctx.strokeStyle = P.pointer; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(bx - 5, py); ctx.lineTo(bx + bw, py); ctx.stroke();
      ctx.fillStyle = P.ink;
      ctx.fillText('Δl = ' + fmt(extMm, 0) + ' мм', bx + 2, by + bh + 14);
      ctx.restore();
    }

    function drawStopwatch() {
      var bx = 9, by = 10, bw = Math.min(140,W*.385), bh = 62;
      var t = S.osc.timerDone ? S.osc.measured : (S.osc.timer ? S.osc.timerT : 0);
      ctx.save();
      ctx.fillStyle = P.instBg;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = P.instEdge; ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = P.mute;
      ctx.font = '600 11px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText('Секундомер · N = 10', bx + 7, by + 12,bw-14);
      ctx.fillStyle = S.osc.timer ? P.green : P.ink;
      ctx.font = '700 23px ui-monospace, Consolas, monospace';
      ctx.fillText(fmt(t, 2) + ' с', bx + 7, by + 33,bw-14);
      ctx.fillStyle = P.mute;
      ctx.font = '600 11px ui-monospace, Consolas, monospace';
      var cycles = (S.osc.timer || S.osc.timerDone) ? Math.min(10, Math.floor(t / springTd() + 1e-9)) : 0;
      ctx.fillText(cycles + ' / 10 колебаний', bx + 7, by + 52,bw-14);
      ctx.restore();
    }

    function drawSpringScene() {
      const foot=project([-.28,0,0]),arm=project([-.28,.70,0]),tip=project([.02,.70,0]);
      B.block(ctx,foot.x-foot.s*.09,foot.y-9,foot.s*.18,9,'ink');
      B.rod(ctx,foot.x,foot.y-9,arm.x,arm.y-8,10);
      B.rod(ctx,arm.x-8,arm.y,tip.x+9,tip.y,8);
      B.weight(ctx,arm.x,arm.y,16,12,'brass');
      B.rod(ctx,tip.x,tip.y,tip.x,tip.y+7,4);

      var eq = SPRING.top - SPRING.len0 - S.ext;
      var disp = S.osc.x;
      var attach = eq - disp;
      var wh = 0.055, ww = 0.060;
      drawSpringCoil(SPRING.top, attach);
      const center=project([.02,attach-wh/2,0]);
      B.rod(ctx,center.x,center.y-wh*center.s*.65,center.x,center.y,5);
      B.weight(ctx,center.x,center.y,Math.max(ww*center.s,22),wh*center.s,'brass');

      var a = project([-0.13, eq, 0.03]), b = project([0.11, eq, 0.03]);
      ctx.strokeStyle = P.mute; ctx.lineWidth = 1;
      ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.setLineDash([]);

      function forcePx(f) { return Math.max(18, Math.min(170, 12 + Math.abs(f) * 18)); }
      var c = project([0.02, attach - wh / 2, 0]);
      var lW = forcePx(S.fWeight), lS = forcePx(S.fSpring)*Math.sign(S.fSpring);
      arrow(c.x, c.y, c.x, c.y + lW, P.red);
      tag('mg = ' + fmt(S.fWeight, 2) + ' Н', c.x + 10, c.y + lW + 8, P.red);
      arrow(c.x, c.y, c.x, c.y - lS, P.blue);
      tag('Упругость = ' + fmt(S.fSpring, 2) + ' Н', c.x + 10, c.y - lS - 8, P.blue);
      var wp = project([0.02, attach - wh, 0.04]);
      tag(fmt(S.mass * 1000, 0) + ' г', wp.x - 20, wp.y + 5, P.mute, 'right');
      tag('x = ' + fmt(disp * 1000, 1) + ' мм', wp.x - 20, wp.y + 29, P.mute, 'right');
      if (Math.abs(S.osc.v) > 0.005) tag('v = ' + fmt(S.osc.v, 2) + ' м/с', wp.x - 20, wp.y + 53, P.mute, 'right');

      drawRuler((S.ext + disp) * 1000);
      drawStopwatch();
    }

    function drawFrictionScene() {
      var surf = SURFACES[S.surface];
      const from=project([-.38,.04,0]),to=project([.38,.04,0]);
      ctx.save();
      ctx.translate(from.x,from.y);
      ctx.rotate(Math.atan2(to.y-from.y,to.x-from.x));
      B.block(ctx,0,0,Math.hypot(to.x-from.x,to.y-from.y),17,S.surface==='wood'?'oak':S.surface==='plastic'?'steel':'ink',11);
      ctx.restore();

      var dims = blockDims(), bw = dims.w, bh = dims.h;
      var bx = S.blockX;
      var by = 0.04;
      const base=project([bx,by,0]);
      B.shadow(ctx,base.x+3,base.y-2,bw*base.s*.79,8,.52);
      B.block(ctx,base.x-bw*base.s/2,base.y-bh*base.s,bw*base.s,bh*base.s,'steel',6);
      if(!isSchematic()) B.box(ctx,base.x-bw*base.s/2,base.y-3,bw*base.s,3,1,'#975222');

      if (S.load > 0) {
        var lw = Math.min(bw * 0.72, 0.08), lh = 0.028;
        B.weight(ctx,base.x,base.y-(bh+lh/2)*base.s-2,lw*base.s,lh*base.s,'brass');
        var lp = project([bx, by + bh + lh, 0]);
        tag('+' + fmt(S.load * 1000, 0) + ' г', lp.x + 10, lp.y - 8, P.mute);
      }

      var start = project([bx + bw / 2, by + bh * 0.62, 0]);
      var end = project([0.33, by+bh*.62, 0]);
      ctx.strokeStyle = P.mute; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(start.x, start.y); ctx.lineTo(end.x, end.y); ctx.stroke();
      B.weight(ctx,end.x,end.y,13,Math.max(24,H*.09),'steel');

      var center = project([bx, by + bh / 2, 0]);
      const direction=Math.sign(S.blockV)||1;
      const px=force=>Math.max(20,Math.min(W*.18,force*45));
      if(Math.abs(S.blockV)>.005){
        const fx=center.x-direction*px(S.Ftr);
        arrow(center.x,center.y,fx,center.y,P.red);
        tag('Трение '+fmt(S.Ftr,2)+' Н',fx,center.y-44,P.red,direction>0?'right':'left');
        tag('v = '+fmt(S.blockV,2)+' м/с',center.x-36,base.y+47,P.mute);
      }
      if(S.pullForce>.01) {
        const fx=center.x+direction*px(S.pullForce);
        arrow(center.x,center.y,fx,center.y,P.green);
        tag('Тяга '+fmt(S.pullForce,2)+' Н',fx,center.y-44,P.green,direction<0?'right':'left');
      }
      tag(surf.name,from.x,from.y+38,P.mute);
      tag('S = '+S.area+' см²',base.x-30,base.y-bh*base.s-(S.load?47:22),P.mute);
      drawDynamometer();
    }

    function drawDynamometer() {
      var dw = 48, dh = Math.min(H*.32,150), dx = W - dw - 24, dy = 29;
      var top = dy + dh * 0.08, span = dh * 0.84, n = 50;
      ctx.save();
      ctx.fillStyle = P.instBg;
      ctx.fillRect(dx, dy, dw, dh);
      ctx.strokeStyle = P.instEdge; ctx.lineWidth = 1.5;
      ctx.strokeRect(dx, dy, dw, dh);
      ctx.lineWidth = 1; ctx.fillStyle = P.ink;
      ctx.font = '600 11px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      for (var i = 0; i <= n; i++) {
        var y = top + span * i / n, len = i % 10 === 0 ? 16 : (i % 5 === 0 ? 11 : 6);
        ctx.beginPath(); ctx.moveTo(dx, y); ctx.lineTo(dx + len, y); ctx.stroke();
        if (i % 10 === 0) ctx.fillText(fmt(i * 0.1, 0), dx + 20, y);
      }
      const meter = Dynamometer.measure(S.pullForce);
      var py = top + span * meter.index / n;
      ctx.strokeStyle = P.pointer; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(dx - 6, py); ctx.lineTo(dx + dw, py); ctx.stroke();
      ctx.fillStyle = P.ink;
      ctx.fillText('Динамометр 5 Н', dx - 24, dy - 13);
      ctx.fillText(meter.label, dx, dy + dh + 14);
      ctx.restore();
    }

    S.draw = function () {
      labels.start(W, H);
      if (S.mode === 'spring') {
        var box = springWeightBox();
        labels.reserve(box.x0 - 4, box.y0 - 6, box.x1 - box.x0 + 8, box.y1 - box.y0 + 12);
        labels.reserve(W - 90, 8, 90, H - 12);
        labels.reserve(8, 8, Math.min(145,W*.39), 66);
      } else {
        labels.reserve(W - 105, 8, 104, H*.32+43);
      }
      drawBackground();
      if (S.mode === 'spring') drawSpringScene();
      else drawFrictionScene();
    };

    var panelSpring = '<h3>Грузы</h3><div id=ui-masses style=display:flex;gap:6px;flex-wrap:wrap></div>';
    panelSpring += '<h3>Показания</h3>';
    panelSpring += '<div class=sim-readout><span>Масса</span><b id=ro-mass></b></div>';
    panelSpring += '<div class=sim-readout><span>Сила mg</span><b id=ro-force></b></div>';
    panelSpring += '<div class=sim-readout><span>Δl равновесия</span><b id=ro-ext></b></div>';
    panelSpring += '<div class=sim-readout><span>Жёсткость k</span><b id=ro-k></b></div>';
    panelSpring += '<div class=sim-readout><span>Период T</span><b id=ro-period></b></div>';
    panelSpring += '<div class=sim-readout><span>Δl текущее</span><b id=ro-ext-now></b></div>';
    panelSpring += '<div class=sim-readout><span>F упругости</span><b id=ro-fs></b></div>';
    panelSpring += '<div class=sim-readout><span>F равнодействующая</span><b id=ro-fn></b></div>';
    panelSpring += '<div class=sim-readout><span>Скорость v</span><b id=ro-v></b></div>';
    panelSpring += '<div class=sim-readout><span>Ускорение a</span><b id=ro-a></b></div>';
    panelSpring += '<h3>Колебания</h3>';
    panelSpring += `<div style='display:flex;gap:8px'><button type='button' class='sim-btn primary' id='ui-run'>10 колебаний</button>`;
    panelSpring += `<button type='button' class='sim-btn' id='ui-osc-reset'>Сброс</button></div>`;
    panelSpring += '<div class=sim-readout><span>Время 10T</span><b id=ro-t10>—</b></div>';
    panelSpring += '<p class=exam-note>Потяни груз вниз и отпусти. Для измерения Δl дождись остановки.</p>';
    var panelFriction = '<h3>Поверхность</h3><div id=ui-surfaces style=display:flex;gap:6px;flex-wrap:wrap></div>';
    panelFriction += '<h3>Груз на бруске</h3><div id=ui-loads style=display:flex;gap:6px;flex-wrap:wrap></div>';
    panelFriction += '<h3>Грань бруска</h3><div id=ui-areas style=display:flex;gap:6px;flex-wrap:wrap></div>';
    panelFriction += '<h3>Показания</h3>';
    panelFriction += '<div class=sim-readout><span>Общая масса</span><b id=ro-mass></b></div>';
    panelFriction += '<div class=sim-readout><span>Сила давления N</span><b id=ro-n></b></div>';
    panelFriction += '<div class=sim-readout><span>Коэффициент μ</span><b id=ro-mu></b></div>';
    panelFriction += '<div class=sim-readout><span>Трение скольжения</span><b id=ro-ftr></b></div>';
    panelFriction += '<div class=sim-readout hidden><span>Динамометр</span><b id=ro-pull></b></div>';
    panelFriction += '<div class=sim-readout><span>Скорость v</span><b id=ro-bv></b></div>';
    panelFriction += '<div class=sim-readout><span>Ускорение a</span><b id=ro-ba></b></div>';
    panelFriction += '<div class=sim-readout><span>Площадь грани</span><b id=ro-area></b></div>';
    panelFriction += `<div style='display:flex;gap:8px;margin-top:10px'><button type='button' class='sim-btn primary' id='ui-pull'>Протянуть равномерно</button></div>`;
    panelFriction += '<button type="button" class="sim-btn" id="ui-reset">Сброс</button>';
    panelFriction += '<p class=exam-note>Тяни брусок мышью или пальцем равномерно: тогда показание динамометра равно силе трения. После отпускания брусок тормозит трением.</p>';
    panel.innerHTML = S.mode === 'spring' ? panelSpring : panelFriction;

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

    if (S.mode === 'spring') {
      var massBox = q('ui-masses'), massBtns = {};
      MASSES.forEach(function (m) {
        massBtns[m] = button(massBox, fmt(m * 1000, 0) + ' г', Math.abs(m - S.mass) < 1e-9, function () {
          S.setMass(m);
          Object.keys(massBtns).forEach(function (key) { massBtns[key].classList.toggle('primary', Math.abs(parseFloat(key) - m) < 1e-9); });
        });
      });
      q('ui-run').addEventListener('click', function () { startOscillation(); });
      q('ui-osc-reset').addEventListener('click', function () { resetOscillation(); });
    } else {
      var surfBox = q('ui-surfaces'), surfBtns = {};
      Object.keys(SURFACES).forEach(function (key) {
        surfBtns[key] = button(surfBox, SURFACES[key].name, key === S.surface, function () {
          S.setSurface(key);
          Object.keys(surfBtns).forEach(function (k2) { surfBtns[k2].classList.toggle('primary', k2 === key); });
        });
      });

      var loadBox = q('ui-loads'), loadBtns = {};
      LOADS.forEach(function (v) {
        loadBtns[v] = button(loadBox, v === 0 ? 'без груза' : '+' + fmt(v * 1000, 0) + ' г', Math.abs(v - S.load) < 1e-9, function () {
          S.setLoad(v);
          Object.keys(loadBtns).forEach(function (key) { loadBtns[key].classList.toggle('primary', Math.abs(parseFloat(key) - v) < 1e-9); });
        });
      });

      var areaBox = q('ui-areas'), areaBtns = {};
      areaBtns.wide = button(areaBox, 'широкая', !S.narrow, function () {
        S.setNarrow(false);
        areaBtns.wide.classList.add('primary'); areaBtns.narrow.classList.remove('primary');
      });
      areaBtns.narrow = button(areaBox, 'узкая', S.narrow, function () {
        S.setNarrow(true);
        areaBtns.narrow.classList.add('primary'); areaBtns.wide.classList.remove('primary');
      });
      q('ui-reset').onclick=function(){
        S.blockX=-.24;S.blockV=S.blockAcc=S.pullForce=0;
        S.autoPull=S.blockMoving=S.blockDragging=false;
      };
      q('ui-pull').addEventListener('click', function () { pullBlock(); });
    }

    var elMass = q('ro-mass'), elN = q('ro-n'), elMu = q('ro-mu'), elFtr = q('ro-ftr'), elArea = q('ro-area');
    var elForce = q('ro-force'), elExt = q('ro-ext'), elK = q('ro-k'), elPeriod = q('ro-period'), elT10 = q('ro-t10');
    var elExtNow = q('ro-ext-now'), elFs = q('ro-fs'), elFn = q('ro-fn'), elV = q('ro-v'), elA = q('ro-a');
    var elPull = q('ro-pull'), elBV = q('ro-bv'), elBA = q('ro-ba');

    S.updatePanel = function () {
      sync();
      if (S.mode === 'spring') {
        if (elMass) elMass.textContent = fmt(S.mass * 1000, 0) + ' г';
        if (elForce) elForce.textContent = fmt(S.fWeight, 2) + ' Н';
        if (elExt) elExt.textContent = fmt(S.ext * 1000, 0) + ' мм';
        if (elK) elK.textContent = fmt(S.k, 1) + ' Н/м';
        if (elPeriod) elPeriod.textContent = fmt(S.period, 3) + ' с';
        if (elExtNow) elExtNow.textContent = fmt(S.extNow * 1000, 1) + ' мм';
        if (elFs) elFs.textContent = fmt(S.fSpring, 2) + ' Н';
        if (elFn) elFn.textContent = fmt(S.fNet, 2) + ' Н';
        if (elV) elV.textContent = fmt(S.osc.v, 2) + ' м/с';
        if (elA) elA.textContent = fmt(S.acc, 2) + ' м/с²';
        if (elT10) elT10.textContent = S.osc.timerDone ? fmt(S.osc.measured, 2) + ' с' : (S.osc.timer ? fmt(S.osc.timerT, 2) + ' с' : '—');
      } else {
        if (elMass) elMass.textContent = fmt(S.totalMass * 1000, 0) + ' г';
        if (elN) elN.textContent = fmt(S.N, 1) + ' Н';
        if (elMu) elMu.textContent = fmt(S.mu, 2);
        if (elFtr) elFtr.textContent = fmt(S.Ftr, 2) + ' Н';
        if (elPull) elPull.textContent = Dynamometer.measure(S.pullForce).label;
        if (elBV) elBV.textContent = fmt(S.blockV, 2) + ' м/с';
        if (elBA) elBA.textContent = fmt(S.blockAcc, 2) + ' м/с²';
        if (elArea) elArea.textContent = S.area + ' см²';
      }
    };

    Scene.run(view, function (dt) {
      if (S.mode === 'spring') springStep(dt);
      if (S.mode === 'friction') {
        if (S.autoPull) {
          S.blockV = 0.12; S.blockAcc = 0; S.blockMoving = true; S.pullForce = S.Ftr;
          S.blockX += S.blockV * dt;
          if (S.blockX >= 0.18) {
            S.blockX = 0.18; S.autoPull = false; S.blockV = 0; S.blockAcc = 0;
            S.blockMoving = false; S.pullForce = 0;
          }
        } else if (S.blockMoving && !S.blockDragging) {
          var dir = S.blockV >= 0 ? 1 : -1;
          S.blockAcc = -dir * S.mu * G;
          // После отпускания трение равномерно тормозит брусок до v = 0.
          const step=Math.min(dt,Math.abs(S.blockV/S.blockAcc));
          S.blockX+=S.blockV*step+.5*S.blockAcc*step*step;
          S.blockV+=S.blockAcc*step;
          S.pullForce = 0;
          if (S.blockX <= -0.30 || S.blockX >= 0.18) {
            S.blockX = clamp(S.blockX, -0.30, 0.18);
            S.blockV = 0; S.blockAcc = 0; S.blockMoving = false;
          }
          if (Math.abs(S.blockV) < 0.005) { S.blockV = 0; S.blockAcc = 0; S.blockMoving = false; }
        }
      }
      S.updatePanel();
      S.draw();
      return S.osc.moving || S.osc.timer || S.autoPull || (S.blockMoving && !S.blockDragging);
    });
    return S;
  }

  window.SimKit2 = { mount: mount };
})();
