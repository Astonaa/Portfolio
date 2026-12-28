/* Liquid-glass lens. Vanilla JS + hand-written WebGL 1. No dependencies.
   The DOM images stay where they are. One small canvas follows the pointer and
   redraws only the part of the hovered image under the glass, magnified and bent. */
(() => {
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const SIZE = 300;                                   // canvas box, CSS px
  const RADIUS = { rest: 18, text: 5, link: 30, image: 112, project: 112 };
  let userOff = false;
  try { userOff = localStorage.getItem('lens') === 'off'; } catch {}

  const lens = document.createElement('div');
  lens.className = 'lens';
  lens.setAttribute('aria-hidden', 'true');
  lens.innerHTML = '<canvas></canvas><div class="lens-ring"></div><div class="lens-label">View</div>';
  document.body.append(lens);
  const canvas = lens.firstChild, ring = canvas.nextSibling;

  /* ---------- WebGL ---------- */
  const VS = 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }';
  const FS = `
  precision mediump float;
  uniform sampler2D tex;
  uniform vec2 center, stretch;      /* client px; direction * amount */
  uniform vec4 box, crop;            /* image box in client px; uv offset + scale (object-fit: cover) */
  uniform float radius, dpr, size, zoom;
  vec4 look(vec2 p){
    vec2 q = (p - box.xy) / box.zw;
    return texture2D(tex, crop.xy + clamp(q, 0., 1.) * crop.zw);
  }
  void main(){
    vec2 p = vec2(gl_FragCoord.x, size * dpr - gl_FragCoord.y) / dpr - size * .5;
    float s = length(stretch);
    vec2 dir = s > .001 ? stretch / s : vec2(1., 0.);
    float along = dot(p, dir);
    vec2 shaped = (p - dir * along) * (1. + s * .5) + dir * along / (1. + s);
    float d = length(shaped) / radius;
    float a = 1. - smoothstep(1. - 1.5 / radius, 1., d);
    vec2 here = center + p;
    vec2 inside = step(box.xy, here) * step(here, box.xy + box.zw);
    a *= inside.x * inside.y;        /* never paint outside the image */
    if (a <= 0.) discard;
    float edge = smoothstep(.62, 1., d);
    float k = mix(1. / zoom, 1.28, edge * edge);   /* magnify centre, bend rim */
    float fringe = edge * edge * .012;
    vec3 c;
    c.r = look(center + p * (k + fringe)).r;
    c.g = look(center + p * k).g;
    c.b = look(center + p * (k - fringe)).b;
    float rim = smoothstep(.93, .965, d) * (1. - smoothstep(.975, 1., d));
    float light = max(0., dot(normalize(shaped + .001), vec2(-.6, -.8)));
    c = mix(c, vec3(1.), rim * (.35 + .65 * light));
    c = mix(c, vec3(.04), smoothstep(.972, .99, d) * .7);
    gl_FragColor = vec4(c * a, a);
  }`;
  let gl, U = {}, textures = new Map(), broken = false;

  function initGL() {
    gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return false;
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(prog, sh);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    for (const n of ['center','stretch','box','crop','radius','dpr','size','zoom']) U[n] = gl.getUniformLocation(prog, n);
    return true;
  }
  const glOK = initGL();
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); broken = true; wake(); });
  canvas.addEventListener('webglcontextrestored', () => { textures = new Map(); broken = !initGL(); wake(); });

  /* Optional sharper file for the glass, fetched only when the image is first hovered. */
  const sharp = new Map();
  function source(img) {
    const url = img.dataset.lensSrc, media = img.dataset.lensMedia;
    if (!url || (media && !matchMedia(media).matches)) return img;
    let big = sharp.get(url);
    if (!big) { big = new Image(); big.onload = wake; big.src = url; sharp.set(url, big); }
    return big.complete && big.naturalWidth ? big : img;
  }

  function texture(shownImg) {
    const img = source(shownImg);
    const key = img.currentSrc;
    if (textures.has(key)) return textures.get(key);
    let t = null;
    if (img.complete && img.naturalWidth) {
      t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      for (const [p, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]])
        gl.texParameteri(gl.TEXTURE_2D, p, v);
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); }
      catch { broken = true; return null; }          // e.g. opened from file://
      textures.set(key, t);
    }
    return t;
  }

  /* ---------- State ---------- */
  const mouse = { x: 0, y: 0 }, pos = { x: 0, y: 0 }, vel = { x: 0, y: 0 };
  let r = 0, state = 'rest', img = null, raf = 0, last = 0, shown = false;
  const stats = { frame: 16.7, draw: 0, mode: 'off' };
  const active = () => fine.matches && !calm.matches && !userOff;

  function read(el) {
    const host = el && el.closest('[data-lens]');
    img = host ? (host.matches('img') ? host : host.querySelector('img')) : null;
    if (host) state = host.dataset.lens;
    else if (el && el.closest('.btn, .btn-line')) state = 'text';   // custom buttons answer for themselves
    else if (el && el.closest('a, button')) state = 'link';
    else if (el && el.closest('input, textarea')) state = 'field';
    else if (el && el.closest('p, h1, h2, h3, li, label')) state = 'text';
    else state = 'rest';
  }

  function hide() {
    shown = false;
    lens.classList.remove('is-on');
    document.documentElement.classList.remove('lens-hides-cursor');
  }

  function draw(tex) {
    const b = img.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const px = Math.round(SIZE * dpr);
    if (canvas.width !== px || canvas.height !== px) { canvas.width = canvas.height = px; }
    const ir = img.naturalWidth / img.naturalHeight, br = b.width / b.height;
    const sx = ir > br ? br / ir : 1, sy = ir > br ? 1 : ir / br;
    const speed = Math.hypot(vel.x, vel.y), amt = Math.min(speed / 3500, .22);
    gl.viewport(0, 0, px, px);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform2f(U.center, pos.x, pos.y);
    gl.uniform2f(U.stretch, speed ? vel.x / speed * amt : 0, speed ? vel.y / speed * amt : 0);
    gl.uniform4f(U.box, b.left, b.top, b.width, b.height);
    gl.uniform4f(U.crop, (1 - sx) / 2, (1 - sy) / 2, sx, sy);
    gl.uniform1f(U.radius, r); gl.uniform1f(U.dpr, dpr); gl.uniform1f(U.size, SIZE); gl.uniform1f(U.zoom, +img.dataset.zoom || 1.6);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function tick(now) {
    raf = 0;
    if (!shown) return;
    const dt = Math.min(now - last, 50) || 16.7; last = now;
    const ease = tau => 1 - Math.exp(-dt / tau);
    const ox = pos.x, oy = pos.y;
    pos.x += (mouse.x - pos.x) * ease(45);
    pos.y += (mouse.y - pos.y) * ease(45);
    vel.x += ((pos.x - ox) / dt * 1000 - vel.x) * ease(60);
    vel.y += ((pos.y - oy) / dt * 1000 - vel.y) * ease(60);
    const target = state === 'field' ? 0 : RADIUS[state];
    r += (target - r) * ease(80);

    const tex = img && glOK && !broken ? texture(img) : null;
    const glass = !!tex;
    const t0 = performance.now();
    lens.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
    lens.dataset.state = state;
    lens.classList.toggle('is-glass', glass);
    document.documentElement.classList.toggle('lens-hides-cursor', glass);
    canvas.hidden = !glass;
    if (glass) draw(tex);
    else {
      // fallback and non-image states: a thin ring, never a filter over content
      const rr = img ? 34 : r, speed = Math.hypot(vel.x, vel.y), s = 1 + Math.min(speed / 3000, .3);
      ring.style.width = ring.style.height = `${rr * 2}px`;
      ring.style.left = ring.style.top = `${-rr}px`;
      ring.style.transform = `rotate(${Math.atan2(vel.y, vel.x)}rad) scale(${s}, ${1 / s})`;
    }
    stats.mode = glass ? 'glass (WebGL)' : 'ring';
    stats.draw += (performance.now() - t0 - stats.draw) * .1;
    stats.frame += (dt - stats.frame) * .1;

    const moving = Math.abs(mouse.x - pos.x) + Math.abs(mouse.y - pos.y) + Math.abs(target - r) > .2 || Math.hypot(vel.x, vel.y) > 3;
    if (moving) raf = requestAnimationFrame(tick);   // idle = no frames at all
  }
  function wake() { if (!raf && shown) { last = performance.now(); raf = requestAnimationFrame(tick); } }

  /* ---------- Events ---------- */
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || !active()) return hide();
    mouse.x = e.clientX; mouse.y = e.clientY;
    read(e.target);
    if (!shown) { shown = true; pos.x = mouse.x; pos.y = mouse.y; vel.x = vel.y = 0; lens.classList.add('is-on'); }
    wake();
  }, { passive: true });
  addEventListener('scroll', () => { if (shown) { read(document.elementFromPoint(mouse.x, mouse.y)); wake(); } }, { passive: true });
  addEventListener('resize', wake);
  addEventListener('keydown', e => { if (e.key === 'Tab') hide(); });
  addEventListener('blur', hide);
  document.documentElement.addEventListener('mouseleave', hide);
  fine.addEventListener('change', hide); calm.addEventListener('change', hide);

  /* ---------- Magnetic controls (only those marked) ---------- */
  for (const el of document.querySelectorAll('[data-magnet]')) {
    el.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || !active()) return;
      const b = el.getBoundingClientRect();
      const clamp = v => Math.max(-8, Math.min(8, v * .18));
      el.style.translate = `${clamp(e.clientX - b.left - b.width / 2)}px ${clamp(e.clientY - b.top - b.height / 2)}px`;
    });
    el.addEventListener('pointerleave', () => { el.style.translate = ''; });
  }

  window.Lens = {
    stats,
    get available() { return fine.matches && !calm.matches; },
    get off() { return userOff; },
    set off(v) { userOff = v; hide(); try { localStorage.setItem('lens', v ? 'off' : 'on'); } catch {} }
  };
})();
