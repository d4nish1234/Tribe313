# blender -b -P render.py -- <glb> <action> <outdir> <mode: keys|all> [keyTimes comma] [size]
import bpy, sys, os, math
from mathutils import Vector
argv = sys.argv[sys.argv.index('--') + 1:]
glb, action_name, out, mode = argv[:4]
key_times = [float(x) for x in argv[4].split(',')] if len(argv) > 4 and argv[4] else []
size = int(argv[5]) if len(argv) > 5 else 480
FPS = 30
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glb)
sc = bpy.context.scene
rig = next(o for o in sc.objects if o.type == 'ARMATURE')
act = bpy.data.actions[action_name]
rig.animation_data_create(); rig.animation_data.action = act
if act.slots: rig.animation_data.action_slot = act.slots[0]
start, end = int(act.frame_range[0]), int(act.frame_range[1])
# Bounds over the whole clip, to frame the camera once.
meshes = [o for o in sc.objects if o.type == 'MESH']
lo = Vector((1e9,) * 3); hi = Vector((-1e9,) * 3); pts = []
for f in range(start, end + 1, 3):
    sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    for m in meshes:
        ev = m.evaluated_get(dg); me = ev.to_mesh()
        for v in list(me.vertices)[::7]:
            w = ev.matrix_world @ v.co
            pts.append(w.copy())
            lo = Vector(map(min, lo, w)); hi = Vector(map(max, hi, w))
        ev.to_mesh_clear()
# Floor
bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, 0))
floor = bpy.context.object
fm = bpy.data.materials.new('floor'); fm.use_nodes = True
fm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.62, 0.64, 0.60, 1)
fm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.9
floor.data.materials.append(fm)
# World: the app's background #F6F6F4
sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True
bg = sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.92, 0.92, 0.91, 1); bg.inputs[1].default_value = 0.6
# Lights
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sc.collection.objects.link(sun)
sun.data.energy = 1.8; sun.rotation_euler = (math.radians(50), 0, math.radians(30)); sun.data.angle = math.radians(8)
# Camera from the figure's side (glTF +Y up becomes Blender +Z up; figure faces -Y after import? use X side)
lo.z = max(lo.z, 0.0)
center = (lo + hi) / 2
AZ = float(os.environ.get('AZ', '35')); EL = float(os.environ.get('EL', '22'))
long_y = (hi.y - lo.y) >= (hi.x - lo.x)
side = Vector((1, 0, 0)) if long_y else Vector((0, -1, 0))
along = Vector((0, -1, 0)) if long_y else Vector((-1, 0, 0))
d = (side * math.cos(math.radians(AZ)) + along * math.sin(math.radians(AZ)))
d = Vector((d.x * math.cos(math.radians(EL)), d.y * math.cos(math.radians(EL)), math.sin(math.radians(EL))))
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'
span = max(hi.x - lo.x, hi.y - lo.y)
cam.data.ortho_scale = span * 1.08
cam.location = center + d * 10
cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
# Fit: every sampled point of the whole clip inside the frame with a margin.
bpy.context.view_layer.update()
inv = cam.matrix_world.inverted()
cs = [inv @ p for p in pts if p.z >= -0.01]
xs = [c.x for c in cs]; ys = [c.y for c in cs]
ASPECT = float(os.environ.get('ASPECT', '0.75'))
w = max(xs) - min(xs); h = max(ys) - min(ys)
scale = max(w, h / ASPECT) * 1.12
cam.data.ortho_scale = scale
cam.location = cam.matrix_world @ Vector(((max(xs) + min(xs)) / 2, (max(ys) + min(ys)) / 2, 0))
r = sc.render
r.engine = 'BLENDER_EEVEE'
r.resolution_x = size; r.resolution_y = int(size * float(os.environ.get('ASPECT', '0.75'))); r.resolution_percentage = 100
r.film_transparent = False
r.image_settings.file_format = 'PNG'
sc.view_settings.view_transform = 'Standard'
os.makedirs(out, exist_ok=True)
frames = [1 + round(t * FPS) for t in key_times] if mode == 'keys' else list(range(start, end, int(os.environ.get('STEP', '2'))))
for i, f in enumerate(frames):
    sc.frame_set(f)
    r.filepath = os.path.join(out, f'{mode}-{i:03d}.png')
    bpy.ops.render.render(write_still=True)
print('RENDERED', len(frames), 'frames', start, end, 'bounds', tuple(round(x,2) for x in lo), tuple(round(x,2) for x in hi))
