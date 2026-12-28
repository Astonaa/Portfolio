(() => {
  const buttons = [...document.querySelectorAll('[data-filter]')];
  const items = [...document.querySelectorAll('.index li[data-tags]')];
  const count = document.querySelector('.count');
  function apply(key) {
    if (!buttons.some(b => b.dataset.filter === key)) key = 'all';
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === key)));
    items.forEach(li => { li.hidden = key !== 'all' && !li.dataset.tags.split(' ').includes(key); });
    const n = items.filter(li => !li.hidden).length;
    count.textContent = `${n} of ${items.length} projects`;
  }
  buttons.forEach(b => b.addEventListener('click', () => {
    const key = b.dataset.filter;
    history.replaceState(null, '', key === 'all' ? location.pathname : `#${key}`);
    apply(key);
  }));
  addEventListener('hashchange', () => apply(location.hash.slice(1)));
  apply(location.hash.slice(1));
})();
