# Convierte el personaje principal (Blender/explorador_pro.fbx) en un .glb ligero para el juego.
# Mantiene el esqueleto (el juego anima los huesos por código) y quita escenario, contorno y polígonos sobrantes.
# Uso: blender -b --factory-startup -P convertir-personaje.py -- ../../../Blender/explorador_pro.fbx explorador.glb
# Despues: node assets/models/generar-modelos-js.js (desde la carpeta juego)
import bpy, bmesh, sys
src, dst = sys.argv[-2], sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=src)

# fuera camara, luces y escenario
for o in list(bpy.data.objects):
    if o.type in ('CAMERA', 'LIGHT') or o.name in ('Neon', 'Plataforma', 'Suelo'):
        bpy.data.objects.remove(o, do_unlink=True)

MAX_VERTS = {'Pelo': 7000}  # el resto, como mucho 2500
for o in [o for o in bpy.data.objects if o.type == 'MESH']:
    me = o.data
    # quitar el contorno de casco invertido (material 'Contorno')
    idx = [i for i, s in enumerate(o.material_slots) if s.material and s.material.name == 'Contorno']
    if idx:
        bm = bmesh.new(); bm.from_mesh(me)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in idx], context='FACES')
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
        bm.to_mesh(me); bm.free()
    # reducir poligonos
    lim = MAX_VERTS.get(o.name, 2500)
    if len(me.vertices) > lim:
        d = o.modifiers.new('dec', 'DECIMATE'); d.ratio = max(.05, lim / len(me.vertices))
        bpy.context.view_layer.objects.active = o
        if o.modifiers[0] != d:  # que se aplique antes que el modificador de esqueleto
            bpy.ops.object.modifier_move_to_index(modifier='dec', index=0)

for m in bpy.data.materials:
    if not m.node_tree: continue
    for n in m.node_tree.nodes:
        if n.type == 'BSDF_PRINCIPLED':
            n.inputs['Metallic'].default_value = 0
        if n.type == 'NORMAL_MAP':
            m.node_tree.nodes.remove(n)

bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_animations=False, export_apply=True,
    export_skins=True, export_cameras=False, export_lights=False, export_texcoords=False, export_yup=True)
total = sum(len(o.data.vertices) for o in bpy.data.objects if o.type == 'MESH')
print("OK", dst, "vertices originales sin contorno ~", total)
