// Přehrávač scén: scrollování vybírá snímek vyrenderovaný v Blenderu
import { demo } from './demo.js';
import { dilna, nactena } from './pozadi.js';
demo();
const N = { telefon: 60, obalka: 48, krabice: 56, faktura: 48, tablet: 40 };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, S = (x, a, b) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const story = document.querySelector('#story'), canvas = document.querySelector('#gl'), c = canvas.getContext('2d');
const chapters = [...story.querySelectorAll('.ch')].map(el => ({ el, scene: el.dataset.scene, copy: el.querySelector('.copy'), li: [...el.querySelectorAll('.copy li')], im: [] }));
const small = Math.min(innerWidth, innerHeight) * Math.min(devicePixelRatio, 2) < 800 || navigator.connection?.saveData, dir = 'snimky/' + (small ? 'mobil/' : '');

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.documentElement.classList.add('js');
  let W, H, D, tall, pinH, heroB, cur = 0, dirty = true;
  const layout = () => { D = Math.min(devicePixelRatio, 2); W = canvas.clientWidth; H = canvas.clientHeight; canvas.width = W * D; canvas.height = H * D; tall = W <= 760 || W <= H; const pin = document.querySelector('.first .pin'), go = pin.querySelector('.go'); pinH = pin.clientHeight; heroB = go.offsetTop + go.offsetHeight + pin.querySelector('.hero').offsetTop; for (const k of chapters) { k.top = k.el.offsetTop; k.h = k.el.offsetHeight; } dirty = true; };

  // Načítání: nejdřív každý osmý snímek všude, pak postupně zbytek od místa, kde člověk je
  const queue = []; for (const step of [8, 4, 2, 1]) chapters.forEach((k, ci) => { for (let f = 0; f < N[k.scene]; f += step) if (step === 8 || f % (step * 2)) queue.push({ k, ci, f, step }); });
  let busy = 0; const pump = () => { while (busy < 6 && queue.length) {
    let b = 0, best = 1e9; for (let i = 0; i < queue.length; i++) { const q = queue[i], s = Math.abs(q.ci - cur) * 3 - q.step * (q.ci === cur ? 1.5 : 1); if (s < best) { best = s; b = i; } }
    const [q] = queue.splice(b, 1), im = new Image(); busy++; im.onload = () => { q.k.im[q.f] = im; busy--; dirty = true; pump(); }; im.onerror = () => { busy--; pump(); }; im.src = `${dir}${q.k.scene}-${String(q.f).padStart(3, '0')}.webp`; } };
  const nearest = (k, f) => { for (let d = 0; d < 60; d++) { if (k.im[f - d]) return k.im[f - d]; if (k.im[f + d]) return k.im[f + d]; } };

  const place = (k, i, p) => { // střed a velikost čtvercového snímku
    const side = tall ? { x: W * .5, y: H * .34, s: k.scene === 'telefon' ? Math.min(W * 1.4, H * .64) : Math.min(W * (k.scene === 'faktura' ? 1.02 : 1.12), H * .6) } : { x: W * .715, y: H * .52, s: Math.min(H * .98, W * .56) };
    if (i === 0 && tall) { // v úvodu je celý telefon pod textem (v snímku zabírá 84,5 % výšky)
      const t = S(p, .15, .33), room = Math.max(pinH - heroB - 34, 180), s0 = Math.min(W * 1.5, room / .845); return { x: lerp(W * .5, side.x, t), y: lerp(heroB + 18 + room / 2, side.y, t), s: lerp(s0, side.s, t) }; }
    if (k.scene === 'tablet') return { x: W * .5, y: H * (tall ? .54 : .62), s: tall ? W * 1.12 : Math.min(H * 1.02, W * .74) };
    return side;
  };
  const paint = (k, i, p, a) => {
    const n = N[k.scene], u = clamp((p - .1) / (i === 0 ? .72 : .66)), f = Math.round(u * (n - 1)), im = nearest(k, f); if (!im) return; for (const d of [1, 2, 3, -1]) k.im[f + d]?.decode?.().catch(() => {});
    const { x, y, s } = place(k, i, p), X = x - s / 2, Y = y - s / 2; c.globalAlpha = a; c.drawImage(im, X, Y, s, s); c.globalAlpha = 1;
  };
  let y = scrollY, t0 = 0;
  const draw = () => {
    c.setTransform(D, 0, 0, D, 0, 0); const o = y - story.offsetTop + H * .35;
    const f = chapters[0], z = chapters.at(-1), hero = tall ? 1 - S((o - f.top) / f.h, .15, .33) : 0, end = S((o - z.top) / z.h, 0, .08); dilna(c, W, H, tall, clamp(o / (z.top + z.h)), Math.max(hero, end));
    chapters.forEach((k, i) => {
      const p = (o - k.top) / k.h; if (p < 0 || p > 1) return; cur = i;
      const last = i === chapters.length - 1, a = (i ? S(p, 0, .08) : 1) * (last ? 1 : 1 - S(p, .9, 1)); paint(k, i, p, a);
      const u = clamp((p - .1) / (i === 0 ? .72 : .66)), from = i ? .24 : .42; k.li.forEach((l, j) => l.classList.toggle('on', u > from + j * .22));
      if (i === 0) { const h = 1 - S(p, .1, .19), t = tall ? S(p, .28, .37) : S(p, .18, .26), hero = k.el.querySelector('.hero'); hero.style.opacity = h; hero.style.visibility = h ? 'visible' : 'hidden'; hero.style.transform = `translateY(${(h - 1) * 60}px)`; t0 = t; }
    });
    // texty se střídají prolnutím, nikdy nejsou dva přes sebe
    chapters.forEach((k, i) => { const top = (k.top + story.offsetTop - y) / H, end = top + k.h / H - 1, last = i === chapters.length - 1; k.copy.style.opacity = (i ? 1 - S(top, .02, .34) : t0) * (last ? 1 : S(end, -.34, -.02)); });
  };
  let seen = -1; const tick = () => { requestAnimationFrame(tick); const d = scrollY - y; y = Math.abs(d) < .4 || Math.abs(d) > H * 2 ? scrollY : y + d * .22; if (y !== seen || dirty) { seen = y; dirty = false; draw(); } };
  layout(); new ResizeObserver(layout).observe(canvas); document.fonts?.ready.then(layout); pump(); tick(); nactena(() => dirty = true);
}

// Osm věcí: co udělá aplikace, se při scrollování odškrtne
const veci = [...document.querySelectorAll('.veci li')], skrtni = () => veci.forEach(l => { const r = l.getBoundingClientRect(); l.classList.toggle('ted', r.top + r.height / 2 < innerHeight * .66); });
if (document.documentElement.classList.contains('js')) { addEventListener('scroll', skrtni, { passive: true }); addEventListener('resize', skrtni); skrtni(); }
