(() => {
  const form = document.querySelector('#enquiry');
  if (!form) return;
  const status = form.querySelector('.form-status'), button = form.querySelector('[type="submit"]');
  const fields = ['name', 'email', 'message'].map(n => form.elements[n]);
  const opened = Date.now();
  form.noValidate = true;                       // show our own messages; without JS the browser validates

  function problem(el) {
    const v = el.value.trim();
    if (!v) return { name: 'Add your name.', email: 'Add your email address.', message: 'Tell us what you are launching.' }[el.name];
    if (el.name === 'email' && (el.validity.typeMismatch || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))) return 'Check the email address. It should look like name@example.com.';
    if (el.name === 'message' && v.length < 20) return 'A little more, please. At least 20 characters.';
    return '';
  }
  function check(el) {
    const text = problem(el);
    document.getElementById(`${el.name}-error`).textContent = text;
    el.setAttribute('aria-invalid', String(!!text));
    if (text) el.setAttribute('aria-describedby', `${el.name}-error`); else el.removeAttribute('aria-describedby');
    return !text;
  }
  fields.forEach(el => el.addEventListener('input', () => { if (el.getAttribute('aria-invalid') === 'true') check(el); }));

  function say(text) { status.textContent = text; status.focus(); }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const bad = fields.filter(el => !check(el));
    if (bad.length) { status.textContent = ''; bad[0].focus(); return; }
    if (form.dataset.preview) return say('This is a concept site, so nothing was sent.');
    form.elements.started.value = String(Math.round((Date.now() - opened) / 1000));
    button.disabled = true; status.textContent = 'Sending…';
    try {
      const res = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message);
      form.reset(); say(data.message);
    } catch (err) {
      say(err instanceof SyntaxError || err instanceof TypeError || !err.message
        ? 'The message was not sent. Please try again later.' : err.message);
    } finally { button.disabled = false; }
  });
})();
