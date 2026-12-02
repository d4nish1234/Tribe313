# Renders one animation from the built exercises.glb, with its props and camera from tribe313.json.
#
#   blender -b -P render.py -- <glb> <spec.json> <id> <outdir> <mode> [times]
#
# mode: all     every STEP-th frame of the loop (default STEP=2: 15 fps), 360 px wide, 4:3
#       keys    one frame at each time in [times] (comma-separated seconds), for checking poses
#       poster  one square frame at the exercise's "poster" time, for the list thumbnail
#       probe   prints hand/foot/pelvis positions at [times] (metres, z up), renders nothing
#
# Exercise fields read here (the builder ignores them):
#   "camera": {"az": deg from the figure's left side towards its front (its head when lying face down), "el": deg up}
#   "poster": seconds into the loop for the thumbnail
#   "props":  list of {"type": ...} (see PROPS below)
import bpy, sys, os, math, json
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:]
glb, spec_path, ex_id, out, mode = argv[:5]
times = [float(x) for x in argv[5].split(',')] if len(argv) > 5 and argv[5] else []
FPS = 30
ex = next(e for e in json.load(open(spec_path))['exercises'] if e['id'] == ex_id)
cam_spec = ex.get('camera', {})

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glb)
sc = bpy.context.scene
rig = next(o for o in sc.objects if o.type == 'ARMATURE')
act = bpy.data.actions[ex_id]
rig.animation_data_create(); rig.animation_data.action = act
if act.slots: rig.animation_data.action_slot = act.slots[0]
start, end = int(act.frame_range[0]), int(act.frame_range[1])
# Only the mannequin counts for framing and contacts; the GLB's other mesh is desk-break's
# computer mouse, scaled to nothing on its own bone, which is never used here.
figure = [o for o in sc.objects if o.type == 'MESH' and o.name.startswith('mannequin')]
for o in sc.objects:
    if o.type == 'MESH' and o not in figure: o.hide_render = True

def frame_of(t): return 1 + round(t * FPS)

def bone_pt(name, at=0.5):
    """World point along a pose bone: 0 = head (joint), 1 = tail."""
    pb = rig.pose.bones[name]
    return rig.matrix_world @ pb.head.lerp(pb.tail, at)

def hands():
    return bone_pt('handL', 0.4), bone_pt('handR', 0.4)

def mesh_points(step=7):
    dg = bpy.context.evaluated_depsgraph_get(); pts = []
    for m in figure:
        ev = m.evaluated_get(dg); me = ev.to_mesh()
        # skip the unused mouse, collapsed onto the world origin
        pts += [w for w in (ev.matrix_world @ v.co for v in list(me.vertices)[::step]) if w.length > 0.002]
        ev.to_mesh_clear()
    return pts

# ---------------------------------------------------------------- materials and shapes
def mat(name, rgb, rough=0.6, metal=0.0):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*rgb, 1); p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    return m
STEEL = lambda: mat('steel', (0.32, 0.33, 0.35), 0.35, 0.8)
BLACK = lambda: mat('black', (0.05, 0.05, 0.055), 0.7)
PAD = lambda: mat('pad', (0.08, 0.09, 0.1), 0.5)
WALL = lambda: mat('wall', (0.88, 0.88, 0.86), 0.9)
GREEN = lambda: mat('green', (0.12, 0.24, 0.17), 0.5)       # the app's forest green
LINE = lambda: mat('line', (0.97, 0.97, 0.95), 0.8)

def box(size, loc, m, name='box'):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc); o = bpy.context.object
    o.scale = size; o.name = name; o.data.materials.append(m); return o

def cyl(r, depth, m, name='cyl', verts=24):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, vertices=verts); o = bpy.context.object
    o.name = name; o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o

def place_between(o, a, b):
    """Point a unit-depth cylinder from a to b."""
    d = b - a
    o.location = (a + b) / 2
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    o.scale = (1, 1, max(d.length, 1e-4))

def stick(r, m, name='stick'):
    return cyl(r, 1, m, name, 12)

def dumbbell(m_bar, m_plate, name):
    """Handle along local X, plates at both ends, parented to an empty."""
    root = bpy.data.objects.new(name, None); sc.collection.objects.link(root)
    h = cyl(0.016, 0.16, m_bar, name + '-h'); h.rotation_euler = (0, math.pi / 2, 0); h.parent = root
    for s in (-1, 1):
        p = cyl(0.07, 0.05, m_plate, name + '-p'); p.rotation_euler = (0, math.pi / 2, 0); p.location = (s * 0.1, 0, 0); p.parent = root
    return root

# ---------------------------------------------------------------- props
# Each builder makes its objects once and returns an update(frame) that moves them, or None if fixed.
# The figure faces -Y in Blender (glTF +Z forward), its left is +X, up is +Z.
def prop_wall(p):
    side = p.get('side', 'front'); gap = p.get('gap', 0.0)
    sc.frame_set(frame_of(p.get('at', 0)))
    if side == 'front':      # from the toes (the most forward point near the floor), minus the gap
        y = min(v.y for v in mesh_points(2) if v.z < 0.08) - gap - 0.06
    else:                    # touching the back at that moment
        y = max(v.y for v in mesh_points(3)) + gap + 0.06
    w = box((3, 0.12, 2.6), (0, y, 1.3), WALL(), 'wall')
    w.visible_shadow = False      # its shadow would cover the figure
    return None

def prop_line(p):
    sc.frame_set(1)
    y = min(v.y for v in mesh_points(2) if v.z < 0.08) - 0.03
    box((1.2, 0.05, 0.004), (0, y, 0.002), LINE(), 'line')
    return None

def prop_pullbar(p):
    sc.frame_set(frame_of(p.get('at', 0)))
    a, b = hands(); z = (a.z + b.z) / 2 + 0.01; y = (a.y + b.y) / 2
    bar = cyl(0.016, 1.5, STEEL(), 'pullbar'); bar.rotation_euler = (0, math.pi / 2, 0); bar.location = (0, y, z)
    for s in (-1, 1):
        post = cyl(0.03, z + 0.15, BLACK(), 'post'); post.location = (s * 0.72, y, (z + 0.15) / 2)
    return None

def prop_dumbbells(p):
    dl, dr = dumbbell(STEEL(), BLACK(), 'dbL'), dumbbell(STEEL(), BLACK(), 'dbR')
    def upd(f):
        for o, hand in ((dl, 'handL'), (dr, 'handR')):
            c = bone_pt(hand, 0.45); o.location = c
            # handle runs front-to-back through the fist
            o.rotation_euler = (0, 0, math.pi / 2)
    return upd

def prop_barbell(p):
    root = bpy.data.objects.new('barbell', None); sc.collection.objects.link(root)
    bar = cyl(0.014, 2.0, STEEL(), 'bb'); bar.rotation_euler = (0, math.pi / 2, 0); bar.parent = root
    for s in (-1, 1):
        for k, (r, w) in enumerate(((0.225, 0.05), (0.2, 0.04))):
            pl = cyl(r, w, BLACK(), 'plate', 32); pl.rotation_euler = (0, math.pi / 2, 0)
            pl.location = (s * (0.72 + k * 0.05), 0, 0); pl.parent = root
    def upd(f):
        a, b = hands(); root.location = (a + b) / 2
    return upd

def prop_trapbar(p):
    root = bpy.data.objects.new('trapbar', None); sc.collection.objects.link(root)
    # hexagon frame around the lifter, handles at the hands, sleeves with plates out to the sides
    R = 0.42
    pts = [Vector((R * math.cos(math.radians(a)), R * math.sin(math.radians(a)) * 0.95, 0)) for a in range(0, 360, 60)]
    for i in range(6):
        s = stick(0.016, STEEL(), 'hex'); place_between(s, pts[i], pts[(i + 1) % 6]); s.parent = root
    for sx in (-1, 1):
        sl = cyl(0.025, 0.45, STEEL(), 'sleeve'); sl.rotation_euler = (0, math.pi / 2, 0); sl.location = (sx * (R + 0.2), 0, 0); sl.parent = root
        for k in range(2):
            pl = cyl(0.225, 0.05, BLACK(), 'plate', 32); pl.rotation_euler = (0, math.pi / 2, 0)
            pl.location = (sx * (R + 0.08 + k * 0.055), 0, 0); pl.parent = root
    def upd(f):
        a, b = hands(); c = (a + b) / 2
        root.location = (c.x, c.y, c.z)
    return upd

def prop_bench(p):
    sc.frame_set(frame_of(p.get('at', 0)))
    pts = mesh_points(3)
    pel = bone_pt('hips', 0)
    head = 1 if bone_pt('neck', 0).y > pel.y else -1        # which way along Y the head lies
    y0 = pel.y - head * 0.25; y1 = pel.y + head * 0.95       # from under the hips to under the head
    lo_y, hi_y = min(y0, y1), max(y0, y1)
    top = min(v.z for v in pts if abs(v.x) < 0.15 and lo_y < v.y < hi_y)
    box((0.3, abs(y1 - y0), 0.08), (0, (y0 + y1) / 2, top - 0.04), PAD(), 'pad')
    for yy in (y0 + head * 0.1, y1 - head * 0.1):
        box((0.06, 0.06, top - 0.08), (0, yy, (top - 0.08) / 2), BLACK(), 'leg')
    return None

def prop_sled(p):
    root = bpy.data.objects.new('sled', None); sc.collection.objects.link(root)
    box((0.6, 0.7, 0.06), (0, -0.35, 0.03), BLACK(), 'base').parent = root
    for sx in (-1, 1):
        s = stick(0.02, STEEL(), 'post'); place_between(s, Vector((sx * 0.25, 0, 0.05)), Vector((sx * 0.25, 0, 1.15))); s.parent = root
        sk = box((0.05, 0.8, 0.03), (sx * 0.28, -0.35, 0.015), STEEL(), 'skid'); sk.parent = root
    pin = cyl(0.025, 0.35, STEEL(), 'pin'); pin.location = (0, -0.45, 0.22); pin.parent = root
    for k in range(3):
        pl = cyl(0.225, 0.05, BLACK(), 'plate', 32); pl.location = (0, -0.45, 0.09 + k * 0.055); pl.parent = root
    def upd(f):
        a, b = hands(); c = (a + b) / 2
        root.location = (0, c.y - 0.02, 0)
    return upd

def prop_bike(p):
    sc.frame_set(1)
    pel = bone_pt('hips', 0)
    seat_z = min(v.z for v in mesh_points(3) if abs(v.y - pel.y) < 0.15 and abs(v.x) < 0.2)
    box((0.22, 0.3, 0.06), (0, pel.y + 0.02, seat_z - 0.03), PAD(), 'seat')
    fan_y = pel.y - 0.95; fan_z = 0.42
    fan = cyl(0.36, 0.14, mat('fan', (0.15, 0.15, 0.16), 0.4), 'fan', 40); fan.rotation_euler = (0, math.pi / 2, 0); fan.location = (0, fan_y, fan_z)
    beam = stick(0.035, BLACK(), 'beam'); place_between(beam, Vector((0, pel.y + 0.02, seat_z - 0.06)), Vector((0, fan_y, fan_z)))
    post = stick(0.035, BLACK(), 'seatpost'); place_between(post, Vector((0, pel.y + 0.02, seat_z - 0.06)), Vector((0, pel.y + 0.1, 0.02)))
    foot = stick(0.03, BLACK(), 'foot'); place_between(foot, Vector((0, pel.y + 0.25, 0.02)), Vector((0, fan_y - 0.25, 0.02)))
    pivot = Vector((0, fan_y + 0.15, fan_z + 0.3))
    arms = [stick(0.018, STEEL(), 'arm') for _ in range(2)]
    def upd(f):
        for s, h in zip(arms, hands()): place_between(s, Vector((h.x * 0.8, pivot.y, pivot.z)), h + Vector((0, 0, 0.05)))
    return upd

PROPS = {'wall': prop_wall, 'line': prop_line, 'pullbar': prop_pullbar, 'dumbbells': prop_dumbbells,
         'barbell': prop_barbell, 'trapbar': prop_trapbar, 'bench': prop_bench, 'sled': prop_sled, 'bike': prop_bike}

if mode == 'probe':
    for t in times:
        sc.frame_set(frame_of(t))
        a, b = hands()
        fl, fr = bone_pt('footL', 1), bone_pt('footR', 1)
        pel = bone_pt('hips', 0)
        print(f'PROBE t={t}: handL {tuple(round(x, 3) for x in a)} handR {tuple(round(x, 3) for x in b)} '
              f'footL {tuple(round(x, 3) for x in fl)} footR {tuple(round(x, 3) for x in fr)} pelvis {tuple(round(x, 3) for x in pel)}')
    sys.exit(0)

updaters = [u for u in (PROPS[p['type']](p) for p in ex.get('props', [])) if u]
props_fit = [o for o in sc.objects if o.type == 'MESH' and o not in figure and o.name.split('.')[0] not in ('wall', 'line', 'floor')]

def set_frame(f):
    sc.frame_set(f)
    for u in updaters: u(f)
    bpy.context.view_layer.update()

# ---------------------------------------------------------------- scene
bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0))
bpy.context.object.data.materials.append(mat('floor', (0.62, 0.64, 0.60), 0.9))
sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True
bg = sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.92, 0.92, 0.91, 1); bg.inputs[1].default_value = 0.6
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sc.collection.objects.link(sun)
sun.data.energy = 1.8; sun.rotation_euler = (math.radians(50), 0, math.radians(30)); sun.data.angle = math.radians(8)

# Frames to render, and every point the camera must keep in view across them.
if mode == 'all': frames = list(range(start, end, int(os.environ.get('STEP', '2'))))
elif mode == 'poster': frames = [frame_of(ex.get('poster', 0))]
else: frames = [frame_of(t) for t in times]
fit_frames = list(range(start, end + 1, 3)) if mode != 'poster' else frames
pts = []
for f in fit_frames:
    set_frame(f)
    pts += mesh_points()
    for o in props_fit:
        pts += [o.matrix_world @ Vector(c) for c in o.bound_box]
pts = [p for p in pts if p.z >= -0.01]

AZ = math.radians(cam_spec.get('az', 35)); EL = math.radians(cam_spec.get('el', 20))
d = Vector((math.cos(AZ) * math.cos(EL), -math.sin(AZ) * math.cos(EL), math.sin(EL)))
center = sum(pts, Vector()) / len(pts)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'
cam.location = center + d * 12
cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
bpy.context.view_layer.update()
inv = cam.matrix_world.inverted(); cs = [inv @ p for p in pts]
xs = [c.x for c in cs]; ys = [c.y for c in cs]
ASPECT = 1.0 if mode == 'poster' else 0.75
w = max(xs) - min(xs); h = max(ys) - min(ys)
cam.data.ortho_scale = max(w, h / ASPECT) * (1.03 if mode == 'poster' else 1.12)
cam.location = cam.matrix_world @ Vector(((max(xs) + min(xs)) / 2, (max(ys) + min(ys)) / 2, 0))

r = sc.render
r.engine = 'BLENDER_EEVEE'
size = 192 if mode == 'poster' else 360
r.resolution_x = size; r.resolution_y = int(size * ASPECT); r.resolution_percentage = 100
r.image_settings.file_format = 'PNG'
sc.view_settings.view_transform = 'Standard'
os.makedirs(out, exist_ok=True)
for i, f in enumerate(frames):
    set_frame(f)
    r.filepath = os.path.join(out, f'{mode}-{i:03d}.png')
    bpy.ops.render.render(write_still=True)
print('RENDERED', ex_id, len(frames), 'frames')
