# Top (gülle topu) karesini basar: JamesWhite'ın "Ship Cannon" modeli (OpenGameArt, CC0) -> assets/canli/top.png +
# top.json. Masaya neredeyse yukarıdan bakış (72 derece), namlu sağa bakar: oyunda top nişan aldığı yöne
# döndürülerek çizilir. Biçim ve doku modelin kendisi (modelin kendi cannon_diffuse.png dokusu; eski Blender
# malzemesi yerine bu dokuyu kullanan bir malzeme kuruldu, yüzeyler yumuşak gölgelendi).
# Çalıştırma: KAYNAK=/klasor python top-bas.py   (bpy ve pillow paketleri gerekir)
# KAYNAK klasöründe Mesh/cannon_mesh.blend ve Texture/cannon_diffuse.png olmalı. Bu dosya oyunla gitmez.
import bpy, math, os, json
import mathutils
from PIL import Image

KAYNAK = os.environ.get('KAYNAK', '.')
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EGIM = 72
bpy.ops.wm.open_mainfile(filepath=os.path.join(KAYNAK, 'Mesh/cannon_mesh.blend'))
s = bpy.context.scene
for o in list(bpy.data.objects):
    if o.type in ('LIGHT', 'CAMERA'):
        bpy.data.objects.remove(o)
for lc in bpy.context.view_layer.layer_collection.children:
    lc.exclude = False
ms = [o for o in bpy.data.objects if o.type == 'MESH']
im = bpy.data.images.load(os.path.join(KAYNAK, 'Texture/cannon_diffuse.png'))
for o in ms:
    o.hide_render = False
    for p in o.data.polygons:
        p.use_smooth = True
    m = bpy.data.materials.new('top')
    m.use_nodes = True
    nt = m.node_tree
    bs = nt.nodes['Principled BSDF']
    tx = nt.nodes.new('ShaderNodeTexImage')
    tx.image = im
    nt.links.new(tx.outputs['Color'], bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value = 0.55
    o.data.materials.clear()
    o.data.materials.append(m)
    if not o.parent:
        o.rotation_mode = 'XYZ'
        o.rotation_euler.z += math.radians(90)
s.render.engine = 'CYCLES'
s.cycles.device = 'CPU'
s.cycles.samples = 64
s.render.film_transparent = True
s.render.resolution_x = s.render.resolution_y = 280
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
vs = [o.matrix_world @ v.co for o in ms for v in o.data.vertices]
mn = mathutils.Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs)))
mx = mathutils.Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs)))
r = max(mx - mn)
ctr = (mn + mx) / 2
cd = bpy.data.cameras.new('k')
cd.type = 'ORTHO'
cd.ortho_scale = r * 1.1
co = bpy.data.objects.new('k', cd)
s.collection.objects.link(co)
s.camera = co
e = math.radians(EGIM)
co.location = ctr + mathutils.Vector((0, -math.cos(e), math.sin(e))) * r * 10
co.rotation_euler = (math.pi / 2 - e, 0, 0)
cd.clip_end = r * 100
gecici = os.path.join(KAYNAK, 'top-kare.png')
s.render.filepath = gecici
bpy.ops.render.render(write_still=True)
im = Image.open(gecici).convert('RGBA')
x0, y0, x1, y1 = im.getbbox()
# ortası resmin ortasında kalsın (döndürürken yerinde dönsün): yatayda ve dikeyde eşit kırpılır
cx, cy = im.width / 2, im.height / 2
yx = max(cx - x0, x1 - cx) + 1
yy = max(cy - y0, y1 - cy) + 1
im = im.crop((int(cx - yx), int(cy - yy), int(cx + yx), int(cy + yy)))
im.save(os.path.join(KOK, 'assets/canli/top.png'), optimize=True)
json.dump({'kareGen': im.width, 'kareYuk': im.height}, open(os.path.join(KOK, 'assets/canli/top.json'), 'w'))
print('bitti', im.width, im.height)
