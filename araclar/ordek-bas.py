# Lastik ördek karelerini basar: Isa Lousberg'in "Tiny Treats - Bubbly Bathroom" setindeki "ducky" modeli
# (OpenGameArt, CC0; paketin License.txt: "License: (Creative Commons Zero, CC0)") -> assets/canli/ordek.png +
# ordek.json. Masaya eğik bakış (38 derece), ördek hafif yana dönük, saydam arka plan. 4 kare: 0 duruş,
# 1..3 sıkılma (model yukarıdan aşağı basılır, yanlara genişler; hacim aşağı yukarı korunur). Biçim ve doku
# modelin kendisi; sıkılma modelin Blender'da ölçeklenmesi.
# Çalıştırma: KAYNAK=/klasor python ordek-bas.py   (bpy ve pillow paketleri gerekir)
# KAYNAK klasöründe ducky.gltf, ducky.bin, tiny_treats_texture_1.png olmalı (paketin Assets/gltf klasörü).
# Bu dosya oyunla gitmez.
import bpy, math, os, json
import mathutils
from PIL import Image

KAYNAK = os.environ.get('KAYNAK', '.')
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GECICI = os.path.join(KAYNAK, 'kare-ordek')
os.makedirs(GECICI, exist_ok=True)
COZ = 200
EGIM = 38
DONUS = 35
SIKMA = [1.0, 0.9, 0.8, 0.72]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(KAYNAK, 'ducky.gltf'))
s = bpy.context.scene
for o in list(s.objects):
    if o.type in ('LIGHT', 'CAMERA'):
        bpy.data.objects.remove(o)
s.render.engine = 'CYCLES'
s.cycles.device = 'CPU'
s.cycles.samples = 48
s.render.film_transparent = True
s.render.resolution_x = s.render.resolution_y = COZ
s.render.resolution_percentage = 100
s.view_settings.view_transform = 'Standard'
ld = bpy.data.lights.new('gunes', 'SUN')
ld.energy = 3.0
lo = bpy.data.objects.new('gunes', ld)
s.collection.objects.link(lo)
lo.rotation_euler = (math.radians(30), math.radians(-15), 0)
w = bpy.data.worlds.new('d')
s.world = w
w.use_nodes = True
w.node_tree.nodes['Background'].inputs[1].default_value = 0.9
ordek = next(o for o in s.objects if o.type == 'MESH')
for p in ordek.data.polygons:
    p.use_smooth = True
ordek.rotation_mode = 'XYZ'
ordek.rotation_euler.z += math.radians(DONUS)
bpy.context.view_layer.update()
vs = [ordek.matrix_world @ v.co for v in ordek.data.vertices]
mn = mathutils.Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs)))
mx = mathutils.Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs)))
r = max(mx.x - mn.x, mx.y - mn.y, mx.z - mn.z)
ctr = (mn + mx) / 2
cd = bpy.data.cameras.new('k')
cd.type = 'ORTHO'
cd.ortho_scale = r * 1.6
co = bpy.data.objects.new('k', cd)
s.collection.objects.link(co)
s.camera = co
e = math.radians(EGIM)
# kamera önden (-y) ve yukarıdan bakar
co.location = ctr + mathutils.Vector((0, -math.cos(e), math.sin(e))) * r * 10
co.rotation_euler = (math.pi / 2 - e, 0, 0)
cd.clip_end = r * 100
# sıkılma: tabanı yerinde kalır
ordek.location.z -= 0
taban = mn.z
adlar = []
for i, k in enumerate(SIKMA):
    yan = 1 / math.sqrt(k)
    ordek.scale = (yan, yan, k)
    ordek.location.z = taban * (1 - k)
    ad = 'kare-%02d' % i
    s.render.filepath = os.path.join(GECICI, ad + '.png')
    bpy.ops.render.render(write_still=True)
    adlar.append(ad)
ims = [Image.open(os.path.join(GECICI, a + '.png')).convert('RGBA') for a in adlar]
kutu = None
for im in ims:
    bx = im.getbbox()
    kutu = bx if kutu is None else (min(kutu[0], bx[0]), min(kutu[1], bx[1]), max(kutu[2], bx[2]), max(kutu[3], bx[3]))
x0, y0, x1, y1 = kutu[0] - 1, kutu[1] - 1, kutu[2] + 1, kutu[3] + 1
W, H = x1 - x0, y1 - y0
sayfa = Image.new('RGBA', (W * len(ims), H))
for i, im in enumerate(ims):
    sayfa.paste(im.crop((x0, y0, x1, y1)), (i * W, 0))
sayfa.save(os.path.join(KOK, 'assets/canli/ordek.png'), optimize=True)
# tabanY: ördeğin masaya değdiği yer (karenin altına göre), oyun gölgeyi oraya koyar
json.dump({'kareGen': W, 'kareYuk': H, 'dur': 0, 'sik': [1, 2, 3]}, open(os.path.join(KOK, 'assets/canli/ordek.json'), 'w'))
print('bitti', W, H)
