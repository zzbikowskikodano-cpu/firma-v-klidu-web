# Záběry s průhledným pozadím: Blender -b -P blender/pozadi.py -- scena vstup vystup sirka vzorky vse|0,12 studio|dilna|vyrez
# vyrez = předmět se vyřízne z hotového záběru v ../snimky, ostatní se vykreslí v novém světle
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); ENV = sys.argv[-1]
__file__ = os.path.join(HERE, 'render.py'); exec(open(__file__).read().split('import time\ndef male')[0])
import time
sc.render.film_transparent = True; sc.render.image_settings.color_mode = 'RGBA'
fl = next(o for o in sc.objects if o.type == 'MESH' and o.material_slots and o.material_slots[0].material.name.startswith('podlaha'))
lamps = [o for o in sc.objects if o.type == 'LIGHT']
FADE = {'telefon': .05, 'obalka': .16, 'krabice': .12, 'faktura': .18, 'tablet': .03}[KIND]
if ENV == 'vyrez':
    fl.hide_render = True; sc.cycles.samples = 12; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 0; sc.render.image_settings.file_format = 'PNG'
else:
    fl.is_shadow_catcher = True; p = next(n for n in fl.material_slots[0].material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); p.inputs['Base Color'].default_value = (.8, .8, .8, 1); p.inputs['Roughness'].default_value = .6
    t = NT(w); bg = t.n('ShaderNodeBackground'); wo = t.n('ShaderNodeOutputWorld'); t.l(bg.outputs[0], wo.inputs[0]); g = t.n('ShaderNodeTexCoord'); s = t.n('ShaderNodeSeparateXYZ'); r = t.n('ShaderNodeValToRGB'); t.l(g.outputs['Generated'], s.inputs[0]); t.l(s.outputs[2], r.inputs[0]); t.l(r.outputs[0], bg.inputs[0]); e = r.color_ramp.elements
    if ENV == 'studio':
        e[0].position, e[0].color = .0, (.32, .33, .35, 1); e[1].position, e[1].color = .75, (1, 1, 1, 1); bg.inputs[1].default_value = .85
        for o in lamps: o.data.energy *= .55
    else:
        p.inputs['Base Color'].default_value = (.36, .2, .1, 1)   # teplý odraz od stolu
        e[0].position, e[0].color = .2, (.05, .03, .018, 1); e[1].position, e[1].color = .9, (.5, .36, .24, 1); bg.inputs[1].default_value = .5
        for o in lamps:
            left = o.location.x < -1; o.data.color = (.72, .86, 1) if left else (1, .66, .36); o.data.energy *= .8 if left else .95

def px(p):
    i = bpy.data.images.load(p); i.colorspace_settings.name = 'Non-Color'; i.alpha_mode = 'CHANNEL_PACKED'; a = np.empty(len(i.pixels), np.float32); i.pixels.foreach_get(a); a = a.reshape(i.size[1], i.size[0], -1); bpy.data.images.remove(i); return a
def uloz(a, p, q):
    n = a.shape[0]; i = bpy.data.images.new('u', n, n, alpha=True); i.colorspace_settings.name = 'Non-Color'; i.alpha_mode = 'CHANNEL_PACKED'; i.pixels.foreach_set(a.astype(np.float32).ravel()); i.filepath_raw = p; i.file_format = 'WEBP'; i.save(quality=q); bpy.data.images.remove(i)
def okraj(n):   # stíny a odlesky se u krajů ztratí; řádek 0 je dole
    x = np.linspace(0, 1, n); ss = lambda v, b: np.clip(v/b, 0, 1)**2*(3-2*np.clip(v/b, 0, 1)); X, Y = np.meshgrid(x, x); k = ss(X, .16)*ss(1-X, .16)*ss(Y, max(FADE, .14)); hard = ss(X, .03)*ss(1-X, .03)*ss(Y, .03)
    if KIND != 'tablet':
        for cx in (0, 1): k = k*ss(np.hypot(X-cx, Y), .29 if KIND == 'faktura' and cx else .44)
    return k, hard
os.makedirs(os.path.join(OUT, 'mobil'), exist_ok=True); K = None
for f in (range(len(data['frames'])) if PICK == 'vse' else map(int, PICK.split(','))):
    nm = f'{KIND}-{f:03d}.webp'; p = os.path.join(OUT, nm)
    if PICK == 'vse' and os.path.exists(p): continue
    t0 = time.time(); pose(f); tmp = p[:-5]+'.tmp.png'; sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = tmp
    if ENV != 'vyrez':   # maska předmětu bez stínu, aby se u krajů ztrácel jen stín
        fl.hide_render = False
    bpy.ops.render.render(write_still=True); a = px(tmp)
    if K is None: K = okraj(a.shape[0])
    soft, hard = K
    if ENV == 'vyrez':
        src = px(os.path.join(HERE, '..', 'snimky', nm))[..., :3]; m = a[..., 3]; lum = src.max(-1); al = np.maximum(m*hard, lum*soft*(1-m)+m*hard); rgb = src/np.maximum(np.where(m > .02, np.maximum(m, lum), lum), 1/255)[..., None]; a = np.dstack([np.clip(rgb, 0, 1), np.clip(al, 0, 1)])
    else:
        dark = 1-np.clip(a[..., :3].max(-1)/.05, 0, 1); st = np.where(a[..., 3] < .97, dark, 0); a[..., 3] *= st*soft+(1-st)*hard
    uloz(a, p, 86); n = a.shape[0]//2; h = a[:n*2, :n*2].reshape(n, 2, n, 2, 4); wa = h[..., 3:].sum((1, 3)); uloz(np.dstack([(h[..., :3]*h[..., 3:]).sum((1, 3))/np.maximum(wa, 1e-4), wa/4]), os.path.join(OUT, 'mobil', nm), 80)
    os.remove(tmp); print('HOTOVO', ENV, KIND, f, round(time.time()-t0, 1), 's', flush=True)
