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
      const g=geometry();
      startX=S.dragging?S.dragX/W:g.source/W;
      startY=(S.dragging?S.dragY+(metalMode?0:g.h*.4):g.base-(metalMode?g.h*.52:0))/H;
      transfer=returning=0;
      S.mixed = true;
      const pause=stage.querySelector('#ui-pause');
      if(pause?.getAttribute('aria-pressed')==='true') pause.click();
      S.progress = 0;
    };
    S.reset = function () {
      transfer=returning=0;liquid.reset();drag=null;
      S.mixed = false;
      S.progress = 0;
      S.currentT = metalMode ? 20 : WATER.coldT;
      S.dragging = false;
    };
    sync();

    var labels = Scene.labels(ctx, function () { return P; });
    var tag = labels.tag;

    const B=Bench, liquid=B.water();
    let transfer=0, returning=0, startX=0,startY=0;
    function smooth(t) { t=clamp(t,0,1);return t*t*(3-2*t); }
    function geometry() {
      const w=Math.min(W*.29,H*.36),h=H*.42;
      return { w,h, x:W*.29, source:W*.735,base:H*.82 };
    }
    function drawProbe(x,base,h,temp) {
      const y=base-h;
      const paint=isSchematic()?'#fff':B.gradient(ctx,x-8,0,x+8,0,['#97a8b1','#fff','#dde5ed','#9eb1bf']);
      B.box(ctx,x-8,y,16,h,7,paint,'#5d768a');
      B.oval(ctx,x,base-8,4,4,P.red);
      B.rod(ctx,x,base-8,x,base-14-(h-23)*temp/100,2.5,'ink');
      B.poly(ctx,[[x,base-8],[x,base-14-(h-23)*temp/100]],null,P.red,2);
      for(let i=0;i<=20;i++) {
        const a=base-14-(h-23)*i/20;
        B.poly(ctx,[[x+2,a],[x+(i%2?5:7),a]],null,P.ink,.75);
      }
      tag(fmt(temp,0)+' °C',x-20,y-16,P.red);
    }
    function vessel(cx,base,w,h,amount,hot=false,tilt=0) {
      const x=cx-w/2,top=base-h, ry=w*.075, glass=isSchematic()?'#111':'#638097';
      ctx.save();
      // При переливании носик сосуда остаётся над приёмником.
      ctx.translate(x,top);ctx.rotate(-tilt);ctx.translate(-x,-top);
      B.oval(ctx,cx,base,w/2,ry,isSchematic()?'#fff':'#c3d3dfbc',glass);
      B.box(ctx,x,top,w,h,4,isSchematic()?'#fff':'#e6f4ff4d',glass);
      B.oval(ctx,cx,top,w/2,ry,isSchematic()?'#fff':'#ffffff66',glass);

      if(amount>0) {
        const level=base-h*amount;
        const col=hot?['#f5c4a683','#d87846b8']:['#7ecaff84','#237fcec4'];
        const fill=isSchematic()?'#ddd':B.gradient(ctx,0,level,0,base,col);
        ctx.save();
        ctx.beginPath();ctx.rect(x+2,top,w-4,h);ctx.clip();
        if(tilt>.001) {
          // Горизонтальная поверхность в наклонённом стакане. Площадь сечения
          // жидкости задаёт расстояние от дна до границы на левой стенке.
          const slope=Math.tan(tilt);
          const cut=Math.sqrt(2*w*h*amount*slope);
          const depth=slope*w>2*h*amount?cut:h*amount+w*slope/2;
          B.poly(ctx,[[x,base-depth],[x+w,base-depth+w*slope],[x+w,base],[x,base]],fill,glass);
        } else {
          const points=hot?[[x,level],[x+w,level]]:liquid.surface(x,level,w);
          B.poly(ctx,[...points,[x+w,base],[x,base]],fill);
          B.oval(ctx,cx,level,w/2,ry,hot?'#ffdab488':'#b2e3ff88');
          B.poly(ctx,points,null,isSchematic()?'#222':'#fff',1.7);
          if(isSchematic()) {
            for(let u=x-h;u<x+w;u+=10) B.poly(ctx,[[u,base],[u+h*amount,level]],null,'#777',.65);
          }
        }
        ctx.restore();
        if(!hot) {
          liquid.shimmer(ctx,x,level,w,base-level);
          liquid.spray(ctx,x,level,w);
        }
      }
      if(!isSchematic()) {
        const shine=B.gradient(ctx,x,0,x+w,0,['#ffffff90','#ffffff1a','#fff0','#7996b23d','#ffffff8c']);
        B.box(ctx,x+1,top,w-2,h,3,shine);
        B.box(ctx,x+6,top+ry+5,3,h-ry-12,1,'#ffffffaa');
        B.oval(ctx,cx,top,w/2,ry,null,'#ffffffcc');
      }
      for(let i=1;i<=8;i++){
        const yy=base-h*i/10;
        B.poly(ctx,[[x+w*.82,yy],[x+w*(i%2?.88:.94),yy]],null,glass);
      }
      ctx.restore();
    }

    function sample(x,y,w) {
      B.oval(ctx,x,y-w*.18,4,5,null,P.ink);
      B.weight(ctx,x,y,w*.31,w*.36);
    }
    function metalPosition(g,p) {
      const px=S.mixed?startX*W:g.source,py=S.mixed?startY*H:g.base-g.h*.52;
      const x=S.dragging?S.dragX:px+(g.x+g.w*.08-px)*smooth(p/.4);
      const y=S.dragging?S.dragY:py+(H*.204-py)*smooth(p/.2)+(g.base-g.h*.24-H*.204)*smooth((p-.45)/.55);
      const depth=y+g.w*.18-(g.base-g.h*.55);
      // Сечение цилиндра составляет около десятой части сечения сосуда.
      const submerged=Math.abs(x-g.x)<g.w*.33?clamp(depth/.9,0,g.w*.36):0;
      return {x,y,submerged};
    }
    S.draw=function(){
      labels.start(W,H);
      B.background(ctx,W,H);
      const {x,base,w,h,source}=geometry();
      const p=transfer, rise=smooth(p/.4), metal=metalMode?metalPosition(geometry(),p):null;
      const poured=metalMode?0:smooth((p-.41)/.59);
      const amount=metalMode ? .55+.1*metal.submerged/h:.45+.30*poured;
      B.shadow(ctx,x,base+8,w*.91,w*.2);
      B.shadow(ctx,source,base+8,w*.76,w*.14);
      B.block(ctx,x-w*.62,base+3,w*1.21,Math.max(8,h*.063),'ink',4);
      vessel(x,base,w,h,amount);
      drawProbe(x-w*.27,base-h*.19,h*1.07,S.currentT);
      B.text(ctx,'Калориметр',x,base+H*.103,P.ink,12);
      if(metalMode) {
        vessel(source,base,w*.81,h*.84,.65,true);
        const {x:px,y:py}=metal;
        sample(px,py,w);
        if(!isSchematic()) {
          const tankX=px<source-w*.8 ? x:source, left=tankX===x;
          const level=left?base-h*amount:base-h*.84*.65;
          const width=left?w:w*.81;
          ctx.save();
          ctx.beginPath();ctx.rect(tankX-width/2,level,width,base-level);ctx.clip();
          B.box(ctx,px-w*.156,py-w*.19,w*.312,w*.39,w*.028,left?'#499ce670':'#fb955640');
          B.poly(ctx,[[px-w*.18,level],[px+w*.18,level]],null,'#ffffffaa',1.4);
          ctx.restore();
        }
        if(!S.mixed || p<.55) tag('100 °C',px-w*.2,py-w*.28,P.red);
        B.text(ctx,'Горячая вода',source,base+H*.103,P.ink,12);
      } else {
        const sw=w*.75,sh=h*.8;
        const px=S.dragging?S.dragX:source+((S.mixed?startX*W:source)-source)+(x+w*.09+sw/2-startX*W)*rise;
        const py=S.dragging?S.dragY+sh*.5:base+((S.mixed?startY*H:base)-base)+(Math.max(H*.245,sw+8)+sh-startY*H)*rise;
        const fill=.64*(1-poured);
        // Угол подбирается так, чтобы свободная поверхность доходила до края.
        const tilt=fill>.5?Math.atan(2*sh*(1-fill)/sw):Math.atan2(sh,2*sw*fill);
        if(p>.41 && p<1) {
          const end=base-amount*h;
          ctx.beginPath();ctx.moveTo(px-sw/2,py-sh);
          ctx.quadraticCurveTo(px-sw/2-9,py-sh+6,x+w*.02,end);
          ctx.strokeStyle=isSchematic()?'#111':'#579dcc';ctx.lineWidth=2+5*Math.sin(Math.PI*poured);ctx.stroke();
          ctx.strokeStyle='#e2f5ff';ctx.lineWidth=1.6;ctx.stroke();
        }
        const back=smooth(returning);
        vessel(px+(source-px)*back,py+(base-py)*back,sw,sh,fill,true,tilt*rise*(1-back));
        if(!S.mixed) tag('80 °C',px-18,py-sh-22,P.red);
        B.text(ctx,S.mixed?'Стакан':'Горячая вода',source,base+H*.103,P.ink,12);
      }
      if(S.mixed && S.progress>=1) tag('Тепловое равновесие',W*.5-64,H*.09,P.green);
    };
    function localPoint(e) {
      var r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    function hotHit(p) {
      if (S.mixed) return false;
      const g=geometry();
      if(metalMode) return Math.hypot(p.x-g.source,p.y-g.base+g.h*.52)<Math.max(28,g.w*.25);
      return Math.abs(p.x-g.source)<g.w*.4 && p.y>g.base-g.h*.9 && p.y<g.base;
    }
    function inCalorimeter(p) {
      const g=geometry();
      return Math.abs(p.x-g.x)<g.w*.68 && p.y>g.base-g.h*1.6 && p.y<g.base+12;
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
      q('ro-status').textContent = d.ready ? 'тепловое равновесие' : !d.mixed ? 'ожидание' :
        S.progress>0 ? 'идёт теплообмен' : metalMode?'перенос цилиндра':'наклон стакана';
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

    Scene.run(view, function (dt) {
      if(S.mixed && S.progress<1 && dt) {
        const before=transfer;
        transfer=Math.min(1,transfer+dt/(metalMode ? .94:1.55));
        const contact=metalMode && metalPosition(geometry(),transfer).submerged>0;
        if(contact && !metalPosition(geometry(),before).submerged) liquid.disturb(.58,.16,.95,true);
        if(!metalMode && transfer>.41 && transfer<1) {
          if(before<=.41) liquid.disturb(.51,.045,.58,true);
          liquid.disturb(.51,.055,dt*(1.9+Math.sin(transfer*72)*5));
        }
        if(transfer===1) returning=Math.min(1,returning+dt/.6);
        if(metalMode?contact:transfer>.41) {
          S.progress=Math.min(1,S.progress+dt/2.5);
          const f=metalMode?(1-Math.exp(-4*S.progress))/(1-Math.exp(-4)):
            smooth((transfer-.41)/.59);
          const m=WATER.hotM*f;
          S.currentT=metalMode?20+(S.finalT-20)*f:
            (WATER.coldM*WATER.coldT+m*WATER.hotT)/(WATER.coldM+m);
        }
      }
      const rippling=liquid.advance(dt);
      sync();
      S.updatePanel();
      S.draw();
      return rippling || S.mixed && S.progress < 1;
    });
    return S;
  }

  window.SimKit7 = { mount: mount };
})();
