/* Маятник Ньютона. Ортографическая проекция, две плоскости подвеса.
   Шары равной массы. При ударе крайние шары передают друг другу импульс. */
(function () {
  'use strict';
  const canvas = document.getElementById('cradle');
  const g = canvas.getContext('2d');
  const play = document.getElementById('play');
  const initial = Math.PI / 4;
  const radius = 30, length = 165, high = 224;
  const sin = Math.sin, cos = Math.cos;
  const yaw = 0.37, tilt = 0.228;
  let angle = initial, speed = 0, running = false, grab, dark;
  let scale = 1, frame;
  function point(x,y,z = 0) {
    return [304 + x*cos(yaw) - z*sin(yaw), 283 - y*cos(tilt) + (x*sin(yaw)+z*cos(yaw))*sin(tilt)];
  }
  function bob(i, a = angle) {
    const t = i === 4 ? Math.max(0,a) : i === 0 ? Math.min(0,a) : 0;
    return point((i-2)*radius*2 + length*sin(t), high - length*cos(t));
  }
  // Вычисляем отражение студийного света в нормалях сферы один раз.
  function sphere(blue) {
    const c = document.createElement('canvas'), size = 160;
    c.width = c.height = size;
    const ctx = c.getContext('2d'), pixels = ctx.createImageData(size,size);
    const clamp = v => Math.max(0,Math.min(v,1));
    const smooth = v => { const t = clamp(v); return t*t*(3-2*t); };
    const band = (x,b,w) => smooth((w-Math.abs(x-b)) * 14);
    for(let i=0; i<size*size; i++) {
      const x = (2*(i%size)+1)/size-1, y = (2*Math.floor(i/size)+1)/size-1;
      const r = x*x + y*y;
      if (r >= 1) continue;
      const z = Math.sqrt(1-r), u = x*2*z, v = y*2*z, w = z*z*2-1;
      const horizon = v - 0.18 + u*.095;
      const sheen = smooth((.04-horizon)*3);
      let value = .13 + .65*sheen + .16*smooth(-v*1.6) - .31*smooth(u*.95+.45);
      value += .54*smooth((horizon-.37)*3);
      value -= .26*band(u,.75,.19)*sheen + .48*band(v,-.85,.23)*smooth((.25-w)*2);
      value += .24*band(u,-.91,.15)*sheen;
      const strip = band(u+.14*v,-.44,.38)*band(v,-.53,.32)*smooth(w*6);
      const rim = band(u,.93,.1)*smooth((.05-horizon)*5);
      const light = .81*strip + .75*rim + .6*band(horizon,.01,.055)*smooth(w*2);
      const shine = .7*Math.pow(Math.max(0, .72*w-.46*u-.51*v),24);
      const edge = smooth((r-.8)*5);
      value = clamp(value - .21*edge);
      const p = i*4;
      const spec = blue ? light*.63 + shine*.8 + .34*edge : light*.55 + shine;
      const shade = .08+.93*clamp(.53-.55*y-.28*x+.1*u-.27*edge);
      const rgb = blue ? [0.01+.035*shade, .04+.32*shade, .27+.81*shade] :
        [value*.95, value*.99+.012, value*.995+.045];
      for(let j=0;j<3;j++) pixels.data[p+j] = 255*(rgb[j]+spec);
      pixels.data[p+3] = 255*clamp((1-r)*size*.25);
    }
    ctx.putImageData(pixels,0,0);
    return c;
  }
  const steel = sphere(false), enamel = sphere(true);
  function paint(c, points, fill, stroke, weight=1) {
    c.beginPath();
    points.forEach(([x,y])=>c.lineTo(x,y));
    if (fill) { c.closePath(); c.fillStyle=fill; c.fill(); }
    if (stroke) { c.strokeStyle=stroke; c.lineWidth=weight; c.stroke(); }
  }
  function gradient(c, a,b,colors) {
    const grad = c.createLinearGradient(...a,...b);
    colors.forEach((v,i)=>grad.addColorStop(i/(colors.length-1), v));
    return grad;
  }
  function ellipse(c,[x,y],rx,ry,fill) {
    c.beginPath(); c.ellipse(x,y,rx,ry,.086,0,2*Math.PI);
    c.fillStyle=fill; c.fill();
  }
  function shadow(c,p,w,h,opacity) {
    c.save(); c.translate(...p); c.rotate(.087); c.scale(w,h);
    const grad = c.createRadialGradient(0,0,0,0,0,1);
    grad.addColorStop(0,'rgba(9,19,43,'+opacity+')'); grad.addColorStop(1,'rgba(18,34,60,0)');
    c.fillStyle=grad; c.fillRect(-1,-1,2,2);
    c.restore();
  }
  const silver = ['#414759','#f9fcff','#c6cfda','#747e8d','#242c3f','#abb6c7','#636f7f'];
  function arch(c,z) {
    const foot = 181, top = high, bend = 19;
    const left = point(-foot,top,z), right = point(foot,top,z);
    c.lineCap='round';
    for (const side of [-1,1]) {
      const x = side*foot;
      const [a,b] = point(x,0,z);
      shadow(c,[a+3,b],23,6,.86);
      const metal = gradient(c,[a-5,b],[a+5,b],silver);
      paint(c,[point(x,0,z),point(x,top-bend,z)],null,metal,10);
      c.fillStyle = gradient(c,[a-9,b],[a+9,b],silver);
      ellipse(c,[a,b],9,2.7,c.fillStyle);
      c.fillRect(a-9,b-8,18,8);
      ellipse(c,[a,b-8],9,2.6,'#acb7c3');
      ellipse(c,[a,b-8],5.5,1.8,metal);
      // Хромированный изгиб из концентрических дуг.
      for(let k=0;k<silver.length;k++){
        c.beginPath();
        const r = bend+5-10*k/(silver.length-1);
        for(let i=0;i<=24;i++) {
          const t = i*Math.PI/48;
          c.lineTo(...point(side*(foot-bend+r*cos(t)),top-bend+r*sin(t),z));
        }
        c.strokeStyle=silver[side>0 ? silver.length-1-k : k]; c.lineWidth=2.3; c.stroke();
      }
    }
    const nx = (right[1]-left[1])/(right[0]-left[0]);
    const metal = gradient(c,[left[0]+5*nx,left[1]-5],[left[0]-5*nx,left[1]+5],silver);
    paint(c,[point(-foot+bend,top,z),point(foot-bend,top,z)],null,metal,10);
    for(let i=-2;i<=2;i++) {
      const p = point(2*radius*i,high,z);
      paint(c,[[p[0],p[1]-5],[p[0],p[1]+5]],null,'#303a4b',4.5);
      paint(c,[[p[0]-.7,p[1]-4],[p[0]-.7,p[1]+4]],null,'#adc0d3',1);
      ellipse(c,[p[0],p[1]+6],2.2,2.8,'#364053');
    }
  }
  function stand() {
    frame = document.createElement('canvas');
    frame.width=canvas.width; frame.height=canvas.height;
    const c=frame.getContext('2d');
    c.scale(scale,scale);
    shadow(c,[324,311],300,48,.22);
    shadow(c,[301,305],248,40,.46);
    function plate(y) {
      return [[-204,-78],[204,-78],[204,78],[-204,78]].map(([x,z])=>point(x,y,z));
    }
    c.lineJoin='round';
    const base=plate(-18), top=plate(0);
    c.shadowColor='rgba(2,12,39,.32)'; c.shadowBlur=15*scale; c.shadowOffsetY=6*scale;
    paint(c,base,'#141a27','#141a27',5);
    c.shadowColor='transparent';
    for(let i=0;i<2;i++) {
      const face=[top[i+1],top[i+2],base[i+2],base[i+1]];
      const color=gradient(c,face[0],face[1], i ? ['#191e2a','#272f3a','#303747','#242b38'] : ['#111520','#202632']);
      paint(c,face,color,color,5);
    }
    const finish = gradient(c,top[3],top[1],['#323b4d','#555e6d','#303747','#282e3a']);
    paint(c,top,finish,'#697283',4);
    paint(c,top,finish,finish,2.5);
    for(let i=-2;i<=2;i++) shadow(c,point(i*60,0,0),58,15,.53);
    arch(c,-55);
  }
  function draw() {
    const ratio = Scene.resolution(canvas.clientWidth,canvas.clientHeight);
    const width=Math.round(canvas.clientWidth*ratio);
    const theme=document.documentElement.dataset.theme==='dark';
    if (!width) return;
    if (!frame || canvas.width!==width || theme!==dark) {
      scale=width/640; canvas.width=width; canvas.height=Math.round(360*scale);
      dark=theme; stand();
    }
    g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,canvas.width,canvas.height); g.drawImage(frame,0,0);
    g.scale(scale,scale);
    const blue=dark?'#83adff':'#245cef';
    const dots=dark?'#a1beff':'#6186e6';
    g.setLineDash([4,5]);
    const path = [];
    const direction=angle<0 ? -1 : 1;
    for(let i=0;i<=55;i++) path.push(bob(direction===1 ? 4 : 0,direction*i*.018));
    paint(g,path,null,dots,1.4);
    g.setLineDash([]);
    for(let i=0;i<5;i++) {
      const [x,y]=bob(i);
      for(const depth of [-55,55]) {
        const [u,v]=point((i-2)*60,high,depth);
        paint(g,[[u,v+4],[x,y]],null,dark?'#dee6f2':'#333e50',1.22);
      }
      g.drawImage(i===4?enamel:steel,x-radius,y-radius,radius*2,radius*2);
    }
    arch(g,55);
    if (!running && Math.abs(angle)>.12) {
      const end=angle>0 ? 4 : 0, sign=Math.sign(angle);
      const [x,y]=bob(end);
      const center=Math.max(24,Math.min(616,x+sign*68));
      paint(g,[[x+sign*24,y-24],[center-sign*18,y-50],[center+sign*18,y-50]],null,dots,1.25);
      ellipse(g,[x+sign*24,y-24],2.4,2.4,blue);
      g.fillStyle=blue; g.font='500 17px Consolas, monospace'; g.textAlign='center';
      g.fillText(Math.round(Math.abs(angle)*180/Math.PI)+'°',center,y-58);
    }
  }
  function setRunning(value) {
    running=value;
    play.title=value?'Пауза':'Запустить маятник';
    play.setAttribute('aria-label',play.title);
    play.innerHTML='<svg class="icon" viewBox="0 0 24 24">'+(running?
      '<path d="M6 4h3v16H6zM15 4h3v16h-3z"/>':'<path d="m7 4 12 8-12 8z"/>')+'</svg>';
  }
  const redraw=Scene.run(canvas,dt=>{
    if (running) {
      // Длина нити в плоскости колебаний 0,44 м, потери в подвесе и при ударе.
      const steps=Math.ceil(dt*240);
      for(let i=0;i<steps;i++){
        const prev=angle, h=dt/steps;
        speed-=(9.81/.44*sin(angle)+.07*speed)*h;
        angle+=speed*h;
        if(prev*angle<0) speed*=.975;
      }
      if(Math.hypot(angle,speed*.212)<.009) { angle=speed=0; setRunning(false); }
    }
    draw();
    return running;
  });
  setRunning(false);
  play.onclick=()=>{ if(!angle && !speed) angle=initial; setRunning(!running); redraw(); };
  document.getElementById('rewind').onclick=()=>{ angle=initial; speed=0; setRunning(false); redraw(); };
  function pointer(e) {
    const box=canvas.getBoundingClientRect();
    return [(e.clientX-box.left)*640/box.width,(e.clientY-box.top)*360/box.height];
  }
  canvas.onpointerdown=e=>{
    if (grab || e.button!==0) return;
    const [x,y]=pointer(e);
    const end=[0,4].find(i=>Math.hypot(x-bob(i)[0],y-bob(i)[1])<46);
    if(end===undefined) return;
    grab={id:e.pointerId,end,x,start:bob(end)[0],moved:false};
    canvas.setPointerCapture(e.pointerId);
    setRunning(false);
  };
  canvas.onpointermove=e=>{
    if(!grab || grab.id!==e.pointerId) return;
    const dx=pointer(e)[0]-grab.x;
    if(!grab.moved && Math.abs(dx)<3) return;
    grab.moved=true;
    const factor=grab.end===4?1:-1;
    const t=(grab.start+dx-bob(grab.end,0)[0])*factor/(length*cos(yaw));
    angle=factor*Math.asin(Math.max(0,Math.min(.87,t)));
    speed=0;
  };
  canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>{
    if(!grab || grab.id!==e.pointerId) return;
    if(!grab.moved && !angle && !speed) angle=grab.end===4 ? initial : -initial;
    grab=null;
    setRunning(true); redraw();
  };
})();
