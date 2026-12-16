# Crea en Blender los personajes 3D de los interiores (menos Mamá) a partir de su aspecto pixel art,
# exporta un .glb por personaje, guarda el .blend y hace dos renders de presentación.
# Cada personaje tiene piezas separadas (legL, legR, torso, armL, armR, head) con el origen en su
# articulación, para que el juego las anime por código.
# Uso (desde la carpeta juego):
#   blender -b --factory-startup -P assets/models/crear-personajes-interiores.py -- assets/models ../Blender ../Blender/personajes_interiores.blend
#   node assets/models/generar-modelos-js.js
import bpy, math, sys, os
from mathutils import Vector

MODELS_DIR, IMG_DIR, BLEND = [os.path.abspath(a) for a in sys.argv[-3:]]
PI = math.pi
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene

# ---------------- materiales ----------------
def lin(c):
    c /= 255
    return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4

def shade(h, k):
    return '#' + ''.join('%02x' % max(0, min(255, round(int(h[i:i + 2], 16) * k))) for i in (1, 3, 5))

MATS = {}
def M(h, r=.75, emit=0):
    key = (h, r, emit)
    if key in MATS: return MATS[key]
    m = bpy.data.materials.new('c' + h[1:])
    try: m.use_nodes = True
    except Exception: pass
    c = (*[lin(int(h[i:i + 2], 16)) for i in (1, 3, 5)], 1)
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = c
    b.inputs['Roughness'].default_value = r
    b.inputs['Metallic'].default_value = 0
    if emit:
        b.inputs['Emission Color'].default_value = c
        b.inputs['Emission Strength'].default_value = emit
    m.diffuse_color = c
    MATS[key] = m
    return m

# ---------------- primitivas ----------------
G = {}  # pieza -> objetos
def add(o, h, g, smooth, r=.75, emit=0):
    o.data.materials.append(M(h, r, emit))
    for p in o.data.polygons: p.use_smooth = smooth
    G.setdefault(g, []).append(o)
    return o

def box(sz, loc, h, g, bv=.03, seg=2, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object; o.scale = sz
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bv = min(bv, min(sz) * .45)
    if bv > .002:
        d = o.modifiers.new('bv', 'BEVEL'); d.width = bv; d.segments = seg
    return add(o, h, g, False)

def sph(r, loc, h, g, sc=(1, 1, 1), seg=20, rings=12, rough=.75):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=seg, ring_count=rings, location=loc)
    o = bpy.context.object; o.scale = sc
    return add(o, h, g, True, rough)

def cyl(r, d, loc, h, g, rot=(0, 0, 0), r2=None, v=16, smooth=True):
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d, vertices=v, location=loc, rotation=rot)
    else: bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=d, vertices=v, location=loc, rotation=rot)
    return add(bpy.context.object, h, g, smooth)

def cone(r, d, loc, h, g, rot=(0, 0, 0), v=6):
    bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=0, depth=d, vertices=v, location=loc, rotation=rot)
    return add(bpy.context.object, h, g, False)

def torus(R, r, loc, h, g, rot=(PI / 2, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=20, minor_segments=6, location=loc, rotation=rot)
    return add(bpy.context.object, h, g, True)

# ---------------- cuerpo base ----------------
# Mira hacia -Y (en el juego, +Z). Pies en z = 0.
def human(p):
    sk = p['skin']; hs = p.get('hs', .44); hd = hs * .95
    for s, g in ((1, 'legL'), (-1, 'legR')):
        x = s * .09
        if p.get('shorts'):
            box((.15, .17, .14), (x, 0, .40), p['pants'], g, bv=.03)
            cyl(.05, .27, (x, 0, .2), sk, g)
        else:
            box((.14, .16, .38), (x, 0, .28), p['pants'], g, bv=.035)
        box((.15, .22, .09), (x, -.03, .045), p['shoes'], g, bv=.035)
        if p.get('sole'): box((.155, .225, .025), (x, -.03, .012), p['sole'], g, bv=.008)
    box((.38, .24, .40), (0, 0, .66), p['shirt'], 'torso', bv=.07, seg=3)
    cyl(.07, .06, (0, 0, .86), sk, 'torso')
    for s, g in ((1, 'armL'), (-1, 'armR')):
        x = s * .25
        if p.get('short_sleeve'):
            box((.12, .14, .14), (x, 0, .77), p.get('sleeve', p['shirt']), g, bv=.04)
            cyl(.046, .22, (x, 0, .62), sk, g)
        else:
            box((.11, .13, .31), (x, 0, .685), p.get('sleeve', p['shirt']), g, bv=.04)
        sph(.058, (x, 0, .5), sk, g)
    hz = .87 + hs / 2
    box((hs, hd, hs * .96), (0, 0, hz), sk, 'head', bv=.09, seg=3)
    for s in (1, -1): sph(.04, (s * hs / 2, 0, hz - .01), sk, 'head', sc=(.6, 1, 1))
    return hz, hs, hd

def face(hz, hs, hd, skin, brows=None, blush=True, glasses=None, eye=.034, mouth='#8a3a3a'):
    fy = -hd / 2
    for s in (1, -1):
        x = s * hs * .215
        sph(eye, (x, fy, hz - .01), '#1e1e28', 'head', sc=(1, .45, 1.45), rough=.3)
        sph(eye * .36, (x + .01, fy - .014, hz + .015), '#ffffff', 'head')
        if blush: sph(.035, (s * hs * .34, fy + .004, hz - .075), '#f09a9a', 'head', sc=(1, .25, .6))
        if brows: box((.08, .02, .022), (x, fy - .008, hz + .075), brows, 'head', bv=.008)
        if glasses:
            torus(.062, .011, (x, fy - .03, hz - .005), glasses, 'head')
            box((.012, .2, .014), (s * (hs / 2 + .006), fy + .08, hz + .02), glasses, 'head', bv=.004)
    if glasses: box((.05, .012, .012), (0, fy - .03, hz + .01), glasses, 'head', bv=.004)
    sph(.026, (0, fy - .008, hz - .05), shade(skin, .9), 'head')
    if mouth: box((.07, .015, .016), (0, fy - .002, hz - .115), mouth, 'head', bv=.006)

# ---------------- personajes ----------------
def abuelo():
    p = dict(skin='#e9c19b', shirt='#6c6c7c', pants='#45454f', shoes='#222222')
    hz, hs, hd = human(p); W = '#e6e6e6'
    face(hz, hs, hd, p['skin'], brows=W, blush=False, mouth=None)
    for s in (1, -1): box((.06, .3, .2), (s * (hs / 2 + .01), .04, hz), W, 'head', bv=.03)
    box((hs + .04, .07, .22), (0, hd / 2 + .01, hz), W, 'head', bv=.03)
    for s in (1, -1): sph(.052, (s * .045, -hd / 2 - .02, hz - .09), W, 'head', sc=(1.15, .6, .55))
    # chaqueta de punto: pechera clara, botones y bolsillos
    box((.12, .02, .36), (0, -.121, .66), '#9c9cac', 'torso', bv=.01)
    for z in (.56, .65, .74): sph(.016, (0, -.135, z), '#3a3a44', 'torso')
    for s in (1, -1): box((.09, .015, .07), (s * .12, -.125, .55), '#5c5c6a', 'torso', bv=.008)
    # bastón
    cyl(.018, .5, (-.25, -.07, .25), '#7a4a2a', 'armR')
    cyl(.02, .13, (-.25, -.02, .51), '#7a4a2a', 'armR', rot=(PI / 2, 0, 0))

def nara():
    p = dict(skin='#f6d0a8', shirt='#f4f6f8', pants='#3a4a6a', shoes='#333333')
    hz, hs, hd = human(p); Hc = '#2b2b48'
    face(hz, hs, hd, p['skin'], brows=Hc, glasses='#2a2a40')
    box((hs + .05, hd + .05, .13), (0, 0, hz + hs * .48 - .02), Hc, 'head', bv=.05)
    box((hs + .05, .08, .36), (0, hd / 2 + .02, hz + .02), Hc, 'head', bv=.04)
    for s in (1, -1): box((.06, hd * .85, .26), (s * (hs / 2 + .02), .03, hz + .05), Hc, 'head', bv=.03)
    box((hs * .72, .06, .09), (-.06, -hd / 2 - .01, hz + hs / 2 - .06), Hc, 'head', bv=.03, rot=(0, .25, 0))
    sph(.08, (0, hd / 2 + .08, hz + .07), Hc, 'head')
    cyl(.045, .04, (0, hd / 2 + .1, hz - .01), '#6fd0c8', 'head')
    sph(.07, (0, hd / 2 + .1, hz - .12), Hc, 'head', sc=(.9, .9, 1.6))
    # bata de laboratorio
    box((.1, .02, .25), (0, -.121, .72), '#6fd0c8', 'torso', bv=.008)
    for s in (1, -1): box((.06, .02, .22), (s * .07, -.126, .74), '#dfe3e8', 'torso', bv=.008, rot=(0, s * .3, 0))
    box((.4, .26, .24), (0, 0, .36), p['shirt'], 'torso', bv=.04)
    box((.012, .01, .24), (0, -.131, .36), '#c8ccd2', 'torso', bv=0)
    for s in (1, -1): box((.1, .015, .08), (s * .11, -.132, .38), '#e2e6ea', 'torso', bv=.008)
    box((.07, .015, .06), (.1, -.125, .74), '#e2e6ea', 'torso', bv=.006)
    cyl(.008, .07, (.12, -.13, .77), '#3d8fe0', 'torso')
    # portapapeles
    box((.025, .2, .26), (.31, -.04, .5), '#8a5a3a', 'armL', bv=.008)
    box((.008, .16, .2), (.326, -.04, .49), '#ffffff', 'armL', bv=0)

def ayudante():
    p = dict(skin='#f6d0a8', shirt='#6a4a8a', pants='#3a2a4a', shoes='#222222')
    hz, hs, hd = human(p); Hc = '#b4b4bc'; Au = '#d8c070'
    face(hz, hs, hd, p['skin'], brows='#8a8a94', glasses='#2a2a40')
    box((hs + .04, hd + .04, .12), (0, 0, hz + hs * .48 - .02), Hc, 'head', bv=.05)
    box((hs + .04, .07, .38), (0, hd / 2 + .01, hz + .02), Hc, 'head', bv=.04)
    for s in (1, -1): box((.05, hd * .7, .16), (s * (hs / 2 + .015), .05, hz + .08), Hc, 'head', bv=.02)
    box((hs * .55, .06, .1), (.08, -hd / 2 - .01, hz + hs / 2 - .05), Hc, 'head', bv=.03, rot=(0, -.35, 0))
    # bata morada con ribete dorado
    box((.1, .02, .22), (0, -.121, .74), '#efe6c8', 'torso', bv=.008)
    box((.4, .26, .24), (0, 0, .36), p['shirt'], 'torso', bv=.04)
    for s in (1, -1): box((.025, .02, .62), (s * .06, -.13, .55), Au, 'torso', bv=.006)
    for z in (.62, .52): sph(.014, (-.09, -.135, z), Au, 'torso')
    box((.4, .27, .03), (0, 0, .25), Au, 'torso', bv=.01)
    # libro
    box((.06, .17, .22), (-.3, -.04, .52), '#a83a3a', 'armR', bv=.012)
    box((.05, .155, .205), (-.293, -.045, .52), '#f3ead0', 'armR', bv=0)
    box((.062, .02, .222), (-.3, .045, .52), Au, 'armR', bv=.004)

def sabio():
    p = dict(skin='#efc8a2', shirt='#6a4a8a', pants='#3a2a4a', shoes='#222222')
    hz, hs, hd = human(p); W = '#ececf0'; Au = '#d8c070'
    face(hz, hs, hd, p['skin'], brows=W, blush=False, mouth=None)
    for s in (1, -1): box((.06, .32, .36), (s * (hs / 2 + .01), .03, hz - .06), W, 'head', bv=.03)
    box((hs + .05, .08, .42), (0, hd / 2 + .02, hz - .08), W, 'head', bv=.04)
    cyl(.15, .36, (0, -hd / 2 - .02, hz - .24), W, 'head', r2=.02, v=8, rot=(PI, 0, 0))
    G['head'][-1].scale = (1, .5, 1)
    for s in (1, -1): sph(.055, (s * .05, -hd / 2 - .03, hz - .085), W, 'head', sc=(1.2, .6, .5))
    # túnica larga hasta los pies
    cyl(.27, .44, (0, 0, .25), p['shirt'], 'torso', r2=.2, v=12, smooth=False)
    cyl(.275, .04, (0, 0, .05), Au, 'torso', v=12, smooth=False)
    box((.39, .25, .04), (0, 0, .48), Au, 'torso', bv=.01)
    box((.03, .02, .4), (0, -.125, .66), Au, 'torso', bv=.006)
    # bastón con cristal de aura
    cyl(.022, 1.22, (.25, -.06, .62), '#6a4422', 'armL')
    torus(.04, .012, (.25, -.06, 1.24), Au, 'armL', rot=(0, 0, 0))
    bpy.ops.mesh.primitive_ico_sphere_add(radius=.06, subdivisions=1, location=(.25, -.06, 1.31))
    o = bpy.context.object; o.scale = (1, 1, 1.6); add(o, '#b08aff', 'armL', False, .2, emit=.6)

def enfermera():
    p = dict(skin='#f6d0a8', shirt='#ffffff', pants='#f2f2f2', shoes='#dddddd', short_sleeve=1)
    hz, hs, hd = human(p); Hc = '#e07aa0'; T = '#5fc8a8'
    face(hz, hs, hd, p['skin'], brows=shade(Hc, .8))
    box((hs + .05, hd + .05, .13), (0, 0, hz + hs * .48 - .02), Hc, 'head', bv=.05)
    box((hs + .06, .08, .4), (0, hd / 2 + .02, hz - .02), Hc, 'head', bv=.04)
    for s in (1, -1): box((.07, hd * .9, .36), (s * (hs / 2 + .025), .02, hz - .02), Hc, 'head', bv=.03)
    box((hs + .02, .06, .08), (0, -hd / 2 - .01, hz + hs / 2 - .055), Hc, 'head', bv=.03)
    sph(.085, (0, hd / 2 + .09, hz + .08), Hc, 'head')
    # cofia
    box((.26, .14, .1), (0, -.04, hz + hs / 2 + .06), '#ffffff', 'head', bv=.03)
    box((.05, .01, .016), (0, -.112, hz + hs / 2 + .06), T, 'head', bv=0)
    box((.016, .01, .05), (0, -.112, hz + hs / 2 + .06), T, 'head', bv=0)
    # uniforme: falda, cuello, cinturón y cruz
    cyl(.25, .2, (0, 0, .37), p['shirt'], 'torso', r2=.2, v=14)
    cyl(.252, .03, (0, 0, .285), T, 'torso', v=14)
    box((.39, .25, .04), (0, 0, .5), T, 'torso', bv=.01)
    box((.2, .04, .05), (0, -.11, .84), T, 'torso', bv=.015)
    box((.06, .01, .02), (.09, -.124, .72), T, 'torso', bv=0)
    box((.02, .01, .06), (.09, -.124, .72), T, 'torso', bv=0)

def dependiente():
    p = dict(skin='#e2b088', shirt='#3d8fe0', pants='#333333', shoes='#222222')
    hz, hs, hd = human(p); Hc = '#333333'; Bl = '#3d8fe0'
    face(hz, hs, hd, p['skin'], brows=Hc)
    box((.09, .015, .022), (0, -hd / 2 - .012, hz - .088), Hc, 'head', bv=.006)
    box((hs + .03, .06, .34), (0, hd / 2 + .01, hz + .03), Hc, 'head', bv=.03)
    for s in (1, -1): box((.04, .1, .16), (s * (hs / 2 + .01), -.02, hz + .02), Hc, 'head', bv=.015)
    # gorra
    box((hs + .06, hd + .06, .15), (0, 0, hz + hs / 2 + .02), Bl, 'head', bv=.06, seg=3)
    box((hs * .8, .17, .025), (0, -hd / 2 - .07, hz + hs / 2 - .035), shade(Bl, .8), 'head', bv=.01)
    sph(.025, (0, 0, hz + hs / 2 + .1), shade(Bl, .8), 'head')
    box((.14, .01, .07), (0, -hd / 2 - .03, hz + hs / 2 + .03), '#ffffff', 'head', bv=0)
    # delantal blanco con bolsillo y chapa
    box((.3, .02, .3), (0, -.125, .62), '#ffffff', 'torso', bv=.01)
    box((.33, .02, .2), (0, -.13, .38), '#ffffff', 'torso', bv=.01)
    for s in (1, -1): box((.03, .02, .1), (s * .12, -.12, .81), '#ffffff', 'torso', bv=.005)
    box((.12, .012, .07), (0, -.142, .42), '#e8e8e8', 'torso', bv=.006)
    box((.06, .012, .03), (.08, -.138, .72), '#e8c060', 'torso', bv=.004)
    box((.12, .03, .04), (0, -.11, .845), '#ffffff', 'torso', bv=.01)

def nino():
    p = dict(skin='#f1c49a', shirt='#f5b300', pants='#3a6e3a', shoes='#444444', sole='#ffffff', shorts=1, short_sleeve=1, hs=.5)
    hz, hs, hd = human(p); Hc = '#7a4a22'
    face(hz, hs, hd, p['skin'], brows=Hc, eye=.04)
    box((hs + .04, hd + .04, .13), (0, 0, hz + hs * .48 - .02), Hc, 'head', bv=.05)
    box((hs + .04, .07, .42), (0, hd / 2 + .01, hz + .02), Hc, 'head', bv=.04)
    for s in (1, -1): box((.05, hd * .7, .18), (s * (hs / 2 + .015), .05, hz + .07), Hc, 'head', bv=.02)
    for i, (x, y, a, b) in enumerate([(-.14, -.12, -.5, -.3), (-.04, -.16, -.15, -.5), (.08, -.14, .3, -.4), (.16, .0, .55, 0), (-.16, .06, -.55, .2), (.0, .12, 0, .5), (.06, -.02, .1, 0)]):
        cone(.07, .16, (x, y, hz + hs / 2 + .06), Hc, 'head', rot=(b, a, 0))
    box((.08, .012, .035), (.15, -hd / 2 - .006, hz - .06), '#e8b890', 'head', bv=.005, rot=(0, .4, 0))
    # camiseta con raya
    box((.385, .245, .06), (0, 0, .7), '#e04a3a', 'torso', bv=.02)

CHARS = [('npc_abuelo', abuelo), ('npc_nara', nara), ('npc_ayudante', ayudante), ('npc_enfermera', enfermera),
         ('npc_sabio', sabio), ('npc_dependiente', dependiente), ('npc_nino', nino)]

# ---------------- montaje de piezas ----------------
PIV = {'legL': (.09, 0, .47), 'legR': (-.09, 0, .47), 'torso': (0, 0, .46), 'armL': (.25, 0, .82), 'armR': (-.25, 0, .82), 'head': (0, 0, .86)}
PAR = {'legL': None, 'legR': None, 'torso': None, 'armL': 'torso', 'armR': 'torso', 'head': 'torso'}

def finalize(name):
    root = bpy.data.objects.new(name, None); S.collection.objects.link(root)
    objs = {}
    for g, lst in G.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in lst: o.select_set(True)
        bpy.context.view_layer.objects.active = lst[0]
        bpy.ops.object.convert(target='MESH')
        if len(lst) > 1: bpy.ops.object.join()
        o = bpy.context.view_layer.objects.active
        o.name = g; o.data.name = name + '_' + g
        S.cursor.location = PIV[g]
        bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
        objs[g] = o
    for g, o in objs.items():
        par = PAR[g]
        o.parent = objs[par] if par else root
        o.location = Vector(PIV[g]) - (Vector(PIV[par]) if par else Vector())
    G.clear()
    return root

roots = []
for name, fn in CHARS:
    fn(); roots.append(finalize(name))
bpy.context.view_layer.update()

# ---------------- exportar ----------------
for r in roots:
    bpy.ops.object.select_all(action='DESELECT')
    r.select_set(True)
    for c in r.children_recursive: c.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(MODELS_DIR, r.name + '.glb'), export_format='GLB', use_selection=True,
        export_apply=True, export_animations=False, export_cameras=False, export_lights=False, export_yup=True)
    print('EXPORTADO', r.name)

# ---------------- presentación ----------------
for i, r in enumerate(roots): r.location.x = (i - (len(roots) - 1) / 2) * 1.0
bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, 0))
fl = bpy.context.object; fl.data.materials.append(M('#d9c8a8', .9))
world = bpy.data.worlds.new('w'); S.world = world
try: world.use_nodes = True
except Exception: pass
bg = world.node_tree.nodes.get('Background')
bg.inputs[0].default_value = (.75, .8, .9, 1); bg.inputs[1].default_value = .9
sun = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN')); S.collection.objects.link(sun)
sun.data.energy = 3.2; sun.rotation_euler = (math.radians(50), 0, math.radians(-30))
tgt = bpy.data.objects.new('mira', None); S.collection.objects.link(tgt); tgt.location = (0, 0, .7)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); S.collection.objects.link(cam); S.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 7.8
tc = cam.constraints.new('TRACK_TO'); tc.target = tgt; tc.track_axis = 'TRACK_NEGATIVE_Z'; tc.up_axis = 'UP_Y'
S.render.resolution_x, S.render.resolution_y = 1800, 640
S.view_settings.view_transform = 'Standard'
for eng in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE', 'CYCLES'):
    try: S.render.engine = eng; break
    except Exception: pass
if S.render.engine == 'CYCLES': S.cycles.samples = 48
print('MOTOR', S.render.engine)
for fname, loc in (('render_personajes_frente.png', (-2.2, -10, 3.4)), ('render_personajes_espalda.png', (2.2, 10, 3.4))):
    cam.location = loc
    S.render.filepath = os.path.join(IMG_DIR, fname)
    bpy.ops.render.render(write_still=True)
    print('RENDER', S.render.filepath)

for i, r in enumerate(roots): r.location.x = (i - (len(roots) - 1) / 2) * 1.0
bpy.ops.wm.save_as_mainfile(filepath=BLEND)
print('GUARDADO', BLEND)
