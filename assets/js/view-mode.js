/* Один и тот же опыт можно наблюдать с приборами или в виде схемы. */
(function () {
  'use strict';
  function apply(mode) {
    document.documentElement.dataset.view=mode;
    for(const id of ['view-live','view-toggle']) {
      const button=document.getElementById(id);
      if(button) button.setAttribute('aria-pressed', (id==='view-toggle')===(mode==='schematic'));
    }
    document.dispatchEvent(new CustomEvent('viewmodechange', {detail:mode}));
  }
  let mode='interactive';
  try { if(localStorage.getItem('view-mode')==='schematic') mode='schematic'; } catch {}
  apply(mode);
  document.addEventListener('DOMContentLoaded',()=>{
    document.getElementById('view-controls').onclick=e=>{
      if(!e.target.matches('button')) return;
      mode=e.target.id==='view-toggle'?'schematic':'interactive';
      try { localStorage.setItem('view-mode',mode); } catch {}
      apply(mode);
    };
    apply(mode);
  });
})();
