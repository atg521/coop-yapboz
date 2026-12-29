# Muz kabuğu karesini basar: Teh_Bucket'ın "Banana" modelindeki (OpenGameArt, CC0) "banana_peel" nesnesi
# (soyulmuş muzun kabuğu; içindeki muz ayrı nesne, basılmaz) -> assets/canli/muz.png + muz.json.
# Masaya neredeyse yukarıdan bakış (70 derece): oyunda kabuk rastgele bir açıyla döndürülerek çizilir.
# Biçim ve malzeme modelin kendisi (modelin eksik doku dosyası kullanılmıyor).
# Çalıştırma: KAYNAK=/klasor python muz-bas.py   (bpy ve pillow paketleri gerekir)
# KAYNAK klasöründe banana.blend olmalı. Bu dosya oyunla gitmez.
import bpy, math, os, json
import mathutils
from PIL import Image

KAYNAK = os.environ.get('KAYNAK', '.')
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EGIM = 70
bpy.ops.wm.open_mainfile(filepath=os.path.join(KAYNAK, 'banana.blend'))
s = bpy.context.scene
for o in list(bpy.data.objects):
    if o.name != 'banana_peel':
        bpy.data.objects.remove(o)
b = bpy.data.objects['banana_peel']
b.hide_render = False
if b.name not in s.collection.objects:
    s.collection.objects.link(b)
for lc in bpy.context.view_layer.layer_collection.children:
    lc.exclude = False
b.hide_set(False)
s.render.engine = 'CYCLES'
s.cycles.device = 'CPU'
s.cycles.samples = 64
s.render.film_transparent = True
s.render.resolution_x = s.render.resolution_y = 260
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
w.node_tree.nodes['Background'].inputs[1].default_value = 0.8
bpy.context.view_layer.update()
vs = [b.matrix_world @ v.co for v in b.data.vertices]
mn = mathutils.Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs)))
mx = mathutils.Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs)))
r = max(mx - mn)
ctr = (mn + mx) / 2
cd = bpy.data.cameras.new('k')
cd.type = 'ORTHO'
cd.ortho_scale = r * 1.15
co = bpy.data.objects.new('k', cd)
s.collection.objects.link(co)
s.camera = co
e = math.radians(EGIM)
co.location = ctr + mathutils.Vector((0, -math.cos(e), math.sin(e))) * r * 10
co.rotation_euler = (math.pi / 2 - e, 0, 0)
cd.clip_end = r * 100
gecici = os.path.join(KAYNAK, 'muz-kare.png')
s.render.filepath = gecici
bpy.ops.render.render(write_still=True)
im = Image.open(gecici).convert('RGBA')
x0, y0, x1, y1 = im.getbbox()
im = im.crop((x0 - 1, y0 - 1, x1 + 1, y1 + 1))
im.save(os.path.join(KOK, 'assets/canli/muz.png'), optimize=True)
json.dump({'kareGen': im.width, 'kareYuk': im.height}, open(os.path.join(KOK, 'assets/canli/muz.json'), 'w'))
print('bitti', im.width, im.height)
