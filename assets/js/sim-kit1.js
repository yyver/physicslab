/* 3D-модель комплекта №1: плотность и сила Архимеда (Three.js).
   Каркас: секции @@SCENE, @@OBJECTS, @@PHYSICS, @@UI, @@LOOP заполняются по очереди. */

(function () {
  'use strict';

  /* Плотности в г/см3, объём всех цилиндров одинаков */
  var MATERIALS = {
    steel: { name: 'сталь', rho: 7.8, color: 0x8d949c },
    aluminium: { name: 'алюминий', rho: 2.7, color: 0xc9ced4 },
    plastic: { name: 'пластик', rho: 1.2, color: 0xe4572e }
  };
  var CYL_VOLUME = 25; /* см3 */
  var G = 9.8;

  function mount(stage, lab) {
    stage.hidden = false;
    stage.innerHTML = '<div class="sim-view" id="sim-view"></div><aside class="sim-panel" id="sim-panel"></aside>';
    var view = stage.querySelector('#sim-view');
    var panel = stage.querySelector('#sim-panel');

    if (!window.THREE) {
      view.innerHTML = '<div class="sim-error"><b>Не найден Three.js</b><span>Положите файл <code>assets/vendor/three.min.js</code> в папку сайта и обновите страницу.</span></div>';
      return;
    }

    var ctx = { THREE: window.THREE, view: view, panel: panel, lab: lab, state: {} };

    /* ---------- Сцена: рендерер, камера, свет, стол (единицы — метры) ---------- */
    var T = ctx.THREE;
    var w = view.clientWidth || 800;
    var h = view.clientHeight || 500;
    var renderer;
    try {
      renderer = new T.WebGLRenderer({ antialias: true });
    } catch (err) {
      view.innerHTML = '<div class="sim-error"><b>WebGL недоступен</b><span>Откройте сайт в современном браузере (Chrome, Edge, Firefox).</span></div>';
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    view.appendChild(renderer.domElement);

    var scene = new T.Scene();
    scene.background = new T.Color(0xe6eaf1);
    var camera = new T.PerspectiveCamera(40, w / h, 0.05, 50);

    var orbit = { theta: 0.55, phi: 1.12, radius: 1.35, target: new T.Vector3(0, 0.1, 0) };
    function updateCamera() {
      var s = Math.sin(orbit.phi);
      camera.position.set(
        orbit.target.x + orbit.radius * s * Math.sin(orbit.theta),
        orbit.target.y + orbit.radius * Math.cos(orbit.phi),
        orbit.target.z + orbit.radius * s * Math.cos(orbit.theta)
      );
      camera.lookAt(orbit.target);
    }
    updateCamera();

    scene.add(new T.HemisphereLight(0xffffff, 0x9aa3b2, 0.75));
    var sun = new T.DirectionalLight(0xffffff, 0.9);
    sun.position.set(0.8, 1.6, 0.9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -1; sun.shadow.camera.right = 1;
    sun.shadow.camera.top = 1; sun.shadow.camera.bottom = -1;
    sun.shadow.camera.near = 0.3; sun.shadow.camera.far = 4;
    sun.shadow.bias = -0.0005;
    scene.add(sun);

    var table = new T.Mesh(
      new T.BoxGeometry(2.0, 0.04, 1.1),
      new T.MeshStandardMaterial({ color: 0xc9a56b, roughness: 0.75, metalness: 0 })
    );
    table.position.y = -0.02;
    table.receiveShadow = true;
    scene.add(table);

    ctx.renderer = renderer; ctx.scene = scene; ctx.camera = camera;
    ctx.orbit = orbit; ctx.updateCamera = updateCamera; ctx.dragging = false;

    /* Вращение мышью/пальцем и зум колесом */
    var dom = renderer.domElement, last = null;
    dom.addEventListener('pointerdown', function (e) {
      if (ctx.dragging) return;
      last = { x: e.clientX, y: e.clientY };
      dom.setPointerCapture(e.pointerId);
    });
    dom.addEventListener('pointermove', function (e) {
      if (!last || ctx.dragging) return;
      orbit.theta -= (e.clientX - last.x) * 0.006;
      orbit.phi = Math.max(0.3, Math.min(1.5, orbit.phi - (e.clientY - last.y) * 0.006));
      last = { x: e.clientX, y: e.clientY };
      updateCamera();
    });
    dom.addEventListener('pointerup', function () { last = null; });
    dom.addEventListener('wheel', function (e) {
      e.preventDefault();
      orbit.radius = Math.max(0.6, Math.min(2.4, orbit.radius * (1 + e.deltaY * 0.001)));
      updateCamera();
    }, { passive: false });

    window.addEventListener('resize', function () {
      var nw = view.clientWidth, nh = view.clientHeight;
      if (!nw || !nh) return;
      renderer.setSize(nw, nh);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
    });

    var hint = document.createElement('div');
    hint.className = 'sim-hint';
    hint.textContent = 'Потяните — повернуть · колесо — приблизить';
    view.appendChild(hint);

    /* ---------- Объекты: весы, мензурка с водой, цилиндр ---------- */
    var BEAKER_R = 0.035, BEAKER_H = 0.14, WALL = 0.002;
    var BEAKER_AREA = Math.PI * BEAKER_R * BEAKER_R;      /* м2 */
    var WATER_V0 = 150e-6;                                 /* 150 мл */
    var CYL_R = 0.012;
    var CYL_H = (CYL_VOLUME * 1e-6) / (Math.PI * CYL_R * CYL_R);
    var BEAKER_POS = new T.Vector3(0.15, 0, 0);
    var SCALE_POS = new T.Vector3(-0.3, 0, 0);
    var SCALE_TOP = 0.03;

    /* Электронные весы */
    var scaleGroup = new T.Group();
    var scaleBody = new T.Mesh(
      new T.BoxGeometry(0.16, 0.03, 0.12),
      new T.MeshStandardMaterial({ color: 0x2b3038, roughness: 0.5, metalness: 0.2 })
    );
    scaleBody.position.y = 0.015;
    scaleBody.castShadow = true; scaleBody.receiveShadow = true;
    var plate = new T.Mesh(
      new T.CylinderGeometry(0.045, 0.045, 0.004, 40),
      new T.MeshStandardMaterial({ color: 0xd5d9de, roughness: 0.3, metalness: 0.8 })
    );
    plate.position.set(0, SCALE_TOP + 0.002 - 0.004, 0);
    plate.receiveShadow = true;
    var dispCanvas = document.createElement('canvas');
    dispCanvas.width = 256; dispCanvas.height = 96;
    var dispTex = new T.CanvasTexture(dispCanvas);
    var display = new T.Mesh(
      new T.PlaneGeometry(0.07, 0.026),
      new T.MeshBasicMaterial({ map: dispTex })
    );
    display.position.set(0, 0.016, 0.0605);
    scaleGroup.add(scaleBody, plate, display);
    scaleGroup.position.copy(SCALE_POS);
    scene.add(scaleGroup);

    function drawDisplay(text) {
      var c = dispCanvas.getContext('2d');
      c.fillStyle = '#b9d3a8'; c.fillRect(0, 0, 256, 96);
      c.fillStyle = '#16210f';
      c.font = 'bold 52px monospace';
      c.textAlign = 'right'; c.textBaseline = 'middle';
      c.fillText(text, 232, 50);
      c.font = 'bold 26px monospace';
      c.fillText('г', 250, 76);
      dispTex.needsUpdate = true;
    }
    drawDisplay('0.0');

    /* Мензурка */
    var beaker = new T.Group();
    var glassMat = new T.MeshPhysicalMaterial({
      color: 0xdbe9f5, transparent: true, opacity: 0.22, roughness: 0.05,
      side: T.DoubleSide, depthWrite: false
    });
    var glass = new T.Mesh(new T.CylinderGeometry(BEAKER_R, BEAKER_R, BEAKER_H, 48, 1, true), glassMat);
    glass.position.y = BEAKER_H / 2 + WALL;
    var bottom = new T.Mesh(new T.CylinderGeometry(BEAKER_R, BEAKER_R, WALL, 48), glassMat);
    bottom.position.y = WALL / 2;
    beaker.add(glass, bottom);
    var tickMat = new T.MeshBasicMaterial({ color: 0x35404d });
    for (var ml = 50; ml <= 250; ml += 50) {
      var hTick = WALL + (ml * 1e-6) / BEAKER_AREA;
      var tick = new T.Mesh(new T.BoxGeometry(0.012, 0.0006, 0.0006), tickMat);
      tick.position.set(0, hTick, BEAKER_R + 0.0003);
      beaker.add(tick);
    }
    beaker.position.copy(BEAKER_POS);
    scene.add(beaker);

    var water = new T.Mesh(
      new T.CylinderGeometry(BEAKER_R - 0.0012, BEAKER_R - 0.0012, 1, 48),
      new T.MeshStandardMaterial({ color: 0x3a8fe0, transparent: true, opacity: 0.55, roughness: 0.1 })
    );
    water.position.x = BEAKER_POS.x; water.position.z = BEAKER_POS.z;
    scene.add(water);

    function setWaterVolume(vol) {
      var hw = vol / BEAKER_AREA;
      water.scale.y = Math.max(hw, 0.0001);
      water.position.y = WALL + hw / 2;
    }
    setWaterVolume(WATER_V0);

    /* Цилиндр на нити */
    var cylMat = new T.MeshStandardMaterial({ color: MATERIALS.steel.color, roughness: 0.35, metalness: 0.85 });
    var cyl = new T.Mesh(new T.CylinderGeometry(CYL_R, CYL_R, CYL_H, 40), cylMat);
    cyl.castShadow = true; cyl.receiveShadow = true;
    var restPos = new T.Vector3(SCALE_POS.x, SCALE_TOP + CYL_H / 2, SCALE_POS.z);
    cyl.position.copy(restPos);
    scene.add(cyl);

    var threadGeo = new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3(0, 0.1, 0)]);
    var thread = new T.Line(threadGeo, new T.LineBasicMaterial({ color: 0x555555 }));
    thread.visible = false;
    scene.add(thread);

    ctx.objs = {
      cyl: cyl, cylMat: cylMat, thread: thread, water: water, beaker: beaker,
      restPos: restPos, drawDisplay: drawDisplay, setWaterVolume: setWaterVolume
    };
    ctx.dims = {
      BEAKER_R: BEAKER_R, BEAKER_H: BEAKER_H, BEAKER_AREA: BEAKER_AREA, WATER_V0: WATER_V0,
      CYL_R: CYL_R, CYL_H: CYL_H, BEAKER_POS: BEAKER_POS, SCALE_POS: SCALE_POS,
      SCALE_TOP: SCALE_TOP, WALL: WALL
    };
    ctx.state.material = 'steel';

    /* ---------- Физика: перетаскивание, вода, Архимед ---------- */
    var D = ctx.dims, O = ctx.objs, RHO_W = 1000;
    var Ac = Math.PI * D.CYL_R * D.CYL_R;
    var BP = D.BEAKER_POS, SP = D.SCALE_POS;
    var held = false, vy = 0;
    var ro = ctx.readout = { mass_g: 0, level_ml: 150, Vs_cm3: 0, FA: 0, P: 0, P2: 0, onScale: false };
    var RIM = D.WALL + D.BEAKER_H;

    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function dist(p, c) { var dx = p.x - c.x, dz = p.z - c.z; return Math.sqrt(dx * dx + dz * dz); }
    function massKg() { return MATERIALS[ctx.state.material].rho * CYL_VOLUME / 1000; }
    function overBeaker(p) { return dist(p, BP) <= D.BEAKER_R - D.CYL_R; }
    function inWallRing(p) { var d = dist(p, BP); return d > D.BEAKER_R - D.CYL_R && d < D.BEAKER_R + D.CYL_R; }
    function floorFor(p) {
      if (dist(p, SP) <= 0.04) return D.SCALE_TOP;
      if (overBeaker(p)) return D.WALL;
      return 0;
    }

    /* Ограничения: стол, стенка мензурки, опоры */
    function constrain(p) {
      p.x = clamp(p.x, -0.95, 0.95);
      p.z = clamp(p.z, -0.5, 0.5);
      var yb = p.y - D.CYL_H / 2;
      if (inWallRing(p) && yb < RIM) yb = RIM;
      yb = Math.max(yb, floorFor(p));
      p.y = yb + D.CYL_H / 2;
    }

    /* Уровень воды из сохранения объёма; показания приборов */
    function refresh() {
      var p = O.cyl.position, yb = p.y - D.CYL_H / 2;
      var h = D.WATER_V0 / D.BEAKER_AREA, s = 0;
      if (overBeaker(p) && yb < RIM) {
        var rel = Math.max(0, yb - D.WALL);
        if (h > rel) {
          var h2 = (D.WATER_V0 + Ac * rel) / (D.BEAKER_AREA - Ac);
          s = h2 - rel;
          if (s > D.CYL_H) { s = D.CYL_H; h2 = (D.WATER_V0 + Ac * D.CYL_H) / D.BEAKER_AREA; }
          h = h2;
        }
      }
      h = Math.min(h, D.BEAKER_H);
      O.water.scale.y = Math.max(h, 0.0001);
      O.water.position.y = D.WALL + h / 2;

      var m = massKg();
      ro.onScale = !held && dist(p, SP) <= 0.04 && yb - D.SCALE_TOP < 0.0006;
      ro.mass_g = ro.onScale ? m * 1000 : 0;
      ro.level_ml = h * D.BEAKER_AREA * 1e6 + (s > 0 ? Ac * s * 1e6 : 0);
      ro.Vs_cm3 = Ac * s * 1e6;
      ro.FA = RHO_W * G * Ac * s;
      ro.P = m * G;
      ro.P2 = ro.P - ro.FA;
      O.drawDisplay(ro.mass_g.toFixed(1));

      var floor = floorFor(p);
      var hanging = held || yb > floor + 0.0008;
      O.thread.visible = hanging;
      if (hanging) {
        var pa = O.thread.geometry.attributes.position, top = p.y + D.CYL_H / 2;
        pa.setXYZ(0, p.x, top, p.z); pa.setXYZ(1, p.x, top + 0.12, p.z);
        pa.needsUpdate = true;
        O.thread.frustumCulled = false;
      }
    }

    /* Падение и посадка после отпускания */
    ctx.step = function (dt) {
      if (!held) {
        var p = O.cyl.position, fl = floorFor(p) + D.CYL_H / 2;
        if (p.y > fl + 1e-5) {
          vy -= G * dt;
          if (ro.Vs_cm3 > 0.01) vy *= 0.92;
          p.y = Math.max(fl, p.y + vy * dt);
          if (p.y === fl) vy = 0;
        } else { vy = 0; }
      }
      refresh();
    };

    ctx.setMaterial = function (key) {
      ctx.state.material = key;
      O.cylMat.color.setHex(MATERIALS[key].color);
      O.cylMat.metalness = key === 'plastic' ? 0.05 : 0.85;
      O.cylMat.roughness = key === 'plastic' ? 0.6 : 0.35;
      refresh();
    };

    ctx.reset = function () {
      O.cyl.position.copy(O.restPos);
      vy = 0; held = false; ctx.dragging = false;
      refresh();
    };

    /* Захват цилиндра: плоскость перетаскивания параллельна экрану */
    var dom2 = ctx.renderer.domElement;
    var ray = new T.Raycaster(), ndc = new T.Vector2(), plane = new T.Plane();
    var hit = new T.Vector3(), off = new T.Vector3(), nrm = new T.Vector3();
    function setRay(e) {
      var r = dom2.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, ctx.camera);
    }
    dom2.addEventListener('pointerdown', function (e) {
      setRay(e);
      if (!ray.intersectObject(O.cyl).length) return;
      ctx.camera.getWorldDirection(nrm);
      plane.setFromNormalAndCoplanarPoint(nrm, O.cyl.position);
      if (!ray.ray.intersectPlane(plane, hit)) return;
      off.copy(O.cyl.position).sub(hit);
      held = true; ctx.dragging = true; vy = 0;
      dom2.style.cursor = 'grabbing';
    });
    dom2.addEventListener('pointermove', function (e) {
      setRay(e);
      if (!held) { dom2.style.cursor = ray.intersectObject(O.cyl).length ? 'grab' : 'default'; return; }
      if (ray.ray.intersectPlane(plane, hit)) {
        O.cyl.position.copy(hit).add(off);
        constrain(O.cyl.position);
      }
    });
    function drop() {
      if (!held) return;
      held = false; ctx.dragging = false;
      dom2.style.cursor = 'grab';
      var p = O.cyl.position;
      if (inWallRing(p) && p.y - D.CYL_H / 2 < RIM) {
        var dx = p.x - BP.x, dz = p.z - BP.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
        var k = (D.BEAKER_R + D.CYL_R + 0.001) / d;
        p.x = BP.x + dx * k; p.z = BP.z + dz * k;
      }
    }
    dom2.addEventListener('pointerup', drop);
    dom2.addEventListener('pointercancel', drop);

    refresh();

    /* ---------- Панель: материал, показания, таблица измерений ---------- */
    var ro2 = ctx.readout;
    panel.innerHTML =
      '<h3>Цилиндр</h3>' +
      '<div class="sim-mats" id="sim-mats" style="display:flex;gap:6px;flex-wrap:wrap"></div>' +
      '<h3>Показания</h3>' +
      '<div class="sim-readout"><span>Масса на весах</span><b id="ro-mass">0,0 г</b></div>' +
      '<div class="sim-readout"><span>Уровень воды</span><b id="ro-level">150 мл</b></div>' +
      '<div class="sim-readout"><span>Объём погружённой части</span><b id="ro-vs">0,0 см³</b></div>' +
      '<div class="sim-readout"><span>Вес в воздухе P₁</span><b id="ro-p1">0,00 Н</b></div>' +
      '<div class="sim-readout"><span>Вес в воде P₂</span><b id="ro-p2">0,00 Н</b></div>' +
      '<div class="sim-readout"><span>Сила Архимеда F_A</span><b id="ro-fa">0,00 Н</b></div>' +
      '<div style="display:flex;gap:8px">' +
        '<button type="button" class="sim-btn primary" id="sim-rec">Записать</button>' +
        '<button type="button" class="sim-btn" id="sim-reset">Сбросить</button>' +
      '</div>' +
      '<table class="sim-table"><thead><tr><th>№</th><th>Тело</th><th>m, г</th><th>V, см³</th><th>F_A, Н</th></tr></thead>' +
      '<tbody id="sim-rows"></tbody></table>';

    function fmt(v, d) { return v.toFixed(d).replace('.', ','); }
    function $(id) { return panel.querySelector('#' + id); }

    var matsEl = $('sim-mats'), matBtns = {};
    Object.keys(MATERIALS).forEach(function (key) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'sim-btn' + (key === ctx.state.material ? ' primary' : '');
      b.textContent = MATERIALS[key].name;
      b.addEventListener('click', function () {
        ctx.setMaterial(key);
        Object.keys(matBtns).forEach(function (k) { matBtns[k].classList.toggle('primary', k === key); });
      });
      matBtns[key] = b;
      matsEl.appendChild(b);
    });

    var rowsEl = $('sim-rows'), rowN = 0;
    $('sim-rec').addEventListener('click', function () {
      rowN++;
      var tr = document.createElement('tr');
      tr.innerHTML = '<td>' + rowN + '</td><td>' + MATERIALS[ctx.state.material].name + '</td>' +
        '<td>' + (ro2.onScale ? fmt(ro2.mass_g, 1) : '—') + '</td>' +
        '<td>' + fmt(ro2.Vs_cm3, 1) + '</td>' +
        '<td>' + fmt(ro2.FA, 2) + '</td>';
      rowsEl.appendChild(tr);
    });
    $('sim-reset').addEventListener('click', function () {
      ctx.reset();
      rowsEl.innerHTML = '';
      rowN = 0;
    });

    var elMass = $('ro-mass'), elLevel = $('ro-level'), elVs = $('ro-vs');
    var elP1 = $('ro-p1'), elP2 = $('ro-p2'), elFa = $('ro-fa');
    ctx.updatePanel = function () {
      elMass.textContent = fmt(ro2.mass_g, 1) + ' г';
      elLevel.textContent = fmt(ro2.level_ml, 0) + ' мл';
      elVs.textContent = fmt(ro2.Vs_cm3, 1) + ' см³';
      elP1.textContent = fmt(ro2.P, 2) + ' Н';
      elP2.textContent = fmt(ro2.P2, 2) + ' Н';
      elFa.textContent = fmt(ro2.FA, 2) + ' Н';
    };
    ctx.updatePanel();

    /* ---------- Цикл отрисовки ---------- */
    var clock = new T.Clock();
    function frame() {
      requestAnimationFrame(frame);
      if (document.hidden) { clock.getDelta(); return; }
      var dt = Math.min(clock.getDelta(), 0.05);
      ctx.step(dt);
      ctx.updatePanel();
      ctx.renderer.render(ctx.scene, ctx.camera);
    }
    frame();
  }

  window.SimKit1 = { mount: mount, MATERIALS: MATERIALS, CYL_VOLUME: CYL_VOLUME, G: G };
})();
