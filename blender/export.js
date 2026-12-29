// Vyveze modely, pohyb a obrázky displejů pro render v Blenderu (blender/render.py)
import * as THREE from 'three';
import * as M from '../src/models.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
const { clamp, smoothstep: S } = THREE.MathUtils, c01 = x => clamp(x, 0, 1);
const curve = (k, u) => { let i = 0; while (i < k.length - 2 && u > k[i + 1][0]) i++; const [a, x] = k[i], [b, y] = k[i + 1], e = S(u, a, b); return x + (y - x) * e; };
const SCENES = {
  telefon: { n: 60, make: M.phone, at(o, u) { o.rotation.set(-.05, curve([[0, -.5], [.35, -.12], [1, .46]], u), 0); return { step: u < .3 ? 0 : clamp(1 + Math.floor((u - .3) / .12), 1, 5) }; } },
  obalka: { n: 48, make: M.envelope, at(o, u) { o.rotation.set(-.08, curve([[0, -.55], [1, .34]], u), 0); o.userData.open(c01((u - .06) / .62)); return { n: clamp(Math.floor((u - .66) / .09) + 1, 0, 3) }; } },
  krabice: { n: 56, make: M.box, at(o, u) { o.rotation.set(0, curve([[0, -.8], [1, -.2]], u), 0); o.userData.open(c01((u - .04) / .72), u * 3); return null; } },
  faktura: { n: 48, make: M.invoice, at(o, u) { o.rotation.set(-.05, curve([[0, -.42], [1, .2]], u), 0); const k = c01((u - .08) / .76), s = c01(k / .7); o.userData.read(k, 1, u * 3); return { n: s > .85 ? 3 : s > .42 ? 2 : s > .29 ? 1 : 0 }; } },
  tablet: { n: 40, make: M.tablet, at(o, u) { o.rotation.set(curve([[0, -1.15], [.6, -.1], [1, -.04]], u), curve([[0, .4], [1, 0]], u), 0); return { n: Math.round(c01((u - .4) / .5) * 80) / 20 }; } },
};
const post = (n, b) => fetch('http://localhost:4175/' + n, { method: 'POST', body: new Blob([b]) });
window.vyvoz = async () => {
  await document.fonts.load('800 40px Archivo', 'Přehled'); const log = {};
  for (const [name, sc] of Object.entries(SCENES)) {
    const o = sc.make(), tex = o.userData.tex, list = [], drop = []; let i = 0;
    o.traverse(x => { if (!x.isMesh) return; const m = x.material, g = x.geometry.parameters;
      if (m.isShaderMaterial || (x.geometry.type === 'BoxGeometry' && g.width === .012)) { drop.push(x); return; }
      const kind = tex && m.map === tex ? 'tex' : m.name || (m.isMeshBasicMaterial && !m.map && m.color.r > 1 ? 'paprsek' : m.isMeshBasicMaterial ? 'svit' : m.transparent && !m.map ? 'sklo' : 'jine');
      x.name = `m${i++}_${kind}`; list.push(x); });
    drop.forEach(x => x.removeFromParent());
    const frames = [], imgs = {};
    for (let f = 0; f < sc.n; f++) { const st = sc.at(o, f / (sc.n - 1)); let key = null;
      if (st) { key = Object.values(st)[0].toFixed(2); if (!imgs[key]) { tex.paint(st); imgs[key] = 1; await post(`${name}_${key}.png`, await new Promise(r => tex.image.toBlob(r))); } }
      o.updateMatrixWorld(true); const vis = x => { for (let p = x; p; p = p.parent) if (!p.visible) return false; return true; };
      frames.push({ tex: key, m: list.map(x => vis(x) ? x.matrixWorld.elements.map(v => +v.toFixed(5)) : 0) }); }
    await post(name + '.json', JSON.stringify({ names: list.map(x => x.name), frames }));
    o.traverse(x => { x.userData = {}; x.visible = true; }); o.updateMatrixWorld(true);
    const b = await new GLTFExporter().parseAsync(o, { binary: true }); await post(name + '.glb', b); log[name] = [list.length, frames.length, Object.keys(imgs).length, b.byteLength];
  }
  return log;
};
