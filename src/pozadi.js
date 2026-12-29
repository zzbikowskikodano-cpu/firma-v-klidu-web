// Rozostřená dílna za předměty (dilna.webp vzniká v blender/dilna.py)
const BASE = '#120d09', HRANA = .72; // HRANA: kde v obrázku začíná pracovní stůl
const im = new Image(); im.src = 'dilna.webp';
export const nactena = f => im.decode().then(f, () => {});
const b = a => BASE + Math.round(a * 255).toString(16).padStart(2, '0');
export function dilna(c, W, H, tall, posun, stred) { // stred: 1 = text nahoře uprostřed, 0 = text vlevo (na mobilu dole)
  c.fillStyle = BASE; c.fillRect(0, 0, W, H);
  const pruh = (x0, y0, x1, y1, ...st) => { const g = c.createLinearGradient(x0, y0, x1, y1); for (const [t, a] of st) g.addColorStop(t, b(a)); c.fillStyle = g; c.fillRect(0, 0, W, H); };
  if (im.naturalWidth) {
    const vyska = tall ? H * .64 : H, s = Math.max(W / im.naturalWidth, vyska / im.naturalHeight) * 1.07, w = im.naturalWidth * s, h = im.naturalHeight * s;
    c.drawImage(im, -(w - W) * (tall ? .62 : .1 + .8 * posun), Math.min(0, Math.max(vyska - h, (tall ? .46 : .73) * H - HRANA * h)), w, h);
  }
  if (tall) pruh(0, H * .64, 0, H * .42, [0, 1], [.5, .8], [1, 0]); else pruh(0, 0, W * .72, 0, [0, .93 * (1 - stred)], [.5, .8 * (1 - stred)], [1, 0]);
  pruh(0, 0, 0, H * .7, [0, .35 + .57 * stred], [.6, .72 * stred], [1, 0]);
  pruh(0, H, 0, H * .9, [0, 1], [1, 0]);
}
