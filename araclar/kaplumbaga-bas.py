# Kaplumbağa karelerini basar: Henry Luo'nun PolyAnimal kütüphanesindeki "Greek tortoise" (Testudo graeca,
# Türkiye'de de yaşayan tosbağa) modeli (github.com/henry-luo/polyanimal, models/reptile/greek-tortoise.lod1.glb,
# MIT) -> assets/canli/kaplumbaga.png + kaplumbaga.json. Yukarıdan dik kamera, saydam arka plan, baş resmin
# altına (+y) bakar. Modelin kendi "walk" animasyonundan 12 kare ve "retract" (başını ve bacaklarını kabuğa
# çekme) animasyonunun en içeri çekildiği yere kadar olan ilk yarısından 7 kare. Biçim, doku, hareket modelin kendisi.
# Çalıştırma: KAYNAK=/klasor python kaplumbaga-bas.py   (bpy ve pillow paketleri gerekir)
# KAYNAK klasöründe greek-tortoise.lod1.glb olmalı.
# Bu dosya oyunla gitmez.
import bpy, math, os, json
import mathutils
from PIL import Image

KAYNAK = os.environ.get('KAYNAK', '.')
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GECICI = os.path.join(KAYNAK, 'kare-kaplumbaga')
os.makedirs(GECICI, exist_ok=True)
COZ = 192
KARE = 12
CEKIL = 7

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(KAYNAK, 'greek-tortoise.lod1.glb'))
s = bpy.context.scene
for o in list(s.objects):
    if o.type in ('LIGHT', 'CAMERA') or o.name.startswith('Icosphere'):
        bpy.data.objects.remove(o)
s.render.engine = 'CYCLES'
s.cycles.device = 'CPU'
s.cycles.samples = 48
s.render.film_transparent = True
s.render.resolution_x = s.render.resolution_y = COZ
s.render.resolution_percentage = 100
s.view_settings.view_transform = 'Standard'
# ışık neredeyse tepeden: kare oyunda kaplumbağanın yönüne göre döndüğü için yandan ışık dönerek garip durur
ld = bpy.data.lights.new('gunes', 'SUN')
ld.energy = 3.0
lo = bpy.data.objects.new('gunes', ld)
s.collection.objects.link(lo)
lo.rotation_euler = (math.radians(12), math.radians(-8), 0)
w = bpy.data.worlds.new('d')
s.world = w
w.use_nodes = True
w.node_tree.nodes['Background'].inputs[1].default_value = 0.9
govde = next(o for o in s.objects if o.type == 'MESH')
dg = bpy.context.evaluated_depsgraph_get()
oe = govde.evaluated_get(dg)
me = oe.to_mesh()
vs = [govde.matrix_world @ v.co for v in me.vertices]
oe.to_mesh_clear()
mn = mathutils.Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs)))
mx = mathutils.Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs)))
r = max(mx.x - mn.x, mx.y - mn.y)
cd = bpy.data.cameras.new('k')
cd.type = 'ORTHO'
cd.ortho_scale = r * 1.3
cd.clip_start = r * 0.01
cd.clip_end = r * 100
co = bpy.data.objects.new('k', cd)
s.collection.objects.link(co)
s.camera = co
# modelde baş +x yönünde; kamera 90 derece döner, baş resmin altına gelir
co.location = ((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mx.z + r * 10)
co.rotation_euler = (0, 0, math.pi / 2)
def bas(act, kareler, on):
    for o in s.objects:
        if o.type == 'ARMATURE':
            if o.animation_data is None:
                o.animation_data_create()
            o.animation_data.action = act
    adlar = []
    for i, f in enumerate(kareler):
        s.frame_set(int(f), subframe=f - int(f))
        ad = '%s-%02d' % (on, i)
        s.render.filepath = os.path.join(GECICI, ad + '.png')
        bpy.ops.render.render(write_still=True)
        adlar.append(ad)
    return adlar
yu = bpy.data.actions['walk']
f0, f1 = yu.frame_range
adlar = bas(yu, [f0 + (f1 - f0) * i / KARE for i in range(KARE)], 'yuru')
ce = bpy.data.actions['retract']
c0, c1 = ce.frame_range
# retract: ilk yarıda içeri çekilir, ikinci yarıda geri çıkar; en içeride olduğu yer klibin yaklaşık %55'i
adlar += bas(ce, [c0 + (c1 - c0) * 0.55 * i / (CEKIL - 1) for i in range(CEKIL)], 'cekil')
ims = [Image.open(os.path.join(GECICI, a + '.png')).convert('RGBA') for a in adlar]
kutu = None
for im in ims:
    bx = im.getbbox()
    kutu = bx if kutu is None else (min(kutu[0], bx[0]), min(kutu[1], bx[1]), max(kutu[2], bx[2]), max(kutu[3], bx[3]))
orta = COZ // 2
gen = max(orta - kutu[0], kutu[2] - orta) + 1
x0, x1, y0, y1 = orta - gen, orta + gen, kutu[1] - 1, kutu[3] + 1
W, H = x1 - x0, y1 - y0
sayfa = Image.new('RGBA', (W * len(ims), H))
for i, im in enumerate(ims):
    sayfa.paste(im.crop((x0, y0, x1, y1)), (i * W, 0))
sayfa.save(os.path.join(KOK, 'assets/canli/kaplumbaga.png'), optimize=True)
json.dump({'kareGen': W, 'kareYuk': H, 'yuru': list(range(KARE)), 'cekil': list(range(KARE, KARE + CEKIL)), 'govdeY': (orta - y0) / H}, open(os.path.join(KOK, 'assets/canli/kaplumbaga.json'), 'w'))
print('bitti', W, H)
