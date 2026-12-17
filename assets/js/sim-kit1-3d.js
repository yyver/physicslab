/* Гидростатика. Геометрия и динамика в СИ, объём в интерфейсе в мл.
   Погружённый объём вычисляется по сечению образца и глубине. */
(function () {
  'use strict';
  const G = 9.8;
  const TANK = { w: 0.14, d: 0.10, h: 0.14 };
  const AREA = TANK.w * TANK.d, WATER = 0.0012;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const fmt = (x, n=0) => x.toFixed(n).replace('.', ',');
  const MATERIALS = {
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

  function mount(stage, lab) {
    stage.hidden = false;
    stage.innerHTML = `
      <div class="sim-view hydro" id="sim-view">
        <canvas id="sim-canvas" aria-label="Перетаскивайте тело в баке и отпускайте, чтобы наблюдать движение в воде."></canvas>
      </div>
      <aside class="sim-panel hydro-panel" id="sim-panel">
        <h3>Тело</h3>
        <div class="materials">${['foam','wood','ice','aluminium','steel','copper'].map(key =>
          `<button data-material="${key}" style="--sample:${MATERIALS[key].color}">${MATERIALS[key].name}</button>`).join('')}</div>
        <label class="sim-readout">Материал
          <select id="ui-mats">${Object.entries(MATERIALS).map(([id,m])=>`<option value="${id}">${m.name}</option>`).join('')}</select>
        </label>
        <div class="body-fields">
          <label>Масса, г<input type="number" step="any" id="ui-mass" min="0.3" max="4000" inputmode="decimal"></label>
          <label>Объём, мл<input type="number" step="any" id="ui-vol" min="10" max="200" inputmode="numeric"></label>
        </div>
        <label class="sim-readout" ${lab.id==='k1-4'?'':'hidden'}>Вода
          <select id="ui-liquid"><option value="1000">Пресная</option><option value="1200">Подсоленная</option></select>
        </label>
        <label class="sim-readout" ${lab.id==='k1-5'?'':'hidden'}>Глубина
          <select id="ui-height">
            <option value="0">Малая</option>
            <option value="0.5">Средняя</option>
            <option value="1">Большая</option>
          </select>
        </label>
        <label for="depth" class="depth-label">Погружение на подвесе <b id="ro-sub"></b></label>
        <input type="range" min="0" max="100" step="1" id="depth">
        <div class="depth-steps">${[0,25,50,75,100].map(n=>`<button data-sub="${n}">${n}%</button>`).join('')}</div>
        <div class="sim-actions"><button class="sim-btn primary" id="ui-drop">Бросить в воду</button>
          <button class="sim-btn" id="ui-reset">Сброс</button></div>
        <div class="sim-readout"><span>Плотность тела</span><b id="ro-rho"></b></div>
        <div class="sim-readout"><span>Плотность воды</span><b id="ro-liquid"></b></div>
        <div class="sim-readout"><span>Объём в баке</span><b id="ro-lvl"></b></div>
        <div class="sim-readout"><span>Состояние</span><b id="ro-state"></b></div>
        <div class="sim-readout" hidden><span>Динамометр</span><b id="ro-tension"></b></div>
        <div class="sim-readout"><span>Мензурка</span><b id="ro-beaker"></b></div>
        <div class="hydro-switches">
          <label><input type="checkbox" data-show="forces" checked> Силы</label>
          <label><input type="checkbox" data-show="scale" checked> Шкалы</label>
          <label><input type="checkbox" data-show="vol" checked> Уровень</label>
        </div>
      </aside>`;
    const elements = new Map(Array.from(stage.querySelectorAll('[id]'), el=>[el.id,el]));
    const q = id => elements.get(id);
    if (lab.id !== 'k1-1') {
      // Уровень погружения и шкала прибора должны быть видны вместе на телефоне.
      const panel=q('sim-panel');
      panel.prepend(panel.querySelector('.depth-label'), q('depth'), panel.querySelector('.depth-steps'),
        q('ui-liquid').parentElement, q('ui-height').parentElement);
    }
    const canvas = q('sim-canvas'), view = q('sim-view'), ctx = canvas.getContext('2d');
    const S = { lab, mass:.108, volume:.04, material:'aluminium', liquid:1000, held:false,
      show:{forces:true,scale:true,vol:true}, out:{}, body:{x:0, y:0, z:0, vy:0} };
    const {body, out:o} = S;
    let radius, height, area, fraction, moving=false, grab;
    const waves=Bench.water();
    // Измеряем натяжение подвеса. Во время свободного движения крючок разгружен.
    function tension() {
      return fraction===null && !S.held ? null : Math.max(0, o.W-o.FA);
    }
    S.dynamometers=[{name:'Натяжение', read:tension, autoRange:true}];
    let W,H,scale,cx,baseY,schematic,boxShape;
    function geometry() {
      const volume = S.volume / 1000;
      boxShape=['wood','foam','brick','ice','pvc','custom','ship'].includes(S.material);
      radius = boxShape ? Math.cbrt(volume)/2 : Math.cbrt(volume / (2.5 * Math.PI));
      area = boxShape ? 4*radius*radius : Math.PI * radius * radius;
      height = volume / area;
      o.rho = S.mass / volume;
      o.W = S.mass * G;
    }
    function derive() {
      // A·h = Vводы + S·clamp(h − y, 0, Hтела).
      o.sub = clamp((WATER - body.y * AREA) / (AREA - area), 0, height);
      o.vSub = area * o.sub;
      o.subPct = 100 * o.sub / height;
      o.level = (WATER + o.vSub) / AREA;
      o.levelL = o.level * AREA * 1000;
      o.FA = S.liquid * G * o.vSub;
    }
    function suspend(part) {
      fraction = part;
      moving=false;
      const was=o.sub || 0;
      body.vy=0;
      body.y=(WATER+part*S.volume/1000)/AREA - part*height;
      if (part===0) body.y+=.009;
      if (part===1) {
        const depth=lab.id==='k1-5' ? +q('ui-height').value : 0;
        body.y=.002+(body.y-.008)*(1-depth);
      }
      derive();
      if(Math.abs(was-o.sub)>.0001) impact((o.sub-was)/height*.48,false);
    }
    function impact(strength,spray) {
      waves.disturb(.5+body.x/TANK.w,radius/TANK.w,strength,spray);
    }
    function drop() {
      fraction=null;
      body.x=body.z=body.vy=0;
      body.y=Math.min(.168-height,WATER/AREA+.052);
      moving=true;
      derive();
    }
    // Вертикальное движение. Присоединённая масса и сопротивление воды
    // приближены для цилиндра. При контакте с дном удар неупругий.
    function step(dt) {
      const count=Math.ceil(dt*480);
      for(let i=0;i<count && moving;i++) {
        const h=dt/count, submerged=o.sub/height, previous=o.sub;
        const added=.45*S.liquid*o.vSub;
        const drag=(.5*S.liquid*area*1.1*Math.abs(body.vy) +
          .55*Math.sqrt(S.liquid*G*area*(S.mass+added))) * Math.min(1,submerged*8);
        body.vy+=(o.FA-o.W-drag*body.vy)*h/(S.mass+added);
        body.y+=body.vy*h;
        if(body.y<=0) {
          body.y=body.vy=0;
          if(o.rho>=S.liquid) moving=false;
        }
        derive();
        if (previous===0 && o.sub>0) impact(Math.min(1.05,Math.abs(body.vy)),body.vy<-.35);
        if (previous>0 && o.sub===0) impact(-Math.min(.4,Math.abs(body.vy)),false);
        if (o.sub>0 && o.sub<height) impact(-body.vy*h*5,false);
        if (Math.abs(body.vy)<.0002 && Math.abs(o.FA-o.W)<o.W*.0008 && o.rho<=S.liquid) {
          if (o.rho<S.liquid) body.y=(WATER+S.mass/S.liquid)/AREA-height*o.rho/S.liquid;
          body.vy=0;
          moving=false;
          derive();
        }
      }
    }
    function syncInputs() {
      q('ui-mats').value=S.material;
      stage.querySelectorAll('[data-material]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.material===S.material));
      q('ui-vol').value=+((S.volume*1000).toFixed(3));
      q('ui-mass').value=+((S.mass*1000).toFixed(3));
      q('ui-liquid').value=S.liquid;
    }
    function changeBody() {
      const density=MATERIALS[S.material].rho;
      if (density) S.mass=density*S.volume/1000;
      geometry();
      body.x=body.z=0;
      suspend(fraction ?? (o.rho<S.liquid?0:1));
      syncInputs();
    }
    function reset() {
      S.material='aluminium'; S.volume=.04; S.liquid=1000;
      fraction=lab.id==='k1-1'?0:1;
      q('ui-height').value='0';
      changeBody(); waves.reset();
    }
    q('ui-mats').onchange=e=>{
      S.material=e.target.value;
      if (S.material==='ship') S.volume=.2;
      changeBody();
      if(o.rho<S.liquid) drop();
    };
    stage.querySelectorAll('[data-material]').forEach(b=>b.onclick=()=>{
      q('ui-mats').value=b.dataset.material;
      q('ui-mats').dispatchEvent(new Event('change',{bubbles:true}));
    });
    q('ui-vol').onchange=e=>{
      const ml=e.target.valueAsNumber;
      if(Number.isFinite(ml)) S.volume=clamp(ml,10,200)/1000;
      changeBody();
    };
    q('ui-mass').onchange=e=>{
      const grams=e.target.valueAsNumber;
      if(Number.isFinite(grams)) {
        const rho=MATERIALS[S.material].rho;
        if(rho) S.volume=clamp(grams/rho,.01,.2);
        else S.mass=clamp(grams,.3,4000)/1000;
      }
      changeBody();
    };
    q('ui-liquid').onchange=e=>{ S.liquid=+e.target.value; derive(); if(fraction===null) moving=true; };
    q('ui-height').onchange=()=>suspend(1);
    q('depth').oninput=e=>suspend(+e.target.value/100);
    stage.querySelectorAll('[data-sub]').forEach(b=>b.onclick=()=>suspend(+b.dataset.sub/100));
    stage.querySelectorAll('[data-show]').forEach(b=>b.onchange=()=>{S.show[b.dataset.show]=b.checked;});
    q('ui-drop').onclick=drop;
    q('ui-reset').onclick=reset;
    reset();

    function reading(id, value) {
      const field=q(id);
      if (field.textContent!==value) field.textContent=value;
    }
    function updatePanel() {
      const pct=Math.round(o.subPct);
      if (q('depth').valueAsNumber!==pct) q('depth').value=pct;
      reading('ro-rho',fmt(o.rho)+' кг/м³');
      reading('ro-liquid',fmt(S.liquid)+' кг/м³');
      reading('ro-sub',pct+' %');
      const meter=Dynamometer.measure(tension(), true);
      reading('ro-tension',meter.unloaded?'Без нагрузки':meter.label);
      reading('ro-beaker',o.vSub>.000150001?'Выше 250 мл':fmt(100+o.vSub*1e6)+' мл');
      reading('ro-lvl',fmt(o.levelL*1000)+' мл');
      reading('ro-state',S.held?'в руке':fraction!==null?(o.FA>o.W?'удерживается':'на подвесе'):moving?
        (body.vy>0?'всплывает':'опускается'):body.y===0?'на дне':'плавает');
    }

    const B=Bench;
    function badge(str,x,y,color='#314151',size=11) {
      ctx.font='600 '+size+'px "Segoe UI", Arial';
      const w=ctx.measureText(str).width+11;
      x=clamp(x,w/2+2,W-w/2-2);
      y=clamp(y,11,H-12);
      B.box(ctx,x-w/2,y-9,w,18,4,'#fffffff2',schematic?'#111':'#49597042');
      B.text(ctx,str,x,y,schematic?'#111':color,size);
    }
    function densityBar() {
      const w=Math.min(W*.54,305),x=(W-w)/2,y=H*.098;
      B.box(ctx,x-8,y-22,w+16,46,6,'#ffffffea','#3645562b');
      const pos=rho=>x+w*clamp(.5+Math.log(rho/S.liquid)/7,0,1);
      const u=pos(o.rho);
      B.box(ctx,x,y-3,w,6,3,B.gradient(ctx,x,0,x+w,0,['#6ab6a2','#cbdfd4','#ebddd0','#db9785']));
      B.poly(ctx,[[u-3,y-6],[u+3,y-6],[u,y]],'#bb3e27');
      B.poly(ctx,[[cx-3,y+6],[cx+3,y+6],[cx,y]],'#185da6');
      B.text(ctx,'Тело · '+fmt(o.rho),clamp(u,x+22,x+w-22),y-13,'#aa382a',10);
      B.text(ctx,'Вода · '+S.liquid,cx,y+14,'#1d5a91',10);
    }
    function arrow(x,y,v,dir) {
      if(v<.00001) return;
      const color=schematic?'#111':dir<0?'#0063bb':'#bf352b';
      const length=H*.155*v/Math.max(.15,o.FA,o.W);
      const end=clamp(y+dir*Math.max(10,length),18,H-16);
      B.poly(ctx,[[x,y],[x,end]],null,color,2.4);
      B.poly(ctx,[[x,end],[x-4,end-dir*8],[x+4,end-dir*8]],color);
      badge((dir<0?'Fₐ ':'mg ')+fmt(v,2)+' Н',x+dir*40,end,color);
    }

    function instruments(left,right) {
      // Шкалы тех же диапазонов и с той же ценой деления, что в самостоятельной работе.
      const x=left*.43, y=H*.31,h=H*.41;
      const meter=Dynamometer.measure(tension(), true);
      const cap=meter.limit, color=schematic?'#111':'#334956';
      const face=schematic?'#fff':B.gradient(ctx,x-29,y,x+29,y,['#b7c8d0','#fafdff','#e1e9ed','#9eb1bf']);
      B.oval(ctx,x,y-18,7,9,null,color);
      B.box(ctx,x-26,y-11,52,h+22,6,face,color);
      B.box(ctx,x-17,y-5,34,h+10,3,'#fafbf9',color);
      for(let i=0;i<=50;i++){
        const py=y+h*i/50;
        B.poly(ctx,[[x-16,py],[x-(i%10?i%5?12:9:5),py]],null,color,.85);
        if(i%10===0) B.text(ctx,fmt(i*cap/50,cap===1?1:0),x+6,py,color,10);
      }
      const mark=y+meter.index/50*h;
      B.poly(ctx,[[x-22,mark],[x+21,mark]],null,schematic?'#111':'#d13b25',2);
      B.rod(ctx,x,y+h+11,x,y+h+25,3);
      ctx.beginPath();ctx.arc(x+5,y+h+25,5,0,Math.PI);
      ctx.strokeStyle=color;ctx.lineWidth=1.6;ctx.stroke();
      badge('Шкала до '+cap+' Н',x,y-41);
      badge(q('ro-tension').textContent,x,y+h+48);

      const u=W-x, bottom=y+h+12, level=bottom-h*clamp((100+o.vSub*1e6)/250,0,1);
      const glass=schematic?'#fff':B.gradient(ctx,u-26,0,u+26,0,['#f9fdff99','#fff','#eef9ff6b','#adbecf9c','#fff']);
      B.shadow(ctx,u,bottom+10,48,9);
      B.oval(ctx,u,bottom+6,35,6,face,color);
      B.box(ctx,u-25,bottom-h-10,50,h+10,4,glass,color);
      B.box(ctx,u-24,level,48,bottom-level,2,schematic?'#eee':'#6aaed9b0');
      B.oval(ctx,u,bottom-h-10,25,4,glass,color);
      B.oval(ctx,u,level,24,3,schematic?'#fff':'#c3eeff','#4f768c');
      for(let i=0;i<=125;i++){
        const py=bottom-h*i/125;
        B.poly(ctx,[[u-25,py],[u-(i%25?i%5?21:17:12),py]],null,color,.7);
        if(i%25===0 && i) B.text(ctx,i*2,u+2,py,color,10);
      }
      badge('Мензурка',u,y-41);
      badge(q('ro-beaker').textContent,u,y+h+48);
    }

    function draw() {
      W=view.clientWidth;H=view.clientHeight;
      const dpr=Scene.resolution(W,H);
      if(canvas.width!==Math.round(W*dpr) || canvas.height!==Math.round(H*dpr)) {
        canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);
      }
      ctx.setTransform(dpr,0,0,dpr,0,0);
      schematic=isSchematic();
      B.background(ctx,W,H);
      cx=W/2;
      const tw=Math.min(W*.61,H*.94),left=cx-tw/2,right=cx+tw/2;
      scale=Math.min(H*.66,tw*1.12)/TANK.h;
      baseY=H*.87;
      const top=baseY-TANK.h*scale, bottom=baseY+H*.045, waterY=baseY-o.level*scale;
      const dx=tw*.061,dz=H*.035;
      const edge=schematic?'#141414':'#435b7177';
      const face=schematic?'#fff':'rgba(190,213,229,.19)';
      const x=cx+body.x*tw/TANK.w, y=baseY-body.y*scale;
      const bw=radius*2*scale,bh=height*scale;
      B.shadow(ctx,cx+tw*.12,bottom,tw*.8,H*.082,.34);
      B.box(ctx,left+dx,top-dz,tw-2*dx,bottom-top-2*dz,1,face,edge);
      for(const [a,d] of [[left,dx],[right,-dx]]) {
        B.poly(ctx,[[a,top],[a+d,top-dz],[a+d,bottom-3*dz],[a,bottom]],face,edge);
      }
      B.poly(ctx,[[left,bottom],[right,bottom],[right-dx,bottom-3*dz],[left+dx,bottom-3*dz]],schematic?'#eee':'#90aabd',edge);
      const front=waves.surface(left,waterY+dz,tw);
      const back=waves.surface(left+dx,waterY-dz,tw-2*dx,.48);
      const tint=schematic?'#eee':B.gradient(ctx,0,waterY,0,bottom,['#c0e0f1b8','#689bcac9','#5387b5cf']);
      B.poly(ctx,[...back,[right-dx,bottom-3*dz],[left+dx,bottom-3*dz]],tint);
      B.poly(ctx,[...front,...back.slice().reverse()],schematic?'#eee':'#afdcf7de',schematic?edge:'#eefbff');
      B.shadow(ctx,x,baseY,bw*(.8+body.y*4),bw*.21,.48);
      if(fraction!==null || S.held) {
        B.poly(ctx,[[x,Math.min(top-3,y-bh-12)],[x,y-bh]],null,'#273749',o.FA>o.W?3:1.6);
        B.oval(ctx,x,y-bh-2,3,4,null,'#273749');
      }
      if(boxShape) {
        B.block(ctx,x-bw/2,y-bh,bw,bh,'oak',Math.min(bw*.1,6));
        if(S.material!=='wood' && !schematic) {
          ctx.globalAlpha=.88;ctx.fillStyle=MATERIALS[S.material].color;
          ctx.fillRect(x-bw/2,y-bh,bw,bh);ctx.globalAlpha=1;
        }
      } else {
        const material=['gold','copper'].includes(S.material)?'brass':'steel';
        B.weight(ctx,x,y-bh/2,bw,bh,material);
        if(!schematic && !['gold','aluminium','steel'].includes(S.material)){
          ctx.globalAlpha=.54;ctx.fillStyle=MATERIALS[S.material].color;
          ctx.fillRect(x-bw/2,y-bh,bw,bh);ctx.globalAlpha=1;
        }
      }
      // Накладываем переднюю стенку воды по фактическому волновому профилю.
      const surface=waves.surface(left,waterY,tw,.85);
      ctx.save();
      B.poly(ctx,[...surface,[right,bottom],[left,bottom]],schematic?'#00000010':
        B.gradient(ctx,0,waterY,0,bottom,['#3486c249','#2367b375']));
      ctx.clip();
      waves.shimmer(ctx,left,waterY,tw,bottom-waterY);
      ctx.setLineDash([3,3]);
      if(boxShape) B.box(ctx,x-bw/2,y-bh,bw,bh,0,null,'#1d364cbe');
      else B.oval(ctx,x,y,bw/2,bw*.1,null,'#1d364c88');
      ctx.restore();
      B.poly(ctx,front,null,schematic?'#111':'#f1fdff',1.8);
      B.poly(ctx,back,null,schematic?'#111':'#e6f7ff',1);
      if(!schematic) {
        B.poly(ctx,[[left,top],[right,top],[right,bottom],[left,bottom]],
          B.gradient(ctx,left,0,right,0,['#ffffff40','#ffffff08','#dbeffb16','#ffffff06','#fcffff44']));
        for(const a of [left+2,right-2]) B.poly(ctx,[[a,top],[a,bottom]],null,'#ffffff8c',2);
        waves.spray(ctx,left,waterY,tw);
      }
      B.box(ctx,left,top,tw,bottom-top,1,null,edge);
      if(S.show.scale){
        for(let ml=100;ml<1900;ml+=100) {
          const sy=baseY-ml/1e6/AREA*scale+dz;
          const major=ml%400===0;
          B.poly(ctx,[[right,sy],[right+(major?9:4),sy]],null,'#40546599');
          if(major) B.text(ctx,ml+' мл',right+31,sy,'#324359',W<450?9:11);
        }
        if(!schematic && y-bh>H*.098+27) densityBar();
      }
      if(S.show.vol) {
        badge(fmt(o.levelL*1000)+' мл',left-34,waterY+dz,'#174169',W<450?10:12);
        B.poly(ctx,[[left-6,waterY+dz-4],[left-6,waterY+dz+4],[left,waterY+dz]],'#b14b33');
      }
      if(S.show.forces) {
        const mid=y-bh/2;
        arrow(x,mid,o.W,1);
        arrow(x,mid,o.FA,-1);
        badge(fmt(S.mass*1000,1)+' г',x,mid,'#162c40',10);
      }
      if(left>=140 && S.show.scale) instruments(left,right);
    }
    function pointer(e) {
      const rect=canvas.getBoundingClientRect();
      return [e.clientX-rect.left,e.clientY-rect.top];
    }
    canvas.onpointerdown=e=>{
      if(grab || e.button!==0) return;
      const [x,y]=pointer(e),sx=Math.min(W*.61,H*.94)/TANK.w;
      if(Math.abs(x-cx-body.x*sx)>radius*scale+12 || Math.abs(y-baseY+(body.y+height/2)*scale)>height*scale/2+12) return;
      S.held=true; moving=false; fraction=null; body.vy=0;
      grab={id:e.pointerId,x,y,pos:{...body},sx};
      canvas.setPointerCapture(e.pointerId);
    };
    canvas.onpointermove=e=>{
      if(!grab || grab.id!==e.pointerId) return;
      const [x,y]=pointer(e),lx=Math.max(0,TANK.w/2-(radius*scale+6)/grab.sx),old=o.sub,oldX=body.x;
      body.x=clamp(grab.pos.x+(x-grab.x)/grab.sx,-lx,lx);
      body.y=clamp(grab.pos.y-(y-grab.y)/scale,0,.165-height);
      derive();
      const push=(o.sub-old)/height*.85+Math.abs(oldX-body.x)*o.sub/height*4;
      if(Math.abs(push)>.0005) impact(push,push>.22);
    };
    canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>{
      if(!grab || grab.id!==e.pointerId) return;
      grab=null; S.held=false; moving=true;
    };
    Scene.run(view,dt=>{
      if(moving) step(dt);
      const waveActive=waves.advance(dt);
      updatePanel();
      draw();
      return moving || waveActive;
    });
    return S;
  }
  window.SimKit1={mount};
})();
