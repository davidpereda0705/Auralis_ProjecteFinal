# Render de presentación de los personajes de los interiores (modelos npc_<id>.glb de crear-personajes.py).
# Uso (desde la carpeta juego):
#   blender -b --factory-startup -P assets/models/render-personajes-interiores.py -- assets/models ../Blender/render_personajes_interiores
import bpy, sys, os, math
from mathutils import Vector

MODELS, OUT = [os.path.abspath(a) for a in sys.argv[-2:]]
# id, escala (igual que NPC_SCALE en world.js)
CHARS = [('mom', 1), ('old', .94), ('nara', .97), ('scholar', 1), ('sage', .97), ('nurse', 1), ('clerk', 1), ('kid', .78)]
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene

def bounds(objs):
    # con la malla ya deformada por el esqueleto
    dg = bpy.context.evaluated_depsgraph_get(); pts = []
    for o in objs:
        if o.type != 'MESH': continue
        e = o.evaluated_get(dg); me = e.to_mesh()
        pts += [e.matrix_world @ v.co for v in me.vertices]; e.to_mesh_clear()
    return Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts))), Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))

H = None
for i, (cid, k) in enumerate(CHARS):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS, 'npc_' + cid + '.glb'))
    new = [o for o in bpy.data.objects if o not in before]
    for o in [o for o in new if o.name.startswith('Icosphere')]:   # forma de los huesos que crea el importador
        bpy.data.objects.remove(o, do_unlink=True)
    new = [o for o in bpy.data.objects if o not in before]
    roots = [o for o in new if o.parent is None]
    bpy.context.view_layer.update()
    mn, mx = bounds(new)
    if H is None: H = mx.z - mn.z           # altura de referencia (la del primero)
    s = 1.38 / H * k
    for r in roots:
        r.scale = (s, s, s)
        r.location = (r.location.x * s + (i - (len(CHARS) - 1) / 2) * .66, r.location.y * s, r.location.z * s - mn.z * s)
    bpy.context.view_layer.update()
    dz = bounds(new)[0].z   # pies justo en el suelo
    for r in roots: r.location.z -= dz

bpy.ops.mesh.primitive_plane_add(size=40)
fl = bpy.context.object
m = bpy.data.materials.new('suelo'); m.diffuse_color = (.7, .55, .38, 1)
try: m.use_nodes = True
except Exception: pass
m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.7, .55, .38, 1)
fl.data.materials.append(m)
w = bpy.data.worlds.new('w'); S.world = w
try: w.use_nodes = True
except Exception: pass
w.node_tree.nodes['Background'].inputs[0].default_value = (.8, .82, .9, 1)
sun = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN')); S.collection.objects.link(sun)
sun.data.energy = 3; sun.rotation_euler = (math.radians(48), 0, math.radians(-28))
tgt = bpy.data.objects.new('mira', None); S.collection.objects.link(tgt); tgt.location = (0, 0, .72)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); S.collection.objects.link(cam); S.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 5.6
c = cam.constraints.new('TRACK_TO'); c.target = tgt; c.track_axis = 'TRACK_NEGATIVE_Z'; c.up_axis = 'UP_Y'
S.render.resolution_x, S.render.resolution_y = 2000, 760
S.view_settings.view_transform = 'Standard'
for e in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE'):
    try: S.render.engine = e; break
    except Exception: pass
for name, loc in (('_frente.png', (-1.6, -10, 2.4)), ('_espalda.png', (1.6, 10, 2.4))):
    cam.location = loc; S.render.filepath = OUT + name
    bpy.ops.render.render(write_still=True); print('RENDER', S.render.filepath)
