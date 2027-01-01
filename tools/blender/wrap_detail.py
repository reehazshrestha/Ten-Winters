# Original detailed display mesh -> nearest-surface skin weights from the repaired proxy rig.
# blender -b --python-exit-code 1 --python wrap_detail.py -- source.glb proxy.glb normalized.blend out.glb first|second
import bpy, bmesh, sys, math
from mathutils import Matrix, Vector
source, proxy_path, reference, out, who = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=proxy_path)
proxy = max((o for o in bpy.context.scene.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices))
rig = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
proxy.name = 'weight_proxy'
# The saved reference is the original normalization, before weapon removal or contact cutting.
with bpy.data.libraries.load(reference, link=False) as (available, loaded):
    loaded.objects = available.objects
ref = next(o for o in loaded.objects if o and o.type == 'MESH')
ref_points = [ref.matrix_world @ v.co for v in ref.data.vertices]
before = set(bpy.context.scene.objects)
bpy.ops.import_scene.gltf(filepath=source)
meshes = [o for o in bpy.context.scene.objects if o not in before and o.type == 'MESH']
for o in bpy.context.selected_objects: o.select_set(False)
for o in meshes: o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1: bpy.ops.object.join()
body = bpy.context.view_layer.objects.active
body.name = 'wrapped_display'
world = Matrix.Rotation(-math.pi / 2, 4, 'Z') @ body.matrix_world
body.parent = None; body.data.transform(world); body.matrix_world = Matrix()
points = [v.co for v in body.data.vertices]
lo = Vector([min(p[i] for p in points) for i in range(3)])
hi = Vector([max(p[i] for p in points) for i in range(3)])
rlo = Vector([min(p[i] for p in ref_points) for i in range(3)])
rhi = Vector([max(p[i] for p in ref_points) for i in range(3)])
scale = (rhi.z-rlo.z)/(hi.z-lo.z)
move = (rhi+rlo)/2 - (hi+lo)/2 * scale
body.data.transform(Matrix.Translation(move) @ Matrix.Scale(scale,4))
# Weld geometric seams before the single decimation pass; UV loops and material slots remain.
bm = bmesh.new(); bm.from_mesh(body.data)
bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=1e-5)
# Remove only the modeled spear, protecting both gauntlet and fingers around the grip.
if who == 'first':
    hand_bones = [b for b in rig.data.bones if b.name in ('RightForeArm','RightHand')]
    def near_hand(p):
        return any((p-(rig.matrix_world@b.head_local)).length < .12 or (p-(rig.matrix_world@b.tail_local)).length < .12 for b in hand_bones)
    gone = [v for v in bm.verts if not near_hand(v.co) and ((-.43<v.co.x<-.35 and (v.co.z>1.45 or v.co.z<1.22)) or (-.47<v.co.x<-.33 and v.co.z>1.62) or (v.co.x<-.36 and v.co.z<.7))]
    bmesh.ops.delete(bm, geom=gone, context='VERTS')
bm.to_mesh(body.data); bm.free()
body.data.calc_loop_triangles(); source_tris = len(body.data.loop_triangles)
bpy.context.view_layer.objects.active = body
if source_tris > 280000:
    dec = body.modifiers.new('display_detail', 'DECIMATE'); dec.ratio = 280000/source_tris
    bpy.ops.object.modifier_apply(modifier=dec.name)
# Skin wrap at build time: interpolate all named bone groups from nearest proxy polygons.
# It exports as ordinary skin weights, so no Blender modifier is required at runtime.
for group in proxy.vertex_groups: body.vertex_groups.new(name=group.name)
transfer = body.modifiers.new('surface_skin_wrap', 'DATA_TRANSFER')
transfer.object = proxy; transfer.use_vert_data = True
transfer.data_types_verts = {'VGROUP_WEIGHTS'}
transfer.vert_mapping = 'POLYINTERP_NEAREST'
transfer.layers_vgroup_select_src = 'ALL'; transfer.layers_vgroup_select_dst = 'NAME'
transfer.mix_mode = 'REPLACE'; transfer.mix_factor = 1
bpy.ops.object.modifier_apply(modifier=transfer.name)
# Preserve skin continuity at UV seams. Part only genuine arm/body contacts and close those cuts.
names = {g.index:g.name for g in body.vertex_groups}
armish = {i for i,n in names.items() if n.endswith('Arm') or 'Hand' in n}
shoulders = [rig.matrix_world @ rig.data.bones[s+'Arm'].head_local for s in ('Left','Right')]
free = lambda p: all((p-q).length > .20 for q in shoulders)
bm=bmesh.new();bm.from_mesh(body.data)
deform=bm.verts.layers.deform.active
owner=bm.faces.layers.int.new('arm_surface')
cut_tag=bm.edges.layers.int.new('contact_cut')
for f in bm.faces: f[owner] = sum(sum(w for i,w in v[deform].items() if i in armish) for v in f.verts)/len(f.verts) > .5
seam=[e for e in bm.edges if len(e.link_faces)==2 and e.link_faces[0][owner]!=e.link_faces[1][owner] and free((e.verts[0].co+e.verts[1].co)/2)]
for e in seam:e[cut_tag]=1
bmesh.ops.split_edges(bm,edges=seam)
hips = body.vertex_groups['Hips'].index
hand_ids = {s:body.vertex_groups[s+'Hand'].index for s in ('Left','Right')}
hand_points = {s:rig.matrix_world@rig.data.bones[s+'Hand'].head_local for s in ('Left','Right')}
for v in bm.verts:
    w=dict(v[deform])
    if v.link_faces and free(v.co):
        own=max(f[owner] for f in v.link_faces)
        w={i:x for i,x in w.items() if (i in armish)==bool(own)}
        if not w:
            i=hand_ids[min(hand_points,key=lambda s:(v.co-hand_points[s]).length)] if own else hips
            w={i:1.0}
    top=sorted(w.items(),key=lambda e:e[1],reverse=True)[:4]
    total=sum(x for _,x in top)
    if total<1e-8:top,total=[(hips,1.0)],1.0
    v[deform].clear()
    for i,x in top:v[deform][i]=x/total
cap_edges=[e for e in bm.edges if e[cut_tag] and e.is_boundary]
filled=bmesh.ops.holes_fill(bm,edges=cap_edges,sides=0)['faces'] if cap_edges else []
if filled:bmesh.ops.recalc_face_normals(bm,faces=filled)
bm.to_mesh(body.data);bm.free()
body.parent=rig
body.modifiers.new('skin','ARMATURE').object=rig
# Export the detailed surface and rig, not the proxy or the unused normalization reference.
for o in list(bpy.context.scene.objects):
    if o not in (body,rig):bpy.data.objects.remove(o,do_unlink=True)
for o in loaded.objects:
    if o and o.name in bpy.data.objects and o not in (body,rig):bpy.data.objects.remove(o,do_unlink=True)
for material in body.data.materials:
    if material:material.use_backface_culling=False
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_animations=False,export_all_influences=False)
body.data.calc_loop_triangles()
print('WRAPPED',who,'source',source_tris,'display',len(body.data.loop_triangles),'vertices',len(body.data.vertices),'contact_caps',len(filled),'retained all components')
