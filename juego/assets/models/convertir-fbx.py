# Convierte un .fbx de Blender/ en un .glb limpio para el juego (sin camara, luces ni pedestal).
# Uso: blender -b --factory-startup -P convertir-fbx.py -- ../../../Blender/flamiki.fbx flamiki.glb
# Despues: node assets/models/generar-modelos-js.js (desde la carpeta juego)
import bpy, sys
src, dst = sys.argv[-2], sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=src)
# fuera camara, luces, objetivo, pedestal y sombra horneada
for o in list(bpy.data.objects):
    if o.type != 'MESH' or o.name in ('Cylinder', 'sombra'):
        bpy.data.objects.remove(o, do_unlink=True)
# colores que en Blender venian de shaders procedurales (el FBX no los exporta)
FIX = {
  'brakos.fbx': {'brown': (0.26,0.16,0.09), 'brown2': (0.2,0.12,0.07), 'head': (0.24,0.15,0.09), 'grey': (0.16,0.16,0.17), 'fist': (0.09,0.09,0.1)},
  'flamiki.fbx': {'fire': (1.0,0.45,0.05)},
}
import os; fix = FIX.get(os.path.basename(src), {})
for m in bpy.data.materials:
    if not m.node_tree: continue
    for n in m.node_tree.nodes:
        if n.type == 'BSDF_PRINCIPLED':
            if m.name in fix:
                n.inputs['Base Color'].default_value = (*fix[m.name], 1)
                if m.name == 'fire':
                    n.inputs['Emission Color'].default_value = (1, 0.55, 0.1, 1); n.inputs['Emission Strength'].default_value = 1
            n.inputs['Metallic'].default_value = 0
        if n.type == 'NORMAL_MAP':
            m.node_tree.nodes.remove(n)
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_animations=False, export_apply=True,
    export_cameras=False, export_lights=False, export_texcoords=False, export_yup=True)
print("OK", dst)
