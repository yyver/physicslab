/* Пружинный динамометр на 50 делений. Вход — сила в ньютонах из модели.
   Положение указателя непрерывное, подписанное показание округлено до деления. */
(function () {
  'use strict';
  const ticks = 50;
  const format = (n, digits) => n.toFixed(digits).replace('.', ',');
  function measure(force, autoRange = false) {
    const unloaded = force == null;
    const value = unloaded ? 0 : Math.max(0, force);
    const limit = autoRange && value <= 1 ? 1 : 5;
    const step = limit / ticks, digits = limit === 1 ? 2 : 1;
    const overflow = value > limit + 1e-9;
    const index = Math.min(ticks, value / step);
    const rounded = Math.round(index + 1e-9) * step;
    const label = overflow ? 'Выше 5 Н' : format(rounded, digits) + ' Н';
    return { limit, step, digits, index, rounded, label, overflow, unloaded };
  }

  function mount(stage, sim) {
    const channels = sim.dynamometers;
    const meter = document.createElement('section');
    meter.className = 'force-meter';
    meter.setAttribute('aria-label', 'Динамометр');
    meter.innerHTML = `
      <div class="force-head">
        <strong>Динамометр</strong>
        <div class="force-inputs" role="group" aria-label="Что измерить"></div>
        <b id="dyn-value"></b>
      </div>
      <button type="button" class="force-zoom" id="ui-dyn-zoom" aria-pressed="false">
        <span class="force-case" aria-hidden="true">
          <span class="force-scale">
            <span class="force-track"></span>
            <svg class="force-coil" viewBox="0 0 100 12" preserveAspectRatio="none">
              <path vector-effect="non-scaling-stroke" />
            </svg>
            <span class="force-ticks"></span>
            <span class="force-pointer"></span>
          </span>
        </span>
        <span class="force-foot">
          <span id="dyn-division"></span>
          <span class="force-magnify">
            <svg viewBox="0 0 24 24" class="icon" aria-hidden="true">
              <circle cx="10" cy="10" r="7"/><path d="M15 15l6 6M7 10h6"/><path class="force-plus" d="M10 7v6"/>
            </svg>
            <span>Увеличить ×5</span>
          </span>
        </span>
      </button>`;
    stage.querySelector('.run-tools').before(meter);
    const q = s => meter.querySelector(s);
    const inputs = q('.force-inputs'), zoom = q('.force-zoom'), scale = q('.force-scale');
    const marks = q('.force-ticks'), display = q('#dyn-value'), caption = q('#dyn-division');
    let coil = 'M0 6';
    for (let i=0; i<16; i++) coil += 'l1.5625 -5 3.125 10 1.5625 -5';
    q('.force-coil path').setAttribute('d', coil);
    let channel = channels.find(ch => ch.selected) || channels[0];
    let magnified = false, first = 0, lastLimit, lastCount, lastIndex;

    if (channels.length > 1) {
      channels.forEach(ch => {
        const button = document.createElement('button');
        button.type = 'button';
        button.title = ch.name;
        button.textContent = ch.symbol;
        button.setAttribute('aria-label', ch.name);
        button.setAttribute('aria-pressed', String(ch === channel));
        button.onclick = () => {
          channel = ch;
          for (const b of inputs.children) b.setAttribute('aria-pressed', String(b === button));
          refresh();
        };
        inputs.append(button);
      });
    } else {
      inputs.textContent = channel.name;
    }

    // Не двигаем шкалу при каждом малом колебании. В увеличенном виде
    // переносим окно только при приближении указателя к его границе.
    function drawScale(m, count, start) {
      const fragment = document.createDocumentFragment();
      for (let i=0; i<=count; i++) {
        const at = start+i;
        const major = magnified ? i%2===0 : at%10===0;
        const tick = document.createElement('span');
        tick.style.left = (i/count*100)+'%';
        tick.className = major ? 'major' : at%5===0 ? 'half' : '';
        if (major || magnified) {
          const label = document.createElement('span');
          const digits = magnified ? m.digits : m.digits-1;
          label.textContent = format(at*m.step, digits);
          tick.append(label);
        }
        fragment.append(tick);
      }
      marks.replaceChildren(fragment);
      caption.textContent = 'Цена деления ' + format(m.step, m.digits) + ' Н';
      first = start;
      lastLimit = m.limit;
      lastCount = count;
    }

    function refresh() {
      const m = measure(channel.read(), channel.autoRange);
      const count = magnified ? 10 : ticks;
      const changed = lastLimit !== m.limit || lastCount !== count;
      let start = 0;
      if (magnified) {
        start = first;
        if (changed || m.index < first+1 || m.index > first+count-1) {
          start = Math.max(0, Math.min(ticks-count, Math.round(m.index)-count/2));
        }
      }
      const rebuild = changed || first !== start;
      if (rebuild) drawScale(m, count, start);
      if (rebuild || m.index !== lastIndex || m.overflow !== display.classList.contains('overload')) {
        scale.style.setProperty('--reading', (m.index-first)/count*100+'%');
        if (magnified) {
          const highlighted = marks.querySelector('.nearest');
          const nearest = m.overflow ? null : marks.children[Math.round(m.index+1e-9)-first];
          if (highlighted !== nearest) {
            highlighted?.classList.remove('nearest');
            nearest?.classList.add('nearest');
          }
        }
        lastIndex = m.index;
      }
      if (display.textContent !== m.label) display.textContent = m.label;
      display.classList.toggle('overload', m.overflow);
      if (channels.length === 1) {
        const name = m.unloaded ? 'Без нагрузки' : channel.name;
        if (inputs.textContent !== name) inputs.textContent = name;
      }
      const desc = (magnified ? 'Показать всю шкалу' : 'Увеличить шкалу в пять раз') +
        '. ' + (m.unloaded ? 'Без нагрузки' : channel.name) + ', ' + m.label +
        '. Предел ' + m.limit + ' Н. ' + caption.textContent;
      if (zoom.getAttribute('aria-label') !== desc) zoom.setAttribute('aria-label', desc);
    }

    zoom.onclick = () => {
      magnified = !magnified;
      zoom.setAttribute('aria-pressed', String(magnified));
      q('.force-magnify span').textContent = magnified ? 'Вся шкала' : 'Увеличить ×5';
      refresh();
    };
    stage.addEventListener('readings', refresh);
    refresh();
  }
  window.Dynamometer = { measure, mount };
})();
