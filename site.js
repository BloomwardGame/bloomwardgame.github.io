{
const $ = id => document.getElementById(id);
/* Moments in the films, in seconds; the stone's place is a share of the frame. */
const STONE = { x: .492, y: .45, hold: 1.15 }, EDGE = 1.85;
let calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const GRASS = ['#9cb43c', '#b4cc3c', '#cfdc48'], ROOT = '#4c7a2c', PETAL = ['#f8f0bd', '#f8f0bd', '#8fb0f0'];

/* Waystones in the menu: each lights when its section's button has been used. */
const places = [['village', 'The village'], ['cliff', 'The cliff'], ['brute', 'The Greymoss Brute']];
$('stones').innerHTML = places.map(([id, label]) => `<a href="#${id}" id="to-${id}" ><svg aria-hidden="true" viewBox="0 0 13 19"><path class="r" d="M6 0h1v1h1v2h-1v1h-1v-1h-1v-2h1z"/><path class="s" d="M3 6h7v10h2v3h-11v-3h2z"/><path class="r" d="M5 8h3v2h-3zM5 12h1v2h-1zM7 12h1v2h-1z"/></svg><b>${label}</b></a>`).join('') + '<a href="#play" id="to-play"><span>Playtest</span></a>';
/* The bar marks the part of the page you're in. */
const here = new IntersectionObserver(all => { for (const e of all) { const a = $('to-' + e.target.id); e.isIntersecting ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); } }, { rootMargin: '-50% 0px -50% 0px' });
for (const id of ['village', 'cliff', 'brute', 'play']) here.observe($(id));
const litStone = id => $('to-' + id).classList.add('on');

/* A blade is a column of cells. It grows and leans smoothly; only its shape is blocky. */
const ease = t => 1 - (1 - t) ** 3;
const drawBlades = (g, blades, c, age, push, root = ROOT) => {
  for (const b of blades) {
    const t = calm ? 1 : Math.min(1, (age - b.wait) / 900);
    if (t <= 0) continue;
    const h = b.h * ease(t);
    let lean = 0;
    if (push && push.power > .01 && Math.abs(push.y - b.y) < c * 14) {
      const d = b.x - push.x, near = Math.max(0, 1 - Math.abs(d) / (c * 8));
      lean = Math.max(-1, Math.min(1, d / c)) * near * near * push.power;
    }
    for (let k = 0; k < h; k++) {
      const part = Math.min(1, h - k), x = b.x + (b.down ? 0 : lean * k * .9 * c);
      g.fillStyle = b.down ? ROOT : k === 0 ? root : GRASS[Math.min(2, b.tone + (k === b.h - 1 ? 1 : 0))];
      g.fillRect(x, b.down ? b.y + k * c : b.y - (k + part) * c, c + .5, part * c + .5);
    }
    const bud = calm ? 1 : Math.min(1, Math.max(0, (age - b.wait - 900) / 500));
    if (b.petal && bud > 0) {
      const x = b.x + lean * b.h * .9 * c + c / 2, y = b.y - (b.h + .5) * c, r = c * 1.5 * ease(bud);
      g.fillStyle = b.petal;
      g.fillRect(x - r, y - r / 3, r * 2, r * 2 / 3);
      g.fillRect(x - r / 3, y - r, r * 2 / 3, r * 2);
      g.fillStyle = '#e8a53a';
      g.fillRect(x - r / 3, y - r / 3, r * 2 / 3, r * 2 / 3);
    }
  }
};
const size = (cv, w, h, most = 2) => {
  const d = Math.min(most, devicePixelRatio || 1);
  cv.width = Math.round(w * d); cv.height = Math.round(h * d);
  const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); return g;
};
const pointer = { x: -1e4, y: -1e4, power: 0 };

/* ---- The title: grass grows on the letters once the stone is lit ---- */
const head = $('village'), cv = $('bloom'), name = $('name');
/* The loose cubes have a small canvas of their own around the stone, so the big one can rest. */
const CUBES = 520, kc = $('cubes');
let kg, kx, drawn = false;
let g, W, H, cell, title = [], cubes = [], born = 0, running = false, lit = false;
const plantTitle = () => {
  const hb = head.getBoundingClientRect(), nb = name.getBoundingClientRect(), css = getComputedStyle(name), fs = parseFloat(css.fontSize);
  const mark = document.createElement('span');
  mark.style.cssText = 'display:inline-block;width:0;height:0';
  name.append(mark);
  const base = mark.getBoundingClientRect().bottom - hb.top, films = $('scene').getBoundingClientRect().top - hb.top;
  /* Vines stop short of the words under the title, and hang freely past them. */
  const words = [...$('what').children].map(p => { const r = document.createRange(); r.selectNodeContents(p); return r.getBoundingClientRect(); });
  const floorAt = x => Math.min(films, ...words.filter(r => x < r.right - hb.left + cell * 2).map(r => r.top - hb.top));
  mark.remove();
  W = hb.width; H = hb.height;
  /* The grass never leaves the title, so its canvas ends where the film starts. */
  g = size(cv, W, films);
  cv.style.height = films + 'px';
  cell = Math.max(3, Math.round(fs / 24));
  const x0 = nb.left - hb.left, top = Math.floor(base - fs), rows = Math.ceil(fs * 1.25 / cell), cols = Math.ceil(nb.width / cell) + 2;
  const o = document.createElement('canvas');
  o.width = cols * cell; o.height = rows * cell;
  const q = o.getContext('2d', { willReadFrequently: true });
  q.font = `600 ${fs}px ${css.fontFamily}`;
  q.fillText('Bloomward', 0, base - top);
  const px = q.getImageData(0, 0, o.width, o.height).data;
  const full = (i, y) => y >= 0 && y < o.height && px[(y * o.width + i * cell + (cell >> 1)) * 4 + 3] > 120;
  findStone();
  kx = Math.max(0, spot.x - CUBES);
  const kw = Math.min(W, spot.x + CUBES) - kx;
  kg = size(kc, kw, H, 1);
  kc.style.cssText = `left:${kx}px;width:${kw}px;height:${H}px`;
  title = [];
  for (let i = 0; i < cols; i++) {
    let first = true;
    for (let y = 1; y < o.height; y++) {
      const patch = Math.sin(i * .55) + Math.sin(i * .21 + 2);
      const wait = Math.abs(x0 + i * cell - W / 2) * 1.5 + (H - top - y) * .4 + 250;
      if (full(i, y) && !full(i, y - 1) && full(i, y + cell)) {
        if (first || patch > .1) title.push({ x: x0 + i * cell, y: top + y + cell, h: 2 + (patch > .5) + (Math.random() > .6), tone: patch > 0 ? 1 : 0, wait, petal: first && i % 7 === 3 ? PETAL[i % 3] : 0 });
        first = false;
      }
      if (!full(i, y) && full(i, y - 1) && patch < -.9 && y > cell * 4) title.push({ x: x0 + i * cell, y: top + y - cell, h: Math.min(2 + (i * 7 % 4), Math.floor((floorAt(x0 + i * cell) - top - y) / cell) - 1), down: true, wait: wait + 500 });
    }
  }
  /* The last blade or flower is done this long after the stone is lit. */
  grown = Math.max(0, ...title.map(b => b.wait)) + 1500;
};
/* Where the stone stands in the first shot, as parts of the film's frame. Measured when the layout changes, not on every frame. */
let spot, shot;
const findStone = () => {
  const b = $('scene').getBoundingClientRect(), hb = head.getBoundingClientRect();
  const k = Math.max(b.width / 16, b.height / 9);
  shot = { x: b.left - hb.left, y: b.top - hb.top, w: b.width, h: b.height };
  spot = { x: shot.x + b.width / 2 + (STONE.x - .5) * 16 * k, y: shot.y + (b.height - 9 * k) * .55 + STONE.y * 9 * k, r: k };
  $('glow').style.transform = `translate(${spot.x}px,${spot.y}px)`;
};
const stoneAt = () => spot;
const cube = (s, up, spread) => {
  const a = -Math.PI / 2 + (Math.random() - .5) * spread, v = up * (.4 + Math.random());
  return { x: s.x + (Math.random() - .5) * s.r * .9, y: s.y + (Math.random() - .5) * s.r, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: cell * (Math.random() > .7 ? 1.6 : 1), t: 0, life: 1.1 + Math.random() * 1.1, col: Math.random() > .35 ? '#4fe0cf' : GRASS[2] };
};
const burst = () => { const s = stoneAt(); if (!calm) for (let i = 0; i < 60; i++) cubes.push(cube(s, 330, 2.6)); };
/* The Gloam: blocks of darkness over the film. The stone holds a little of it off, your pointer carries a light,
   and lighting the stone drives it out in a wave. `clear` is how far that wave has got. */
/* One canvas pixel per block, scaled up by the browser: a full-size layer over the film made it stutter. */
const dark = $('gloam'), dg = dark.getContext('2d');
const GLOAM = '#14141f', lamp = { x: 0, y: 0, on: 0, want: 0 };
let clear = 0;
const gloam = (now, dt) => {
  const s = spot, x0 = shot.x, y0 = shot.y, far = Math.hypot(W, shot.h), size = Math.max(10, Math.round(s.r / 5));
  const cols = Math.ceil(shot.w / size), rows = Math.ceil((shot.h + 2) / size);
  if (dark.width !== cols || dark.height !== rows || dark.size !== size) {
    dark.width = cols; dark.height = rows; dark.size = size;
    dark.style.width = cols * size + 'px'; dark.style.height = rows * size + 'px';
  }
  if (calm) clear = lit ? far : 0;
  else clear = lit ? Math.min(far, clear + far * .8 * dt) : Math.max(0, clear - far * 1.6 * dt);
  lamp.on += (lamp.want - lamp.on) * Math.min(1, dt * 5);
  dark.hidden = clear >= far;
  if (dark.hidden) return;
  dg.clearRect(0, 0, cols, rows);
  const hold = s.r * (2.9 + near * 1.4 + (calm ? 0 : .12 * Math.sin(now / 900))), carry = s.r * 2.3 * lamp.on;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const x = x0 + (i + .5) * size, y = y0 + (j + .5) * size, d = Math.hypot(x - s.x, y - s.y);
    const h = Math.sin(i * 127.1 + j * 311.7) * 43758.5, rough = (h - Math.floor(h) - .5) * .3;
    const front = d - clear + rough * size * 6;
    if (front < 0) continue;
    let t = d / hold;
    if (carry > 1) t = Math.min(t, Math.hypot(x - lamp.x, y - lamp.y) / carry);
    t = Math.max(0, Math.min(1, (t + rough + (calm ? 0 : .05 * Math.sin(now / 1300 + h)) - .6) / .8));
    const edge = clear > 0 && lit && front < size * 1.6;
    dg.globalAlpha = edge ? .75 : Math.round(t * 5) / 5 * .87;
    if (!dg.globalAlpha) continue;
    dg.fillStyle = edge ? '#4fe0cf' : GLOAM;
    dg.fillRect(i, j, 1, 1);
  }
};
let lastT = 0, near = 0, inView = true, grown = 0;
const frame = now => {
  const dt = Math.min(.05, (now - lastT) / 1000 || .016);
  lastT = now;
  if (drawn) g.clearRect(0, 0, W, H);
  drawn = false;
  const age = now - born;
  pointer.power *= Math.exp(-3.2 * dt);
  gloam(now, dt);
  if (lit) { drawBlades(g, title, cell, age, pointer); drawn = true; }
  else {
    /* Still dark: a few blades wake up under the pointer, and the stone stirs as it comes closer. */
    const s = stoneAt(), here = pointer.power > .02;
    const want = here ? Math.max(0, 1 - Math.hypot(pointer.x - s.x, pointer.y - s.y) / (s.r * 7)) : 0;
    near += (want - near) * Math.min(1, dt * 5);
    $('glow').style.opacity = .3 + .2 * Math.sin(now / 700) + near * .5;
    if (!calm && Math.random() < dt * (5 + near * 34)) cubes.push(cube(s, 60 + near * 130, 1));
    const peek = [];
    for (const b of title) {
      const d = here ? Math.hypot(pointer.x - b.x, pointer.y - b.y) / (cell * 13) : 9;
      b.up = (b.up || 0) + (Math.max(0, 1 - d) - (b.up || 0)) * Math.min(1, dt * 6);
      if (b.up > .03 && !b.down) peek.push({ ...b, h: b.h * b.up, tone: b.tone, petal: 0, wait: -1e4 });
    }
    if (peek.length) { drawBlades(g, peek, cell, 0, null); drawn = true; }
  }
  if (cubes.length) kg.clearRect(0, 0, W, H);
  cubes = cubes.filter(k => (k.t += dt) < k.life);
  for (const k of cubes) {
    k.x += k.vx * dt; k.y += k.vy * dt; k.vx *= 1 - .8 * dt; k.vy *= 1 - .7 * dt;
    kg.fillStyle = k.col; kg.globalAlpha = Math.min(1, k.t * 6, (k.life - k.t) * 2);
    kg.fillRect(k.x - kx, k.y, k.s, k.s);
  }
  if (inView && (!lit || age < grown || cubes.length || pointer.power > .02) && !(calm && pointer.power <= .02)) requestAnimationFrame(frame);
  else running = false;
};
const wake = () => { if (!running && g) { running = true; lastT = performance.now(); requestAnimationFrame(frame); } };
new IntersectionObserver(([e]) => { inView = e.isIntersecting; if (inView) wake(); }).observe($('scene'));
head.addEventListener('pointermove', e => {
  const b = head.getBoundingClientRect();
  pointer.x = e.clientX - b.left; pointer.y = e.clientY - b.top; pointer.power = 1;
  if (!lamp.want && lamp.on < .05) { lamp.x = pointer.x; lamp.y = pointer.y; }
  lamp.x += (pointer.x - lamp.x) * .5; lamp.y += (pointer.y - lamp.y) * .5; lamp.want = 1; wake();
});
for (const gone of ['pointerleave', 'pointercancel']) head.addEventListener(gone, () => { lamp.want = 0; wake(); });

/* ---- Films. Each one opens by itself, holds just before the big moment, and waits for you. ---- */
const film = (id, hold) => {
  const v = $(id), still = v.parentElement.querySelector('.still');
  let state = 'new', turn = 0;
  const holdOn = () => {
    if (state !== 'opening') return;
    if (v.currentTime >= hold) { v.pause(); state = 'held'; } else requestAnimationFrame(holdOn);
  };
  const open = () => {
    state = 'opening'; v.playbackRate = .6;
    const roll = () => { if (state === 'opening') v.play().then(holdOn, () => { state = 'held'; }); };
    /* Wait until the browser expects to play it through without stopping. */
    v.readyState >= 4 ? roll() : v.addEventListener('canplaythrough', roll, { once: true });
  };
  new IntersectionObserver(([e]) => { if (!calm && e.isIntersecting && state === 'new') open(); }, { threshold: .55 }).observe(v);
  /* Back to the start behind a fade, so the picture never jumps. */
  const back = then => {
    const mine = ++turn;
    still.classList.add('up');
    setTimeout(() => {
      if (mine !== turn) return;
      v.pause(); v.currentTime = 0;
      const go = () => { if (mine !== turn) return; still.classList.remove('up'); then && then(); };
      v.seeking ? v.addEventListener('seeked', go, { once: true }) : go();
    }, calm ? 0 : 360);
  };
  const go = () => { state = 'gone'; v.playbackRate = 1; v.play().catch(() => {}); };
  return {
    start() { state === 'gone' ? back(go) : (++turn, still.classList.remove('up'), go()); if (calm) v.currentTime = Math.max(0, (v.duration || 5) - .1); },
    reset() { state = 'gone'; back(() => { state = 'new'; if (!calm) open(); }); }
  };
};

/* ---- Light the waystone ---- */
const village = film('vBloom', STONE.hold);
const light = () => {
  lit = !lit;
  head.classList.toggle('on', lit);
  $('light').classList.remove('ready');
  $('light').textContent = lit ? 'Put it out' : 'Light the waystone';
  $('lightSay').textContent = lit ? 'The Gloam is gone, and the village blooms.' : 'The Gloam has swallowed this village.';
  if (lit) { litStone('village'); born = performance.now(); plantTitle(); burst(); village.start(); }
  else village.reset();
  wake();
};
$('light').addEventListener('click', light);
$('scene').addEventListener('click', light);

/* ---- Jump: the hero runs up and waits at the edge, with the wind pulling ---- */
const cliff = film('vGlide', EDGE);
let leaves = [], gust = 1, wRun = false, wT = 0, wSee = false;
const wc = $('wind');
let wg, ww, wh;
const windFrame = now => {
  const dt = Math.min(.05, (now - wT) / 1000); wT = now;
  gust += ((wc.parentElement.matches(':hover') ? 2.6 : 1) - gust) * dt * 2;
  if (Math.random() < dt * 5 * gust) leaves.push({ x: -10, y: wh * (.35 + Math.random() * .65), s: 4 + Math.random() * 5, v: 120 + Math.random() * 160, p: Math.random() * 6, c: Math.random() > .25 ? GRASS[Math.floor(Math.random() * 3)] : PETAL[0] });
  if (leaves.length) wg.clearRect(0, 0, ww, wh);
  leaves = leaves.filter(l => l.x < ww + 20 && l.y > -20);
  for (const l of leaves) {
    l.x += l.v * gust * dt; l.y += (Math.sin(now / 500 + l.p) * 30 - 34 * gust) * dt;
    wg.fillStyle = l.c; wg.fillRect(l.x, l.y, l.s, l.s);
  }
  if (wSee && !calm) requestAnimationFrame(windFrame); else { wRun = false; if (calm) { leaves = []; wg.clearRect(0, 0, ww, wh); } }
};
const windSize = () => { ww = wc.parentElement.clientWidth; wh = wc.parentElement.clientHeight; wg = size(wc, ww, wh, 1); };
const blow = () => { if (wSee && !wRun && !calm) { wRun = true; wT = performance.now(); windSize(); requestAnimationFrame(windFrame); } };
new IntersectionObserver(([e]) => { wSee = e.isIntersecting; blow(); }, { threshold: .15 }).observe(wc);
const leap = () => { cliff.start(); gust = 5; litStone('cliff'); $('jump').classList.remove('ready'); $('jump').textContent = 'Jump again'; };
$('jump').addEventListener('click', leap);
wc.parentElement.addEventListener('click', leap);

/* ---- Dodge ---- */
const vS = $('vBoss'), dodge = $('dodge'), say = $('bossSay'), brute = $('brute');
const LANDS = 1.36, WINDOW = .38, SPEED = .7;
let fight = 0, rolled = -1, keyed = -1e4;
const run = (v, from, rate) => { v.currentTime = from; v.playbackRate = rate; return v.play().catch(() => {}); };
const judge = () => {
  if (fight !== 1) return;
  if (vS.currentTime < LANDS && !vS.ended) return void requestAnimationFrame(judge);
  fight = 2;
  const safe = rolled >= LANDS - WINDOW;
  say.textContent = safe ? 'He missed. Now you can hit him.' : rolled >= 0 ? 'Too early. He saw you move.' : 'That’s you flattened.';
  if (!safe) { brute.classList.remove('hit'); void brute.offsetWidth; brute.classList.add('hit'); }
  else litStone('brute');
  dodge.setAttribute('aria-disabled', 'true');
  setTimeout(() => { dodge.removeAttribute('aria-disabled'); dodge.textContent = safe ? 'Fight him again' : 'Try again'; fight = 0; }, 900);
};
const press = () => {
  if (fight === 1) { if (rolled < 0) { rolled = vS.currentTime; dodge.textContent = 'Rolled'; } return; }
  if (fight) return;
  fight = 1; rolled = -1; dodge.textContent = 'Dodge'; say.textContent = 'Wait for it.';
  run(vS, 0, SPEED).then(() => requestAnimationFrame(judge));
};
/* pointerdown, not click: a dodge should count the moment you press. */
dodge.addEventListener('pointerdown', e => { if (e.button === 0) press(); });
dodge.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); keyed = e.timeStamp; press(); } });
/* Screen readers send a click with no press before it. */
dodge.addEventListener('click', e => { if (!e.detail && e.timeStamp - keyed > 1000) press(); });
/* The film works too: click to start the fight, then press to dodge. */
$('ring').addEventListener('pointerdown', e => { if (fight === 1 && e.button === 0) press(); });
$('ring').addEventListener('click', () => { if (!fight) press(); });

/* ---- The field: brush through it, tap to plant ---- */
const fc = $('field');
let fg, fw, blades = [], fRun = false, fBorn = -1e5;
const push = { x: -1e4, y: 90, power: 0 }, FC = 6, FH = 96;
const sow = () => {
  fw = fc.parentElement.clientWidth; fg = size(fc, fw, FH);
  blades = Array.from({ length: Math.ceil(fw / FC) }, (_, i) => {
    const p = Math.sin(i * .19) + Math.sin(i * .07 + 1);
    return { x: i * FC, y: FH, h: 4 + Math.round(p * 1.6) + (i * 7 % 3), tone: p > 0 ? 1 : 0, wait: 0, petal: i % 23 === 5 ? PETAL[i % 3] : 0 };
  });
};
const fFrame = now => {
  fg.clearRect(0, 0, fw, FH);
  drawBlades(fg, blades, FC, now - fBorn, push);
  push.power *= .95;
  if (push.power > .02) requestAnimationFrame(fFrame); else fRun = false;
};
const fWake = () => { if (!fRun) { fRun = true; requestAnimationFrame(fFrame); } };
const brush = e => { push.x = e.clientX - fc.getBoundingClientRect().left; push.power = 1.2; fWake(); };
fc.addEventListener('pointermove', brush);
fc.addEventListener('pointerdown', e => {
  const i = Math.round((e.clientX - fc.getBoundingClientRect().left) / FC);
  for (const d of [-4, 0, 5]) if (blades[i + d]) { blades[i + d].petal = PETAL[(i + d + 9) % 3]; blades[i + d].h = Math.max(5, blades[i + d].h); }
  brush(e);
});

/* The sign-up form. Without a link here, the button says it isn't connected. */
const SIGN_UP = 'https://docs.google.com/forms/d/e/1FAIpQLSfrcs_xeCAK_bxq6h0u_267zgRxlQeNDfYya37qqzX0bpkIwQ/viewform';
if (SIGN_UP) {
  const a = document.createElement('a');
  a.href = SIGN_UP; a.target = '_blank'; a.rel = 'noopener'; a.className = 'btn'; a.id = 'ask'; a.textContent = 'Ask to playtest';
  $('ask').replaceWith(a);
} else $('ask').addEventListener('click', () => { $('asked').textContent = 'Sign-ups aren’t open yet.'; });

/* A way to stop everything that moves by itself. It lasts until the page is reloaded, so nothing is stored. */
const settle = on => {
  calm = on;
  document.body.classList.toggle('calm', on);
  $('calm').textContent = on ? 'Start the moving effects' : 'Stop the moving effects';
  if (on) { cubes = []; kg && kg.clearRect(0, 0, W, H); document.querySelectorAll('video').forEach(v => { if (v !== vS || !fight) v.pause(); }); }
  else { wake(); blow(); }
};
if (calm) settle(true);
$('calm').addEventListener('click', () => settle(!calm));

/* The films load one after another, so the one you see first isn't sharing the connection. */
const first = $('vBloom'), rest = () => { $('vGlide').preload = $('vBoss').preload = 'auto'; };
first.readyState >= 4 ? rest() : first.addEventListener('canplaythrough', rest, { once: true });

let last = 0;
const lay = () => {
  if (innerWidth + 'x' + head.offsetHeight === last) return;
  last = innerWidth + 'x' + head.offsetHeight; sow(); fWake();
  plantTitle(); wake();
  if (wg) windSize();
};
addEventListener('resize', lay);
lay();
document.fonts.ready.then(() => { plantTitle(); wake(); });
}
