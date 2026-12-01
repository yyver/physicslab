/* 3D-модель комплекта №1: плавание тел и сила Архимеда.
   Свой 3D-рендер на Canvas 2D, без внешних библиотек.
   Секции @@MATERIALS, @@MATH3D, @@PHYSICS, @@DRAW, @@UI, @@LOOP заполняются по очереди. */

(function () {
  'use strict';

  var G = 9.8;
  var RHO_W = 1000;

  /* Материалы: плотность в кг/м3, цвет грани, цвет боковой и верхней граней */
  var MATERIALS = {
    foam:     { name: 'Пенопласт', rho: 30,    color: '#f2efe6' },
    wood:     { name: 'Дерево',    rho: 400,   color: '#b5864f' },
    apple:    { name: 'Яблоко',    rho: 800,   color: '#d9453b' },
    ice:      { name: 'Лёд',       rho: 917,   color: '#cfe8f5' },
    human:    { name: 'Человек',   rho: 985,   color: '#e5b999' },
    pvc:      { name: 'ПВХ',       rho: 1380,  color: '#9db3c9' },
    brick:    { name: 'Кирпич',    rho: 1800,  color: '#b0553d' },
    glass:    { name: 'Стекло',    rho: 2500,  color: '#a6d6cf' },
    aluminium:{ name: 'Алюминий',  rho: 2700,  color: '#c5ccd4' },
    diamond:  { name: 'Алмаз',     rho: 3510,  color: '#d8f3fb' },
    titanium: { name: 'Титан',     rho: 4500,  color: '#8f98a8' },
    steel:    { name: 'Сталь',     rho: 7800,  color: '#7d858f' },
    copper:   { name: 'Медь',      rho: 8900,  color: '#c07a4b' },
    lead:     { name: 'Свинец',    rho: 11340, color: '#5f6573' },
    gold:     { name: 'Золото',    rho: 19300, color: '#e3b93c' },
    custom:   { name: 'Свой',      rho: null,  color: '#8a93a0' },
    ship:     { name: 'Корабль',   rho: 250,   color: '#6a7d96' }
  };
  var MATERIAL_ORDER = ['foam', 'wood', 'apple', 'ice', 'human', 'pvc', 'brick', 'glass', 'aluminium', 'diamond', 'titanium', 'steel', 'copper', 'lead', 'gold', 'custom', 'ship'];

  /* Размеры бака (м): 1 м x 1 м x 0.6 м = 100 л до верха */
  var TANK = { w: 0.14, d: 0.10, h: 0.14, water0: 0.25 };

  function shade(hex, k) {
    var n = parseInt(hex.slice(1), 16);
    var r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * k)));
    var g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * k)));
    var b = Math.max(0, Math.min(255, Math.round((n & 255) * k)));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function fmt(v, d) { return v.toFixed(d).replace('.', ','); }

  /* Палитры сцены для светлой и тёмной темы; выбираются по data-theme и событию themechange */
  var PAL_LIGHT = {
    bgTop: '#f4f6fa', bgBot: '#dde3ec', hill: 'rgba(150,160,178,.28)', grid: 'rgba(110,122,142,.22)',
    tankEdge: 'rgba(60,72,95,.3)', tankEdge2: 'rgba(50,62,85,.55)',
    waterBack: 'rgba(110,165,230,.42)', waterTop: 'rgba(170,210,250,.45)', waterSide: 'rgba(80,140,225,.3)', waterLine: 'rgba(255,255,255,.9)',
    bodyEdge: 'rgba(20,28,40,.35)', dash: 'rgba(20,30,50,.8)', tagBg: 'rgba(255,255,255,.95)',
    ink: '#1a2230', mute: '#46566e', blue: '#2f6bd8', red: '#d8453b',
    instBg: 'rgba(255,255,255,.55)', instWater: 'rgba(80,140,225,.45)', instEdge: 'rgba(40,52,75,.8)', dynBg: 'rgba(255,255,255,.8)'
  };
  var PAL_DARK = {
    bgTop: '#1d2430', bgBot: '#141922', hill: 'rgba(90,105,130,.28)', grid: 'rgba(150,165,190,.14)',
    tankEdge: 'rgba(170,185,210,.35)', tankEdge2: 'rgba(190,205,230,.6)',
    waterBack: 'rgba(60,110,190,.45)', waterTop: 'rgba(110,160,230,.5)', waterSide: 'rgba(60,110,200,.32)', waterLine: 'rgba(220,235,255,.8)',
    bodyEdge: 'rgba(0,0,0,.5)', dash: 'rgba(230,238,250,.85)', tagBg: 'rgba(26,32,41,.95)',
    ink: '#e8e6df', mute: '#aab4c3', blue: '#6a9bff', red: '#ff6b5e',
    instBg: 'rgba(26,32,41,.7)', instWater: 'rgba(70,120,210,.5)', instEdge: 'rgba(190,205,230,.8)', dynBg: 'rgba(26,32,41,.85)'
  };
  var P = PAL_LIGHT;
  function setPal() {
    P = window.isSchematic && window.isSchematic() ? window.schematicPalette(PAL_LIGHT) :
      (document.documentElement.getAttribute('data-theme') === 'dark' ? PAL_DARK : PAL_LIGHT);
  }
  setPal();
  document.addEventListener('themechange', setPal);
  document.addEventListener('viewmodechange', setPal);

  function mount(stage, lab) {
    stage.hidden = false;
    stage.innerHTML = '<div class="sim-view" id="sim-view"><canvas id="sim-canvas"></canvas></div><aside class="sim-panel" id="sim-panel"></aside>';
    var view = stage.querySelector('#sim-view');
    var panel = stage.querySelector('#sim-panel');
    var canvas = stage.querySelector('#sim-canvas');
    var ctx2d = canvas.getContext('2d');
    var S = { lab: lab, material: 'aluminium', mass: 0.108, volume: 0.04, held: false };

    /* ---------- 3D-математика: орбитальная камера и перспективная проекция ---------- */
    var cam = { theta: -0.5, phi: 0.3, dist: 1.9, fov: 0.85, target: [0, 0.17, 0] };
    var W = 800, H = 500, DPR = 1;
    /* Основа для мобильных: на тач-экранах ниже разрешение canvas и реже перерисовка */
    var COARSE = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

    function resize() {
      DPR = Math.min(window.devicePixelRatio || 1, COARSE ? 1.5 : 2);
      W = view.clientWidth || 800;
      H = view.clientHeight || 500;
      canvas.width = Math.round(W * DPR);
      canvas.height = Math.round(H * DPR);
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      ctx2d.setTransform(DPR, 0, 0, DPR, 0, 0);
    }
    resize();
    if (window.ResizeObserver) { new ResizeObserver(resize).observe(view); }
    else { window.addEventListener('resize', resize); }

    /* Точка мира [x, y, z] -> экран {x, y, z: глубина, s: масштаб px/м} */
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

    /* Вершины параллелепипеда с центром основания (cx, y0, cz) и размерами (w, h, d) */
    function boxVerts(cx, y0, cz, w, h, d) {
      var x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + h;
      return [
        [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1],
        [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]
      ];
    }

    /* Грани: индексы вершин и внешняя нормаль (для отсечения задних граней и освещения) */
    var BOX_FACES = [
      { v: [0, 1, 2, 3], n: [0, -1, 0], k: 0.55 },
      { v: [4, 7, 6, 5], n: [0, 1, 0], k: 1.12 },
      { v: [0, 4, 5, 1], n: [0, 0, -1], k: 0.9 },
      { v: [2, 6, 7, 3], n: [0, 0, 1], k: 1.0 },
      { v: [3, 7, 4, 0], n: [-1, 0, 0], k: 0.78 },
      { v: [1, 5, 6, 2], n: [1, 0, 0], k: 0.68 }
    ];

    /* Грань смотрит на камеру, если нормаль направлена к ней */
    function facesCamera(face, verts) {
      var a = project(verts[face.v[0]]), b = project(verts[face.v[1]]), c = project(verts[face.v[2]]);
      var cross = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
      return cross < 0;
    }

    function pathPoly(pts) {
      ctx2d.beginPath();
      ctx2d.moveTo(pts[0].x, pts[0].y);
      for (var i = 1; i < pts.length; i++) ctx2d.lineTo(pts[i].x, pts[i].y);
      ctx2d.closePath();
    }

    /* Камера зафиксирована: объёмный вид без поворотов и зума. Касание тела — захват, жесты страницы на сцене отключены */
    cam.theta = 0; cam.phi = 0.12; cam.dist = 0.36; cam.target = [0, 0.065, 0];
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', function (e) {
      if (S.held) return;
      if (S.grabTest) S.grabTest(e);
    });

    /* ---------- Физика: плавание тела в баке (СИ: м, кг, кг/м3; объём в панели — литры) ---------- */
    var TANK_A = TANK.w * TANK.d;            /* площадь дна бака, м2 */
    var WATER_VOL = 0.0012;                   /* объём налитой воды без тела, м3 (1,2 л) */
    var body = { x: 0, z: 0, y: 0, vy: 0 };  /* y — высота нижней грани над дном бака */
    S.out = { rho: 0, a: 0, sub: 0, subPct: 0, vSub: 0, FA: 0, W: 0, level: 0, levelL: 0, floats: false };

    function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
    function bodySide() { return Math.cbrt(S.volume / 1000); }
    function bodyMass() { return S.mass; }

    /* Уровень воды и глубина погружения при нижней грани на высоте by */
    function waterState(by) {
      var a = bodySide(), a2 = a * a, h0 = WATER_VOL / TANK_A;
      var yb = Math.max(by, 0);
      var h = h0, sub = 0;
      if (yb < h0) {
        var h1 = (WATER_VOL - a2 * yb) / (TANK_A - a2);
        sub = h1 - yb;
        if (sub > a) { sub = a; h = (WATER_VOL + a2 * a) / TANK_A; }
        else if (sub > 0) { h = h1; }
        else { sub = 0; }
      }
      return { h: h, sub: sub };
    }

    function derive() {
      var a = bodySide(), m = bodyMass();
      var ws = waterState(body.y);
      var vSub = a * a * ws.sub;
      var o = S.out;
      o.a = a;
      o.rho = m / (S.volume / 1000);
      o.sub = ws.sub;
      o.vSub = vSub;
      o.subPct = (vSub / (S.volume / 1000)) * 100;
      o.FA = RHO_W * G * vSub;
      o.W = m * G;
      o.level = ws.h;
      o.levelL = ws.h * TANK_A * 1000;
      o.floats = o.rho < RHO_W;
    }

    function constrainBody() {
      var a = bodySide();
      var lx = TANK.w / 2 - a / 2, lz = TANK.d / 2 - a / 2;
      body.x = clamp(body.x, -Math.max(lx, 0), Math.max(lx, 0));
      body.z = clamp(body.z, -Math.max(lz, 0), Math.max(lz, 0));
      body.y = clamp(body.y, 0, TANK.h * 1.6);
    }

    /* Один шаг динамики: вес, сила Архимеда, вязкое затухание */
    function physicsStep(dt) {
      var a = bodySide(), m = bodyMass();
      var ws = waterState(body.y);
      var FA = RHO_W * G * a * a * ws.sub;
      var k = RHO_W * G * a * a;
      var c = ws.sub > 0 ? 2 * 0.55 * Math.sqrt(k * m) : 0.02 * m;
      var acc = (FA - m * G - c * body.vy) / m;
      body.vy += acc * dt;
      body.y += body.vy * dt;
      if (body.y <= 0) { body.y = 0; if (body.vy < 0) body.vy = 0; }
    }

    S.step = function (dt) {
      if (!S.held) {
        var n = 6, h = Math.min(dt, 0.05) / n;
        for (var i = 0; i < n; i++) physicsStep(h);
      }
      constrainBody();
      derive();
    };

    /* Прогон физики без отрисовки: тело успокаивается до равновесия */
    function settle() {
      for (var i = 0; i < 2400; i++) physicsStep(0.005);
      derive();
    }

    /* Положить тело над водой и отпустить («Бросить в воду») */
    S.drop = function () {
      var a = bodySide();
      body.x = 0; body.z = 0; body.vy = 0;
      body.y = WATER_VOL / TANK_A + 0.08;
      S.held = false;
      constrainBody();
      derive();
    };

    /* Вернуть тело в состояние равновесия посередине бака */
    S.reset = function () {
      body.x = 0; body.z = 0; body.vy = 0;
      body.y = WATER_VOL / TANK_A + 0.02;
      S.held = false;
      settle();
    };

    /* Смена материала: плотность задаёт массу при текущем объёме; «Свой» ничего не меняет */
    S.setMaterial = function (key) {
      S.material = key;
      var mat = MATERIALS[key];
      if (mat.rho) S.mass = clamp(mat.rho * S.volume / 1000, 0.005, 400);
      settle();
    };

    /* Масса и объём меняются раздельно; у материала с постоянной плотностью они связаны */
    S.setVolume = function (v) {
      v = clamp(v, 0.01, 0.2);
      var mat = MATERIALS[S.material];
      S.volume = v;
      if (mat.rho) S.mass = clamp(mat.rho * v / 1000, 0.005, 400);
      settle();
    };
    S.setMass = function (m) {
      m = clamp(m, 0.005, 400);
      var mat = MATERIALS[S.material];
      S.mass = m;
      if (mat.rho) S.volume = clamp(m / mat.rho * 1000, 0.01, 0.2);
      settle();
    };

    S.body = body;
    S.constrainBody = constrainBody;
    S.derive = derive;
    S.reset();

    /* ---------- Отрисовка: фон, бак, вода, тело, силы, шкала ---------- */
    S.show = { forces: true, pct: true, scale: true, vol: true };
    var EDGES = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
    var MONO = '600 12px ui-monospace, Consolas, monospace';

    function drawEdges(vs, color, lw, dash) {
      ctx2d.strokeStyle = color; ctx2d.lineWidth = lw;
      ctx2d.setLineDash(dash || []);
      EDGES.forEach(function (e) {
        var a = project(vs[e[0]]), b = project(vs[e[1]]);
        ctx2d.beginPath(); ctx2d.moveTo(a.x, a.y); ctx2d.lineTo(b.x, b.y); ctx2d.stroke();
      });
      ctx2d.setLineDash([]);
    }

    function tag(text, x, y, color, align) {
      ctx2d.font = MONO;
      var w = ctx2d.measureText(text).width + 14, x0 = align === 'right' ? x - w : x;
      ctx2d.fillStyle = P.tagBg;
      ctx2d.fillRect(x0, y - 11, w, 22);
      ctx2d.strokeStyle = color; ctx2d.lineWidth = 1.2;
      ctx2d.strokeRect(x0, y - 11, w, 22);
      ctx2d.fillStyle = P.ink;
      ctx2d.textBaseline = 'middle'; ctx2d.textAlign = 'left';
      ctx2d.fillText(text, x0 + 7, y);
    }

    function arrow(x1, y1, x2, y2, color) {
      var ang = Math.atan2(y2 - y1, x2 - x1);
      ctx2d.strokeStyle = color; ctx2d.fillStyle = color; ctx2d.lineWidth = 2.5;
      ctx2d.beginPath(); ctx2d.moveTo(x1, y1); ctx2d.lineTo(x2, y2); ctx2d.stroke();
      ctx2d.beginPath(); ctx2d.moveTo(x2, y2);
      ctx2d.lineTo(x2 - 10 * Math.cos(ang - 0.4), y2 - 10 * Math.sin(ang - 0.4));
      ctx2d.lineTo(x2 - 10 * Math.cos(ang + 0.4), y2 - 10 * Math.sin(ang + 0.4));
      ctx2d.closePath(); ctx2d.fill();
    }

    function fillFaces(vs, fn) {
      BOX_FACES.forEach(function (f, i) {
        var pts = f.v.map(function (k) { return project(vs[k]); });
        fn(f, i, pts, facesCamera(f, vs));
      });
    }

    function drawBackground() {
      var g = ctx2d.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, P.bgTop); g.addColorStop(1, P.bgBot);
      ctx2d.fillStyle = g; ctx2d.fillRect(0, 0, W, H);
      var hy = H * 0.42;
      ctx2d.fillStyle = P.hill;
      ctx2d.beginPath(); ctx2d.moveTo(0, hy);
      ctx2d.lineTo(W * 0.18, hy - H * 0.14); ctx2d.lineTo(W * 0.34, hy - H * 0.03);
      ctx2d.lineTo(W * 0.55, hy - H * 0.17); ctx2d.lineTo(W * 0.8, hy - H * 0.04);
      ctx2d.lineTo(W, hy - H * 0.1); ctx2d.lineTo(W, hy); ctx2d.closePath(); ctx2d.fill();
      ctx2d.strokeStyle = P.grid; ctx2d.lineWidth = 1;
      for (var i = -8; i <= 8; i++) {
        var a = project([i * 0.04, 0, -0.32]), b = project([i * 0.04, 0, 0.32]);
        ctx2d.beginPath(); ctx2d.moveTo(a.x, a.y); ctx2d.lineTo(b.x, b.y); ctx2d.stroke();
        var c = project([-0.32, 0, i * 0.04]), d = project([0.32, 0, i * 0.04]);
        ctx2d.beginPath(); ctx2d.moveTo(c.x, c.y); ctx2d.lineTo(d.x, d.y); ctx2d.stroke();
      }
    }

    function draw() {
      var o = S.out, a = o.a, mat = MATERIALS[S.material];
      var schem = window.isSchematic && window.isSchematic();
      drawBackground();
      var tv = boxVerts(0, 0, 0, TANK.w, TANK.h, TANK.d);
      var wv = boxVerts(0, 0, 0, TANK.w - 0.004, o.level, TANK.d - 0.004);
      drawEdges(tv, P.tankEdge, 1);
      fillFaces(wv, function (f, i, pts, front) {
        if (front) return;
        pathPoly(pts); ctx2d.fillStyle = P.waterBack; ctx2d.fill();
      });

      var bv = boxVerts(body.x, body.y, body.z, a, a, a);
      fillFaces(bv, function (f, i, pts, front) {
        if (!front) return;
        pathPoly(pts); ctx2d.fillStyle = schem ? '#ffffff' : shade(mat.color, f.k); ctx2d.fill();
        ctx2d.strokeStyle = schem ? '#111111' : P.bodyEdge; ctx2d.lineWidth = schem ? 1.8 : 1; ctx2d.stroke();
      });

      fillFaces(wv, function (f, i, pts, front) {
        if (!front) return;
        pathPoly(pts);
        ctx2d.fillStyle = i === 1 ? P.waterTop : P.waterSide;
        ctx2d.fill();
        if (i === 1) { ctx2d.strokeStyle = P.waterLine; ctx2d.lineWidth = 1.5; ctx2d.stroke(); }
      });
      drawEdges(tv, P.tankEdge2, 1.2);

      if (S.show.pct && o.sub > 0 && o.sub < a) {
        drawEdges(boxVerts(body.x, body.y, body.z, a, o.sub, a), P.dash, 1.2, [4, 3]);
      }

      var pc = project([body.x, body.y + a / 2, body.z]);
      if (S.show.forces) {
        var up = clamp(o.FA * 100, 0, 150), dn = clamp(o.W * 100, 10, 150);
        if (up > 4) { arrow(pc.x, pc.y, pc.x, pc.y - up, P.blue); tag('F_A = ' + fmt(o.FA, 1) + ' Н', pc.x + 8, pc.y - up - 8, P.blue); }
        arrow(pc.x, pc.y, pc.x, pc.y + dn, P.red);
        tag('mg = ' + fmt(o.W, 1) + ' Н', pc.x + 8, pc.y + dn + 12, P.red);
      }
      if (S.show.pct) {
        var pr = project([body.x + a / 2, body.y + a / 2, body.z]);
        tag('под водой ' + fmt(o.subPct, 0) + ' %', pr.x + 26, pr.y, P.mute);
      }
      if (S.show.vol) {
        var pw = project([-TANK.w / 2, o.level, TANK.d / 2]);
        tag(fmt(o.levelL * 1000, 0) + ' мл', pw.x - 14, pw.y, P.blue, 'right');
      }
      if (S.show.scale) {
        ctx2d.font = MONO; ctx2d.fillStyle = P.mute; ctx2d.textAlign = 'left'; ctx2d.textBaseline = 'middle';
        for (var L = 200; L <= 1200; L += 200) {
          var ps = project([TANK.w / 2, L / 1e6 / TANK_A, TANK.d / 2]);
          ctx2d.fillText(L + ' мл', ps.x + 10, ps.y);
        }
      }
    }
    /* Мензурка 250 мл, цена деления 2 мл: вода 100 мл + объём погружённой части тела. Цифры только у отметок 50 мл */
    function drawBeaker() {
      var o = S.out, bw = 54, bh = Math.min(H - 70, 250);
      var bx = W - bw - 90, by = H - bh - 30;
      var ml = Math.min(250, 100 + o.vSub * 1e6);
      var wh = bh * ml / 250;
      ctx2d.save();
      ctx2d.fillStyle = P.instBg; ctx2d.fillRect(bx, by, bw, bh);
      ctx2d.fillStyle = P.instWater; ctx2d.fillRect(bx, by + bh - wh, bw, wh);
      ctx2d.strokeStyle = P.instEdge; ctx2d.lineWidth = 1.5;
      ctx2d.strokeRect(bx, by, bw, bh);
      ctx2d.lineWidth = 1; ctx2d.fillStyle = P.ink;
      ctx2d.font = '600 11px ui-monospace, Consolas, monospace';
      ctx2d.textAlign = 'left'; ctx2d.textBaseline = 'middle';
      for (var v = 0; v <= 250; v += 2) {
        var y = by + bh - bh * v / 250;
        var len = v % 50 === 0 ? 16 : (v % 10 === 0 ? 11 : 6);
        ctx2d.beginPath(); ctx2d.moveTo(bx + bw, y); ctx2d.lineTo(bx + bw - len, y); ctx2d.stroke();
        if (v % 50 === 0) ctx2d.fillText(String(v), bx + bw + 6, y);
      }
      ctx2d.fillText('мл', bx + bw + 6, by - 12);
      ctx2d.restore();
    }
    /* Динамометр: показание F = mg - F_A. До 1 Н шкала 1 Н (цена деления 0,02 Н), иначе 5 Н (0,1 Н). Цифры у отметок 0,2 Н и 1 Н, стрелка без цифры */
    function drawDyn() {
      var o = S.out, F = Math.max(0, o.W - o.FA);
      var lim = F <= 1 ? 1 : 5, div = lim === 1 ? 0.02 : 0.1;
      var dw = 56, dh = Math.min(H - 90, 230), dx = 24, dy = 44;
      var top = dy + dh * 0.08, span = dh * 0.84, n = Math.round(lim / div);
      ctx2d.save();
      ctx2d.fillStyle = P.dynBg; ctx2d.fillRect(dx, dy, dw, dh);
      ctx2d.strokeStyle = P.instEdge; ctx2d.lineWidth = 1.5; ctx2d.strokeRect(dx, dy, dw, dh);
      ctx2d.lineWidth = 1; ctx2d.fillStyle = P.ink;
      ctx2d.font = '600 11px ui-monospace, Consolas, monospace';
      ctx2d.textAlign = 'left'; ctx2d.textBaseline = 'middle';
      for (var i = 0; i <= n; i++) {
        var y = top + span * i / n, len = i % 10 === 0 ? 16 : (i % 5 === 0 ? 11 : 6);
        ctx2d.beginPath(); ctx2d.moveTo(dx, y); ctx2d.lineTo(dx + len, y); ctx2d.stroke();
        if (i % 10 === 0) ctx2d.fillText(fmt(i * div, lim === 1 ? 1 : 0), dx + 20, y);
      }
      var py = top + span * Math.min(F, lim) / lim;
      ctx2d.strokeStyle = P.red; ctx2d.lineWidth = 2;
      ctx2d.beginPath(); ctx2d.moveTo(dx - 6, py); ctx2d.lineTo(dx + dw, py); ctx2d.stroke();
      ctx2d.fillStyle = P.ink;
      ctx2d.fillText('Динамометр ' + lim + ' Н', dx, dy - 14);
      if (F > 5) { ctx2d.fillStyle = P.red; ctx2d.fillText('выше 5 Н', dx, dy + dh + 14); }
      ctx2d.restore();
    }
    S.draw = function () { draw(); drawDyn(); drawBeaker(); };

    /* ---------- Интерфейс: панель, показания, захват тела ---------- */
    panel.innerHTML =
      '<h3>Тело</h3><div id="ui-mats" style="display:flex;gap:6px;flex-wrap:wrap"></div>' +
      '<label class="sim-readout"><span>Масса, кг</span><input id="ui-mass" type="number" min="0.005" max="400" step="0.001" style="width:80px"></label>' +
      '<label class="sim-readout"><span>Объём, мл</span><input id="ui-vol" type="number" min="10" max="200" step="1" style="width:80px"></label>' +
      '<h3>Показания</h3>' +
      '<div class="sim-readout"><span>ρ тела</span><b id="ro-rho"></b></div>' +
      '<div class="sim-readout"><span>ρ жидкости</span><b>1000 кг/м³</b></div>' +
      '<div class="sim-readout"><span>Под водой</span><b id="ro-sub"></b></div>' +
      '<div class="sim-readout"><span>Объём в баке</span><b id="ro-lvl"></b></div>' +
      '<div class="sim-readout"><span>Состояние</span><b id="ro-state"></b></div>' +
      '<h3>Показать</h3>' +
      '<label><input type="checkbox" data-show="forces" checked> Силы mg и F_A</label>' +
      '<label><input type="checkbox" data-show="pct" checked> Погружённая часть</label>' +
      '<label><input type="checkbox" data-show="scale" checked> Шкала литров</label>' +
      '<label><input type="checkbox" data-show="vol" checked> Объём жидкости</label>' +
      '<div style="display:flex;gap:8px"><button type="button" class="sim-btn primary" id="ui-drop">Бросить в воду</button>' +
      '<button type="button" class="sim-btn" id="ui-reset">Вернуть</button></div>';

    function q(id) { return panel.querySelector('#' + id); }
    var matBox = q('ui-mats'), matBtns = {};
    MATERIAL_ORDER.forEach(function (key) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'sim-btn' + (key === S.material ? ' primary' : '');
      b.style.padding = '5px 9px';
      b.style.fontSize = '12px';
      b.textContent = MATERIALS[key].name;
      b.addEventListener('click', function () {
        if (key === 'custom') { S.material = 'custom'; }
        else if (key === 'ship') { S.material = 'ship'; S.volume = 0.2; S.mass = MATERIALS.ship.rho * 0.2 / 1000; S.reset(); }
        else { S.setMaterial(key); }
        Object.keys(matBtns).forEach(function (k) { matBtns[k].classList.toggle('primary', k === key); });
        syncInputs();
      });
      matBtns[key] = b;
      matBox.appendChild(b);
    });

    var inMass = q('ui-mass'), inVol = q('ui-vol');
    function syncInputs() {
      inMass.value = S.mass.toFixed(3);
      inVol.value = (S.volume * 1000).toFixed(0);
    }
    inMass.addEventListener('change', function () {
      var m = parseFloat(inMass.value);
      if (isFinite(m)) S.setMass(m);
      syncInputs();
    });
    inVol.addEventListener('change', function () {
      var v = parseFloat(inVol.value);
      if (isFinite(v)) S.setVolume(v / 1000);
      syncInputs();
    });
    syncInputs();

    panel.querySelectorAll('[data-show]').forEach(function (cb) {
      cb.addEventListener('change', function () { S.show[cb.dataset.show] = cb.checked; });
    });
    q('ui-drop').addEventListener('click', function () { S.drop(); });
    q('ui-reset').addEventListener('click', function () { S.reset(); });

    var elRho = q('ro-rho'), elSub = q('ro-sub'), elLvl = q('ro-lvl'), elState = q('ro-state');
    S.updatePanel = function () {
      var o = S.out;
      elRho.textContent = fmt(o.rho, 0) + ' кг/м³';
      elSub.textContent = fmt(o.subPct, 0) + ' %';
      elLvl.textContent = fmt(o.levelL * 1000, 0) + ' мл';
      elState.textContent = o.floats ? 'плавает' : 'тонет';
    };

    /* Захват тела: перемещение в плоскости, параллельной экрану */
    var grab = null;
    S.grabTest = function (e) {
      var r = canvas.getBoundingClientRect();
      var px = e.clientX - r.left, py = e.clientY - r.top, a = S.out.a;
      var pts = boxVerts(body.x, body.y, body.z, a, a, a).map(project);
      var x0 = Math.min.apply(null, pts.map(function (p) { return p.x; }));
      var x1 = Math.max.apply(null, pts.map(function (p) { return p.x; }));
      var y0 = Math.min.apply(null, pts.map(function (p) { return p.y; }));
      var y1 = Math.max.apply(null, pts.map(function (p) { return p.y; }));
      if (px < x0 || px > x1 || py < y0 || py > y1) return false;
      S.held = true; body.vy = 0;
      grab = { px: px, py: py, x: body.x, y: body.y, z: body.z, s: project([body.x, body.y + a / 2, body.z]).s };
      canvas.setPointerCapture(e.pointerId);
      return true;
    };
    canvas.addEventListener('pointermove', function (e) {
      if (!S.held || !grab) return;
      var r = canvas.getBoundingClientRect();
      var dx = (e.clientX - r.left - grab.px) / grab.s;
      var dy = -(e.clientY - r.top - grab.py) / grab.s;
      body.x = grab.x + dx * Math.cos(cam.theta);
      body.z = grab.z - dx * Math.sin(cam.theta);
      body.y = grab.y + dy;
      body.vy = 0;
      S.constrainBody();
    });
    function release() { S.held = false; grab = null; }
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);

    var last = performance.now();
    function frame(now) {
      requestAnimationFrame(frame);
      var dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (document.hidden) return;
      S.step(dt);
      S.updatePanel();
      S.draw();
    }
    requestAnimationFrame(frame);
    return S;
  }

  window.SimKit1 = { mount: mount };
})();
