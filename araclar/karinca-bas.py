# Karınca karelerini basar: mujtaba-io'nun "Ant 3D Model + Rigging + Animated (Low-poly-ish)" modeli
# (OpenGameArt, CC0) -> assets/canli/karinca.png + karinca.json. Yukarıdan dik kamera, saydam arka plan,
# baş resmin altına (+y) bakar. 9 kare yürüme ("walk" animasyonunun 1..9. kareleri; 10. kare 1.'nin aynısı).
# Modelin kendi dokusu pakette yok (dosya başka bir bilgisayardaki yolu gösteriyor), karınca zaten siyah:
# koyu, hafif parlak tek renkli bir malzeme verilir. Biçim ve hareket modelin kendisi.
# Çalıştırma: KAYNAK=/klasor python karinca-bas.py   (bpy ve pillow paketleri gerekir)
# KAYNAK klasöründe ant.blend olmalı (zuujis-cc0/opengameart-3d-art-4,
# ant-3d-model-rigging-animated-low-poly-ish/). Bu dosya oyunla gitmez.
import bpy, math, os, json
import mathutils
from PIL import Image

KAYNAK = os.environ.get('KAYNAK', '.')
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GECICI = os.path.join(KAYNAK, 'kare')
os.makedirs(GECICI, exist_ok=True)
COZ = 192

bpy.ops.wm.open_mainfile(filepath=os.path.join(KAYNAK, 'ant.blend'))
s = bpy.context.scene
for o in list(bpy.data.objects):
    if o.type in ('LIGHT', 'CAMERA'):
        bpy.data.objects.remove(o)
s.render.engine = 'CYCLES'
s.cycles.device = 'CPU'
s.cycles.samples = 32
s.render.film_transparent = True
s.render.resolution_x = s.render.resolution_y = COZ
s.render.resolution_percentage = 100
s.view_settings.view_transform = 'Standard'
# ışık neredeyse tepeden: kare oyunda karıncanın yönüne göre döndüğü için yandan ışık dönerek garip durur
ld = bpy.data.lights.new('gunes', 'SUN')
ld.energy = 3.0
lo = bpy.data.objects.new('gunes', ld)
s.collection.objects.link(lo)
lo.rotation_euler = (math.radians(12), math.radians(-8), 0)
w = bpy.data.worlds.new('d')
s.world = w
w.use_nodes = True
w.node_tree.nodes['Background'].inputs[1].default_value = 0.9
ant = bpy.data.objects['Ant']
arm = bpy.data.objects['Armature']
mat = bpy.data.materials.new('kabuk')
mat.use_nodes = True
b = mat.node_tree.nodes['Principled BSDF']
b.inputs['Base Color'].default_value = (0.025, 0.018, 0.014, 1)
b.inputs['Roughness'].default_value = 0.32
if 'Coat Weight' in b.inputs:
    b.inputs['Coat Weight'].default_value = 0.4
ant.data.materials.clear()
ant.data.materials.append(mat)
for p in ant.data.polygons:
    p.use_smooth = True
cd = bpy.data.cameras.new('k')
cd.type = 'ORTHO'
cd.ortho_scale = 1.25
co = bpy.data.objects.new('k', cd)
s.collection.objects.link(co)
s.camera = co
if arm.animation_data is None:
    arm.animation_data_create()
arm.animation_data.action = bpy.data.actions['walk']
s.frame_set(1)
bb = [ant.matrix_world @ mathutils.Vector(v) for v in ant.bound_box]
cx = sum(v.x for v in bb) / 8
cy = sum(v.y for v in bb) / 8
co.location = (cx, cy, 10)
co.rotation_euler = (0, 0, math.pi)  # baş resmin altına
adlar = []
for f in range(1, 10):
    s.frame_set(f)
    ad = 'yuru-%02d' % f
    s.render.filepath = os.path.join(GECICI, ad + '.png')
    bpy.ops.render.render(write_still=True)
    adlar.append(ad)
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
sayfa.save(os.path.join(KOK, 'assets/canli/karinca.png'), optimize=True)
# boy: gövde uzunluğu (bacak ve antenler hariç değil, karenin yüksekliği) piksel olarak; oyun bunu parça boyuna oranlar
json.dump({'kareGen': W, 'kareYuk': H, 'yuru': list(range(len(ims))), 'govdeY': (orta - y0) / H}, open(os.path.join(KOK, 'assets/canli/karinca.json'), 'w'))
print('bitti', W, H)
