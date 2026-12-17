/* Каталог. В общем списке рядом идут первые опыты разных комплектов. */
(function () {
  'use strict';
  const { kits, labs } = window.PHYS;
  const byId = id => document.getElementById(id);
  const list = byId('lab-list'), chips = byId('kit-filter'), type = byId('type-filter');
  const search = byId('search'), favorites = byId('favorites');
  const bookmark = favorites.querySelector('svg').outerHTML;
  const normalize = s => s.trim().toLowerCase().replace(/ё/g, 'е');
  const catalog = labs.map(lab => {
    const kit = kits.find(k => k.id === lab.kit);
    const number = lab.kit + '.' + lab.n;
    const text = normalize([number, lab.id, lab.title, lab.goal, lab.formula, kit.name, kit.short, ...lab.equipment].join(' '));
    return { lab, kit, number, text };
  }).sort((a,b) => a.lab.n - b.lab.n || a.lab.kit - b.lab.kit);

  function read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; }
    catch { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* сеанс без хранилища */ }
  }
  const saved = new Set(read('phys.saved', []));
  let kitId = 0, onlySaved = location.hash === '#favorites';

  function layout(rows) {
    list.classList.toggle('rows', rows);
    byId('grid').setAttribute('aria-pressed', !rows);
    byId('list').setAttribute('aria-pressed', rows);
    save('phys.rows', rows);
  }
  byId('grid').onclick = () => layout(false);
  byId('list').onclick = () => layout(true);
  layout(read('phys.rows', false));

  function card({ lab, kit, number }) {
    const n = lab.steps.length;
    return `<article class="lab-card">
      <a href="lab.html?id=${lab.id}">
        <div class="art"><img src="assets/images/kit-${kit.id}.svg" loading="lazy" alt="" width="320" height="180"></div>
        <div class="card-code">№ ${number}<span>${kit.short}</span></div>
        <h3>${lab.title}</h3>
        <span class="card-formula">${lab.formula.replace(/_([a-zа-яё]+)/gi, '<sub>$1</sub>')}</span>
        <div class="meta">${lab.type === 'measure' ? 'Измерение' : 'Исследование'}<i></i>${n} ${n === 1 ? 'шаг' : n < 5 ? 'шага' : 'шагов'}
          <svg class="icon" viewBox="0 0 24 24"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>
        </div>
      </a>
      <button class="save icon-button" data-lab="${lab.id}" aria-pressed="${saved.has(lab.id)}" aria-label="В избранное, работа ${number}" title="Избранное">${bookmark}</button>
    </article>`;
  }

  function render() {
    const words = normalize(search.value).split(/\s+/);
    const items = catalog.filter(({ lab, text }) =>
      (!onlySaved || saved.has(lab.id)) && (!kitId || lab.kit === kitId) &&
      (type.value === 'all' || type.value === lab.type) && words.every(w => text.includes(w)));
    const empty = onlySaved && !saved.size;
    list.innerHTML = items.map(card).join('') || `<div class="empty">
      <b>${empty ? 'Здесь будут избранные работы' : 'Работы не найдены'}</b>
      <p>${empty ? 'Нажмите на закладку в углу карточки, чтобы сохранить работу.' : 'Попробуйте другое название или снимите фильтры.'}</p>
      <button class="sim-btn" id="clear">Показать все работы</button></div>`;
    byId('result-count').textContent = items.length;
    byId('catalog-title').textContent = onlySaved ? 'Избранное' : 'Лабораторные работы';
    favorites.classList.toggle('on', onlySaved);
    type.className = type.value;
    for (const chip of chips.children) chip.setAttribute('aria-pressed', +chip.dataset.kit === kitId);
  }
  function reset(kit = 0, showSaved = false) {
    type.value = 'all';
    search.value = '';
    kitId = kit;
    if (!kitId) chips.scrollLeft = 0;
    onlySaved = showSaved;
    render();
  }
  list.onclick = e => {
    const button = e.target.closest('button');
    if (!button) return;
    if (button.id === 'clear') {
      reset();
      location.hash = 'labs';
      return;
    }
    const id = button.dataset.lab;
    if (saved.has(id)) saved.delete(id);
    else saved.add(id);
    save('phys.saved', [...saved]);
    button.setAttribute('aria-pressed', saved.has(id));
    if (onlySaved) render();
  };
  chips.innerHTML = [{id: 0, short: 'Все'}, ...kits].map(k =>
    `<button class="chip" data-kit="${k.id}">${k.short}</button>`).join('');
  chips.onclick = e => {
    const chip = e.target.closest('button');
    if (!chip) return;
    kitId = +chip.dataset.kit;
    render();
  };
  byId('kit-grid').innerHTML = kits.map(k =>
    `<button class="kit-tile" data-kit="${k.id}">
      <span>Комплект № ${k.id}</span><b>${k.name}</b><span>${k.desc}</span>
    </button>`).join('');
  byId('kit-grid').onclick = e => {
    const tile = e.target.closest('button');
    if (!tile) return;
    reset(+tile.dataset.kit);
    location.hash = 'labs';
    chips.scrollLeft = chips.children[kitId].offsetLeft - chips.offsetLeft - 16;
    byId('labs').scrollIntoView();
  };
  function route() {
    const hash = location.hash;
    if ((hash === '#favorites') !== onlySaved) reset(0, hash === '#favorites');
    document.querySelectorAll('.site-nav a').forEach(a => a.classList.toggle('active', a.hash === (hash || '#labs')));
    if (onlySaved) byId('labs').scrollIntoView();
  }
  window.addEventListener('hashchange', route);
  favorites.addEventListener('click', e => {
    if (onlySaved) { e.preventDefault(); location.hash = 'labs'; }
  });
  search.addEventListener('input', render);
  type.addEventListener('change', render);
  document.addEventListener('keydown', e => {
    if (e.key === '/' && e.target !== search && !e.ctrlKey && !e.altKey && !e.metaKey) {
      e.preventDefault();
      search.focus({preventScroll:true});
      byId('labs').scrollIntoView();
    }
  });
  byId('random').href = 'lab.html?id=' + labs[Math.floor(Math.random() * labs.length)].id;
  render();
  route();
})();
