/* Интерактивная оптическая скамья комплекта №4.
   Предмет, линза и экран перетаскиваются вручную; изображение считается по формуле тонкой линзы. */

(function () {
  'use strict';

  var F_LENS = 0.10;
  var OBJECT_H = 0.060;
  var SHARP_TOL = 0.006;

  var PAL_LIGHT = {
    bgTop: '#f7f4ef', bgBot: '#dedfe5', grid: 'rgba(105,116,136,.16)',
    bench: '#b98d5e', benchEdge: 'rgba(77,55,33,.42)', rail: '#435064',
    ink: '#17202c', mute: '#5b6675', axis: 'rgba(70,85,105,.35)',
    glass: 'rgba(105,170,220,.28)', glassEdge: '#4d86b5', screen: '#f4f1e9', screenEdge: '#5b6675',
    object: '#c24b3c', image: '#2f6bd8', ray: 'rgba(195,110,35,.55)', ray2: 'rgba(47,107,216,.55)',
    tagBg: 'rgba(255,255,255,.94)', instBg: 'rgba(255,255,255,.82)', green: '#1f8a63', warn: '#c05b18'
  };
  var P = PAL_LIGHT;
  function setPal() {
    P = window.isSchematic && window.isSchematic() ? window.schematicPalette(PAL_LIGHT) :
      PAL_LIGHT;
  }
  setPal();
  document.addEventListener('themechange', setPal);
  document.addEventListener('viewmodechange', setPal);

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function fmt(v, d) { return Number(v).toFixed(d).replace('.', ','); }
  function roundTo(v, step) { return Math.round(v / step) * step; }

  function mount(stage, lab) {
    stage.hidden = false;
    stage.innerHTML = '<div class="sim-view" id="sim-view"><canvas id="sim-canvas"></canvas></div><aside class="sim-panel" id="sim-panel"></aside>';
    var view = stage.querySelector('#sim-view');
    var panel = stage.querySelector('#sim-panel');
    var canvas = stage.querySelector('#sim-canvas');
    var ctx = canvas.getContext('2d');
    var distant = lab.id === 'k4-1';
    var S = {
      lab: lab,
      distant: distant,
      objectPos: distant ? 0 : 0.18,
      lensPos: distant ? 0.42 : 0.48,
      screenPos: distant ? 0.55 : 0.68,
      data: null,
      history: { far: null, mid: null, near: null },
      flags: { far: false, mid: false, near: false, sharp: false }
    };

    var W = 800, H = 420, DPR = 1;
    var board = { x0: 0.06, x1: 0.94, top: 0.18, bottom: 0.88 };
    function resize() {
      W = view.clientWidth || 800;
      H = view.clientHeight || 420;
      DPR = Scene.resolution(W, H);
      canvas.width = Math.round(W * DPR);
      canvas.height = Math.round(H * DPR);
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }
    resize();
    if (window.ResizeObserver) new ResizeObserver(resize).observe(view);
    else window.addEventListener('resize', resize);

    function benchX(m) { return (board.x0 + (board.x1 - board.x0) * m) * W; }
    function axisY() { return H * 0.50; }

    function sync() {
      var d = S.distant ? Infinity : S.lensPos - S.objectPos;
      var fActual = S.screenPos - S.lensPos;
      var fIdeal, gamma, virtual = false;
      if (!S.distant && Math.abs(d-F_LENS)<1e-7) {
        fIdeal=Infinity;gamma=Infinity;virtual=true;
      } else if (S.distant) {
        fIdeal = F_LENS;
        gamma = 0;
      } else if (d > F_LENS) {
        fIdeal = F_LENS * d / (d - F_LENS);
        gamma = -fIdeal / d;
      } else {
        fIdeal = F_LENS * d / (d - F_LENS);
        gamma = -fIdeal / d;
        virtual = true;
      }
      var sharp = !virtual && Math.abs(fActual - fIdeal) <= SHARP_TOL;
      if (sharp) {
        S.flags.sharp = true;
        if (!S.distant) {
          if (d > 2 * F_LENS + 1e-7) {
            S.flags.far = true;
            S.history.far = { d: d, f: fActual, gamma: gamma };
          } else if (d > F_LENS && d < 2*F_LENS - 1e-7) {
            S.flags.mid = true;
            S.history.mid = { d: d, f: fActual, gamma: gamma };
          }
        }
      }
      if (!S.distant && d < F_LENS - 1e-7) {
        S.flags.near = true;
        S.history.near = { d: d, f: fIdeal, gamma: gamma };
      }
      S.data = {
        d: d, f: fActual, fIdeal: fIdeal, gamma: gamma, virtual: virtual, sharp: sharp,
        imagePos: S.lensPos + fIdeal, imageHeight: S.distant ? 0 : OBJECT_H * gamma,
        dRounded: S.distant ? 0 : roundTo(d, 0.01), fRounded: roundTo(fActual, 0.01),
        flags: S.flags, history: S.history
      };
      return S.data;
    }

    S.measure = function () { return sync(); };
    S.reset = function () {
      S.objectPos = distant ? 0 : 0.18;
      S.lensPos = distant ? 0.42 : 0.48;
      S.screenPos = distant ? 0.55 : 0.68;
      sync();
    };
    sync();

    var labels = Scene.labels(ctx, function () { return P; });
    var tag = labels.tag;

    function vscale() { return H / 0.50; }
    function objectPx() { return OBJECT_H * vscale(); }

    const B=Bench;
    function drawBackground() {
      B.background(ctx,W,H);
      const left=benchX(0),right=benchX(1),y=H*.694;
      B.shadow(ctx,W*.51,y+18,W*.52,H*.065);
      B.block(ctx,left-8,y,right-left+16,14,'oak',7);
      B.rod(ctx,left,y-6,right,y-6,9);
      for(const pos of [S.lensPos,S.screenPos,S.objectPos]) {
        const x=benchX(pos);
        B.rod(ctx,x,y-6,x,axisY(),6);
        B.block(ctx,x-9,y-7,18,11,'ink',3);
        B.ball(ctx,x,y-2,3.8);
      }
      ctx.strokeStyle = P.axis;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(benchX(0) - 15, axisY());
      ctx.lineTo(benchX(1) + 15, axisY());
      ctx.stroke();
      ctx.setLineDash([]);
    }

    function drawRuler() {
      var y = H * 0.78;
      ctx.strokeStyle = P.mute;
      ctx.lineWidth = 1;
      ctx.font = '600 9px ui-monospace, Consolas, monospace';
      ctx.fillStyle = P.mute;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.beginPath();
      ctx.moveTo(benchX(0), y);
      ctx.lineTo(benchX(1), y);
      ctx.stroke();
      for (var cm = 0; cm <= 100; cm++) {
        var x = benchX(cm / 100);
        var len = cm % 10 === 0 ? 9 : (cm % 5 === 0 ? 6 : 3);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + len);
        ctx.stroke();
        if (cm % 10 === 0) ctx.fillText(String(cm), x, y + 12);
      }
      ctx.textAlign = 'left';
      ctx.fillText('см', benchX(1)+2, y - 6);
    }

    function drawArrow(x, baseY, tipY, color, label) {
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x, baseY);
      ctx.lineTo(x, tipY);
      ctx.stroke();
      var dir = tipY < baseY ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(x, tipY);
      ctx.lineTo(x - 6, tipY - dir * 10);
      ctx.lineTo(x + 6, tipY - dir * 10);
      ctx.closePath();
      ctx.fill();
      if (label) tag(label, x + 9, Math.min(baseY, tipY) - 16, color);
    }

    function drawLens(x) {
      var cy = axisY(), h = Math.min(H * 0.42, 190), w = Math.max(16, W * 0.022);
      const gloss=B.gradient(ctx,x-w/2,0,x+w/2,0,['#5c90acbc','#e4fdffda','#89cbf276','#4584a4b9']);
      B.oval(ctx,x,cy,w*.56,h/2,isSchematic()?'#fff':gloss,P.glassEdge);
      if(!isSchematic()) B.oval(ctx,x-w*.16,cy-h*.15,w*.11,h*.16,'#ffffffaa');
      B.weight(ctx,x,cy+h*.5,w*.86,7);
      tag('линза', x - w / 2 - 7, cy - h / 2 + 12, P.glassEdge, 'right');
    }

    function drawScreen(x) {
      var top = H*.24,bottom=H*.674;
      const w=Math.min(W*.046,36);
      B.poly(ctx,[[x-3,top],[x+w,top-6],[x+w,bottom-5],[x-3,bottom]],isSchematic()?'#fff':
        B.gradient(ctx,x,top,x+w,bottom,['#f8faff','#fff','#dde3eb']),P.screenEdge);
      B.rod(ctx,x-3,top,x-3,bottom,4);
      if(!isSchematic() && !S.data.virtual) {
        const blur=clamp(Math.abs(S.data.f/S.data.fIdeal-1)*30,2,18);
        const center=axisY()-(S.distant?0:S.data.imageHeight*vscale()*S.data.f/S.data.fIdeal);
        ctx.save();ctx.beginPath();ctx.rect(x-3,top,w+3,bottom-top);ctx.clip();
        const g=ctx.createRadialGradient(x+5,center,0,x+5,center,blur*1.6);
        g.addColorStop(0,'#ffb031');g.addColorStop(1,'#ffad2700');
        B.oval(ctx,x+5,center,blur*1.6,blur*1.6,g);
        ctx.restore();
      }
      tag('экран', x + 9, top + 12, P.screenEdge);
    }

    function drawObject() {
      var x = benchX(S.objectPos), y = axisY(), top = y - objectPx();
      if (S.distant) {
        var lx = Math.max(32, benchX(-0.02));
        ctx.fillStyle = isSchematic() ? P.instBg : B.gradient(ctx,0,y-35,0,y+35,B.rgb.ink);
        ctx.strokeStyle = P.mute;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(lx - 22, y - 35, 44, 70, 7);
        ctx.fill();
        ctx.stroke();
        B.rod(ctx,lx+23,y-21,lx+23,y+21,7,'brass');
        ctx.fillStyle = isSchematic()?P.object:'#ffe194';
        ctx.font = '700 22px ui-monospace, Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('∞', lx, y);
        tag('удалённый источник', Math.max(8, lx - 45), y + 50, P.object);
      } else {
        B.weight(ctx,x,y+5,13,9,'brass');
        drawArrow(x, y, top, P.object, 'предмет');
      }
    }

    function drawImage() {
      var d = S.data;
      if (S.distant) {
        if (d.sharp) B.oval(ctx,benchX(S.screenPos),axisY(),3,3,P.image);
        return;
      }
      if (d.virtual) {
        if(!Number.isFinite(d.imagePos) || d.imagePos<-.1) return;
        var vx = benchX(d.imagePos), ih = Math.abs(d.imageHeight) * vscale();
        ctx.save();
        ctx.setLineDash([5, 4]);
        drawArrow(vx, axisY(), axisY() - ih, P.image, 'мнимое изображение');
        ctx.restore();
        return;
      }
      if (!d.sharp) return;
      var ix = benchX(S.screenPos), h = d.imageHeight * vscale();
      drawArrow(ix, axisY(), axisY() - h, P.image, 'изображение');
    }

    function drawRays() {
      const d=S.data,ox=benchX(S.objectPos),lx=benchX(S.lensPos),sx=benchX(S.screenPos);
      const px=benchX(1)-benchX(0),cy=axisY(),oy=cy-objectPx();
      const colors=[P.ray,P.ray2];
      ctx.save();
      ctx.beginPath();ctx.rect(0,H*.13,W,H*.56);ctx.clip();
      for(let i=0;i<2;i++) {
        const h=S.distant?objectPx()*(2*i-1):(i?0:-objectPx());
        const start=S.distant?cy+h:oy;
        const slope=(S.distant?0:(cy+h-start)/(lx-ox))-h/(F_LENS*px);
        const end=cy+h+slope*(sx-lx);
        const pts=[[S.distant?Math.max(32,benchX(-.02))+25:ox,start],[lx,cy+h],[sx,end]];
        if(!isSchematic()){
          ctx.globalAlpha=.22;B.poly(ctx,pts,null,colors[i],6);ctx.globalAlpha=1;
        }
        B.poly(ctx,pts,null,colors[i],1.7);
        if(d.virtual && Number.isFinite(d.imagePos)){
          ctx.setLineDash([4,4]);
          B.poly(ctx,[[lx,cy+h],[benchX(d.imagePos),cy-d.imageHeight*vscale()]],null,colors[i],1.2);
          ctx.setLineDash([]);
        }
      }
      ctx.restore();
    }

    function drawDistances() {
      var y = H * 0.96;
      function bracket(x1, x2, label, color) {
        ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x1, y - 4); ctx.lineTo(x1, y + 4); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x2, y - 4); ctx.lineTo(x2, y + 4); ctx.stroke();
        tag(label, (x1 + x2) / 2-29, y - 14, color);
      }
      if (!S.distant) bracket(benchX(S.objectPos), benchX(S.lensPos), 'd = ' + fmt(S.lensPos - S.objectPos, 2) + ' м', P.mute);
      bracket(benchX(S.lensPos), benchX(S.screenPos), 'f = ' + fmt(S.screenPos - S.lensPos, 2) + ' м', P.mute);
    }

    S.draw = function () {
      labels.start(W, H);
      drawBackground();
      drawRuler();
      drawObject();
      drawLens(benchX(S.lensPos));
      drawScreen(benchX(S.screenPos));
      drawRays();
      drawImage();
      drawDistances();
      var d = S.data;
      var status = !isFinite(d.gamma)?'Параллельные лучи':d.virtual ? 'мнимое изображение' : (d.sharp ? 'резко' : 'нерезко');
      tag(status, W - 120, H * 0.12, d.virtual ? P.image : (d.sharp ? P.green : P.warn));
    };

    function localPoint(e) {
      var r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    function posFromX(x) { return clamp((x / W - board.x0) / (board.x1 - board.x0), 0, 1); }
    function hitControl(p) {
      var best = null, bd = 22;
      function test(name, pos) {
        var x = benchX(pos), dd = Math.abs(p.x - x);
        if (dd < bd && p.y > H * 0.18 && p.y < H * 0.76) { bd = dd; best = name; }
      }
      if (!S.distant) test('object', S.objectPos);
      test('lens', S.lensPos);
      test('screen', S.screenPos);
      return best;
    }
    var drag = null;
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', function (e) {
      var p = localPoint(e), hit = hitControl(p);
      if (!hit) return;
      drag = { kind: hit, id: e.pointerId };
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      e.preventDefault();
    });
    canvas.addEventListener('pointermove', function (e) {
      var p = localPoint(e);
      if (!drag) {
        canvas.style.cursor = hitControl(p) ? 'grab' : 'default';
        return;
      }
      if (e.pointerId !== drag.id) return;
      var pos = posFromX(p.x);
      if (drag.kind === 'object') S.objectPos = clamp(pos, 0.02, S.lensPos - 0.05);
      else if (drag.kind === 'lens') S.lensPos = clamp(pos, S.distant ? 0.12 : S.objectPos + 0.05, S.screenPos - 0.02);
      else S.screenPos = clamp(pos, S.lensPos + 0.02, 0.98);
      sync();
      canvas.style.cursor = 'grabbing';
      e.preventDefault();
    });
    function endDrag(e) {
      if (!drag || e.pointerId !== drag.id) return;
      drag = null;
      canvas.style.cursor = 'default';
      if (canvas.hasPointerCapture && canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    }
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', function () { drag = null; canvas.style.cursor = 'default'; });

    S.setCase = function (kind) {
      S.lensPos = 0.55;
      if (kind === 'far') {
        S.objectPos = 0.28;
        S.screenPos = S.lensPos + F_LENS * (S.lensPos - S.objectPos) / (S.lensPos - S.objectPos - F_LENS);
      } else if (kind === 'mid') {
        S.objectPos = 0.40;
        S.screenPos = S.lensPos + F_LENS * (S.lensPos - S.objectPos) / (S.lensPos - S.objectPos - F_LENS);
      } else {
        S.objectPos = 0.49;
        S.screenPos = 0.65;
      }
      sync();
    };

    var note = lab.id === 'k4-1' ? 'Двигайте экран до резкого изображения. Расстояние от линзы до экрана равно F.' :
      (lab.id === 'k4-2' ? 'Меняйте положение линзы и экрана, пока изображение на экране не станет резким.' :
        'Перемещайте предмет и экран. Проследите случаи d > 2F, F < d < 2F и d < F.');
    panel.innerHTML = `<h3>Оптическая скамья</h3><p class="exam-note">${note}<br>Перетаскивайте предмет, линзу и экран вдоль скамьи.</p>` +
      '<div class="sim-readout"><span>Состояние</span><b id="ro-status">—</b></div>' +
      '<div class="sim-readout"><span>Расстояние d</span><b id="ro-d">—</b></div>' +
      '<div class="sim-readout"><span>Линза — экран f</span><b id="ro-f">—</b></div>' +
      '<div class="sim-readout"><span>Увеличение</span><b id="ro-g">—</b></div>' +
      '<div class="sim-readout"><span>Изображение</span><b id="ro-type">—</b></div>' +
      '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button type="button" class="sim-btn" id="ui-reset">Сброс</button></div>';
    if (lab.id === 'k4-3') {
      var box = document.createElement('div');
      box.style.cssText = 'display:flex;gap:6px;margin-top:10px;flex-wrap:wrap';
      function caseBtn(text, key) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'sim-btn'; b.style.fontSize = '12px'; b.style.padding = '5px 8px'; b.textContent = text;
        b.addEventListener('click', function () { S.setCase(key); });
        box.appendChild(b);
      }
      caseBtn('d > 2F', 'far');
      caseBtn('F < d < 2F', 'mid');
      caseBtn('d < F', 'near');
      panel.appendChild(box);
    }
    function q(id) { return panel.querySelector('#' + id); }
    q('ui-reset').insertAdjacentHTML('beforebegin','<button id="ui-minus" class="sim-btn">Экран −1 см</button><button id="ui-plus" class="sim-btn">Экран +1 см</button>');
    q('ui-minus').onclick=()=>{S.screenPos=clamp(S.screenPos-.01,S.lensPos+.02,.98);sync();};
    q('ui-plus').onclick=()=>{S.screenPos=clamp(S.screenPos+.01,S.lensPos+.02,.98);sync();};
    q('ui-reset').addEventListener('click', function () { S.reset(); });
    S.updatePanel = function () {
      var d = S.data;
      q('ro-status').textContent = !isFinite(d.gamma)?'Изображение в бесконечности':d.virtual ? 'мнимое изображение' : (d.sharp ? 'изображение резкое' : 'нужно настроить резкость');
      q('ro-status').style.color = d.virtual ? 'var(--accent-ink)' : 'var(--ink)';
      q('ro-d').textContent = S.distant ? '∞' : fmt(d.d, 2) + ' м';
      q('ro-f').textContent = fmt(d.f, 2) + ' м';
      q('ro-g').textContent = S.distant ? '—' : !isFinite(d.gamma)?'∞':fmt(Math.abs(d.gamma), 2);
      q('ro-type').textContent = S.distant ? (d.sharp?'в фокусе':'размыто') : !isFinite(d.gamma)?'—':(d.virtual ? 'мнимое, прямое' : (d.sharp ? 'действительное, перевёрнутое' : '—'));
      panel.dataset.sharp = d.sharp ? '1' : '0';
      panel.dataset.f = d.f.toFixed(3);
      panel.dataset.d = S.distant ? 'inf' : d.d.toFixed(3);
    };
    Scene.run(view, function (dt) {
      sync();
      S.updatePanel();
      S.draw();
      return false;
    });
    return S;
  }

  window.SimKit4 = { mount: mount };
})();
