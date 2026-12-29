# Rozostřená dílna jako pozadí: Blender -b -P blender/dilna.py -- vystup.webp sirka vzorky
import bpy, sys, math, random
from mathutils import Vector
OUT, WID, SPP = sys.argv[sys.argv.index('--')+1:]; random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = int(SPP); sc.cycles.use_denoising = True
try:
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices(); [setattr(d, 'use', True) for d in pr.devices]; sc.cycles.device = 'GPU'
except Exception as e: print(e)
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.render.resolution_x = int(WID); sc.render.resolution_y = int(int(WID)*.625)
def mat(name, col, rough=.5, metal=0, emit=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); c = (*col, 1); p.inputs['Base Color'].default_value = c; p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
    if emit: p.inputs['Emission Color'].default_value = c; p.inputs['Emission Strength'].default_value = emit
    return m
def wood(name, a, b, scale):
    m = mat(name, a, .45); n = m.node_tree; p = next(x for x in n.nodes if x.type == 'BSDF_PRINCIPLED'); tc = n.nodes.new('ShaderNodeTexCoord'); mp = n.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = scale; no = n.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 3; no.inputs['Detail'].default_value = 8; r = n.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .32; r.color_ramp.elements[1].position = .7; r.color_ramp.elements[0].color = (*a, 1); r.color_ramp.elements[1].color = (*b, 1)
    n.links.new(tc.outputs['Object'], mp.inputs[0]); n.links.new(mp.outputs[0], no.inputs[0]); n.links.new(no.outputs[0], r.inputs[0]); n.links.new(r.outputs[0], p.inputs['Base Color']); return m
def box(x, y, z, sx, sy, sz, m, ry=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z)); o = bpy.context.object; o.scale = (sx, sy, sz); o.rotation_euler[1] = ry; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); o.data.materials.append(m); return o
def cyl(x, y, z, r, h, m, ry=0, rx=0):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, location=(x, y, z), rotation=(rx, ry, 0), vertices=40); o = bpy.context.object; o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o
steel, brass, copper, dark, red = mat('ocel', (.55, .56, .58), .28, 1), mat('mosaz', (.8, .52, .2), .25, 1), mat('med', (.8, .36, .2), .25, 1), mat('tma', (.03, .03, .035), .5), mat('cervena', (.55, .05, .02), .35)
W1, W2, HAND = wood('stul', (.16, .07, .028), (.42, .22, .1), (.35, 5, 5)), wood('police', (.2, .1, .045), (.4, .23, .12), (.4, 5, 5)), wood('rukojet', (.35, .16, .06), (.6, .35, .16), (4, 4, .6))
wall, green = mat('zed', (.17, .13, .1), .9), mat('zelena', (.05, .13, .1), .5)
for i in range(11): box(0, -7.4+i*1.0, 1.35, 26, .97, .3, W1)          # pracovní stůl
box(0, 8, 4, 40, .3, 20, wall); box(2.6, 7.75, 4.6, 9.5, .15, 5, W2)   # zeď a deska na nářadí
for i in range(9):                                                      # klíče od velkého k malému
    h = 2.5-i*.19; x = -1.5+i*.48; cyl(x, 7.55, 5.6-h/2, .07, h, steel); 
    for z in (5.6, 5.6-h): bpy.ops.mesh.primitive_torus_add(location=(x, 7.55, z), rotation=(math.pi/2, 0, 0), major_radius=.15, minor_radius=.055); bpy.context.object.data.materials.append(steel)
for x, a in ((3.6, .06), (4.6, -.05)): cyl(x, 7.5, 4.6, .1, 2.2, HAND); box(x, 7.5, 5.75, 1.0, .3, .34, steel, a)
for i in range(5): cyl(5.4+i*.32, 7.5, 5.5, .1, .8, (red, dark, red, brass, dark)[i]); cyl(5.4+i*.32, 7.5, 4.7, .035, .9, steel)
bpy.ops.mesh.primitive_torus_add(location=(.4, 7.4, 3), rotation=(math.pi/2, 0, 0), major_radius=.62, minor_radius=.09); bpy.context.object.data.materials.append(copper)
for z in (2.2, 4.7, 7.2):                                               # police vlevo
    box(-7.6, 7, z, 6.4, 1.6, .14, W2); x = -10.4
    while x < -4.9:
        s = random.uniform(.35, .75); m = random.choice([green, red, brass, dark, steel, W2, copper]); h = random.uniform(.6, 1.5)
        (cyl(x+s/2, 6.9, z+.07+h/2, s/2, h, m) if random.random() < .55 else box(x+s/2, 6.9, z+.07+h/2, s*.95, .9, h, m)); x += s+.12
for x in (8.8, 9.3, 9.8, 10.4): cyl(x, 7, 3.6, .16, 7.4, copper if x < 10 else steel)   # trubky
box(7.2, 4.4, 2.05, 2.2, 1.3, 1.1, red); box(7.2, 4.4, 2.7, .9, .16, .16, dark); cyl(-6.2, 4.2, 2.1, .45, 1.2, steel); [cyl(-6.2+random.uniform(-.25, .25), 4.2, 3.0, .05, 1.6, HAND, random.uniform(-.16, .16)) for _ in range(5)]
cyl(4.9, 4.1, 1.72, .3, .44, brass); cyl(-3.9, 5, 1.8, .22, .6, copper)
def area(loc, at, sx, sy, pw, col):
    d = bpy.data.lights.new('a', 'AREA'); d.shape = 'RECTANGLE'; d.size = sx; d.size_y = sy; d.energy = pw; d.color = col; o = bpy.data.objects.new('a', d); sc.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(at)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False
area((-12, 0, 8), (0, 5, 1), 5, 6, 900, (.62, .8, 1)); area((4, 5.6, 9), (3.4, 7.6, 4), 5, 1, 520, (1, .62, .3)); area((6, -4, 9), (2, 3, 0), 4, 4, 420, (1, .7, .42)); area((-7.6, 5.4, 9.4), (-7.6, 7, 4), 5, 1, 170, (1, .62, .3))
bulb = mat('zarovka', (1, .55, .22), .5, 0, 26)
for x, z in ((-2.6, 7.3), (7.6, 7.6)): bpy.ops.mesh.primitive_uv_sphere_add(radius=.24, location=(x, 5.5, z)); bpy.context.object.data.materials.append(bulb); cyl(x, 5.5, z+2, .025, 3.6, dark)
wo = bpy.data.worlds.new('w'); sc.world = wo; wo.use_nodes = True; wo.node_tree.nodes['Background'].inputs[0].default_value = (.05, .035, .025, 1)
c = bpy.data.cameras.new('k'); o = bpy.data.objects.new('k', c); sc.collection.objects.link(o); o.location = (0, -11, 3.5); o.rotation_euler = (Vector((0, 7, 3.3))-o.location).to_track_quat('-Z', 'Y').to_euler(); c.lens = 38; c.dof.use_dof = True; c.dof.focus_distance = 9; c.dof.aperture_fstop = .11; sc.camera = o
sc.render.image_settings.file_format = 'WEBP'; sc.render.image_settings.quality = 86; sc.render.filepath = OUT; bpy.ops.render.render(write_still=True); print('HOTOVO dilna')
