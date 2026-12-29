# Zmenší hotové záběry: Blender -b -P blender/zmensi.py -- vstup vystup scena,scena kvalita kvalita_mobil
import bpy, sys, os, numpy as np
SRC, DST, KINDS, Q, QM = sys.argv[sys.argv.index('--')+1:]
for sub, q in (('', int(Q)), ('mobil', int(QM))):
    os.makedirs(os.path.join(DST, sub), exist_ok=True)
    for n in sorted(os.listdir(os.path.join(SRC, sub))):
        if not n.endswith('.webp') or n.split('-')[0] not in KINDS.split(','): continue
        i = bpy.data.images.load(os.path.join(SRC, sub, n)); i.colorspace_settings.name = 'Non-Color'; i.alpha_mode = 'CHANNEL_PACKED'; w, h = i.size
        a = np.empty(len(i.pixels), np.float32); i.pixels.foreach_get(a); bpy.data.images.remove(i); a = a.reshape(-1, 4); a[a[:, 3] < .012] = 0
        o = bpy.data.images.new('u', w, h, alpha=True); o.colorspace_settings.name = 'Non-Color'; o.alpha_mode = 'CHANNEL_PACKED'; o.pixels.foreach_set(a.ravel()); o.filepath_raw = os.path.join(DST, sub, n); o.file_format = 'WEBP'; o.save(quality=q); bpy.data.images.remove(o)
print('HOTOVO', KINDS)
