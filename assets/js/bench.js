/* Общие элементы установок в фиксированной проекции. */
(function () {
  'use strict';
  const rgb = {
    steel:['#435361','#b9c9d6','#f8fbff','#cad4e0','#8c9cac','#546173','#333e4b','#8595a3'],
    brass:['#946130','#e7b666','#fff2c1','#e6ba71','#b77a34','#815026','#b78d5a'],
    oak:['#f5d399','#dca763','#b47a3c'],
    ink:['#697581','#313e4c','#19212b']
  };
  function gradient(c,x,y,u,v,colors) {
    const g=c.createLinearGradient(x,y,u,v);
    colors.forEach((f,i)=>g.addColorStop(i/(colors.length-1),f));
    return g;
  }
  function poly(c,points,fill,stroke,width=1) {
    c.beginPath();
    for(const p of points) c.lineTo(...p);
    if(fill) { c.closePath(); c.fillStyle=fill; c.fill(); }
    if(stroke) { c.strokeStyle=stroke; c.lineWidth=width; c.stroke(); }
  }
  function box(c,x,y,w,h,r,fill,stroke) {
    c.beginPath();c.roundRect(x,y,w,h,r);
    if(fill) { c.fillStyle=fill; c.fill(); }
    if(stroke){ c.strokeStyle=stroke;c.lineWidth=1;c.stroke(); }
  }
  function oval(c,x,y,w,h,fill,stroke) {
    c.beginPath(); c.ellipse(x,y,w,h,0,0,Math.PI*2);
    if(fill){c.fillStyle=fill;c.fill();}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=1;c.stroke();}
  }
  function shadow(c,x,y,w,h,opacity=.34) {
    if(isSchematic()) return;
    c.save(); c.translate(x,y); c.scale(w,h);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,'rgba(24,38,53,'+opacity+')'); g.addColorStop(1,'rgba(32,43,60,0)');
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
  }
  function text(c,s,x,y,color='#263341',size=12,max=999) {
    c.font='600 '+size+'px "Segoe UI", Arial, sans-serif';
    c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;
    c.fillText(s,x,y,max);
  }
  function rod(c,x1,y1,x2,y2,d=8,material='steel') {
    const a=Math.atan2(y2-y1,x2-x1),u=Math.sin(a)*d/2,v=-Math.cos(a)*d/2;
    const g=gradient(c,x1+u,y1+v,x1-u,y1-v,rgb[material]);
    c.save(); c.lineCap='butt';
    poly(c,[[x1,y1],[x2,y2]],null,isSchematic()?'#111':g,d);c.restore();
  }
  function block(c,x,y,w,h,material='oak',depth=6) {
    const wood=material==='oak',d=depth;
    const stroke=isSchematic()?'#222':wood?'#855531':'#47505b';
    if(!isSchematic()) {
      poly(c,[[x,y],[x+d,y-d],[x+w+d,y-d],[x+w,y]],wood?'#f4d5a0':'#b6c3ce',stroke,.8);
      poly(c,[[x+w,y],[x+w+d,y-d],[x+w+d,y+h-d],[x+w,y+h]],wood?'#936132':'#475362',stroke,.8);
    }
    box(c,x,y,w,h,1,isSchematic()?'#eee':gradient(c,x,y,x,y+h,rgb[material]),stroke);
    if(wood && !isSchematic()) {
      c.save();c.clip();
      for(let i=1;i<h;i+=3) {
        c.beginPath();c.moveTo(x,y+i);
        c.bezierCurveTo(x+w*.3,y+i+2*Math.sin(i),x+w*.64,y+i+4*Math.cos(i),x+w,y+i-1);
        c.strokeStyle=i%2?'#773f1829':'#fff4d83f';c.lineWidth=.85;c.stroke();
      }
      c.restore();
    }
  }
  function weight(c,x,y,w,h,material='steel',label='') {
    const r=w/2, ry=Math.min(w*.1,h*.14),top=y-h/2,bot=y+h/2;
    const metal=isSchematic()?'#eee':gradient(c,x-r,0,x+r,0,rgb[material]);
    const edge=isSchematic()?'#111':'#37414e99';
    oval(c,x,bot,r,ry,metal,edge);
    c.fillStyle=metal;c.fillRect(x-r,top,w,h);
    for(const a of [x-r,x+r]) poly(c,[[a,top],[a,bot]],null,edge);
    oval(c,x,top,r,ry,isSchematic()?'#fff':material==='steel'?'#d7e1eb':'#efca8f',edge);
    if(label){
      box(c,x-r+1,y-6,w-2,12,1,'#ffffffc9');
      text(c,label,x,y,'#202938',10,w-4);
    }
  }
  function ball(c,x,y,r) {
    const g=c.createRadialGradient(x-.32*r,y-.5*r,r*.03,x,y,r);
    ['#fff','#e8f4ff','#a2b9cf','#728da5','#32465c','#13202e','#7c8f9b'].forEach((v,i)=>g.addColorStop(i/6,v));
    oval(c,x,y,r,r,isSchematic()?'#eee':g,'#263848');
    if(!isSchematic()) oval(c,x-r*.35,y-r*.46,r*.2,r*.13,'#fff');
  }
  // Неподвижный пейзаж и координатная сетка кэшируются при изменении размера.
  function panorama(c,w,h) {
    const horizon=h*.54;
    c.fillStyle=gradient(c,0,0,0,horizon,['#dce8f3','#f9fbfe']); c.fillRect(0,0,w,h);
    for(const [x,y,s] of [[.12,.14,.037],[.8,.21,.057],[.63,.085,.023]]) {
      const r=w*s;
      for(let i=-2;i<=2;i++) oval(c,w*x+r*.5*i,h*y+Math.abs(i)*r*.08,r*.55,r*(.31-.075*Math.abs(i)),'#ffffff98');
    }
    for(const [k,col] of [[0,'#c7d4e0'],[1,'#b3c5cf'],[2,'#9bafb4']]) {
      const pts=[[0,horizon]];
      for(let i=0;i<=48;i++) {
        const val=Math.abs(Math.sin(i*.234+k*1.7))*.092+Math.sin(i*.632+k)*.026+Math.sin(i*.88)*.007;
        pts.push([w*i/48,h*(.45+k*.043-val*(1-k*.19))]);
      }
      poly(c,[...pts,[w,horizon]],col);
    }
    for(let i=0;i<32;i++) {
      const x=w*(.5+.5*Math.sin(i*24.71)),y=h*(.51+.025*Math.cos(i*13.53)),a=h*(.029+.049*(1+Math.sin(i*12.23))*.5);
      if(Math.abs(x-w*.5)<w*.22) continue;
      for(let j=0;j<3;j++){
        const d=a*(.13+j*.069);
        poly(c,[[x,y-a+j*a*.21],[x-d,y-a*.43+j*a*.21],[x+d,y-a*.43+j*a*.21]],'#718991');
      }
    }
    c.fillStyle=gradient(c,0,h*.32,0,horizon,['#eef6fc20','#f7f9fdeb']); c.fillRect(0,h*.32,w,h*.22);
    c.fillStyle=gradient(c,0,horizon,0,h,['#f6f7f7','#d6dbe0']); c.fillRect(0,horizon,w,h-horizon);
    for(let i=-24;i<=24;i++) poly(c,[[w*.5+i*w/94,horizon],[w*.5+i*w/10,h]],null,'#616e831e',.8);
    for(let i=0;i<13;i++) {
      const y=horizon+h*(.07+.39*Math.pow(i/12,2.4));
      poly(c,[[0,y],[w,y]],null,'#616e831e',.8);
    }
  }
  const cache=new WeakMap();
  function background(c,w,h) {
    if(isSchematic()) { c.fillStyle='#fff';c.fillRect(0,0,w,h);return; }
    let layer=cache.get(c);
    if(!layer || layer.width!==c.canvas.width || layer.height!==c.canvas.height) {
      layer=document.createElement('canvas');
      layer.width=c.canvas.width;layer.height=c.canvas.height;
      const back=layer.getContext('2d');
      back.scale(layer.width/w,layer.height/h);panorama(back,w,h);cache.set(c,layer);
    }
    c.drawImage(layer,0,0,w,h);
  }

  // Линейное волновое уравнение для поперечного сечения жидкости.
  // Единицы высот и скоростей — ширина сосуда и ширина сосуда в секунду.
  function water() {
    const n=64, y=new Float32Array(n+1), v=new Float32Array(n+1), drops=[], bubbles=[];
    let active=false,carry=0;
    function reset() { y.fill(0);v.fill(0);drops.length=bubbles.length=0;active=false;carry=0; }
    function disturb(x,width,strength,splash=false) {
      const w=Math.max(.035,width);
      active=true;
      for(let i=0;i<=n;i++) {
        const d=Math.abs(i/n-x)/w;
        v[i]-=strength*(Math.exp(-((d-1)**2)*7)-.65*Math.exp(-d*d*3));
      }
      if(splash) {
        for(let i=0;i<14 && drops.length<32;i++) {
          const side=i%2?1:-1;
          if(bubbles.length<36) bubbles.push({x:x+w*side,y:0,
            vx:side*(.04+Math.random()*.15),vy:(.35+.72*Math.random())*Math.abs(strength),
            r:.0025+Math.random()*.005});
          drops.push({x:x+w*side,y:0,vx:side*(.14+Math.random()*.42),
            vy:-(.3+Math.random()*.74)*Math.min(1,Math.abs(strength)),r:.002+Math.random()*.005});
        }
      }
    }
    function advance(dt) {
      if(!active || !dt) return active;
      const h=1/180;
      carry+=dt;
      while(carry>=h) {
        carry-=h;
        let mean=0,energy=0;
        for(let i=0;i<=n;i++) {
          const lap=y[Math.max(0,i-1)]+y[Math.min(n,i+1)]-2*y[i];
          v[i]=(v[i]+lap*n*n*1.1*h)*.978;
          mean+=v[i];
        }
        // Исключаем сдвиг среднего уровня. Его определяет вытесненный объём.
        for(let i=0;i<=n;i++) {
          v[i]-=mean/(n+1);
          y[i]+=v[i]*h;
          energy+=y[i]*y[i]+v[i]*v[i]*.0005;
        }
        for(let i=drops.length-1;i>=0;i--) {
          const d=drops[i];d.vy+=4.5*h;d.y+=d.vy*h;d.x+=d.vx*h;
          if(d.y>0 || d.x<0 || d.x>1) drops.splice(i,1);
        }
        for(let i=bubbles.length-1;i>=0;i--){
          const b=bubbles[i];
          b.vy+=(-.92-5*b.vy)*h;
          b.x+=b.vx*h; b.y+=b.vy*h;
          if(b.y<0 || b.x<0 || b.x>1) bubbles.splice(i,1);
        }
        if(energy<.0000006 && !drops.length && !bubbles.length) {reset();break;}
      }
      return active;
    }
    function surface(left,top,w,amplitude=1) {
      return Array.from(y,(offset,i)=>[left+w*i/n,top+w*offset*amplitude]);
    }
    // Узкие блики повторяют локальный наклон волны. Пузырьки теряют
    // скорость при входе в воду, разворачиваются и лопаются на поверхности.
    function shimmer(c,left,top,w,depth) {
      if(isSchematic() || !active) return;
      c.save();
      for(let i=2;i<n-2;i+=2){
        const slope=(y[i+1]-y[i-1])*n*.5;
        if(Math.abs(slope)<.02) continue;
        const x=left+w*i/n, level=top+y[i]*w;
        c.globalAlpha=Math.min(.18,Math.abs(slope)*.31);
        const sheen=gradient(c,x,level,x,level+depth,['#ffffff','#eefaff12','#d7ecff00']);
        poly(c,[[x,level],[x+w*2/n,level+w*y[i+2]-w*y[i]],
          [x+w*.05-slope*w*.12,level+depth],[x-slope*w*.12,level+depth]],sheen);
      }
      c.globalAlpha=.72;
      for(const b of bubbles) {
        const r=w*b.r, py=top+w*b.y;
        if(py+r<top+depth) oval(c,left+w*b.x,py,r,r*.87,'#bde6ff82','#ffffffad');
      }
      c.restore();
    }
    function spray(c,left,top,w) {
      if(isSchematic()) return;
      for(const d of drops) {
        const r=w*d.r;
        oval(c,left+w*d.x,top+w*d.y,r,r*(1+Math.abs(d.vy)),'#95d6ffbb','#ffffffb0');
      }
    }
    return {reset,disturb,advance,surface,spray,shimmer};
  }

  function attach(stage,lab,sim) {
    const view=stage.querySelector('.sim-view'),panel=stage.querySelector('.sim-panel');
    const card=document.createElement('div');
    card.className='apparatus';
    stage.insertBefore(card,view);
    const meters=document.createElement('div'),tools=document.createElement('div');
    meters.className='live-meters'; tools.className='run-tools';
    card.append(meters,view,tools);
    const find=id=>stage.querySelector('#'+id);
    const selected=[
      [],
      ['rho','liquid','sub','lvl'],
      sim.mode==='spring'?['mass','force','ext-now','fs']:['mass','n','ftr','bv'],
      ['i','u','rheo','connections'],
      ['d','f','g','focus'],
      sim.mode==='incline'?['s','t','v','a']:['l','t','period','nu'],
      sim.mode==='lever'?['l1','l2','m1','m2']:sim.mode==='incline'?['p','f','h','eta']:['mass','p','f','a'],
      ['m1','m2','cur','final']
    ][lab.kit];
    const names=[
      [],
      ['ρ тела','ρ воды','Под водой','В баке'],
      sim.mode==='spring'?['Масса','Сила mg','Δl','Упругость']:['Масса','Реакция N','Трение μN','Скорость'],
      ['Ток I','Напряжение','Реостат','Провода'],
      ['До линзы','До экрана','Увеличение','Резкость'],
      sim.mode==='incline'?['Путь','Время','Скорость','Ускорение']:['Длина','Время 10T','Период','Частота'],
      sim.mode==='lever'?['Плечо l₁','Плечо l₂','Момент M₁','Момент M₂']:sim.mode==='incline'?['Вес','Тяга','Высота','КПД']:['Масса','Вес','Тяга','Работа'],
      [sim.metalMode?'Металл':'Хол. вода',sim.metalMode?'Вода':'Гор. вода','Сейчас','Итог']
    ][lab.kit];
    const readings=selected.map((key,i)=>{
      const source=find('ro-'+key);
      if(source && !['sub','rheo'].includes(key)) source.closest('.sim-readout').hidden=true;
      const item=document.createElement('div');
      item.innerHTML='<span>'+names[i]+'</span><b>—</b>';
      meters.append(item);
      const value=item.lastChild;
      return ()=>{
        const next=source?source.textContent:key==='connections'?String(sim.wires.length):
          sim.data.sharp?'Есть':'Нет';
        if(value.textContent!==next) value.textContent=next;
      };
    });
    stage.addEventListener('readings',()=>readings.forEach(refresh=>refresh()));
    const canPause=[1,2,5,7].includes(lab.kit) || lab.id==='k3-3' || lab.kit===6;
    const pause=document.createElement('button');
    function setPaused(on) {
      stage.dataset.paused=on?'1':'0';
      pause.setAttribute('aria-pressed',String(on));
      pause.title=on?'Продолжить':'Пауза';
      pause.setAttribute('aria-label',pause.title);
      pause.innerHTML='<svg viewBox="0 0 24 24"><path d="'+(on?'M6 3l15 9-15 9z':'M6 4h4v16H6zM14 4h4v16h-4z')+'"/></svg>';
    }
    if(canPause) {
      setPaused(false);pause.id='ui-pause';
      pause.onclick=()=>setPaused(stage.dataset.paused!=='1');
      tools.append(pause);
    }
    for(const id of ['drop','run','pull','release','swing','mix','minus','plus','del-comp','del-wire','clear','top','bottom','osc-reset','reset']) {
      const b=find('ui-'+id);
      if(!b) continue;
      const parent=b.parentElement;
      tools.append(b);
      if(!parent.childElementCount) parent.hidden=true;
      b.addEventListener('click',()=>setPaused(false));
    }
    panel.querySelectorAll('h3').forEach(el=>{
      if(el.nextElementSibling?.hidden && ['Показания','Положение бруска'].includes(el.textContent)) el.hidden=true;
    });
  }
  window.Bench={gradient,poly,box,oval,shadow,text,rod,block,weight,ball,background,water,attach,rgb};
})();
