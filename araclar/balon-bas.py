# Balon karelerini basar: loafbrr'ın "Balloons" paketindeki "Balloon_Balloon" modeli (OpenGameArt, CC0;
# paketin README.txt'si: "LICENSE: Creative Commons 0/ CC0") -> assets/canli/balon.png + balon.json.
# Masaya eğik bakış (30 derece), saydam arka plan. 3 kare: 0 duruş, 1..2 vurulunca basılma (model Blender'da
# bir yandan basılır, öbür yanlara genişler). Biçim modelin kendisi: modelin üst üste binen köşeleri
# birleştirilip Blender'ın yumuşatma (subdivision) değiştiricisiyle pürüzsüzleştirildi; renk olarak kırmızı,
# parlak bir lastik malzeme verildi (paketin dokuları altın, gümüş ve beyaz).
# Çalıştırma: KAYNAK=/klasor python balon-bas.py   (bpy ve pillow paketleri gerekir)
# KAYNAK klasöründe Balloon.glb olmalı (paketin balloons_blend_fbx_glb/glb klasörü). Bu dosya oyunla gitmez.
import bpy, bmesh, math, os, json
import mathutils
from PIL import Image

KAYNAK = os.environ.get('KAYNAK', '.')
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GECICI = os.path.join(KAYNAK, 'kare-balon')
os.makedirs(GECICI, exist_ok=True)
COZ = 220
EGIM = 30
BASMA = [1.0, 0.9, 0.82]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(KAYNAK, 'Balloon.glb'))
s = bpy.context.scene
for o in list(s.objects):
    if o.name != 'Balloon_Balloon':
        bpy.data.objects.remove(o)
b = s.objects['Balloon_Balloon']
bm = bmesh.new()
bm.from_mesh(b.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
bm.to_mesh(b.data)
bm.free()
for p in b.data.polygons:
    p.use_smooth = True
md = b.modifiers.new('ince', 'SUBSURF')
md.levels = md.render_levels = 2
m = bpy.data.materials.new('lastik')
m.use_nodes = True
bs = m.node_tree.nodes['Principled BSDF']
bs.inputs['Base Color'].default_value = (0.62, 0.03, 0.05, 1)
bs.inputs['Roughness'].default_value = 0.3
bs.inputs['Coat Weight'].default_value = 0.4
b.data.materials.clear()
b.data.materials.append(m)
s.render.engine = 'CYCLES'
s.cycles.device = 'CPU'
s.cycles.samples = 64
s.render.film_transparent = True
s.render.resolution_x = s.render.resolution_y = COZ
s.render.resolution_percentage = 100
s.view_settings.view_transform = 'Standard'
ld = bpy.data.lights.new('gunes', 'SUN')
ld.energy = 2.6
lo = bpy.data.objects.new('gunes', ld)
s.collection.objects.link(lo)
lo.rotation_euler = (math.radians(30), math.radians(-15), 0)
w = bpy.data.worlds.new('d')
s.world = w
w.use_nodes = True
w.node_tree.nodes['Background'].inputs[1].default_value = 0.55
bpy.context.view_layer.update()
vs = [b.matrix_world @ v.co for v in b.data.vertices]
mn = mathutils.Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs)))
mx = mathutils.Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs)))
r = max(mx - mn)
ctr = (mn + mx) / 2
cd = bpy.data.cameras.new('k')
cd.type = 'ORTHO'
cd.ortho_scale = r * 1.35
co = bpy.data.objects.new('k', cd)
s.collection.objects.link(co)
s.camera = co
e = math.radians(EGIM)
co.location = ctr + mathutils.Vector((0, -math.cos(e), math.sin(e))) * r * 10
co.rotation_euler = (math.pi / 2 - e, 0, 0)
cd.clip_end = r * 100
# basılma: balon ortası dünyanın ortasına alınır (ölçek ortasından olsun), kamera da ona bakar
b.location -= ctr
co.location = mathutils.Vector((0, -math.cos(e), math.sin(e))) * r * 10
bpy.context.view_layer.update()
adlar = []
for i, k in enumerate(BASMA):
    yan = 1 / math.sqrt(k)
    b.scale = (yan, yan, k)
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
sayfa.save(os.path.join(KOK, 'assets/canli/balon.png'), optimize=True)
json.dump({'kareGen': W, 'kareYuk': H, 'dur': 0, 'bas': [1, 2]}, open(os.path.join(KOK, 'assets/canli/balon.json'), 'w'))
print('bitti', W, H)
