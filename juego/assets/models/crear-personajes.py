# Crea los modelos 3D de los personajes importantes (NPC) a partir del explorador (Blender/explorador_pro.fbx).
# Cada personaje reutiliza el cuerpo, la cara y el esqueleto del explorador (mismos huesos, así el juego
# lo anima igual) y se le añade pelo, ropa y accesorios propios con los colores de LOOKS (js/data.js).
#
# Uso (desde la carpeta juego):
#   blender -b --factory-startup -P assets/models/crear-personajes.py -- ../Blender/explorador_pro.fbx assets/models ../Blender/personajes [id ...]
#   node assets/models/generar-modelos-js.js
# Genera assets/models/npc_<id>.glb (para el juego) y ../Blender/personajes/<id>.blend (para editarlos).
import bpy, bmesh, sys, math, os
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT_GLB, OUT_BLEND = argv[0], argv[1], argv[2]
ONLY = argv[3:]

# ------------------------------------------------------------------ utilidades
def lin(h):
    h = h.lstrip('#')
    if len(h) == 3: h = ''.join(c * 2 for c in h)
    def f(c):
        c = int(c, 16) / 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (f(h[0:2]), f(h[2:4]), f(h[4:6]), 1.0)

def get_mat(name, col, rough=0.6, metal=0.0, emis=None, emis_k=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    bs = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if bs is None:
        bs = m.node_tree.nodes.new('ShaderNodeBsdfPrincipled')
        out = next((n for n in m.node_tree.nodes if n.type == 'OUTPUT_MATERIAL'), None) or m.node_tree.nodes.new('ShaderNodeOutputMaterial')
        m.node_tree.links.new(bs.outputs[0], out.inputs[0])
    for l in list(bs.inputs['Base Color'].links): m.node_tree.links.remove(l)
    bs.inputs['Base Color'].default_value = lin(col)
    bs.inputs['Roughness'].default_value = rough
    bs.inputs['Metallic'].default_value = metal
    if emis:
        bs.inputs['Emission Color'].default_value = lin(emis)
        bs.inputs['Emission Strength'].default_value = emis_k
    return m

def recolor(name, col, **kw):
    if bpy.data.materials.get(name): get_mat(name, col, **kw)

def smooth(ob):
    for p in ob.data.polygons: p.use_smooth = True

def link(ob):
    bpy.context.scene.collection.objects.link(ob)
    return ob

def new_obj(name, bm, mat):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = link(bpy.data.objects.new(name, me))
    ob.data.materials.append(mat); smooth(ob)
    return ob

def look_rot(d):
    """Matriz que lleva el eje Z a la dirección d."""
    return Vector((0, 0, 1)).rotation_difference(Vector(d).normalized()).to_matrix().to_4x4()

def ellipsoid(name, c, r, mat, rot=None, seg=24, ring=14):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=ring, radius=1)
    M = Matrix.Translation(c) @ (rot or Matrix.Identity(4)) @ Matrix.Diagonal((r[0], r[1], r[2], 1))
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
    return new_obj(name, bm, mat)

def tube(name, p0, p1, r0, r1, mat, seg=16, caps=True):
    p0, p1 = Vector(p0), Vector(p1); d = p1 - p0
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=caps, cap_tris=False, segments=seg, radius1=r0, radius2=r1, depth=d.length)
    M = Matrix.Translation((p0 + p1) / 2) @ look_rot(d)
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
    return new_obj(name, bm, mat)

def capsule(name, p0, p1, r, mat, seg=14):
    """Tubo redondeado (mechón, dedo, brazo...)."""
    p0, p1 = Vector(p0), Vector(p1); d = p1 - p0
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=10, radius=1)
    L = d.length / 2 + r
    M = Matrix.Translation((p0 + p1) / 2) @ look_rot(d) @ Matrix.Diagonal((r, r, L, 1))
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
    return new_obj(name, bm, mat)

def cone(name, base, tip, r, mat, seg=10):
    base, tip = Vector(base), Vector(tip); d = tip - base
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=True, segments=seg, radius1=r, radius2=0.0015, depth=d.length)
    M = Matrix.Translation((base + tip) / 2) @ look_rot(d)
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
    return new_obj(name, bm, mat)

def ring(name, c, rx, ry, thick, mat, rot=None, seg=40):
    bm = bmesh.new()
    res = bmesh.ops.create_circle(bm, cap_ends=False, segments=seg, radius=1)
    bm.free()
    # toro elíptico hecho a mano
    bm = bmesh.new(); rows = []
    for i in range(seg):
        a = i / seg * 2 * math.pi
        ctr = Vector((math.cos(a) * rx, math.sin(a) * ry, 0))
        out = Vector((math.cos(a), math.sin(a), 0))
        row = []
        for j in range(8):
            b = j / 8 * 2 * math.pi
            row.append(bm.verts.new(ctr + out * math.cos(b) * thick + Vector((0, 0, math.sin(b) * thick))))
        rows.append(row)
    for i in range(seg):
        for j in range(8):
            bm.faces.new((rows[i][j], rows[(i + 1) % seg][j], rows[(i + 1) % seg][(j + 1) % 8], rows[i][(j + 1) % 8]))
    M = Matrix.Translation(c) @ (rot or Matrix.Identity(4))
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
    return new_obj(name, bm, mat)

def bbox(ob):
    pts = [ob.matrix_world @ v.co for v in ob.data.vertices]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return mn, mx

def inflate_copy(src, name, d, mat):
    """Copia de una prenda separada d metros hacia fuera (para chaquetas encima de la camiseta)."""
    ob = src.copy(); ob.data = src.data.copy(); ob.name = name; link(ob)
    for m in list(ob.modifiers):
        if m.type != 'ARMATURE': ob.modifiers.remove(m)
    bm = bmesh.new(); bm.from_mesh(ob.data); bm.normal_update()
    for v in bm.verts: v.co += v.normal * d
    bm.to_mesh(ob.data); bm.free()
    ob.data.materials.clear(); ob.data.materials.append(mat)
    for p in ob.data.polygons: p.material_index = 0
    return ob

def delete_faces(ob, test):
    """Borra las caras cuyo centro (en coordenadas del mundo) cumple test(c)."""
    bm = bmesh.new(); bm.from_mesh(ob.data)
    mw = ob.matrix_world
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if test(mw @ f.calc_center_median())], context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.to_mesh(ob.data); bm.free()

# ------------------------------------------------------------------ esqueleto
RIG = None
def bone_pts(n):
    b = RIG.data.bones[n]
    return RIG.matrix_world @ b.head_local, RIG.matrix_world @ b.tail_local

def bind(ob, bone=None, src=None):
    """Une la pieza al esqueleto: entera a un hueso, o copiando los pesos del cuerpo (src)."""
    mw = ob.matrix_world.copy()
    ob.parent = RIG; ob.matrix_world = mw
    if bone:
        ob.vertex_groups.clear()
        vg = ob.vertex_groups.new(name=bone)
        vg.add(range(len(ob.data.vertices)), 1.0, 'REPLACE')
    elif src:
        ob.vertex_groups.clear()
        for g in src.vertex_groups: ob.vertex_groups.new(name=g.name)
        dt = ob.modifiers.new('pesos', 'DATA_TRANSFER')
        dt.object = src; dt.use_vert_data = True; dt.data_types_verts = {'VGROUP_WEIGHTS'}
        dt.vert_mapping = 'POLYINTERP_NEAREST'
        dt.layers_vgroup_select_src = 'ALL'; dt.layers_vgroup_select_dst = 'NAME'
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.modifier_apply(modifier=dt.name)
    if not any(m.type == 'ARMATURE' for m in ob.modifiers):
        am = ob.modifiers.new('Armature', 'ARMATURE'); am.object = RIG
    return ob

# ------------------------------------------------------------------ base: el explorador sin sus accesorios
KEEP = ('Cuerpo', 'Cabeza', 'Oreja', 'OrejaIn', 'Esclera', 'Iris', 'Pupila', 'Brillo', 'Pestana', 'Ceja', 'Boca',
        'ManoL', 'ManoR', 'Camiseta', 'Pantalon', 'BajoL', 'BajoR', 'ZapatillaL', 'ZapatillaR', 'SuelaL', 'SuelaR',
        'Cordon', 'Lengueta', 'SwooshOriginal')

def base():
    global RIG
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=SRC)
    RIG = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    for o in list(bpy.data.objects):
        if o.type == 'ARMATURE': continue
        if o.type != 'MESH' or not o.name.split('.')[0] in KEEP:
            bpy.data.objects.remove(o, do_unlink=True)
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        idx = [i for i, s in enumerate(o.material_slots) if s.material and s.material.name == 'Contorno']
        if idx:
            bm = bmesh.new(); bm.from_mesh(o.data)
            bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in idx], context='FACES')
            bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
            bm.to_mesh(o.data); bm.free()
    bpy.context.view_layer.update()
    O = bpy.data.objects
    head = O['Cabeza']; hmn, hmx = bbox(head)
    eyes = sorted([O[n] for n in O.keys() if n.startswith('Esclera')], key=lambda o: bbox(o)[0].x)
    E = [(bbox(e)[0] + bbox(e)[1]) / 2 for e in eyes]
    mouth = O['Boca']; mmn, mmx = bbox(mouth)
    pmn, pmx = bbox(O['Pantalon']); cmn, cmx = bbox(O['Camiseta'])
    return dict(hc=(hmn + hmx) / 2, hr=(hmx - hmn) / 2, hmin=hmn, hmax=hmx, eyes=E, mouth=(mmn + mmx) / 2,
                pant=(pmn, pmx), shirt=(cmn, cmx))

def arm_radius(bone):
    """Grosor del brazo del cuerpo alrededor de un hueso (para hacer mangas que lo tapen)."""
    body = bpy.data.objects['Cuerpo']; g = body.vertex_groups.get(bone)
    a, b = bone_pts(bone); ax = (b - a).normalized(); ds = []
    for v in body.data.vertices:
        w = next((x.weight for x in v.groups if x.group == g.index), 0)
        if w > .6:
            p = body.matrix_world @ v.co - a; t = p.dot(ax)
            if 0 < t < (b - a).length: ds.append((p - ax * t).length)
    ds.sort()
    return ds[int(len(ds) * .75)] if ds else .045

# ------------------------------------------------------------------ piezas
def hair_cap(B, M, front=.32, back=-.8, puff=1.12, name='PeloCasco'):
    hc, hr = B['hc'], B['hr']
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=24, radius=1)
    def keep(v):
        x, y, z = v.co
        return z > front or (y > -.2 and z > -.25) or (y > .35 and z > back)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not keep(v)], context='VERTS')
    M4 = Matrix.Translation(hc + Vector((0, hr.y * .06, hr.z * .06))) @ Matrix.Diagonal((hr.x * puff, hr.y * puff, hr.z * puff, 1))
    bmesh.ops.transform(bm, matrix=M4, verts=bm.verts)
    ob = new_obj(name, bm, M)
    s = ob.modifiers.new('grosor', 'SOLIDIFY'); s.thickness = .012; s.offset = -1
    return bind(ob, 'head')

def bangs(B, M, n=7, span=.8, length=.07, side_sweep=0.0, name='Flequillo'):
    hc, hr, ez = B['hc'], B['hr'], B['eyes'][0].z
    top_z = hc.z + hr.z * .55
    bot_z = max(ez + .035, top_z - length)
    out = []
    for i in range(n):
        t = (i / (n - 1) - .5) * 2 if n > 1 else 0
        x = hc.x + t * hr.x * span
        ang = t * .9
        y = hc.y - hr.y * 1.06 * math.cos(ang * .55)
        p0 = Vector((x, y + .02, top_z + .02))
        p1 = Vector((x + t * .02 + side_sweep, y - .012, bot_z + abs(t) * .02))
        out.append(bind(cone(f'{name}{i}', p0, p1, .03 - abs(t) * .006, M), 'head'))
    return out

def spikes(B, M, dirs, length=.11, r=.04, name='Punta'):
    hc, hr = B['hc'], B['hr']
    for i, (az, el, k) in enumerate(dirs):
        a, e = math.radians(az), math.radians(el)
        d = Vector((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)))
        base = hc + Vector((d.x * hr.x, d.y * hr.y, d.z * hr.z)) * .95 + Vector((0, hr.y * .06, hr.z * .06))
        tip = base + (d + Vector((0, .35, .25))).normalized() * length * k
        bind(cone(f'{name}{i}', base, tip, r, M), 'head')

def long_hair(B, M, bottom=1.22, width=1.1, depth=.6, sides=True, name='Melena'):
    hc, hr = B['hc'], B['hr']
    top = hc.z + hr.z * .4
    c = Vector((hc.x, hc.y + hr.y * .55, (top + bottom) / 2))
    bind(ellipsoid(name, c, (hr.x * width, hr.y * depth, (top - bottom) / 2), M), 'head')
    if sides:
        for s in (-1, 1):
            p0 = Vector((hc.x + s * hr.x * .92, hc.y - hr.y * .15, hc.z + hr.z * .1))
            p1 = Vector((hc.x + s * hr.x * 1.0, hc.y - hr.y * .05, bottom + .1))
            bind(capsule(f'{name}Lado{s}', p0, p1, .035, M), 'head')

def bun(B, M, up=.55, back=.75, r=.075):
    hc, hr = B['hc'], B['hr']
    c = hc + Vector((0, hr.y * back, hr.z * up))
    bind(ellipsoid('Mono', c, (r, r * .9, r * .85), M), 'head')

def ponytail(B, M, n=6, length=.42, r=.055, name='Coleta'):
    hc, hr = B['hc'], B['hr']
    p = hc + Vector((0, hr.y * 1.05, hr.z * .35))
    bind(ellipsoid(name + 'Base', p, (r * .9, r * .9, r * .9), M), 'head')
    for i in range(n):
        t = (i + 1) / n
        q = p + Vector((0, .05 + math.sin(t * 2.2) * .07, -length * t))
        bind(ellipsoid(f'{name}{i}', q, (r * (1 - t * .55), r * (1 - t * .55), length / n * .9), M), 'head')

def braid(B, M, n=7, length=.4, r=.035):
    hc, hr = B['hc'], B['hr']
    p = hc + Vector((0, hr.y * 1.0, -hr.z * .1))
    for i in range(n):
        t = i / n
        q = p + Vector(((-1) ** i * .008, .03 + t * .02, -length * t))
        bind(ellipsoid(f'Trenza{i}', q, (r * (1 - t * .3), r * (1 - t * .3), r * 1.15), M), 'head')

def glasses(B, M, lens=None):
    (l, r) = B['eyes']; hr = B['hr']
    rad = max(.026, abs(r.x - l.x) * .42)
    for i, e in enumerate((l, r)):
        c = e + Vector((0, -.022, 0))
        bind(ring(f'Gafas{i}', c, rad, rad * .82, .0045, M, rot=Matrix.Rotation(math.pi / 2, 4, 'X'), seg=28), 'head')
        if lens:
            bind(ellipsoid(f'Cristal{i}', c + Vector((0, .002, 0)), (rad, .002, rad * .82), lens), 'head')
        s = 1 if e.x > (l.x + r.x) / 2 else -1
        a = c + Vector((s * rad, 0, 0)); b = Vector((B['hc'].x + s * hr.x * 1.0, B['hc'].y + hr.y * .1, c.z + .005))
        bind(tube(f'Patilla{i}', a, b, .0035, .0035, M, seg=6), 'head')
    bind(tube('Puente', l + Vector((rad, -.022, .006)), r + Vector((-rad, -.022, .006)), .004, .004, M, seg=6), 'head')

def beard(B, M):
    hc, hr, mo = B['hc'], B['hr'], B['mouth']
    c = Vector((hc.x, hc.y - hr.y * .62, B['hmin'].z + .005))
    bind(ellipsoid('Barba', c, (hr.x * .78, hr.y * .5, .11), M), 'head')
    for s in (-1, 1):
        a = mo + Vector((s * .004, -.012, .014)); b = mo + Vector((s * .05, -.004, -.004))
        bind(capsule(f'Bigote{s}', a, b, .011, M), 'head')

def headband(B, M, z=.42, name='Cinta'):
    hc, hr = B['hc'], B['hr']
    c = hc + Vector((0, hr.y * .06, hr.z * z))
    k = math.sqrt(max(.2, 1 - z * z))
    rot = Matrix.Rotation(math.radians(-12), 4, 'X')
    return bind(ring(name, c, hr.x * 1.13 * k + .012, hr.y * 1.13 * k + .012, .012, M, rot=rot), 'head')

def leaf_crown(B, M, n=9):
    hc, hr = B['hc'], B['hr']
    z = hc.z + hr.z * .45
    for i in range(n):
        a = math.pi + (i / (n - 1) - .5) * math.pi * 1.4   # por delante y los lados
        d = Vector((math.sin(a), math.cos(a), 0))
        p = Vector((hc.x + d.x * hr.x * 1.08, hc.y + d.y * hr.y * 1.08, z + .02))
        rot = look_rot(d + Vector((0, 0, 1.6))) @ Matrix.Rotation(a, 4, 'Z')
        bind(ellipsoid(f'Hoja{i}', p, (.022, .006, .045), M, rot=rot, seg=12, ring=8), 'head')

def sleeves(B, M, long=True, extra=.008, cuff=None):
    for s in ('L', 'R'):
        a, b = bone_pts('upperarm.' + s); r = arm_radius('upperarm.' + s) + extra
        end = b + (b - a).normalized() * r * .6 if long else a + (b - a) * .55
        bind(tube('Manga' + s, a - (b - a).normalized() * .02, end, r * 1.08, r * (1 if long else 1.06), M), 'upperarm.' + s)
        if not long and cuff:
            bind(ring('Puno' + s, end, r * 1.07, r * 1.07, .007, cuff, rot=look_rot(b - a)), 'upperarm.' + s)
        if long:
            c, d = bone_pts('forearm.' + s); r2 = arm_radius('forearm.' + s) + extra
            bind(tube('Antebrazo' + s, c - (d - c).normalized() * r2, d, r, r2 * 1.05, M), 'forearm.' + s)
            if cuff:
                bind(ring('Puno' + s, d - (d - c).normalized() * .012, r2 * 1.1, r2 * 1.1, .009, cuff, rot=look_rot(d - c)), 'forearm.' + s)

def jacket(B, M, gap=.045, d=.016, name='Chaqueta'):
    sh = bpy.data.objects['Camiseta']
    ob = inflate_copy(sh, name, d, M)
    if gap:
        cx = (B['shirt'][0].x + B['shirt'][1].x) / 2; cy = (B['shirt'][0].y + B['shirt'][1].y) / 2
        delete_faces(ob, lambda c: abs(c.x - cx) < gap and c.y < cy and c.z < B['shirt'][1].z - .06)
    s = ob.modifiers.new('grosor', 'SOLIDIFY'); s.thickness = .006; s.offset = 1
    bind(ob)
    return ob

def tail(B, M, bottom=.45, flare=1.25, gap_deg=28, top=None, name='Faldon'):
    pmn, pmx = B['pant']
    cx, cy = (pmn.x + pmx.x) / 2, (pmn.y + pmx.y) / 2
    top = top or B['shirt'][0].z + .06
    rx0, ry0 = (pmx.x - pmn.x) / 2 * 1.03 + .02, (pmx.y - pmn.y) / 2 * .55 + .05
    bm = bmesh.new(); seg, rows = 40, 6; grid = []
    for j in range(rows + 1):
        t = j / rows; z = top + (bottom - top) * t; k = 1 + (flare - 1) * t
        row = []
        for i in range(seg + 1):
            a = math.radians(gap_deg) + (2 * math.pi - 2 * math.radians(gap_deg)) * i / seg   # abierto por delante (-Y)
            row.append(bm.verts.new((cx + math.sin(a) * rx0 * k, cy - math.cos(a) * ry0 * k, z)))
        grid.append(row)
    for j in range(rows):
        for i in range(seg):
            bm.faces.new((grid[j][i], grid[j + 1][i], grid[j + 1][i + 1], grid[j][i + 1]))
    bm.normal_update()
    ob = new_obj(name, bm, M)
    s = ob.modifiers.new('grosor', 'SOLIDIFY'); s.thickness = .008; s.offset = 0
    return bind(ob, 'hips')

def belt(B, M, buckle=None, z=None):
    pmn, pmx = B['pant']
    z = z or B['shirt'][0].z + .01
    cx, cy = (pmn.x + pmx.x) / 2, (pmn.y + pmx.y) / 2
    rx, ry = (pmx.x - pmn.x) / 2 * .98 + .012, (pmx.y - pmn.y) / 2 * .55 + .035
    bind(ring('Cinturon', Vector((cx, cy, z)), rx, ry, .014, M), 'hips')
    if buckle:
        bind(ellipsoid('Hebilla', Vector((cx, cy - ry - .012, z)), (.024, .008, .018), buckle), 'hips')

def collar(B, M, r=1.0, name='Cuello'):
    a, b = bone_pts('neck'); z = a.z + .03
    c = Vector((a.x, a.y + .005, z))
    bind(ring(name, c, .075 * r, .065 * r, .02, M, rot=Matrix.Rotation(math.radians(-8), 4, 'X')), 'chest')

def scarf(B, M):
    collar(B, M, r=1.18, name='Bufanda')
    a, _ = bone_pts('neck')
    bind(capsule('BufandaCola', a + Vector((.06, .03, .0)), a + Vector((.14, .14, -.22)), .03, M), 'chest')

def front_y(x, z, r=.03):
    """Punto más adelantado de la ropa del torso en (x, z), para pegar emblemas encima."""
    ys = []
    for n in ('Chaqueta', 'Camiseta'):
        ob = bpy.data.objects.get(n)
        if not ob: continue
        for v in ob.data.vertices:
            p = ob.matrix_world @ v.co
            if abs(p.x - x) < r and abs(p.z - z) < r: ys.append(p.y)
    return min(ys) - .006 if ys else B_SHIRT_MIN_Y

def emblem(B, M, shape='disc', side=1):
    cmn, cmx = B['shirt']
    x, z = cmn.x + (cmx.x - cmn.x) * (.5 + side * .2), cmx.z - .16
    global B_SHIRT_MIN_Y; B_SHIRT_MIN_Y = cmn.y - .012
    p = Vector((x, front_y(x, z), z))
    if shape == 'disc':
        bind(ellipsoid('Emblema', p, (.03, .008, .03), M), 'chest')
    elif shape == 'bolt':
        pts = [(-.012, .03), (.012, .004), (-.006, .002), (.014, -.03)]
        for i in range(3):
            a = p + Vector((pts[i][0], 0, pts[i][1])); b = p + Vector((pts[i + 1][0], 0, pts[i + 1][1]))
            bind(capsule(f'Rayo{i}', a, b, .007, M), 'chest')
    elif shape == 'flame':
        for i, (dx, h) in enumerate(((-.014, .035), (0, .055), (.014, .035))):
            bind(cone(f'Llama{i}', p + Vector((dx, 0, -.02)), p + Vector((dx * 1.2, -.004, -.02 + h)), .013, M), 'chest')
    elif shape == 'drop':
        bind(ellipsoid('Gota', p, (.02, .008, .026), M), 'chest')
        bind(cone('GotaPunta', p + Vector((0, 0, .015)), p + Vector((0, -.002, .048)), .014, M), 'chest')
    elif shape == 'leaf':
        bind(ellipsoid('Hoja', p, (.018, .007, .034), M, rot=Matrix.Rotation(.5, 4, 'Y')), 'chest')
    elif shape == 'rock':
        bind(ellipsoid('Roca', p, (.03, .01, .025), M, seg=6, ring=4), 'chest')
    elif shape == 'wind':
        for i in range(3):
            bind(ring(f'Viento{i}', p + Vector((0, 0, (i - 1) * .018)), .022 - i * .004, .006, .004, M), 'chest')

def medallion(B, M, gem):
    cmn, cmx = B['shirt']
    p = Vector(((cmn.x + cmx.x) / 2, cmn.y - .02, cmx.z - .2))
    bind(ring('Cadena', Vector((p.x, p.y + .07, cmx.z - .1)), .085, .075, .004, M, rot=Matrix.Rotation(math.radians(-55), 4, 'X')), 'chest')
    bind(ellipsoid('Medallon', p, (.038, .01, .038), M), 'chest')
    bind(ellipsoid('Gema', p + Vector((0, -.009, 0)), (.016, .006, .016), gem), 'chest')

def pauldron(B, M, side='L'):
    a, b = bone_pts('upperarm.' + side)
    bind(ellipsoid('Hombrera' + side, a + Vector((0, 0, .02)), (.075, .07, .05), M, seg=8, ring=6), 'upperarm.' + side)

def decimate(lim=600, special={'Cabeza': 1800, 'Cuerpo': 1100, 'PeloCasco': 1100, 'Camiseta': 700,
                               'Brillo': 60, 'Pupila': 120, 'Iris': 200, 'Esclera': 220, 'Pestana': 260, 'Ceja': 150, 'Oreja': 260, 'Boca': 150}):
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        n = len(o.data.vertices); L = special.get(o.name.split('.')[0], lim)
        if n > L:
            d = o.modifiers.new('dec', 'DECIMATE'); d.ratio = max(.05, L / n)
            bpy.context.view_layer.objects.active = o
            while o.modifiers[0] != d: bpy.ops.object.modifier_move_up(modifier='dec')

# ------------------------------------------------------------------ personajes
def paint(L):
    recolor('Piel', L['skin'], rough=.55)
    recolor('Camiseta', L['shirt2'] if L.get('coat') or L.get('jacket') else L['shirt'], rough=.75)
    recolor('Pantalon', L['pants'], rough=.8)
    recolor('Zapatilla', L['shoes'], rough=.5)
    recolor('Suela', L.get('sole', '#e8e4dc'), rough=.6)
    recolor('Acento', L['shirt2'], rough=.5)
    recolor('Pelo', L['hair'], rough=.55)
    recolor('Iris', L.get('iris', '#7a4a20'), rough=.2)

CHARS = {
    # Madre del protagonista: melena caoba, blusa rosa con cuello blanco
    'mom': dict(skin='#f3c9a0', hair='#8a4a2a', shirt='#e88aa0', shirt2='#ffffff', pants='#6a4a7a', shoes='#333333', iris='#5a3a20',
                build=lambda B, M: (hair_cap(B, M['hair']), bangs(B, M['hair'], n=6, side_sweep=.015), long_hair(B, M['hair'], bottom=1.18),
                                    sleeves(B, M['shirt'], long=False), collar(B, M['shirt2']), belt(B, M['pants2']))),
    # Investigadora Nara (abuela de Kael): bata blanca, gafas, moño
    'nara': dict(skin='#f6d0a8', hair='#2b2b48', shirt='#ffffff', shirt2='#6fd0c8', pants='#3a4a6a', shoes='#333333', iris='#3a5a8a', coat=1,
                 build=lambda B, M: (hair_cap(B, M['hair']), bangs(B, M['hair'], n=5, span=.7, length=.05), bun(B, M['hair']),
                                     jacket(B, M['coat'], gap=.05), sleeves(B, M['coat'], cuff=M['shirt2']), tail(B, M['coat'], bottom=.42),
                                     glasses(B, M['frame']), collar(B, M['shirt2'], name='CuelloInterior'))),
    # Kael, el rival: pelo rojo de punta, chaqueta oscura con ribete rojo
    'kael': dict(skin='#efc39b', hair='#d4492f', shirt='#2a2a38', shirt2='#d4492f', pants='#454555', shoes='#111111', iris='#a03020', jacket=1,
                 build=lambda B, M: (hair_cap(B, M['hair'], puff=1.1), bangs(B, M['hair'], n=5, length=.065),
                                     spikes(B, M['hair'], [(180, 55, 1), (150, 40, 1.1), (210, 40, 1.1), (120, 15, .9), (240, 15, .9),
                                                           (0, 30, 1.0), (40, 20, 1.0), (320, 20, 1.0), (180, 80, .9), (90, 0, .7), (270, 0, .7)]),
                                     jacket(B, M['shirt'], gap=.06), sleeves(B, M['shirt'], cuff=M['shirt2']), collar(B, M['shirt2']),
                                     belt(B, M['leather'], buckle=M['metal']))),
    # Guardiana Petra (Tierra): trenza, cinta en la frente, chaleco y hombrera de roca
    'petra': dict(skin='#c98d62', hair='#6a4a2a', shirt='#8a6a4a', shirt2='#d0a060', pants='#4a3a2a', shoes='#222222', iris='#6a4a20', jacket=1,
                  build=lambda B, M: (hair_cap(B, M['hair']), bangs(B, M['hair'], n=6, length=.05), braid(B, M['hair']), headband(B, M['shirt2']),
                                      jacket(B, M['shirt'], gap=.05), sleeves(B, M['shirt2'], long=False, cuff=M['shirt']), pauldron(B, M['rock']),
                                      belt(B, M['leather'], buckle=M['rock']), emblem(B, M['rock'], 'rock'))),
    # Guardián Maren (Agua): pelo azul peinado de lado, chaqueta azul
    'maren': dict(skin='#e2b088', hair='#1a5a9a', shirt='#2a7ad8', shirt2='#bfe4ff', pants='#1a3a6a', shoes='#222222', iris='#2a6ab8', jacket=1,
                  build=lambda B, M: (hair_cap(B, M['hair']), bangs(B, M['hair'], n=6, length=.06, side_sweep=.035),
                                      spikes(B, M['hair'], [(140, 20, .7), (170, 30, .7), (200, 20, .7)], length=.07, r=.035),
                                      jacket(B, M['shirt'], gap=.05), sleeves(B, M['shirt'], cuff=M['shirt2']), collar(B, M['shirt2']),
                                      emblem(B, M['gem'], 'drop'))),
    # Guardiana Silva (Planta): melena verde con corona de hojas
    'silva': dict(skin='#f3c9a0', hair='#3a8a3a', shirt='#5ab04a', shirt2='#e8f8c0', pants='#3a5a2a', shoes='#222222', iris='#3a8a3a',
                  build=lambda B, M: (hair_cap(B, M['hair']), bangs(B, M['hair'], n=7, length=.06), long_hair(B, M['hair'], bottom=1.12),
                                      leaf_crown(B, M['leaf']), sleeves(B, M['shirt'], long=False, cuff=M['shirt2']), collar(B, M['shirt2']),
                                      tail(B, M['shirt'], bottom=.68, flare=1.12, gap_deg=0, name='Tunica'), belt(B, M['leather']),
                                      emblem(B, M['leaf'], 'leaf'))),
    # Guardián Volta (Eléctrico): pelo amarillo de punta, gafas, rayo en el pecho
    'volta': dict(skin='#efc39b', hair='#f0d020', shirt='#2a2a48', shirt2='#f0d020', pants='#2a2a38', shoes='#111111', iris='#c8a020', jacket=1,
                  build=lambda B, M: (hair_cap(B, M['hair'], puff=1.1), bangs(B, M['hair'], n=4, length=.05),
                                      spikes(B, M['hair'], [(180, 70, 1.3), (140, 45, 1.2), (220, 45, 1.2), (100, 20, 1.0), (260, 20, 1.0),
                                                            (180, 35, 1.2), (60, 25, .9), (300, 25, .9), (20, 45, .9), (340, 45, .9)], length=.13),
                                      glasses(B, M['frame'], lens=M['lens']), jacket(B, M['shirt'], gap=0), sleeves(B, M['shirt'], cuff=M['shirt2']),
                                      collar(B, M['shirt2']), emblem(B, M['bolt'], 'bolt', side=0))),
    # Guardiana Asha (Fuego): coleta roja, chaqueta negra con llama
    'asha': dict(skin='#c98d62', hair='#c02a1a', shirt='#2a1a1a', shirt2='#ff6a2a', pants='#3a1a1a', shoes='#111111', iris='#e05a10', jacket=1,
                 build=lambda B, M: (hair_cap(B, M['hair']), bangs(B, M['hair'], n=6, length=.06, side_sweep=-.02), ponytail(B, M['hair']),
                                     jacket(B, M['shirt'], gap=.06), sleeves(B, M['shirt'], cuff=M['shirt2']), collar(B, M['shirt2']),
                                     belt(B, M['leather'], buckle=M['metal']), emblem(B, M['flame'], 'flame'))),
    # Guardián Céfiro (Aire): pelo blanco azulado, abrigo celeste y bufanda
    'cefiro': dict(skin='#f6d0a8', hair='#e8f4ff', shirt='#9ad0f0', shirt2='#ffffff', pants='#6a9ac0', shoes='#dddddd', iris='#5ab0e0', coat=1,
                   build=lambda B, M: (hair_cap(B, M['hair']), bangs(B, M['hair'], n=6, length=.07, side_sweep=.03),
                                       spikes(B, M['hair'], [(150, 10, .8), (210, 10, .8), (180, 25, .8)], length=.08, r=.035),
                                       jacket(B, M['shirt'], gap=.05), sleeves(B, M['shirt'], cuff=M['shirt2']), tail(B, M['shirt'], bottom=.38, flare=1.35),
                                       scarf(B, M['shirt2']), emblem(B, M['gem'], 'wind'))),
    # Maestro del Domo: pelo y barba blancos, túnica morada con ribetes dorados y medallón
    'master': dict(skin='#d8a880', hair='#e8e8e8', shirt='#2a2440', shirt2='#e8c060', pants='#1a1830', shoes='#111111', iris='#8a6ad8', coat=1,
                   build=lambda B, M: (hair_cap(B, M['hair'], front=.4), bangs(B, M['hair'], n=5, span=.6, length=.04), long_hair(B, M['hair'], bottom=1.3, sides=False),
                                       beard(B, M['hair']), jacket(B, M['shirt'], gap=.03), sleeves(B, M['shirt'], cuff=M['shirt2'], extra=.025),
                                       tail(B, M['shirt'], bottom=.1, flare=1.45, gap_deg=12, name='Tunica'), belt(B, M['shirt2']),
                                       medallion(B, M['gold'], M['gem']))),
}

def build(cid):
    L = CHARS[cid]
    B = base()
    paint(L)
    M = dict(
        hair=bpy.data.materials['Pelo'],
        shirt=get_mat('Ropa', L['shirt'], rough=.7), shirt2=get_mat('Ribete', L['shirt2'], rough=.55),
        coat=get_mat('Bata', L['shirt'], rough=.7), pants2=get_mat('Faja', L['pants'], rough=.7),
        leather=get_mat('Cuero', '#4a2e1a', rough=.6), metal=get_mat('Metal', '#c8ccd4', rough=.3, metal=.6),
        frame=get_mat('Montura', '#2a2a40', rough=.4), lens=get_mat('Lente', '#9ad8ff', rough=.1, emis='#9ad8ff', emis_k=.3),
        rock=get_mat('Roca', '#8a7a68', rough=.9), leaf=get_mat('Hojas', '#4fae4a', rough=.6),
        gem=get_mat('Gema', L['shirt2'] if cid not in ('master',) else '#b08aff', rough=.15, emis=L['shirt2'] if cid != 'master' else '#b08aff', emis_k=.6),
        bolt=get_mat('Rayo', '#f0d020', rough=.3, emis='#f0d020', emis_k=.8), flame=get_mat('Llama', '#ff6a2a', rough=.3, emis='#ff6a2a', emis_k=.8),
        gold=get_mat('Oro', '#e8c060', rough=.35, metal=.5),
    )
    L['build'](B, M)
    decimate()
    os.makedirs(OUT_GLB, exist_ok=True); os.makedirs(OUT_BLEND, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(os.path.join(OUT_BLEND, cid + '.blend')))
    for m in bpy.data.materials:
        if m.node_tree:
            for n in list(m.node_tree.nodes):
                if n.type == 'NORMAL_MAP': m.node_tree.nodes.remove(n)
    out = os.path.abspath(os.path.join(OUT_GLB, 'npc_' + cid + '.glb'))
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_animations=False, export_apply=True,
                              export_skins=True, export_cameras=False, export_lights=False, export_texcoords=False, export_yup=True)
    print('OK', cid, out, sum(len(o.data.vertices) for o in bpy.data.objects if o.type == 'MESH'), 'vertices (antes de reducir)')

for cid in (ONLY or CHARS.keys()):
    build(cid)
