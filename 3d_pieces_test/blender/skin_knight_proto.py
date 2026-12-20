import bpy, math
bpy.ops.wm.read_factory_settings(use_empty=True)
# skeleton: [(x,y,z,r)]
L = [
 (0, 0.02, 0.24, 0.170), (0, 0.03, 0.45, 0.150), (0, 0.05, 0.62, 0.130),
 (0, 0.05, 0.80, 0.112), (0, 0.03, 0.96, 0.102), (0, 0.00, 1.09, 0.100),
 (0, 0.00, 1.22, 0.092), (0, -0.05, 1.30, 0.078), (0, -0.14, 1.24, 0.070),
 (0, -0.20, 1.15, 0.062), (0, -0.245, 1.07, 0.052), (0, -0.262, 1.01, 0.040),
]
JAW = [ (0, 0.00, 1.09, 0.085), (0, -0.05, 1.02, 0.062), (0, -0.13, 0.975, 0.045), (0, -0.20, 0.955, 0.032) ]
EARS = [ ((0.050, -0.020, 1.33, 0.034), (0.060, -0.032, 1.41, 0.020), (0.064, -0.040, 1.475, 0.006)),
         ((-0.050, -0.020, 1.33, 0.034), (-0.060, -0.032, 1.41, 0.020), (-0.064, -0.040, 1.475, 0.006)) ]
verts = []; edges = []; radii = []
def add(p):
    verts.append(p[:3]); radii.append(p[3]); return len(verts) - 1
chain = [add(p) for p in L]
edges += [(chain[i], chain[i+1]) for i in range(len(chain) - 1)]
jaw = [add(p) for p in JAW]; edges.append((chain[5], jaw[0])); edges += [(jaw[i], jaw[i+1]) for i in range(len(jaw) - 1)]
for E in EARS:
    prev = chain[7]
    for p in E:
        k = add(p); edges.append((prev, k)); prev = k
me = bpy.data.meshes.new("horse"); me.from_pydata(verts, edges, []); me.update()
ob = bpy.data.objects.new("horse", me); bpy.context.scene.collection.objects.link(ob)
bpy.context.view_layer.objects.active = ob; ob.select_set(True)
sk = ob.modifiers.new("skin", "SKIN"); sk.use_smooth_shade = True
ob.data.skin_vertices[0].data.foreach_set("radius", [r for r in radii for _ in (0, 1)])
ss = ob.modifiers.new("sub", "SUBSURF"); ss.levels = 3; ss.render_levels = 3
sc = bpy.context.scene
sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'SINGLE'
sc.display.shading.single_color = (0.85, 0.82, 0.74)
sc.render.resolution_x = 900; sc.render.resolution_y = 1200
cd = bpy.data.cameras.new("c"); cam = bpy.data.objects.new("c", cd); sc.collection.objects.link(cam); sc.camera = cam
cd.type = 'ORTHO'; cd.ortho_scale = 1.75
tgt = bpy.data.objects.new("t", None); sc.collection.objects.link(tgt); tgt.location = (0, 0, 0.78)
con = cam.constraints.new('TRACK_TO'); con.target = tgt; con.track_axis = 'TRACK_NEGATIVE_Z'; con.up_axis = 'UP_Y'
for ang, name in [(90, "side"), (40, "q")]:
    a = math.radians(ang)
    cam.location = (3 * math.sin(a), -3 * math.cos(a), 1.05)
    sc.render.filepath = r"C:\Users\张化涛\AppData\Local\Temp\skin_horse_%s.png" % name
    bpy.ops.render.render(write_still=True)
dg = bpy.context.evaluated_depsgraph_get(); ev = ob.evaluated_get(dg); m = ev.to_mesh()
print("tris", sum(len(p.vertices) - 2 for p in m.polygons), "verts", len(m.vertices))
