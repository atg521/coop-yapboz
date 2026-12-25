# Kelebek karelerini basar: Čestmír Dammer'in animasyonlu "Butterfly" modeli (OpenGameArt, CC0) ->
# assets/canli/kelebek.png + kelebek.json. Yukarıdan dik kamera, saydam arka plan, oyunun ışığı gibi sol
# üstten güneş. 10 kare kanat çırpma ("Flying"), 2 kare konmuş ("Sitting1", "Sitting2").
# Çalıştırma: KAYNAK=/klasor python kelebek-bas.py   (bpy paketi gerekir: pip install bpy)
# KAYNAK klasöründe butterfly.blend ve butterfly-skin.png olmalı (zuujis-cc0/opengameart-3d-art-23,
# butterfly-animated/Butterfly/). Bu dosyalar oyunla gitmez.
import bpy, math, os, json
import mathutils
from PIL import Image  # kareleri tek resimde birleştirmek için

KAYNAK = os.environ.get('KAYNAK', '.')
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GECICI = os.path.join(KAYNAK, 'kare')
os.makedirs(GECICI, exist_ok=True)

bpy.ops.wm.open_mainfile(filepath=os.path.join(KAYNAK, 'butterfly.blend'))
s = bpy.context.scene
for o in list(bpy.data.objects):
    if o.type == 'LIGHT':
        bpy.data.objects.remove(o)
s.render.engine = 'CYCLES'
s.cycles.device = 'CPU'
s.cycles.samples = 24
s.render.film_transparent = True
s.render.resolution_x = s.render.resolution_y = 192
s.render.resolution_percentage = 100
s.view_settings.view_transform = 'Standard'
ld = bpy.data.lights.new('gunes', 'SUN')
ld.energy = 3.2
lo = bpy.data.objects.new('gunes', ld)
s.collection.objects.link(lo)
lo.rotation_euler = (math.radians(25), math.radians(-20), 0)
w = bpy.data.worlds.new('d')
s.world = w
w.use_nodes = True
w.node_tree.nodes['Background'].inputs[1].default_value = 0.9
mesh = bpy.data.objects['Butterfly']
arm = bpy.data.objects['Armature']
# eski dosyanın malzemesi doku göstermiyor: kanat dokusu (saydamlığıyla) yeni malzemeye bağlanır
img = bpy.data.images.load(os.path.join(KAYNAK, 'butterfly-skin.png'))
mat = bpy.data.materials.new('kanat')
mat.use_nodes = True
nt = mat.node_tree
bs = nt.nodes['Principled BSDF']
tx = nt.nodes.new('ShaderNodeTexImage')
tx.image = img
nt.links.new(tx.outputs['Color'], bs.inputs['Base Color'])
nt.links.new(tx.outputs['Alpha'], bs.inputs['Alpha'])
bs.inputs['Roughness'].default_value = 0.8
mesh.data.materials.clear()
mesh.data.materials.append(mat)
cd = bpy.data.cameras.new('k')
cd.type = 'ORTHO'
cd.ortho_scale = 11
co = bpy.data.objects.new('k', cd)
s.collection.objects.link(co)
s.camera = co
bb = [mesh.matrix_world @ mathutils.Vector(v) for v in mesh.bound_box]
cx = sum(v.x for v in bb) / 8
cy = sum(v.y for v in bb) / 8
cz = max(v.z for v in bb)
co.location = (cx, cy, cz + 20)
co.rotation_euler = (0, 0, 0)
act = {a.name: a for a in bpy.data.actions}
adlar = []
def kare(ad, action, f):
    arm.animation_data.action = act[action]
    s.frame_set(f)
    s.render.filepath = os.path.join(GECICI, ad + '.png')
    bpy.ops.render.render(write_still=True)
    adlar.append(ad)
for f in range(10):
    kare('uc-%02d' % f, 'Flying', f)
kare('kon-1', 'Sitting1', 0)
kare('kon-2', 'Sitting2', 0)
ims = [Image.open(os.path.join(GECICI, a + '.png')).convert('RGBA') for a in adlar]
kutu = None
for im in ims:
    b = im.getbbox()
    kutu = b if kutu is None else (min(kutu[0], b[0]), min(kutu[1], b[1]), max(kutu[2], b[2]), max(kutu[3], b[3]))
orta = 96
gen = max(orta - kutu[0], kutu[2] - orta)
x0, x1, y0, y1 = orta - gen, orta + gen, kutu[1], kutu[3]
W, H = x1 - x0, y1 - y0
sayfa = Image.new('RGBA', (W * len(ims), H))
for i, im in enumerate(ims):
    sayfa.paste(im.crop((x0, y0, x1, y1)), (i * W, 0))
sayfa.save(os.path.join(KOK, 'assets/canli/kelebek.png'), optimize=True)
json.dump({'kareGen': W, 'kareYuk': H, 'ucus': list(range(10)), 'konmus': [10, 11], 'govdeY': (orta - y0) / H}, open(os.path.join(KOK, 'assets/canli/kelebek.json'), 'w'))
