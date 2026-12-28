const buttons = document.querySelectorAll('[data-filter]');
buttons.forEach(button => button.addEventListener('click', () => {
  const type = button.dataset.filter;
  buttons.forEach(b => b.setAttribute('aria-pressed', b === button));
  document.querySelectorAll('figure[data-type]').forEach(f => { f.hidden = type !== 'all' && f.dataset.type !== type; });
}));
