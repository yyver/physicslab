/* Общий цикл Canvas. При отсутствии движения нужен только кадр после изменения. */
(function () {
  'use strict';
  function resolution(w, h) {
    var mobile = matchMedia('(pointer: coarse)').matches;
    return Math.min(devicePixelRatio || 1, mobile ? 1.65 : 2,
      Math.sqrt((mobile ? 1150000 : 2100000) / Math.max(1, w * h)));
  }

  // Подписи укладываются внутри сцены и обходят уже занятые области.
  function labels(ctx, palette) {
    var boxes = [], w, h;
    function reserve(x, y, width, height) { boxes.push([x, y, x + width, y + height]); }
    function start(width, height) {
      boxes.length = 0;
      w = width;
      h = height;
    }
    function tag(text, x, y, color, align) {
      var p = palette();
      ctx.save();
      ctx.font = '600 ' + (w < 520 ? 11 : 12) + 'px "Segoe UI", Arial, sans-serif';
      var width = Math.min(w - 12, Math.ceil(ctx.measureText(text).width) + 16);
      var left = align === 'right' ? x - width : x;
      var tx, ty, best = Infinity;
      var candidates = [left, x - width - 8, x + 8, 6, w - width - 6];
      for (var i = 0; i < candidates.length; i++) {
        var a = Math.min(w - width - 6, Math.max(6, candidates[i]));
        for (var k = -4; k <= 4; k++) {
          var b = Math.min(h - 27, Math.max(6, y - 11 + 24 * k));
          var cost = Math.abs(a - left) + 2 * Math.abs(b + 11 - y);
          if (best <= cost) continue;
          for (var j = 0; j < boxes.length; j++) {
            var box = boxes[j];
            if (a < box[2]+2 && a+width+2 > box[0] && b < box[3]+2 && b+24 > box[1]) cost += 500;
          }
          if (cost < best) { best = cost; tx = a; ty = b; }
        }
      }
      reserve(tx, ty, width, 22);
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(tx, ty, width, 22, 5);
      else ctx.rect(tx, ty, width, 22);
      ctx.fillStyle = p.tagBg; ctx.fill();
      ctx.strokeStyle = color; ctx.lineWidth = 1;
      ctx.globalAlpha = window.isSchematic() ? 1 : .55; ctx.stroke();
      ctx.globalAlpha = 1; ctx.fillStyle = p.ink;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(text, tx + 8, ty + 11, width - 16);
      ctx.restore();
    }
    return { start: start, reserve: reserve, tag: tag };
  }

  function run(view, render) {
    var last = 0, pending = 0, visible = true, animating = false;
    function wake() {
      if (!pending && visible && !document.hidden) {
        if (!last) last = performance.now();
        pending = requestAnimationFrame(frame);
      }
    }
    function frame(time) {
      pending = 0;
      // Дорогую перерисовку на высокочастотных дисплеях ограничиваем примерно 60 кадрами/с.
      if (animating && time - last < 14) { wake(); return; }
      var dt = Math.max(0, Math.min(0.1, (time - last) / 1000));
      last = time;
      var paused = host.dataset.paused === '1';
      animating = render(paused ? 0 : dt) && !paused;
      if (host !== view) host.dispatchEvent(new Event('readings'));
      if (animating) wake();
      else last = 0;
    }
    function visibility() {
      if (document.hidden || !visible) {
        cancelAnimationFrame(pending);
        last = pending = 0;
        animating = false;
      } else wake();
    }
    var host = view.closest('.sim-stage') || view;
    if (window.IntersectionObserver) {
      const observer = new IntersectionObserver(function (entries) {
        visible = entries[entries.length - 1].isIntersecting;
        visibility();
      });
      // После сборки панели учитываем и прибор, видимый при прокрутке под сценой.
      queueMicrotask(() => observer.observe(view.closest('.apparatus') || view));
    }
    ['pointerdown', 'pointerup', 'pointercancel', 'click', 'input', 'change', 'keydown'].forEach(function (name) {
      host.addEventListener(name, wake, true);
    });
    host.addEventListener('pointermove', function (e) { if (e.buttons) wake(); }, true);
    document.addEventListener('visibilitychange', visibility);
    document.addEventListener('themechange', wake);
    document.addEventListener('viewmodechange', wake);
    if (window.ResizeObserver) new ResizeObserver(wake).observe(view);
    else window.addEventListener('resize', wake);
    wake();
    return wake;
  }
  window.Scene = { labels: labels, run: run, resolution: resolution };
})();
