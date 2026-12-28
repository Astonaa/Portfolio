(() => {
  const menu = document.querySelector('.menu');
  if (!menu || !menu.showModal) { document.documentElement.classList.remove('js'); return; }
  document.querySelector('.menu-open').addEventListener('click', () => menu.showModal());   // native focus trap and Escape
  menu.querySelector('.menu-close').addEventListener('click', () => menu.close());
  matchMedia('(min-width: 800px)').addEventListener('change', e => { if (e.matches) menu.close(); });
})();
