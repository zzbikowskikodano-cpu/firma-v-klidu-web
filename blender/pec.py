# Zapeče realistické povrchy modelů: Blender -b -P blender/pec.py -- site.json pecene.js
import bpy, sys, json, base64, os, tempfile, numpy as np
SRC, OUT = sys.argv[sys.argv.index('--')+1:][:2]; TMP = tempfile.mkdtemp()
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'
pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
for d in pr.devices: d.use = True
sc.cycles.device = 'GPU'; sc.cycles.samples = 48; sc.view_settings.view_transform = 'Standard'
lin = lambda h: tuple(((c/12.92) if c <= .04045 else ((c+.055)/1.055)**2.4) for c in (int(h[i:i+2],16)/255 for i in (1,3,5)))+(1,)

class NT:
    def __init__(s, m): m.use_nodes = True; s.t = m.node_tree; s.t.nodes.clear(); s.co = s.n('ShaderNodeTexCoord').outputs['Object']
    def n(s, k, **p):
        x = s.t.nodes.new(k)
        for a, b in p.items(): setattr(x, a, b)
        return x
    def l(s, a, b): s.t.links.new(a, b) if hasattr(a, 'links') else setattr(b, 'default_value', a)
    def m(s, op, a, b=0., c=0.):
        x = s.n('ShaderNodeMath', operation=op); s.l(a, x.inputs[0]); s.l(b, x.inputs[1]); s.l(c, x.inputs[2]); return x.outputs[0]
    def noise(s, scale, detail=6, rough=.55, stretch=(1,1,1), dist=0):
        v = s.n('ShaderNodeVectorMath', operation='MULTIPLY'); s.l(s.co, v.inputs[0]); v.inputs[1].default_value = stretch
        x = s.n('ShaderNodeTexNoise'); s.l(v.outputs[0], x.inputs['Vector']); x.inputs['Scale'].default_value = scale; x.inputs['Detail'].default_value = detail; x.inputs['Roughness'].default_value = rough; x.inputs['Distortion'].default_value = dist; return x.outputs[0]
    def ramp(s, v, a, b, lo=0., hi=1.):
        x = s.n('ShaderNodeMapRange', clamp=True, interpolation_type='SMOOTHSTEP'); s.l(v, x.inputs[0])
        for i, q in enumerate((a, b, lo, hi)): x.inputs[i+1].default_value = q
        return x.outputs[0]
    def mix(s, f, a, b):
        x = s.n('ShaderNodeMix', data_type='RGBA'); s.l(f, x.inputs[0]); s.l(a, x.inputs[6]); s.l(b, x.inputs[7]); return x.outputs[2]
    def edge(s, r, k):
        b = s.n('ShaderNodeBevel', samples=8); b.inputs['Radius'].default_value = r; g = s.n('ShaderNodeNewGeometry'); d = s.n('ShaderNodeVectorMath', operation='DOT_PRODUCT'); s.l(b.outputs[0], d.inputs[0]); s.l(g.outputs['Normal'], d.inputs[1])
        return s.m('MULTIPLY', s.m('SUBTRACT', 1., d.outputs['Value']), k)
    def ao(s, dist): x = s.n('ShaderNodeAmbientOcclusion', samples=16); x.inputs['Distance'].default_value = dist; return x.outputs['AO']
    def scratches(s, k=1.):
        a = s.ramp(s.noise(5, 3, .6, (26,1.2,9), .4), .66, .70); b = s.ramp(s.noise(6, 3, .6, (1.4,28,7), .5), .67, .71)
        return s.m('MULTIPLY', s.m('MAXIMUM', a, b), k)

def build(kind):
    m = bpy.data.materials.new(kind); t = NT(m); big, mid, fine = t.noise(1.7, 8, .6), t.noise(9, 8, .62), t.noise(70, 4, .6)
    cav = t.ramp(t.ao(.16), .35, .85, 1, 0); occ = t.ao(.9)
    if kind in ('mosaz', 'med', 'chrom', 'titan'):
        hi, base, tarn, dirt, r0, r1, wear = {'mosaz': ('#ffdc8c','#d9a548','#9a6c2c','#2e2010',.17,.46,.75), 'med': ('#ffb890','#c96f45','#7d3a22','#24100a',.18,.5,.8), 'chrom': ('#f4f5f7','#c6c9ce','#8d9096','#1f1d1c',.09,.34,.5), 'titan': ('#e2dad1','#b0a69b','#978d83','#3a332e',.26,.36,.12)}[kind]
        e = t.m('MINIMUM', t.m('MULTIPLY', t.edge(.035, 5.), t.ramp(mid, .3, .6, .3, 1)), 1.)
        ta = t.m('MULTIPLY', t.ramp(big, .42, .68), wear); sm = t.m('MULTIPLY', t.ramp(mid, .5, .72), wear*.6)
        scr = t.scratches(.1 if kind == 'titan' else .8); c = t.mix(ta, lin(base), lin(tarn)); c = t.mix(e, c, lin(hi)); c = t.mix(t.m('MULTIPLY', scr, .4), c, lin(hi))
        gr = t.m('MULTIPLY', cav, t.ramp(mid, .25, .6, .45, .95 if kind != 'titan' else .3)); col = t.mix(gr, c, lin(dirt))
        ro = t.m('ADD', r0, t.m('MULTIPLY', t.m('ADD', ta, sm), r1-r0)); ro = t.m('ADD', ro, t.m('MULTIPLY', scr, .16)); ro = t.m('ADD', ro, t.m('MULTIPLY', gr, .4)); ro = t.m('MINIMUM', t.m('SUBTRACT', ro, t.m('MULTIPLY', e, .06)), 1.)
        me = t.m('SUBTRACT', 1., t.m('MULTIPLY', gr, .75))
        h = t.m('ADD', t.m('MULTIPLY', fine, .10 if kind in ('mosaz','med') else .03), t.m('MULTIPLY', scr, -.10)); h = t.m('ADD', h, t.m('MULTIPLY', mid, .25 if kind in ('mosaz','med') else .06)); st = .35
    elif kind == 'lak':
        e = t.edge(.05, 6.); chip = t.ramp(t.m('ADD', t.m('MULTIPLY', e, .32), t.m('MULTIPLY', t.noise(13, 9, .7), .9)), .66, .69)
        c = t.mix(t.ramp(big, .35, .7), lin('#c4200f'), lin('#8f1208')); c = t.mix(t.m('MULTIPLY', cav, .8), c, lin('#2a0805')); col = t.mix(chip, c, lin('#a9a39c'))
        ro = t.m('ADD', t.m('ADD', .3, t.m('MULTIPLY', t.ramp(mid, .4, .7), .2)), t.m('MULTIPLY', chip, .15)); me = t.m('MULTIPLY', chip, .9)
        h = t.m('ADD', t.m('MULTIPLY', t.noise(26, 2, .5), .16), t.m('MULTIPLY', chip, -.5)); st = .4
    elif kind == 'zada':
        col = t.mix(t.ramp(big, .3, .7), lin('#2b2320'), lin('#231c19')); ro = t.ramp(mid, .3, .7, .4, .58); me = t.m('ADD', 0., 0.); h = t.m('MULTIPLY', fine, .05); st = .2
    else: # karton
        e = t.m('MINIMUM', t.m('MULTIPLY', t.edge(.045, 5.), t.ramp(mid, .35, .6, .2, 1)), 1.); fib = t.ramp(t.noise(30, 5, .7, (1,.22,1)), .56, .74); spec = t.ramp(t.noise(95, 2, .5), .66, .72)
        c = t.mix(t.ramp(big, .32, .7), lin('#b9874f'), lin('#a0703d')); c = t.mix(t.m('MULTIPLY', fib, .4), c, lin('#cb9f6a')); c = t.mix(t.m('MULTIPLY', spec, .5), c, lin('#6b4522')); c = t.mix(t.m('MULTIPLY', e, .75), c, lin('#dcbb8c'))
        c = t.mix(t.m('MULTIPLY', cav, .55), c, lin('#4a2d14')); scr = t.scratches(.35); col = t.mix(scr, c, lin('#d3aa78')); ro = t.ramp(mid, .2, .8, .8, .95); me = t.m('ADD', 0., 0.)
        w = t.n('ShaderNodeTexWave', wave_type='BANDS', bands_direction='X'); t.l(t.co, w.inputs[0]); w.inputs['Scale'].default_value = 5.5; w.inputs['Distortion'].default_value = .25
        h = t.m('ADD', t.m('MULTIPLY', w.outputs[1], .10), t.m('MULTIPLY', t.noise(3.2, 7, .6), 1.1)); h = t.m('ADD', h, t.m('MULTIPLY', fine, .16)); h = t.m('SUBTRACT', h, t.m('MULTIPLY', scr, .2)); st = .55
    orm = t.n('ShaderNodeCombineColor'); t.l(occ, orm.inputs[0]); t.l(ro, orm.inputs[1]); t.l(me, orm.inputs[2])
    bump = t.n('ShaderNodeBump'); bump.inputs['Strength'].default_value = st; bump.inputs['Distance'].default_value = .03; t.l(h, bump.inputs['Height'])
    em = t.n('ShaderNodeEmission'); bs = t.n('ShaderNodeBsdfDiffuse'); t.l(bump.outputs[0], bs.inputs['Normal']); out = t.n('ShaderNodeOutputMaterial'); im = t.n('ShaderNodeTexImage'); t.t.nodes.active = im
    m['_'] = 1; return m, dict(t=t, em=em, bs=bs, out=out, im=im, col=col, orm=orm.outputs[0])

def image(name, size, data): i = bpy.data.images.new(name, size, size, float_buffer=False); i.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; return i
def save(i, q):
    p = os.path.join(TMP, i.name+'.webp'); s = sc.render.image_settings; s.file_format = 'WEBP'; s.quality = q; s.color_mode = 'RGB'
    i.filepath_raw = p; i.file_format = 'WEBP'; i.save(filepath=p, quality=q); d = open(p, 'rb').read(); print('OBR', i.name, len(d)//1024, 'kB'); return 'data:image/webp;base64,'+base64.b64encode(d).decode()

def bake(obj, name, size, mats):
    bpy.ops.object.select_all(action='DESELECT'); obj.select_set(True); bpy.context.view_layer.objects.active = obj; res = {}
    for ch in ('barva', 'orm', 'normal'):
        i = image(name+'_'+ch, size, ch != 'barva')
        for x in mats:
            x['im'].image = i; t = x['t']; t.l((x['bs'] if ch == 'normal' else x['em']).outputs[0], x['out'].inputs[0])
            if ch != 'normal': t.l(x['col'] if ch == 'barva' else x['orm'], x['em'].inputs[0])
        bpy.ops.object.bake(type='NORMAL' if ch == 'normal' else 'EMIT', margin=8, use_clear=True); res[ch] = save(i, 88 if ch == 'normal' else 82)
    return res

data = json.load(open(SRC)); tex, uvs = {}, {}
for atlas in ('dily', 'krabice', 'telefon'):
    items = [d for d in data if d['atlas'] == atlas]; V, F, Nn, MI, own, skip = [], [], [], [], [], {}; kinds = sorted({d['mat'] for d in items}); off = 0; shift = {}
    for d in items:
        p = np.array(d['p'], dtype=np.float64).reshape(-1, 3); n = np.array(d['n']).reshape(-1, 3); g = d['key'].split('_')[0] if '_' in d['key'] else d['key'].rstrip('0123456789'); shift.setdefault(g, len(shift)*9.); p[:, 0] += shift[g]
        u, inv = np.unique(np.round(p, 4), axis=0, return_inverse=True); f = inv.reshape(-1, 3); ok = (f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])
        seen = set()
        for k in np.where(ok)[0]:
            s = tuple(sorted(f[k])); ok[k] = s not in seen; seen.add(s)
        V.append(u); F.append(f[ok]+off); Nn.append(np.repeat(ok, 3).reshape(-1)); MI += [kinds.index(d['mat'])]*int(ok.sum()); skip[d['key']] = (len(n), n[np.repeat(ok, 3)]); off += len(u)
    me = bpy.data.meshes.new(atlas); me.from_pydata(np.concatenate(V).tolist(), [], np.concatenate(F).tolist()); me.polygons.foreach_set('material_index', MI); me.polygons.foreach_set('use_smooth', [True]*len(MI))
    ob = bpy.data.objects.new(atlas, me); sc.collection.objects.link(ob); info = []
    for k in kinds: m, x = build(k); me.materials.append(m); info.append(x)
    me.normals_split_custom_set(np.concatenate([skip[d['key']][1] for d in items]).tolist())
    bpy.context.view_layer.objects.active = ob; ob.select_set(True); me.uv_layers.new(name='uv')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.002, area_weight=0.); bpy.ops.object.mode_set(mode='OBJECT')
    uv = np.empty(len(me.loops)*2, dtype=np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); c = 0
    for d, mask in zip(items, Nn):
        a = np.zeros((len(mask), 2)); k = int(mask.sum()); a[mask] = uv[c:c+k]; c += k; uvs[d['key']] = base64.b64encode(np.round(np.clip(a, 0, 1)*65535).astype('<u2').tobytes()).decode()
    tex[atlas] = bake(ob, atlas, 2048, info); print('HOTOVO', atlas, len(MI)); ob.hide_render = True; bpy.data.objects.remove(ob)

# pomačkaný papír: ostré sklady + jemné vlákno
bpy.ops.mesh.primitive_plane_add(size=2); ob = bpy.context.object; m = bpy.data.materials.new('papir'); t = NT(m)
def fold(scale, seed):
    v = t.n('ShaderNodeTexVoronoi', feature='F1'); a = t.n('ShaderNodeVectorMath', operation='ADD'); t.l(t.co, a.inputs[0]); a.inputs[1].default_value = (seed, seed*2, 0); t.l(a.outputs[0], v.inputs['Vector']); v.inputs['Scale'].default_value = scale; return v.outputs['Distance']
h = t.m('ADD', t.m('MULTIPLY', fold(1.6, 3.), .9), t.m('MULTIPLY', fold(4.1, 7.), .32)); h = t.m('ADD', h, t.m('MULTIPLY', t.noise(120, 5, .7), .05))
b = t.n('ShaderNodeBump'); b.inputs['Distance'].default_value = .12; b.inputs['Strength'].default_value = .5; t.l(h, b.inputs['Height']); d = t.n('ShaderNodeBsdfDiffuse'); t.l(b.outputs[0], d.inputs['Normal']); o = t.n('ShaderNodeOutputMaterial'); t.l(d.outputs[0], o.inputs[0])
im = t.n('ShaderNodeTexImage'); im.image = image('papir', 1024, True); t.t.nodes.active = im; ob.data.materials.append(m); ob.select_set(True); bpy.ops.object.bake(type='NORMAL'); tex['papir'] = save(im.image, 88)
open(OUT, 'w').write('window.PECENE='+json.dumps({'uv': uvs, 'tex': tex}, separators=(',', ':'))+';'); print('SOUBOR', os.path.getsize(OUT)//1024, 'kB')
