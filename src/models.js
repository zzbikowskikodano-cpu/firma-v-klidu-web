import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';
import { mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import * as T from './textures.js';
const { MeshPhysicalMaterial: Phys, MeshStandardMaterial: Std, Mesh, Group } = THREE;

export function roundRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s;
}
const slab = (shape, depth, bevel) => {
  const g = new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 6, curveSegments: 24 });
  g.translate(0, 0, -(depth - bevel * 2) / 2); return g;
};
const face = (w, h, r) => { // plocha se zaoblením a UV 0..1
  const g = new THREE.ShapeGeometry(roundRect(w, h, r), 24), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5); return g;
};
const mesh = (g, m, p = [0, 0, 0], r = [0, 0, 0]) => { const o = new Mesh(g, m); o.position.set(...p); o.rotation.set(...r); o.castShadow = o.receiveShadow = true; return o; };
const screenMat = (tex) => new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });

// Povrchy zapečené v Blenderu (pecene.js): každý díl má klíč podle pořadí, geometrie zůstává tady v kódu
const NAMED = new Set(['titan', 'zada', 'karton', 'mosaz', 'med', 'chrom', 'lak']);
export const bakeables = [];
function reg(atlas, name, root, skip) {
  let i = 0; const walk = (o) => { if (skip?.has(o)) return; if (o.isMesh && NAMED.has(o.material.name)) bakeables.push({ key: name + i++, atlas, root, mesh: o }); o.children.forEach(walk); }; walk(root);
}
export async function applyBaked(small) {
  const B = window.PECENE; if (!B) return null;
  const load = async (url, color) => { const im = new Image(); im.src = url; await im.decode(); let src = im;
    if (small) { src = document.createElement('canvas'); src.width = src.height = im.width / 2; src.getContext('2d').drawImage(im, 0, 0, src.width, src.height); }
    const t = new THREE.Texture(src); t.flipY = true; t.anisotropy = 8; if (color) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  const mats = {}; await Promise.all(Object.entries(B.tex).filter(([k]) => k !== 'papir').map(async ([k, v]) => {
    const [c, orm, n] = await Promise.all([load(v.barva, true), load(v.orm), load(v.normal)]);
    mats[k] = new Std({ map: c, aoMap: orm, roughnessMap: orm, metalnessMap: orm, normalMap: n, metalness: 1, roughness: 1, aoMapIntensity: 1 }); }));
  for (const { key, atlas, mesh: o } of bakeables) {
    const uv = B.uv[key]; if (!uv || !mats[atlas]) continue; const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    const a = new Uint16Array(Uint8Array.from(atob(uv), c => c.charCodeAt(0)).buffer); if (a.length !== geo.attributes.position.count * 2) continue; // jiná síť: zůstane původní povrch
    geo.setAttribute('uv', new THREE.BufferAttribute(a, 2, true)); o.geometry = geo;
    const lak = o.material.name === 'lak'; o.material = lak ? (mats[atlas + 'Lak'] ??= Object.assign(new Phys(), { map: mats[atlas].map, aoMap: mats[atlas].aoMap, roughnessMap: mats[atlas].roughnessMap, metalnessMap: mats[atlas].metalnessMap, normalMap: mats[atlas].normalMap, metalness: 1, roughness: 1, clearcoat: .7, clearcoatRoughness: .12 })) : mats[atlas];
  }
  const paper = await load(B.tex.papir); paper.wrapS = paper.wrapT = THREE.RepeatWrapping; return paper;
}
const V = new THREE.Vector3(), N3 = new THREE.Matrix3(), MX = new THREE.Matrix4();
export function exportForBlender() { // síť po trojúhelnících v souřadnicích dílu
  return bakeables.map(({ key, atlas, root, mesh: o }) => { root.updateWorldMatrix(true, true); const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, m = MX.copy(root.matrixWorld).invert().multiply(o.matrixWorld); N3.getNormalMatrix(m);
    const p = [], n = [], P = g.attributes.position, Q = g.attributes.normal; for (let i = 0; i < P.count; i++) { V.fromBufferAttribute(P, i).applyMatrix4(m); p.push(+V.x.toFixed(5), +V.y.toFixed(5), +V.z.toFixed(5)); V.fromBufferAttribute(Q, i).applyMatrix3(N3).normalize(); n.push(+V.x.toFixed(4), +V.y.toFixed(4), +V.z.toFixed(4)); }
    return { key, atlas, mat: o.material.name, p, n }; });
}

const once = (f) => { let v; return () => v ??= f(); };
export const papers = [];
const paperMat = (o, k, s) => { const m = new Std(o); papers.push([m, k, s]); return m; };
const paperBump = once(() => { const t = T.grain('papir'); t.repeat.set(.5, .5); return t; }), faceBump = once(() => { const t = T.grain('papir'); t.repeat.set(3, 3); return t; });
const boardBump = once(() => { const t = T.grain('karton'); t.repeat.set(2, 1.4); return t; }), brushed = once(() => { const t = T.grain('kov'); t.repeat.set(1, 1); return t; });

export function phone() {
  const g = new Group(), W = 2.3, H = 4.75, D = .27;
  const metal = new Std({ name: 'titan', color: '#b3a99f', metalness: 1, roughness: .34, roughnessMap: brushed() }), black = new Phys({ color: '#0a0808', roughness: .12, clearcoat: 1 });
  g.add(mesh(slab(roundRect(W, H, .36), D, .07), metal));
  g.add(mesh(slab(roundRect(W - .1, H - .1, .32), .05, .02), black, [0, 0, D / 2]));
  const back = new Phys({ name: 'zada', color: '#2b2320', roughness: .5, clearcoat: .35, clearcoatRoughness: .4 });
  g.add(mesh(slab(roundRect(W - .1, H - .1, .32), .05, .02), back, [0, 0, -D / 2]));
  const tex = T.phoneScreen(), s = mesh(face(W - .2, H - .2, .27), screenMat(tex), [0, 0, D / 2 + .027]); s.castShadow = false; g.add(s);
  const glass = mesh(face(W - .12, H - .12, .31), new Phys({ color: '#000', roughness: .06, clearcoat: 1, transparent: true, opacity: .05, envMapIntensity: 1.4 }), [0, 0, D / 2 + .036]); glass.castShadow = false; g.add(glass);
  g.add(mesh(new THREE.CylinderGeometry(.045, .045, .004, 24), new Phys({ color: '#141c3a', roughness: .05, clearcoat: 1 }), [.2, H / 2 - .33, D / 2 + .034], [Math.PI / 2, 0, 0]));
  for (const y of [-1.45, 1.45]) for (const x of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(.012, .035, D * .92), black, [x * (W / 2 + .001), y, 0])); // předěly antén
  g.add(mesh(face(.62, .17, .085), new THREE.MeshBasicMaterial({ color: '#000' }), [0, H / 2 - .33, D / 2 + .031]));
  for (const [x, y, h] of [[1, .7, .62], [-1, 1.15, .4], [-1, .6, .4]]) g.add(mesh(new RoundedBoxGeometry(.06, h, .1, 4, .025), metal, [x * W / 2, y, 0]));
  g.add(mesh(slab(roundRect(1.02, 1.02, .28), .1, .03), back, [.5, 1.7, -D / 2 - .05]));
  for (const [x, y] of [[.28, 1.92], [.28, 1.48], [.72, 1.7]]) g.add(mesh(new THREE.CylinderGeometry(.17, .18, .08, 40), black, [x, y, -D / 2 - .12], [Math.PI / 2, 0, 0]));
  // spodní hrana: konektor, reproduktor, šroubky
  g.add(mesh(new RoundedBoxGeometry(.36, .02, .11, 4, .05), black, [0, -H / 2, 0]));
  for (let i = 0; i < 6; i++) for (const x of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(.026, .026, .02, 16), black, [x * (.42 + i * .085), -H / 2, 0]));
  // čočky fotoaparátu
  for (const [x, y] of [[.28, 1.92], [.28, 1.48], [.72, 1.7]]) { g.add(mesh(new THREE.TorusGeometry(.175, .022, 16, 48), metal, [x, y, -D / 2 - .16])); g.add(mesh(new THREE.SphereGeometry(.1, 24, 16), new Phys({ color: '#101a3c', roughness: .03, clearcoat: 1 }), [x, y, -D / 2 - .1])); }
  reg('telefon', 'telefon', g); g.userData.tex = tex; return g;
}

// Papír: jemná síť vydutá funkcí z(x, y), aby nevypadal jako prkno
function soften(geo, max, fz) {
  let g = new TessellateModifier(max, 7).modify(geo); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + fz(p.getX(i), p.getY(i)));
  g.deleteAttribute('normal'); g = mergeVertices(g, 1e-3); return toCreasedNormals(g, .7);
}

export function envelope() {
  const g = new Group(), W = 4.1, H = 2.7, d = .03, w = W / 2, h = H / 2;
  const map = T.airmail(), bump = { bumpMap: paperBump(), bumpScale: 1.6, side: 2 };
  const stripes = paperMat({ map, roughness: .88, side: 2 }, 1, 1.5), plain = new Std({ color: '#efe2d0', roughness: .88, ...bump }), lining = new Std({ color: '#9c2a10', roughness: .8, side: 2 });
  const tri = (pts, soft = .1) => { // zaoblené rohy
    const s = new THREE.Shape(), n = pts.length, P = pts.map(p => new THREE.Vector2(...p));
    P.forEach((p, i) => { const a = P[(i + n - 1) % n], c = P[(i + 1) % n], u = p.clone().add(a.clone().sub(p).setLength(soft)), v = p.clone().add(c.clone().sub(p).setLength(soft)); s[i ? 'lineTo' : 'moveTo'](u.x, u.y); s.quadraticCurveTo(p.x, p.y, v.x, v.y); });
    s.closePath(); return s; };
  const bulge = (k) => (x, y) => k * Math.max(0, 1 - (x / w) ** 2) ** .8 * Math.max(0, 1 - (y / h) ** 2) ** .8;
  const piece = (shape, fz, oy = 0) => { const q = soften(slab(shape, d, .01), .22, fz), p = q.attributes.position, uv = q.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W + .5, (p.getY(i) + oy) / H + .5); return q; };
  g.add(mesh(piece(tri([[-w, -h], [w, -h], [w, h], [-w, h]]), bulge(-.16)), stripes)); g.add(mesh(piece(tri([[-w + .08, -h + .08], [w - .08, -h + .08], [w - .08, h - .04], [-w + .08, h - .04]]), bulge(-.13)), lining, [0, 0, .018]));
  g.add(mesh(piece(tri([[-w, h], [-w, -h], [.3, -.12]]), bulge(.26)), stripes, [0, 0, .12]));
  g.add(mesh(piece(tri([[w, h], [w, -h], [-.3, -.12]]), bulge(.26)), stripes, [0, 0, .12]));
  g.add(mesh(piece(tri([[-w, -h], [w, -h], [.22, .12], [-.22, .12]]), bulge(.32)), stripes, [0, 0, .14]));
  const flap = new Group(); flap.position.set(0, h, .15); g.add(flap);
  const fb = (x, y) => .2 * Math.sin(Math.min(1, -y / 1.6) * Math.PI * .5) * Math.max(0, 1 - (x / w) ** 2);
  flap.add(mesh(piece(tri([[-w, 0], [w, 0], [.24, -1.62], [-.24, -1.62]]), fb, h), stripes));
  flap.add(mesh(piece(tri([[-w + .16, -.05], [w - .16, -.05], [.2, -1.5], [-.2, -1.5]]), fb), lining, [0, 0, -.028]));
  // pečetní vosk s otiskem
  const blob = new THREE.Shape(); for (let i = 0; i <= 90; i++) { const a = i / 90 * Math.PI * 2, q = .27 + Math.sin(a * 3 + 1) * .014 + Math.sin(a * 7) * .01; blob[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
  const wax = new Phys({ color: '#b3200c', roughness: .32, clearcoat: .8, clearcoatRoughness: .25 });
  const seal = new Group(); seal.position.set(0, -1.42, .24); seal.add(mesh(new THREE.ExtrudeGeometry(blob, { depth: .015, bevelThickness: .05, bevelSize: .05, bevelSegments: 8, steps: 1 }), wax));
  seal.add(mesh(new THREE.CircleGeometry(.235, 48), new Phys({ color: '#a51c0a', roughness: .36, clearcoat: .7, bumpMap: T.sealBump(), bumpScale: 5 }), [0, 0, .068]), mesh(new THREE.TorusGeometry(.24, .02, 12, 60), wax, [0, 0, .066])); flap.add(seal);
  // dopis se dvěma přehyby
  const tex = T.letter(), lg = new THREE.PlaneGeometry(3.75, 2.69, 8, 60), lp = lg.attributes.position; for (let i = 0; i < lp.count; i++) { const y = lp.getY(i) / 2.69 + .5, k = Math.abs(((y * 3) % 2) - 1); lp.setZ(i, k * .06); } lg.computeVertexNormals();
  const sheet = mesh(lg, paperMat({ map: tex, color: '#ece5da', roughness: .86, side: 2, bumpMap: faceBump(), bumpScale: 1 }, 1, .9), [0, -.05, .04]); g.add(sheet);
  g.userData = { tex, open(k) { // 0 zavřená, 1 otevřená s vysunutým dopisem
    const f = THREE.MathUtils.smoothstep(k, 0, .4), l = THREE.MathUtils.smoothstep(k, .3, 1);
    flap.rotation.x = -f * 3.3; flap.position.z = .19 - f * .24; // sklopí se až za dopis
    sheet.position.y = -.05 + l * 2.05; } };
  return g;
}

// Závit: šroubovice na válci
class Helix extends THREE.Curve { constructor(r, l, n) { super(); Object.assign(this, { r, l, n }); } getPoint(u, v = new THREE.Vector3()) { const a = u * Math.PI * 2 * this.n; return v.set(Math.cos(a) * this.r, (u - .5) * this.l, Math.sin(a) * this.r); } }
const thread = (m, r, l, n) => { const g = new Group(); g.add(mesh(new THREE.CylinderGeometry(r, r, l, 40), m), mesh(new THREE.TubeGeometry(new Helix(r, l * .94, n), n * 36, r * .07, 6), m)); return g; };
const poly = (r, n, rot = 0) => { const s = new THREE.Shape(); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + rot; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); return s; };
const hole = (s, p) => { s.holes.push(p); return s; }; const circ = (r) => { const p = new THREE.Path(); p.absarc(0, 0, r, 0, Math.PI * 2, true); return p; };
const lathe = (pts, m) => mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 56), m);

function elbowPart(copper) {
  const g = new Group(), b = new THREE.TorusGeometry(.44, .17, 28, 48, Math.PI / 2); g.add(mesh(b, copper, [-.44, -.44, 0]));
  const sleeve = () => lathe([[.15, -.2], [.215, -.2], [.225, -.17], [.225, .1], [.2, .16], [.17, .2]], copper);
  const a = sleeve(); a.position.set(0, -.6, 0); const c = sleeve(); c.position.set(-.6, 0, 0); c.rotation.z = -Math.PI / 2; g.add(a, c);
  const dark = new Std({ color: '#1a0a05', roughness: 1 }); g.add(mesh(new THREE.CircleGeometry(.15, 32), dark, [0, -.79, 0], [Math.PI / 2, 0, 0]), mesh(new THREE.CircleGeometry(.15, 32), dark, [-.79, 0, 0], [0, -Math.PI / 2, 0])); return g;
}
function valvePart(brass, steel, red) {
  const g = new Group(), body = lathe([[.2, -.42], [.24, -.36], [.24, -.3], [.36, -.16], [.4, 0], [.36, .16], [.24, .3], [.24, .36], [.2, .42]], brass); body.rotation.z = Math.PI / 2; g.add(body);
  for (const x of [-1, 1]) { const n = mesh(slab(hole(poly(.35, 6), circ(.2)), .3, .035), brass, [x * .53, 0, 0], [0, Math.PI / 2, 0]); const t = thread(brass, .235, .24, 5); t.position.x = x * .78; t.rotation.z = Math.PI / 2; g.add(n, t, mesh(new THREE.CircleGeometry(.17, 32), new Std({ color: '#120b04', roughness: 1 }), [x * .905, 0, 0], [0, x * Math.PI / 2, 0])); }
  const neck = lathe([[.24, .22], [.24, .42], [.17, .46], [.17, .56], [.09, .6], [.09, .62]], brass); const nut = mesh(slab(poly(.23, 6), .13, .025), brass, [0, .5, 0], [Math.PI / 2, 0, 0]); g.add(neck, nut, mesh(new THREE.CylinderGeometry(.055, .055, .4, 20), steel, [0, .74, 0]));
  const wheel = new Group(); wheel.position.y = .9; wheel.add(mesh(new THREE.TorusGeometry(.44, .07, 24, 72), red, [0, 0, 0], [Math.PI / 2, 0, 0]), lathe([[0, -.07], [.12, -.07], [.13, 0], [.1, .07], [0, .08]], red), mesh(slab(poly(.07, 6), .07, .015), steel, [0, .11, 0], [Math.PI / 2, 0, 0]));
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, c = new THREE.CatmullRomCurve3([[.09, 0], [.24, -.05], [.42, 0]].map(([q, y]) => new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q))); wheel.add(mesh(new THREE.TubeGeometry(c, 16, .042, 12), red)); }
  g.add(wheel); return g;
}
function gaugePart(brass, steel, red) {
  const g = new Group(), R = .56; const shell = lathe([[0, -.15], [R - .06, -.15], [R, -.1], [R, .12], [R + .03, .13], [R + .03, .19], [R - .03, .2], [R - .05, .13]], steel); shell.rotation.x = Math.PI / 2; g.add(shell);
  g.add(mesh(new THREE.CircleGeometry(R - .045, 64), new Std({ map: T.gauge(), roughness: .6 }), [0, 0, .115]));
  const nd = new THREE.Shape(); nd.moveTo(-.03, -.13); nd.lineTo(.03, -.13); nd.lineTo(.008, .4); nd.lineTo(-.008, .4); nd.closePath(); g.add(mesh(new THREE.ExtrudeGeometry(nd, { depth: .012, bevelEnabled: false }), red, [0, 0, .13], [0, 0, .55]), mesh(new THREE.CylinderGeometry(.05, .05, .04, 24), brass, [0, 0, .145], [Math.PI / 2, 0, 0]));
  const glass = mesh(new THREE.SphereGeometry(1.6, 40, 12, 0, Math.PI * 2, 0, .325), new Phys({ color: '#fff', transparent: true, opacity: .13, roughness: .02, clearcoat: 1 }), [0, 0, -1.4], [Math.PI / 2, 0, 0]); glass.castShadow = false; g.add(glass);
  g.add(mesh(new THREE.CylinderGeometry(.1, .1, .16, 24), brass, [0, -.62, 0]), mesh(slab(poly(.19, 6), .19, .025), brass, [0, -.76, 0], [Math.PI / 2, 0, 0])); const t = thread(brass, .12, .28, 7); t.position.y = -.98; g.add(t); return g;
}
function wrenchPart(chrome) {
  const g = new Group(), jaw = new THREE.Shape(); jaw.absarc(0, 0, .4, .52, Math.PI * 2 - .52, false); jaw.lineTo(.06, -.2); jaw.lineTo(-.05, -.1); jaw.lineTo(-.05, .1); jaw.lineTo(.06, .2); jaw.closePath();
  g.add(mesh(slab(jaw, .16, .035), chrome, [0, 1.02, 0], [0, 0, Math.PI / 2 + .26]), mesh(slab(hole(new THREE.Shape(circ(.32).getPoints(48)), new THREE.Path(poly(.205, 12).getPoints())), .18, .035), chrome, [0, -1.02, 0]));
  const shank = new THREE.Shape(); shank.moveTo(-.13, -.76); shank.lineTo(.13, -.76); shank.quadraticCurveTo(.085, 0, .17, .7); shank.lineTo(-.17, .7); shank.quadraticCurveTo(-.085, 0, -.13, -.76); g.add(mesh(slab(shank, .12, .04), chrome));
  const dark = new Std({ color: '#6b6d72', metalness: 1, roughness: .6 }); for (const z of [-1, 1]) g.add(mesh(slab(roundRect(.09, .8, .045), .012, .004), dark, [0, 0, z * .061])); return g;
}
function nutPart(brass) {
  const g = new Group(); g.add(mesh(slab(hole(poly(.4, 6), circ(.215)), .3, .045), brass)); const t = new THREE.TubeGeometry(new Helix(.215, .28, 6), 220, .02, 6); g.add(mesh(t, brass, [0, 0, 0], [Math.PI / 2, 0, 0])); return g;
}
export function box() {
  const g = new Group(), W = 2.7, H = 1.75, D = 2.1, t = .06;
  const kraft = new Std({ name: 'karton', color: '#b98550', roughness: .9, bumpMap: boardBump(), bumpScale: 2.2 }), inner = new Std({ name: 'karton', color: '#8f6334', roughness: .95, bumpMap: boardBump(), bumpScale: 2.2 });
  const wall = (w, h, p, r) => g.add(mesh(new RoundedBoxGeometry(w, h, t, 2, .02), kraft, p, r));
  wall(W, H, [0, 0, D / 2]); wall(W, H, [0, 0, -D / 2]); wall(D, H, [-W / 2, 0, 0], [0, Math.PI / 2, 0]); wall(D, H, [W / 2, 0, 0], [0, Math.PI / 2, 0]);
  g.add(mesh(new THREE.BoxGeometry(W, t, D), inner, [0, -H / 2, 0]));
  const lab = mesh(new THREE.PlaneGeometry(1.5, .985), new Std({ map: T.label(), roughness: .7 }), [-.42, -.3, D / 2 + t / 2 + .005]); g.add(lab);
  // potisk na boku, vlnitá hrana chlopní, zmuchlaný výplňový papír
  const pr = mesh(new THREE.PlaneGeometry(1.3, .65), new Std({ map: T.boxPrint(), transparent: true, roughness: .95 }), [W / 2 + t / 2 + .006, -.3, .1], [0, Math.PI / 2, 0]); pr.castShadow = false; g.add(pr);
  const edge = new Std({ map: T.flute(), roughness: .95 });
  const fill = new THREE.PlaneGeometry(W - .1, D - .1, 26, 20), fp = fill.attributes.position; for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), y = fp.getY(i); fp.setZ(i, Math.sin(x * 5.1 + Math.sin(y * 4.3) * 2) * .11 + Math.sin(y * 7.3 + x * 3.7) * .1 + Math.abs(Math.sin(x * 11 + y * 9)) * .1); }
  const fg = fill.toNonIndexed(); fg.computeVertexNormals(); g.add(mesh(fg, paperMat({ color: '#c9a57a', roughness: .95, side: 2 }, 2, 1), [0, -.05, 0], [-Math.PI / 2, 0, 0]));
  const flaps = [];
  const flap = (len, reach, pos, ry) => { const y = new Group(); y.position.set(...pos); y.rotation.y = ry; const x = new Group(); y.add(x);
    x.add(mesh(new RoundedBoxGeometry(len, t * .8, reach, 2, .02), kraft, [0, 0, -reach / 2]), mesh(new THREE.PlaneGeometry(len - .04, t * .7), edge, [0, 0, -reach - .002], [0, Math.PI, 0]));
    x.add(mesh(new THREE.BoxGeometry(len, .006, .006), inner, [0, t * .4, -.1])); g.add(y); flaps.push(x); };
  flap(W, D / 2, [0, H / 2 + .04, D / 2], 0); flap(W, D / 2, [0, H / 2 + .04, -D / 2], Math.PI); // dlouhé
  flap(D, .9, [W / 2, H / 2, 0], Math.PI / 2); flap(D, .9, [-W / 2, H / 2, 0], -Math.PI / 2);
  const tape = mesh(new THREE.BoxGeometry(W + .02, .012, .34), new Phys({ color: '#d8350f', roughness: .35, clearcoat: .5 }), [0, H / 2 + .075, 0]); g.add(tape);

  const brass = new Std({ name: 'mosaz', color: '#f3c667', metalness: 1, roughness: .3, roughnessMap: brushed() }), steel = new Std({ name: 'chrom', color: '#c9ccd2', metalness: 1, roughness: .32, roughnessMap: brushed() }), copper = new Std({ name: 'med', color: '#d0693c', metalness: 1, roughness: .34, roughnessMap: brushed() }), red = new Phys({ name: 'lak', color: '#d8261a', roughness: .3, clearcoat: 1 });
  const parts = [];
  const add = (o, to, spin) => { g.add(o); parts.push({ o, to, spin }); };
  const chrome = new Std({ name: 'chrom', color: '#d4d6da', metalness: 1, roughness: .16 });
  add(elbowPart(copper), [-1.4, 2.0, .4], [.5, .8, .3]); add(valvePart(brass, steel, red), [.05, 2.65, .2], [.35, -.5, -.15]);
  add(gaugePart(brass, chrome, red), [1.5, 2.3, .4], [-.1, -.25, -.2]); add(wrenchPart(chrome), [-1.45, 3.45, -.3], [.3, .4, .9]); add(nutPart(brass), [1.15, 3.5, -.1], [.6, .5, .2]);

  parts.forEach(({ o }, i) => reg('dily', 'dil' + i + '_', o)); reg('krabice', 'krabice', g, new Set(parts.map(p => p.o)));
  g.userData.open = (k, time) => {
    const S = THREE.MathUtils.smoothstep, a = S(k, 0, .35), b = S(k, .08, .42);
    flaps[0].rotation.x = a * 3.4; flaps[1].rotation.x = a * 3.75; flaps[2].rotation.x = flaps[3].rotation.x = b * 3.6; // odklopí ven
    tape.visible = a < .02;
    parts.forEach(({ o, to, spin }, i) => { const p = THREE.MathUtils.clamp((k - .25 - i * .05) / .5, 0, 1), e = p === 1 ? 1 : 1 - Math.pow(2, -9 * p) * Math.cos(p * 9);
      o.visible = k > .1; o.position.set(to[0] * e, -.3 + (to[1] + .3) * e + Math.sin(time * 1.3 + i * 2) * .05 * p, to[2] * e);
      o.rotation.set(spin[0] * e + Math.sin(time * .5 + i) * .22 * p, spin[1] * e + Math.sin(time * .4 + i * 1.7) * .55 * p + (1 - e) * 5, spin[2] * e + Math.sin(time * .3 + i) * .1); o.scale.setScalar(.45 + .55 * Math.min(1, e)); });
  };
  return g;
}

export function invoice() {
  const g = new Group(), W = 3.3, H = 4.62, geo = new THREE.PlaneGeometry(W, H, 24, 40), base = geo.attributes.position.array.slice();
  const tex = T.invoice(), m = mesh(geo, paperMat({ map: tex, color: '#ece5da', roughness: .8, side: 2, bumpMap: faceBump(), bumpScale: 1 }, 1, .9)); g.add(m);
  const second = mesh(geo, new Std({ color: '#d8cfc4', roughness: .85, side: 2 }), [.09, -.07, -.05], [0, 0, -.022]); g.add(second);
  const cp = [[-.1, -.34], [-.1, .2], [0, .32], [.1, .2], [.1, -.44], [0, -.56], [-.15, -.44], [-.15, .3], [-.02, .46], [.16, .3], [.16, -.3]].map(([x, y], i) => new THREE.Vector3(x, y, i < 5 ? -.035 : .035));
  const clip = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cp, false, 'centripetal'), 160, .019, 10), new Std({ color: '#d4d6da', metalness: 1, roughness: .18 })); clip.scale.setScalar(.72); g.add(clip);
  const beam = mesh(new THREE.BoxGeometry(W + .3, .035, .035), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff3a12').multiplyScalar(5) })); beam.castShadow = false; g.add(beam);
  const glow = mesh(new THREE.PlaneGeometry(W, .9), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying float v;void main(){v=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float v;void main(){gl_FragColor=vec4(1.,.25,.1,(1.-v)*(1.-v)*.5);}' })); glow.castShadow = glow.receiveShadow = false; g.add(glow);
  const ink = new Phys({ color: '#c23a14', roughness: .4, clearcoat: .5 });
  const tags = [['Dodavatel', 'Technomont s.r.o.', [-2.52, 2.0]], ['Splatnost', 'za 5 dní', [-2.6, .62]], ['Částka', '12 580 Kč', [1.5, -1.95]]].map(([a, b, p]) => {
    const t = new Group(); t.add(mesh(slab(roundRect(2.12, .72, .12), .12, .03), ink)); const f = mesh(face(2.02, .645, .08), screenMat(T.tag(a, b)), [0, 0, .062]); f.castShadow = false; t.add(f); g.add(t); return { t, p }; });
  g.userData = { tex, read(k, bend, time) {
    const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const y = base[i * 3 + 1], x = base[i * 3]; p.setZ(i, bend * (Math.sin(y * .9 + .6) * .22 + x * x * .03)); } p.needsUpdate = true; geo.computeVertexNormals(); clip.position.set(.42, H / 2 - .22, bend * (Math.sin(H / 2 * .9 + .5) * .22 + .04)); clip.rotation.set(-.08 * bend, .08, .06);
    const s = THREE.MathUtils.clamp(k / .7, 0, 1), y = H / 2 - s * H, on = s > .01 && s < .99;
    beam.visible = glow.visible = on; beam.position.set(0, y, .4); glow.position.set(0, y + .45, .32);
    tex.paint({ n: s > .85 ? 3 : s > .42 ? 2 : s > .29 ? 1 : 0 });
    tags.forEach(({ t, p }, i) => { const q = THREE.MathUtils.clamp((k - [.22, .34, .64][i]) / .22, 0, 1), e = q >= 1 ? 1 : 1 - Math.pow(2, -9 * q) * Math.cos(q * 8);
      t.visible = q > 0; t.scale.setScalar(Math.max(.001, e)); t.position.set(p[0], p[1] + Math.sin(time * 1.2 + i) * .03, .3 + e * .55); t.rotation.y = (1 - e) * 1.2; });
  } };
  return g;
}

export function tablet() {
  const g = new Group(), W = 6.3, H = 4.3, D = .22;
  g.add(mesh(slab(roundRect(W, H, .26), D, .06), new Std({ name: 'titan', color: '#b3a99f', metalness: 1, roughness: .34, roughnessMap: brushed() })));
  g.add(mesh(slab(roundRect(W - .08, H - .08, .23), .05, .02), new Phys({ color: '#0a0808', roughness: .15, clearcoat: 1 }), [0, 0, D / 2]));
  g.add(mesh(new THREE.CylinderGeometry(.03, .03, .01, 24), new Phys({ color: '#141c3a', roughness: .05, clearcoat: 1 }), [0, H / 2 - .085, D / 2 + .026], [Math.PI / 2, 0, 0]));
  g.add(mesh(new RoundedBoxGeometry(.5, .05, .09, 4, .02), new Std({ color: '#b3a99f', metalness: 1, roughness: .3 }), [W / 2 - .75, H / 2 + .005, 0]));
  const tex = T.dashboard(), s = mesh(face(W - .3, H - .3, .13), screenMat(tex), [0, 0, D / 2 + .027]); s.castShadow = false; g.add(s);
  reg('telefon', 'tablet', g);
  g.userData.tex = tex; return g;
}
