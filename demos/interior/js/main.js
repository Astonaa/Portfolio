const menu = document.querySelector('dialog');
document.querySelector('.menu').addEventListener('click', () => menu.showModal());
menu.addEventListener('click', e => { if (e.target === menu || e.target.closest('a')) menu.close(); });
