# Studiový render: Blender -b -P blender/render.py -- telefon|obalka|krabice|faktura|tablet slozka_vstupu slozka_vystupu sirka vzorky vse|0,12,30
import bpy, sys, os, math, json
from mathutils import Vector, Matrix
A = sys.argv[sys.argv.index('--')+1:]; KIND, IN, OUT = A[:3]; WID = int(A[3]); SPP = int(A[4]); PICK = A[5]   # PICK: 'vse' nebo čísla snímků 0,12,30
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pec.py')).read().split('def image(')[0]; exec(src); KIND, IN, OUT = A[:3]   # materiálové pomůcky
sc.cycles.samples = SPP; sc.cycles.use_denoising = True; sc.cycles.adaptive_threshold = .03; sc.render.use_persistent_data = True; sc.cycles.max_bounces = 10; sc.cycles.sample_clamp_indirect = 6
sc.render.resolution_x = WID; sc.render.resolution_y = WID; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
bpy.ops.import_scene.gltf(filepath=os.path.join(IN, KIND+'.glb'))

def clean(name, col, rough, metal, coat=0, grain=.02, var=.06):
    m = bpy.data.materials.new('c_'+name); t = NT(m); p = t.n('ShaderNodeBsdfPrincipled'); o = t.n('ShaderNodeOutputMaterial'); t.l(p.outputs[0], o.inputs[0])
    p.inputs['Base Color'].default_value = lin(col); p.inputs['Metallic'].default_value = metal; p.inputs['Coat Weight'].default_value = coat; p.inputs['Coat Roughness'].default_value = .04
    t.l(t.ramp(t.noise(3, 6, .6), .3, .7, rough, rough+var), p.inputs['Roughness'])
    b = t.n('ShaderNodeBump'); b.inputs['Strength'].default_value = grain; b.inputs['Distance'].default_value = .01; t.l(t.noise(160, 3, .6), b.inputs['Height'])
    v = t.n('ShaderNodeBevel', samples=6); v.inputs['Radius'].default_value = .012; t.l(v.outputs[0], b.inputs['Normal']); t.l(b.outputs[0], p.inputs['Normal']); return m
def karton():
    m, x = build('karton'); t = x['t']; p = t.n('ShaderNodeBsdfPrincipled'); s = t.n('ShaderNodeSeparateColor'); t.l(x['orm'], s.inputs[0]); t.l(x['col'], p.inputs['Base Color']); t.l(s.outputs[1], p.inputs['Roughness'])
    t.l(x['bs'].inputs['Normal'].links[0].from_socket, p.inputs['Normal']); t.l(p.outputs[0], x['out'].inputs[0]); return m
NEW = {'titan': clean('titan', '#a59c92', .24, 1, grain=.05), 'zada': clean('zada', '#2a2320', .32, 0, .3), 'mosaz': clean('mosaz', '#e0ad52', .16, 1), 'med': clean('med', '#cf7650', .15, 1), 'chrom': clean('chrom', '#d5d7db', .1, 1, grain=.01), 'lak': clean('lak', '#b81607', .22, 0, 1), 'karton': karton()}
def emis(name, strength, col=None):
    m = bpy.data.materials.new(name); t = NT(m); e = t.n('ShaderNodeEmission'); e.inputs['Strength'].default_value = strength; o = t.n('ShaderNodeOutputMaterial'); t.l(e.outputs[0], o.inputs[0]); i = None
    if col: e.inputs['Color'].default_value = col
    else: i = t.n('ShaderNodeTexImage', extension='EXTEND'); t.l(i.outputs[0], e.inputs['Color'])
    return m, i
data = json.load(open(os.path.join(IN, KIND+'.json'))); TEX = []; OB = []
for n in data['names']:
    o = bpy.data.objects.get(n)
    if o is None: raise SystemExit('CHYBI '+n)
    OB.append(o); k = n.split('_')[1]
    if k in NEW: o.material_slots[0].material = NEW[k]
    elif k == 'paprsek': o.material_slots[0].material = emis('paprsek', 14, (1, .09, .02, 1))[0]
    elif k == 'tex' and KIND in ('telefon', 'tablet'): m, i = emis('displej', 1.55); o.material_slots[0].material = m; TEX.append(i)
    elif k == 'tex': TEX += [q for q in o.material_slots[0].material.node_tree.nodes if q.type == 'TEX_IMAGE']
for o in OB: o.parent = None
C = Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1))); CI = C.inverted(); IMG = {}
def pose(f):
    fr = data['frames'][f]
    for o, e in zip(OB, fr['m']):
        o.hide_render = not e
        if e: o.matrix_world = C @ Matrix([e[0::4], e[1::4], e[2::4], e[3::4]]) @ CI
    if fr['tex']:
        i = IMG.get(fr['tex'])
        if i is None:   # glTF má obrázky svisle otočené
            i = IMG[fr['tex']] = bpy.data.images.load(os.path.join(IN, f"{KIND}_{fr['tex']}.png")); a = np.empty(len(i.pixels), dtype=np.float32); i.pixels.foreach_get(a)
            i.pixels.foreach_set(a.reshape(i.size[1], i.size[0], 4)[::-1].ravel()); i.update(); i.pack()
        for q in TEX: q.image = i
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)
def area(loc, at, sx, sy, power, col=(1, 1, 1)):
    d = bpy.data.lights.new('a', 'AREA'); d.shape = 'RECTANGLE'; d.size = sx; d.size_y = sy; d.energy = power; d.color = col; o = bpy.data.objects.new('a', d); sc.collection.objects.link(o)
    o.location = loc; o.rotation_euler = (Vector(at)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False; return o
def floor(z, rough):
    bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, z)); f = bpy.context.object; m = bpy.data.materials.new('podlaha'); m.use_nodes = True; p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = (.0015, .0015, .0018, 1); p.inputs['Roughness'].default_value = rough; f.data.materials.append(m)
def camera(loc, at, lens, fstop, focus):
    c = bpy.data.cameras.new('k'); o = bpy.data.objects.new('k', c); sc.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(at)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); c.lens = lens
    c.dof.use_dof = True; c.dof.aperture_fstop = fstop; c.dof.focus_distance = (Vector(focus)-Vector(loc)).length; sc.camera = o
WARM, COOL = (1, .93, .86), (.9, .95, 1)
def cam(z, dist, h=.6, f=2.2): camera((0, -dist, z+h), (0, 0, z), 70, f, (0, -.6, z))
if KIND == 'telefon':
    floor(-2.75, .2); cam(-.05, 11.4, .5)
    area((-7, 4, 1), (0, 0, 0), 2.2, 9, 420, COOL); area((7.5, 3, 1), (0, 0, 0), 2.6, 9, 330); area((0, 2, 9), (0, 0, 0), 8, 3, 420); area((-9, -7, 4), (0, 0, 0), 4, 8, 170, WARM); area((9, -6, 2), (0, 0, 0), 3, 8, 120)
elif KIND == 'obalka':
    floor(-1.75, .3); cam(.95, 13.2, .5)
    area((-6, -6, 7), (0, 0, .5), 5, 5, 620, WARM); area((7, 4, 3), (0, 0, .5), 2, 8, 700, COOL); area((-7, 4, 4), (0, 0, .5), 2, 8, 420); area((0, 2, 9), (0, 0, 0), 7, 2.5, 420); area((8, -8, 2), (0, 0, .5), 4, 6, 240); area((0, -13, 4), (0, 0, 1), 7, 5, 260, WARM)
elif KIND == 'krabice':
    floor(-.94, .3); cam(1.45, 14.6, 2.0)
    area((-6, -3, 9), (0, 0, 1), 6, 6, 1250, WARM); area((7, 3.5, 4), (0, 0, 1.5), 2.4, 9, 1100, COOL); area((-7, 4, 3), (0, 0, 1.5), 1.8, 8, 750, (1, .86, .7)); area((3, -12, 3), (0, 0, 2), 9, 4, 380); area((-10, -8, 1), (0, 0, 2), 3, 8, 260)
elif KIND == 'faktura':
    floor(-2.75, .3); cam(-.05, 16.2, .5)
    area((-6, -7, 7), (0, 0, 0), 5, 5, 820, WARM); area((7, 4, 2), (0, 0, 0), 2, 9, 800, COOL); area((-7, 4, 3), (0, 0, 0), 2, 9, 520); area((0, 2, 9), (0, 0, 0), 8, 2.5, 420); area((8, -9, 1), (0, 0, 0), 4, 6, 240); area((0, -15, 5), (0, 0, 0), 8, 5, 480, WARM)
else:
    floor(-2.4, .2); cam(-.05, 14.4, .7)
    area((-8, 4, 2), (0, 0, 0), 2.2, 9, 480, COOL); area((8, 4, 2), (0, 0, 0), 2.2, 9, 420, WARM); area((0, 3, 8), (0, 0, 0), 9, 2.5, 620); area((0, -4, 10), (0, 0, 0), 8, 2, 160)
sc.view_settings.exposure = {'obalka': .6, 'faktura': .6, 'telefon': .1}.get(KIND, .15)
sc.render.image_settings.file_format = 'WEBP'; sc.render.image_settings.quality = 84; sc.render.image_settings.color_mode = 'RGB'; os.makedirs(OUT, exist_ok=True)
import time
def male(p, f):   # menší verze pro mobil
    d = os.path.join(OUT, 'mobil'); os.makedirs(d, exist_ok=True); i = bpy.data.images.load(p); i.scale(640, 640); i.filepath_raw = os.path.join(d, os.path.basename(p)); i.file_format = 'WEBP'; i.save(quality=78); bpy.data.images.remove(i)
for f in (range(len(data['frames'])) if PICK == 'vse' else map(int, PICK.split(','))):
    p = os.path.join(OUT, f'{KIND}-{f:03d}.webp')
    if PICK == 'vse' and os.path.exists(p): continue
    t0 = time.time(); pose(f); sc.render.filepath = p[:-5]+'.tmp.webp'; bpy.ops.render.render(write_still=True); os.replace(sc.render.filepath, p); male(p, f); print('HOTOVO', KIND, f, round(time.time()-t0, 1), 's', flush=True)
