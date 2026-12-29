import * as THREE from 'three';
import * as M from './models.js';
import { miniSheet, grain } from './textures.js';
import * as F from './film.js';
import { demo } from './demo.js';
demo();
const { clamp, lerp, smoothstep, damp } = THREE.MathUtils;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const story = document.querySelector('#story'), canvas = document.querySelector('#gl'), chapters = [...story.querySelectorAll('.ch')];
const root = document.documentElement;

// Barva světla pro každou kapitolu; pozadí zůstává skoro černé
const GLOW = ['#ff3d12', '#ff6a2c', '#3d6bff', '#ffa024', '#ff4766', '#ffc59a'].map(c => new THREE.Color(c));

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); }
catch { root.classList.add('nogl'); }
if (renderer) document.fonts.load('800 40px Archivo', 'Přehled').then(start, start);

async function start() {
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, .1, 60);
  scene.background = new THREE.Color('#0b0807').multiplyScalar(.8); scene.fog = new THREE.Fog(scene.background, 13.5, 24);

  // Studiové světlo: velké softboxy pro odlesky na skle a kovu
  const studio = new THREE.Scene(); studio.background = new THREE.Color('#2a221e');
  const soft = (w, h, p, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i), side: 2 })); m.position.set(...p); m.lookAt(0, 0, 0); studio.add(m); };
  soft(8, 4, [-6, 7, 5], 9); soft(1.6, 11, [9, 2, 2], 9); soft(12, 1.6, [0, 9, -4], 6); soft(1.2, 9, [-9, 1, -2], 7); soft(7, 1, [1, 1.5, 10], 3.5); soft(5, 5, [5, -7, 5], .8); soft(2.5, 2.5, [4, 6, 8], 7); soft(13, 5, [-3, -1.5, 11], .75); soft(4, 7, [-8, 1, 8], 2.2); soft(3, 6, [8, -1, 8], 1.4);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(studio, .03).texture; scene.environmentIntensity = .55;
  const sun = new THREE.DirectionalLight('#ffe9d6', 2.6); sun.position.set(-6, 9, 7); sun.castShadow = true; sun.shadow.radius = 5; sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 9, bottom: -9, near: 1, far: 32 }); scene.add(sun);
  // Dvě barevná protisvětla kreslí obrysy předmětů i papírů
  const rimL = new THREE.DirectionalLight('#fff', 5), rimR = new THREE.DirectionalLight('#fff', 7); rimL.position.set(-7, 3, -7); rimR.position.set(7, 5, -6); scene.add(rimL, rimR);
  const floor = F.wetFloor(), back = F.backdrop(), shaft = F.shaft(), dust = F.dust(innerWidth < 760 ? 140 : 320); scene.add(floor, back, shaft, dust);
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), new THREE.ShadowMaterial({ opacity: .55 })); contact.rotation.x = -Math.PI / 2; contact.receiveShadow = true; scene.add(contact);
  const film = F.composer(renderer, scene, camera, innerWidth < 760 ? 2 : 4);

  const phone = M.phone(), env = M.envelope(), box = M.box(), inv = M.invoice(), tab = M.tablet();
  const objects = [phone, env, box, inv, tab]; scene.add(...objects);
  if (location.search.includes('export')) { box.userData.open(1, 0); window.data3d = M.exportForBlender; return; }
  const crumple = await M.applyBaked(innerWidth < 760).catch(() => null);
  if (crumple) for (const [mat, k, s] of M.papers) { const n = crumple.clone(); n.repeat.set(k, k); mat.bumpMap = null; mat.normalMap = n; mat.normalScale.setScalar(s); }

  // Vír papírů
  const COUNT = innerWidth < 760 ? 110 : 210, STACKS = 6;
  const uBend = { value: 1 }, paperMat = (o) => { const m = new THREE.MeshStandardMaterial({ roughness: .8, side: 2, ...o });
    m.onBeforeCompile = s => { s.uniforms.uBend = uBend; s.vertexShader = 'uniform float uBend;\n' + s.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nfloat ph=float(gl_InstanceID)*1.7;objectNormal=normalize(objectNormal-vec3(0.,cos(position.y*2.6+ph)*.42*uBend,0.));')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z+=sin(position.y*2.6+float(gl_InstanceID)*1.7)*.16*uBend;'); }; return m; };
  const mt = miniSheet(); mt.paint({}); const mb = grain('papir');
  const sheets = new THREE.InstancedMesh(new THREE.PlaneGeometry(.86, 1.2, 2, 10), paperMat({ map: mt, bumpMap: mb, bumpScale: 1 }), COUNT); sheets.castShadow = sheets.receiveShadow = true; sheets.frustumCulled = false; const tint = new THREE.Color(); for (let i = 0; i < COUNT; i++) sheets.setColorAt(i, tint.set(['#cfc6bc', '#d8cdbd', '#c4bcb6', '#dcc7a6', '#cdb0a4'][i * 7 % 11 % 5])); scene.add(sheets);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const P = Array.from({ length: COUNT }, (_, i) => ({ r: 2.7 + rnd() ** .8 * 5.2, a: rnd() * 6.283, y: (rnd() - .5) * 9.5, v: .1 + rnd() * .16, rx: rnd() * 6.28, ry: rnd() * 6.28, sx: .3 + rnd() * .8, d: rnd(), st: i % STACKS, l: (i / STACKS) | 0, tw: (rnd() - .5) * .16, px: 0, py: 0 }));

  // Rozvržení podle šířky okna
  let W = 1, H = 1, L = {}, tops = [], keys, quality = 1;
  function layout() {
    W = canvas.clientWidth; H = canvas.clientHeight; const mob = W < 760, dpr = Math.min(devicePixelRatio, mob ? 1.6 : 1.75) * quality;
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); film.c.setPixelRatio(dpr); film.c.setSize(W, H); floor.getRenderTarget().setSize(W * dpr * .5 | 0, H * dpr * .5 | 0); dust.material.uniforms.uP.value = dpr; sun.shadow.mapSize.setScalar(mob ? 1024 : 2048);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    const vw = 2 * 13 * Math.tan(35 * Math.PI / 360) * camera.aspect;
    const s = mob ? Math.min(.56, vw / 5.6) : clamp(vw / 13.5, .55, 1.06), x = mob ? 0 : vw * .235, y = mob ? 1.45 : 0;
    const fs = mob ? vw / 7.1 : clamp(vw / 14.5, .5, 1), fy = mob ? -1.45 : -3;
    L = { mob, vw, s, x, y, fs, fy, cx: mob ? 0 : -vw * .26, cy: mob ? -2.3 : 0, crx: mob ? vw * .62 : vw * .25, cry: mob ? 2.1 : 3.2, orx: 1.75 * s, ory: 2.8 * s }; floor.position.y = fy; contact.position.y = fy + .004;
    tops = chapters.map(c => c.offsetTop);
    const S = (dx, dy, dz, rx, ry, rz, k = 1) => [x + dx * s, y + dy * s, dz, rx, ry, rz, s * k];
    const F = (fx, fz, h, rx, ry, rz, k) => [fx * fs, fy + h * k * fs, fz * fs, rx, ry, rz, k * fs];
    const ts = fs * (mob ? 1 : 1.06), up = (8 - y) / s, dn = (-8 - y) / s, ik = mob ? .84 : 1.05, n = null;
    // [čas, x, y, z, rx, ry, rz, měřítko]; čas 1.0 = začátek druhé kapitoly
    keys = [
      [[0, ...S(0, 0, 0, -.12, -.42, .12, 1.05)], [.4, ...S(0, 0, .3, -.12, -.35, .1, 1.05)], [1, ...S(0, 0, 0, -.04, -.3, .03, 1.08)], [1.5, ...S(0, 0, 0, 0, .22, -.02, 1.08)], [2, ...S(-1, up, 0, .5, 1.6, .3)], [4.5, ...S(0, up, 0, 0, 3, 0)], [5, ...(mob ? F(-2.6, 4.6, 2.4, -.12, .35, 0, .36) : F(-4.6, 1.5, 2.38, -.12, .42, 0, .5))]],
      [[1.5, ...S(1, dn, 0, -.8, -1.4, -.5)], [2, ...S(0, -1.15, 0, -.16, -.34, .03, 1.02)], [2.5, ...S(0, -1.15, 0, -.1, .2, -.02, 1.02)], [3, ...S(-1, up, 0, .6, 1.4, .4)], [4.55, ...S(0, up, 0, 0, -2, 0)], [5.05, ...(mob ? F(-.95, 4.9, 1.35, -.2, .15, 0, .36) : F(-6, -.4, 1.36, -.2, .42, 0, .47))]],
      [[2.5, ...S(1, dn, 0, -.6, 1.6, .4)], [3, ...S(0, -1.75, 0, .34, -.62, 0, 1)], [3.5, ...S(0, -1.75, 0, .3, -.2, 0, 1)], [4, ...S(-1, up, 0, .4, 1.2, .3)], [4.6, ...S(0, up, 0, 0, 2.4, 0)], [5.1, ...(mob ? F(.95, 4.9, .9, 0, -.4, 0, .5) : F(4.75, 1.3, .9, 0, -.45, 0, .66))]],
      [[3.5, ...S(1, dn, 0, -.7, -1.5, .5)], [4, ...S(.25, 0, 0, -.1, -.34, .04, ik)], [4.5, ...S(.25, 0, 0, -.04, .16, -.02, ik)], [4.75, ...S(0, up, 0, .3, .8, 0)], [5.15, ...(mob ? F(2.55, 4.6, 2.31, -.12, -.35, 0, .36) : F(6, -.4, 2.31, -.14, -.42, 0, .5))]],
      [[4.74, 0, -9, 0, -.9, 0, 0, fs], [5.2, 0, fy + 2.16 * ts, -.6, -.1, 0, 0, ts], [5.5, 0, fy + 2.16 * ts, -.6, -.1, 0, 0, ts]],
    ];
  }
  const ease = x => x * x * x * (x * (x * 6 - 15) + 10);
  function pose(o, k, t) {
    let i = 0; while (i < k.length - 2 && t > k[i + 1][0]) i++;
    const a = k[i], b = k[i + 1], e = ease(clamp((t - a[0]) / (b[0] - a[0]), 0, 1)), v = a.map((n, j) => lerp(n, b[j], e));
    o.position.set(v[1], v[2], v[3]); o.rotation.set(v[4], v[5], v[6]); o.scale.setScalar(v[7]); o.visible = Math.abs(v[2]) < 7.4;
  }
  const target = () => { // pozice scrollu převedená na číslo kapitoly
    const y = scrollY - story.offsetTop; let i = 0; while (i < tops.length - 1 && y >= tops[i + 1]) i++;
    return clamp(i + (y - tops[i]) / chapters[i].offsetHeight, 0, 5.5);
  };

  const mouse = { x: 0, y: 0, tx: 0, ty: 0 }; addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; mouse.tx = e.clientX / innerWidth * 2 - 1; mouse.ty = 1 - e.clientY / innerHeight * 2; }, { passive: true });
  const glow = new THREE.Color(), q = new THREE.Quaternion(), qf = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), vf = new THREE.Vector3(), sc = new THREE.Vector3(), m = new THREE.Matrix4(), look = new THREE.Vector3();
  const spots = [[-3.3, -2.4], [3.3, -2.4], [-5, -2.8], [5, -2.8], [-6.7, -3.2], [6.7, -3.2]];
  function avoid(cx, cy, rx, ry) {
    const dx = (v.x - cx) / rx, dy = (v.y - cy) / ry, d = Math.hypot(dx, dy) + .001;
    if (d < 1.5) { const n = .95 + d * .37; v.x = cx + dx / d * n * rx; v.y = cy + dy / d * n * ry; } // plynule: 0→.95, 1.5→1.5
  }
  let t = 0, time = 0, intro = calm.matches ? 1 : 0;

  function draw(dt) {
    const still = calm.matches; if (!still) time += dt;
    t = still ? target() : damp(t, target(), 7, dt);
    mouse.x = damp(mouse.x, still ? 0 : mouse.tx, 4, dt); mouse.y = damp(mouse.y, still ? 0 : mouse.ty, 4, dt);

    const c = Math.min(4, Math.floor(t)); glow.lerpColors(GLOW[c], GLOW[c + 1], smoothstep(t - c, .5, .92));
    intro = Math.min(1, intro + dt / 2.4); const on = still ? 1 : smoothstep(intro, .12, 1); // světla se na začátku rozsvítí

    const fin = smoothstep(t, 4.5, 5.05);
    objects.forEach((o, i) => pose(o, keys[i], t));
    const gx = lerp(L.x, 0, fin); rimL.color.copy(glow); rimR.color.copy(glow);
    sun.intensity = 2.6 * on; rimL.intensity = lerp(3, 1, fin) * on; rimR.intensity = lerp(4.2, 1.3, fin) * on; scene.environmentIntensity = .55 * on;
    glow.multiplyScalar(on); for (const o of [floor, back, shaft, dust]) o.material.uniforms.uGlow.value.copy(glow);
    floor.material.uniforms.uX.value = back.material.uniforms.uX.value = gx; shaft.position.set(gx - 1.2, 9.5, -2.5); shaft.rotation.z = .1; shaft.material.uniforms.uT.value = dust.material.uniforms.uT.value = time;
    const float = (1 - fin) * (still ? 0 : 1);
    objects.slice(0, 4).forEach((o, i) => { o.position.y += Math.sin(time * 1.1 + i) * .07 * float; o.rotation.y += mouse.x * .16 * (1 - fin * .8); o.rotation.x -= mouse.y * .09 * (1 - fin); });
    tab.rotation.y += mouse.x * .05;

    // Telefon: vyzvánění, pak přepis hovoru
    const ring = still ? 0 : (1 - smoothstep(t, .3, .6)) * Math.max(0, Math.sin(time * 2.4)) ** .5; phone.rotation.z += Math.sin(time * 58) * .022 * ring; phone.position.x += Math.sin(time * 71) * .018 * ring;
    phone.userData.tex.paint({ step: t < .62 ? 0 : clamp(1 + Math.floor((t - .85) / .1), 1, 5) });
    const oe = clamp((t - 1.85) / .5, 0, 1) * (1 - smoothstep(t, 3, 3.4)); env.userData.open(oe); env.userData.tex.paint({ n: clamp(Math.floor((t - 2.24) / .07) + 1, 0, 3) });
    box.userData.open(clamp((t - 2.88) / .5, 0, 1) * (1 - smoothstep(t, 4, 4.4)), still ? 0 : time);
    inv.userData.read(t > 4.6 ? 0 : clamp((t - 3.85) / .55, 0, 1), 1 - fin * .6, time); if (t > 4.6) inv.userData.tex.paint({ n: 3 });
    tab.userData.tex.paint({ n: Math.round(clamp((t - 5.12) / .26, 0, 1) * 4 * 20) / 20 });

    // Papíry: vír -> ústup do pozadí -> srovnané komínky
    const out = smoothstep(t, .35, 1.0), settle = smoothstep(t, 4.55, 5.2); uBend.value = 1 - settle;
    const mx = mouse.x * L.vw / 2, my = mouse.y * 4;
    P.forEach((p, i) => {
      const a = p.a + time * p.v + t * .7, r = p.r * (1 + out * .75) * (L.mob ? .72 : 1);
      v.set(L.x * (1 - out * .6) + Math.cos(a) * r, p.y * (1 + out * .25) + Math.sin(time * .5 + p.a) * .3, Math.sin(a) * r * .62 - 1.6 - out * 3.6);
      const dx = v.x - mx, dy = v.y - my, dd = dx * dx + dy * dy, f = v.z > -3 && !L.mob ? Math.exp(-dd * .5) * 1.3 : 0, l = Math.sqrt(dd) + .01;
      p.px = lerp(p.px, dx / l * f, .08); p.py = lerp(p.py, dy / l * f, .08); v.x += p.px; v.y += p.py;
      const z = (13 - v.z) / 13; // papíry se vyhnou textu, vpředu i hlavnímu objektu
      avoid(L.cx * z, L.cy * z, L.crx * z, L.cry * z); if (v.z > -1.2) avoid(L.x * z, L.y * z, L.orx * z, L.ory * z);
      q.setFromEuler(e.set(p.rx + time * p.sx * .5, p.ry + time * p.sx * .35, p.a));
      const k = ease(clamp(settle * 1.6 - p.d * .6, 0, 1)), sp = spots[p.st];
      if (k > 0) { vf.set(sp[0] * L.fs, L.fy + .02 + p.l * .03, sp[1]); v.lerp(vf, k); v.y += Math.sin(k * Math.PI) * 1.2; q.slerp(qf.setFromEuler(e.set(-Math.PI / 2, 0, p.tw)), k); }
      sheets.setMatrixAt(i, m.compose(v, q, sc.setScalar(lerp((L.mob ? .72 : .92) * (1 - out * smoothstep(p.d, .26, .3)), (L.mob ? .7 : 1.05) * 1, k))));
    });
    sheets.instanceMatrix.needsUpdate = true;

    camera.position.set(mouse.x * .5, .25 + mouse.y * .3 + fin * (L.mob ? 3.4 : 1.7), 13); look.set(0, lerp(0, L.mob ? 0 : -.3, fin), 0); camera.lookAt(look);
    film.grade.uniforms.uT.value = time; film.c.render(dt);
  }

  layout(); t = target(); new ResizeObserver(() => { layout(); draw(0); }).observe(canvas);
  let last = 0, visible = true, sum = 0, n = 0; new IntersectionObserver(([x]) => { visible = x.isIntersecting; }).observe(story);
  renderer.setAnimationLoop(now => {
    const ms = now - last; last = now; if (!visible) return; draw(Math.min(.3, ms / 1000));
    if (ms < 100 && !document.hidden && intro === 1) { sum += ms; if (++n === 60) { if (sum / n > 24 && quality > .5) { quality -= .2; layout(); } sum = n = 0; } } // pomalejší zařízení dostane menší rozlišení
  });
  if (new URLSearchParams(location.search).has('ladeni')) window.krok = (n = 1) => { for (let i = 0; i < n; i++) draw(.05); return t; };
}
