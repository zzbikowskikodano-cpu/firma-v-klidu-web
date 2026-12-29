// Všechny potisky (displeje, dopis, faktura) se kreslí do canvasu, takže web nepotřebuje obrázky.
import * as THREE from 'three';
const INK = '#1c1210', RED = '#d8350f';
export const font = (c, w, s) => { c.font = `${w} ${s}px Archivo, "Helvetica Neue", Arial, sans-serif`; };

export function canvasTexture(w, h, draw) {
  const el = document.createElement('canvas'); el.width = w; el.height = h;
  const c = el.getContext('2d');
  const tex = new THREE.CanvasTexture(el);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  let last;
  tex.paint = (state) => { // překreslí jen při změně
    const key = JSON.stringify(state);
    if (key === last) return; last = key;
    c.clearRect(0, 0, w, h); draw(c, w, h, state); tex.needsUpdate = true;
  };
  tex.reset = () => { last = undefined; };
  return tex;
}
const rr = (c, x, y, w, h, r, f) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = f; c.fill(); };
const text = (c, s, x, y, w, size, f = INK, align = 'left') => { font(c, w, size); c.fillStyle = f; c.textAlign = align; c.fillText(s, x, y); };
function wrap(c, s, max) {
  const out = []; let l = '';
  for (const w of s.split(' ')) { if (l && c.measureText(l + ' ' + w).width > max) { out.push(l); l = w; } else l = l ? l + ' ' + w : w; }
  out.push(l); return out;
}
function handset(c, x, y, s, col, rot = 0) {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s); c.translate(-12, -12);
  c.fillStyle = col; c.fill(new Path2D('M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z')); c.restore();
}

const CALL = [
  [0, 'Dobrý den, Servis Forma. S čím vám můžu pomoct?'],
  [1, 'Potřebuju revizi kotle.'],
  [0, 'Kdy se vám to hodí?'],
  [1, 'Ve všední den po třetí.'],
];
function status(c, w, col) {
  text(c, '9:42', 92, 82, 700, 38, col); c.fillStyle = col;
  for (let i = 0; i < 4; i++) { c.beginPath(); c.roundRect(w - 210 + i * 13, 74 - i * 6, 9, 10 + i * 6, 2); c.fill(); }
  c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.roundRect(w - 142, 54, 56, 28, 8); c.stroke(); rr(c, w - 137, 59, 36, 18, 4, col); rr(c, w - 83, 62, 5, 12, 2, col);
}
// state: { step: 0 = zvoní, 1..4 = repliky, 5 = shrnutí }
export const phoneScreen = () => canvasTexture(720, 1520, (c, w, h, { step }) => {
  c.fillStyle = step ? '#140d0b' : '#2a0b08'; c.fillRect(0, 0, w, h);
  rr(c, w / 2 - 130, h - 26, 260, 9, 5, '#ffffffb0');
  if (!step) {
    const g = c.createRadialGradient(w / 2, 560, 60, w / 2, 560, 900); g.addColorStop(0, '#ff6a3c'); g.addColorStop(1, '#3a0d08');
    c.fillStyle = g; c.fillRect(0, 0, w, h); status(c, w, '#ece2da'); rr(c, w / 2 - 130, h - 26, 260, 9, 5, '#ece2da');
    c.strokeStyle = '#ffffff40'; c.lineWidth = 3; for (const q of [150, 205, 265]) { c.beginPath(); c.arc(w / 2, 790, q, 0, 7); c.stroke(); }
    c.beginPath(); c.arc(w / 2, 790, 104, 0, 7); c.fillStyle = '#7a1d0c'; c.fill(); text(c, 'JN', w / 2, 824, 700, 92, '#ece2da', 'center');
    text(c, 'Příchozí hovor', w / 2, 250, 500, 42, '#ffe3d6', 'center');
    text(c, 'Jana', w / 2, 400, 800, 120, '#ece2da', 'center'); text(c, 'Novotná', w / 2, 520, 800, 120, '#ece2da', 'center');
    for (const [x, f, r, l] of [[190, '#e8261c', 2.36, 'Odmítnout'], [530, '#1fa855', 0, 'Přijmout']]) {
      c.beginPath(); c.arc(x, 1210, 92, 0, 7); c.fillStyle = f; c.fill(); handset(c, x, 1210, 4, '#fff', r);
      text(c, l, x, 1365, 550, 34, '#ece2da', 'center');
    }
    return;
  }
  status(c, w, '#f6ece4');
  text(c, 'Jana Novotná', 56, 190, 800, 60, '#ece2da'); text(c, step < 5 ? 'Hovor vede AI recepční' : 'Hovor skončil', 56, 244, 500, 34, '#d3a596');
  let y = 300;
  CALL.slice(0, step).forEach(([who, s]) => {
    font(c, 520, 40); const lines = wrap(c, s, 440), bw = Math.max(...lines.map(l => c.measureText(l).width)) + 64, bh = lines.length * 50 + 44;
    const x = who ? w - 48 - bw : 48; rr(c, x, y, bw, bh, 36, who ? '#3a2923' : RED);
    lines.forEach((l, i) => text(c, l, x + 32, y + 62 + i * 50, 520, 40, '#ece2da')); y += bh + 22;
  });
  if (step >= 5) {
    rr(c, 40, 1010, w - 80, 440, 44, '#f6ece4');
    text(c, 'Nová poptávka', 88, 1090, 600, 36, '#a8320f'); text(c, 'Revize kotle', 88, 1172, 800, 70);
    text(c, 'Všední den po 15:00', 88, 1236, 500, 40);
    rr(c, 88, 1290, w - 176, 110, 55, RED); text(c, 'Zavolat zpět', w / 2, 1360, 700, 42, '#ece2da', 'center');
  }
});

export const letter = () => canvasTexture(1200, 860, (c, w, h, { n }) => {
  c.fillStyle = '#fffdf8'; c.fillRect(0, 0, w, h);
  const mark = (i, x, y, ww) => { if (n > i) { c.fillStyle = '#ffd13b'; c.fillRect(x - 10, y - 50, ww + 20, 66); } };
  text(c, 'Studio Vltava', 80, 120, 800, 58); text(c, 'Poptávka servisu', 80, 176, 500, 38, '#6a5d58');
  c.fillStyle = INK; c.fillRect(80, 214, w - 160, 4);
  font(c, 480, 50);
  const a = 'Dobrý den, potřebujeme ', b = 'servis klimatizace', x2 = 80 + c.measureText(a).width; font(c, 700, 50);
  mark(0, x2, 310, c.measureText(b).width); text(c, a, 80, 310, 480, 50); text(c, b, x2, 310, 700, 50);
  font(c, 700, 50); mark(1, 80, 390, c.measureText('ve dvou kancelářích.').width); text(c, 've dvou kancelářích.', 80, 390, 700, 50);
  text(c, 'Pošlete nám prosím', 80, 490, 480, 50);
  font(c, 700, 50); const s = 'cenu a volné termíny.'; mark(2, 80, 570, c.measureText(s).width); text(c, s, 80, 570, 700, 50);
});

const row = (c, a, b, y, w) => { text(c, a, 90, y, 480, 36); text(c, b, w - 90, y, 600, 36, INK, 'right'); c.fillStyle = '#d9d2c8'; c.fillRect(90, y + 24, w - 180, 2); };
export const invoice = () => canvasTexture(1000, 1400, (c, w, h, { n }) => {
  c.fillStyle = '#fffefb'; c.fillRect(0, 0, w, h);
  const box = (i, x, y, ww, hh) => { if (n > i) { rr(c, x, y, ww, hh, 14, '#ffd9e0'); c.strokeStyle = RED; c.lineWidth = 6; c.stroke(); } };
  text(c, 'Faktura', 90, 170, 800, 100); text(c, 'FV-2631', w - 90, 165, 600, 44, '#6a5d58', 'right');
  box(0, 66, 236, 540, 150); text(c, 'Dodavatel', 90, 290, 500, 32, '#6a5d58'); text(c, 'Technomont s.r.o.', 90, 350, 700, 48);
  box(1, 66, 420, 430, 150); text(c, 'Splatnost', 90, 474, 500, 32, '#6a5d58'); text(c, 'za 5 dní', 90, 534, 700, 48);
  row(c, 'Těsnění a armatury', '6 180 Kč', 720, w); row(c, 'Oběhové čerpadlo', '5 200 Kč', 800, w); row(c, 'Doprava', '1 200 Kč', 880, w);
  box(2, 470, 980, 464, 170); text(c, 'Celkem k úhradě', w - 90, 1036, 500, 32, '#6a5d58', 'right'); text(c, '12 580 Kč', w - 90, 1114, 800, 76, INK, 'right');
  c.fillStyle = INK; let r = 11; const u = 10, X = 90, Y = 1110;
  for (let i = 0; i < 441; i++) { r = r * 16807 % 2147483647; if (r % 100 < 47) c.fillRect(X + (i % 21) * u, Y + (i / 21 | 0) * u, u, u); }
  for (const [a, b] of [[0, 0], [14, 0], [0, 14]]) for (const [o, s, f] of [[-1, 9, '#fffefb'], [0, 7, INK], [1, 5, '#fffefb'], [2, 3, INK]]) { c.fillStyle = f; c.fillRect(X + (a + o) * u, Y + (b + o) * u, s * u, s * u); }
});

export const miniSheet = () => canvasTexture(256, 356, (c, w, h) => {
  c.fillStyle = '#fffdf9'; c.fillRect(0, 0, w, h); c.fillStyle = INK; c.fillRect(26, 32, 110, 18);
  c.fillStyle = '#b8aea4'; for (let i = 0; i < 9; i++) c.fillRect(26, 84 + i * 22, [200, 176, 204, 130][i % 4], 7);
  c.fillStyle = RED; c.fillRect(140, 300, 90, 20);
});

export const tag = (a, b) => { const t = canvasTexture(720, 230, (c, w, h) => {
  c.fillStyle = '#c23a14'; c.fillRect(0, 0, w, h); text(c, a, 48, 84, 500, 38, '#ffd9cc'); text(c, b, 48, 170, 800, 68, '#ece2da'); }); t.paint({}); return t; };

export const label = () => { const t = canvasTexture(640, 420, (c, w, h) => {
  c.fillStyle = '#fffdf8'; c.fillRect(0, 0, w, h); text(c, 'Objednávka', 40, 80, 550, 40, '#6a5d58'); text(c, 'OBJ-1042', 40, 170, 800, 92);
  text(c, 'Dům a zahrada s.r.o.', 40, 236, 550, 40); c.fillStyle = INK; let x = 40; for (let i = 0; x < 590; i++) { const b = 4 + (i * 7 % 5) * 3; c.fillRect(x, 280, b, 100); x += b + 5 + (i * 3 % 4) * 3; } }); t.paint({}); return t; };

const TASKS = [
  ['Zavolat zpět kvůli revizi kotle', 'Jana Novotná', 'Zavolat', '#ff5a2a'],
  ['Odpovědět na poptávku servisu', 'Studio Vltava', 'Odpovědět', '#5b86ff'],
  ['Potvrdit objednávku OBJ-1042', 'Dům a zahrada s.r.o.', 'Potvrdit', '#f2b01e'],
  ['Zkontrolovat fakturu FV-2631', 'Technomont, 12 580 Kč', 'Zkontrolovat', '#f08ea2'],
];
export const dashboard = () => canvasTexture(1800, 1200, (c, w, h, { n }) => {
  c.fillStyle = '#140d0b'; c.fillRect(0, 0, w, h);
  text(c, 'Co dnes vyřídit', 90, 190, 800, 112, '#ece2da'); text(c, 'Servis Forma', w - 90, 180, 600, 44, '#c9b4a9', 'right');
  TASKS.forEach(([a, b, act, col], i) => {
    const k = Math.min(1, Math.max(0, n - i)); if (!k) return; const y = 268 + i * 222 + (1 - k) * 50; c.globalAlpha = k;
    rr(c, 80, y, w - 160, 194, 34, '#2a1e1a'); rr(c, 80, y, 34, 194, [34, 0, 0, 34], col);
    text(c, a, 160, y + 88, 750, 58, '#ece2da'); text(c, b, 160, y + 148, 480, 42, '#c9b4a9');
    font(c, 700, 42); const bw = c.measureText(act).width + 90; rr(c, w - 120 - bw, y + 50, bw, 94, 47, '#f6ece4'); text(c, act, w - 120 - bw / 2, y + 112, 700, 42, INK, 'center');
    c.globalAlpha = 1;
  });
});

// Struktura materiálu: vlákna papíru, karton, broušený kov
export const grain = (kind) => {
  const N = 512, t = canvasTexture(N, N, (c) => {
    c.fillStyle = '#808080'; c.fillRect(0, 0, N, N); let r = 5; const f = () => (r = r * 16807 % 2147483647) / 2147483647;
    if (kind === 'karton') for (let x = 0; x < N; x += 16) { const g = c.createLinearGradient(x, 0, x + 16, 0); g.addColorStop(0, '#727272'); g.addColorStop(.5, '#8c8c8c'); g.addColorStop(1, '#727272'); c.fillStyle = g; c.fillRect(x, 0, 16, N); }
    const lines = kind === 'kov' ? 2600 : 5200;
    for (let i = 0; i < lines; i++) { const v = 90 + f() * 80 | 0, x = f() * N, y = f() * N, a = kind === 'kov' ? 0 : f() * 6.28, l = kind === 'kov' ? 60 + f() * 160 : 3 + f() * 12; c.strokeStyle = `rgba(${v},${v},${v},.45)`; c.lineWidth = .6 + f(); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
  });
  t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.paint({}); return t;
};

// Obálka letecké pošty: pruhy po okraji, W×H v jednotkách modelu
export const airmail = () => { const t = canvasTexture(1640, 1080, (c, w, h) => {
  c.fillStyle = '#d9c8ae'; c.fillRect(0, 0, w, h); const b = 46; c.save(); c.beginPath(); c.rect(0, 0, w, h); c.rect(b, b, w - 2 * b, h - 2 * b); c.clip('evenodd');
  for (let i = -30, k = 0; i < 60; i++, k++) { c.fillStyle = k % 2 ? '#b32a14' : '#27418f'; c.beginPath(); const x = i * 88; c.moveTo(x, 0); c.lineTo(x + 46, 0); c.lineTo(x + 46 + h * .6, h); c.lineTo(x + h * .6, h); c.fill(); }
  c.restore();
  // vlákna papíru, zašpinění a stín pod spodní chlopní
  let r = 9; const f = () => (r = r * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 2600; i++) { const x = f() * w, y = f() * h, a = f() * 6.28, l = 4 + f() * 16; c.strokeStyle = f() > .5 ? 'rgba(110,82,52,.16)' : 'rgba(255,250,240,.22)'; c.lineWidth = .8 + f(); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
  for (let i = 0; i < 26; i++) { const x = f() * w, y = f() * h, q = 90 + f() * 260, g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, 'rgba(122,88,50,.07)'); g.addColorStop(1, 'rgba(122,88,50,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }
  const cx = w / 2, top = h * .455, tri = () => { c.moveTo(0, h); c.lineTo(cx - 88, top); c.lineTo(cx + 88, top); c.lineTo(w, h); };
  c.save(); c.beginPath(); c.rect(0, 0, w, h); tri(); c.closePath(); c.clip('evenodd'); for (const [lw, al] of [[70, .05], [44, .07], [24, .1], [10, .2]]) { c.strokeStyle = `rgba(58,36,18,${al})`; c.lineWidth = lw; c.beginPath(); tri(); c.stroke(); } c.restore();
  c.strokeStyle = 'rgba(255,250,240,.55)'; c.lineWidth = 3; c.beginPath(); tri(); c.stroke(); }); t.paint({}); return t; };
export const sealBump = () => { const t = canvasTexture(256, 256, (c) => { c.fillStyle = '#777'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#fff'; c.lineWidth = 9; c.beginPath(); c.arc(128, 128, 96, 0, 7); c.stroke(); text(c, '@', 128, 172, 700, 142, '#fff', 'center'); }); t.colorSpace = THREE.NoColorSpace; t.paint({}); return t; };
export const gauge = () => { const t = canvasTexture(512, 512, (c) => {
  c.fillStyle = '#f3ede4'; c.fillRect(0, 0, 512, 512); c.translate(256, 256); const A = i => (135 + i * 27) * Math.PI / 180;
  c.lineWidth = 20; c.strokeStyle = '#2f8f55'; c.beginPath(); c.arc(0, 0, 214, A(2.5), A(5)); c.stroke(); c.strokeStyle = '#c62a12'; c.beginPath(); c.arc(0, 0, 214, A(7.5), A(10)); c.stroke();
  for (let i = 0; i <= 50; i++) { const a = A(i / 5), l = i % 5 ? 18 : 38; c.strokeStyle = INK; c.lineWidth = i % 5 ? 3 : 7; c.beginPath(); c.moveTo(Math.cos(a) * 200, Math.sin(a) * 200); c.lineTo(Math.cos(a) * (200 - l), Math.sin(a) * (200 - l)); c.stroke(); }
  for (let i = 0; i <= 10; i += 2) { const a = A(i); text(c, String(i), Math.cos(a) * 128, Math.sin(a) * 128 + 15, 700, 44, INK, 'center'); }
  text(c, 'bar', 0, 118, 600, 38, INK, 'center'); }); t.paint({}); return t; };
export const flute = () => { const t = canvasTexture(256, 32, (c) => { c.fillStyle = '#6d4a26'; c.fillRect(0, 0, 256, 32); c.strokeStyle = '#d6a86c'; c.lineWidth = 6; c.beginPath(); for (let x = 0; x <= 256; x += 2) c.lineTo(x, 16 + Math.sin(x / 256 * Math.PI * 16) * 10); c.stroke(); c.fillStyle = '#d6a86c'; c.fillRect(0, 0, 256, 4); c.fillRect(0, 28, 256, 4); }); t.wrapS = THREE.RepeatWrapping; t.repeat.x = 3; t.paint({}); return t; };
export const boxPrint = () => { const t = canvasTexture(600, 300, (c) => { c.fillStyle = c.strokeStyle = '#3b2412'; c.lineWidth = 12; c.lineJoin = 'round';
  for (const x of [80, 190]) { c.beginPath(); c.moveTo(x, 60); c.lineTo(x - 42, 116); c.lineTo(x - 16, 116); c.lineTo(x - 16, 200); c.lineTo(x + 16, 200); c.lineTo(x + 16, 116); c.lineTo(x + 42, 116); c.closePath(); c.fill(); } c.fillRect(30, 222, 210, 14);
  c.beginPath(); c.moveTo(340, 60); c.lineTo(440, 60); c.quadraticCurveTo(440, 150, 398, 160); c.lineTo(398, 214); c.lineTo(430, 236); c.lineTo(350, 236); c.lineTo(382, 214); c.lineTo(382, 160); c.quadraticCurveTo(340, 150, 340, 60); c.fill(); }); t.paint({}); return t; };
