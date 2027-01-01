# Repair fused arm/clothing contacts without deleting fingers, armour islands or cloth components.
# Split ownership boundaries completely and cap each limb separately; never bridge an arm to torso.
# blender -b --python-exit-code 1 --python seal_contacts.py -- in_rig.glb out_rig.glb
import bpy,bmesh,sys
from mathutils import Vector
src,out=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
body=max((o for o in bpy.context.scene.objects if o.type=='MESH' and o.vertex_groups),key=lambda o:len(o.data.vertices))
rig=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
names={g.index:g.name for g in body.vertex_groups}
clean=lambda n:n.replace('mixamorig:','')
def family(n):
    n=clean(n)
    if ('Arm' in n or 'Hand' in n) and n.startswith('Left'):return 1
    if ('Arm' in n or 'Hand' in n) and n.startswith('Right'):return 2
    return 0
families={i:family(n) for i,n in names.items()}
basic={'Arm','ForeArm','Hand','Shoulder','Hips','Spine','Spine1','Spine2','Neck','Head','UpLeg','Leg','Foot','ToeBase'}
# Finger joints on these closed-fist models are socket references, not deformation controls.
bones={body.vertex_groups[b.name].index:(rig.matrix_world@b.head_local,rig.matrix_world@b.tail_local) for b in rig.data.bones if b.name in body.vertex_groups and clean(b.name).replace('Left','').replace('Right','') in basic}
def distance(p,a,b):
    ab=b-a
    u=max(0,min(1,(p-a).dot(ab)/max(1e-12,ab.length_squared)))
    return (p-a-ab*u).length

def nearest(p,owner):
    ranked=sorted(((i,distance(p,*ends)) for i,ends in bones.items() if families[i]==owner),key=lambda e:e[1])[:2]
    values=[(i,1/max(.025,d)**3) for i,d in ranked]
    total=sum(w for _,w in values)
    return {i:w/total for i,w in values}

bm=bmesh.new();bm.from_mesh(body.data)
deform=bm.verts.layers.deform.active
uv=bm.loops.layers.uv.active
# These zero-UV faces are the previous generated caps, not textured source details.
# Remove only caps that tie different limb families together; replace them below with proper undersides.
bridges=[]
for face in bm.faces:
    if not uv or not all(loop[uv].uv.length_squared<1e-10 for loop in face.loops):continue
    owners=set()
    for v in face.verts:
        totals=[sum(w for i,w in v[deform].items() if families[i]==f) for f in range(3)]
        owners.add(max(range(3),key=lambda f:totals[f]))
    if len(owners)>1:bridges.append(face)
bmesh.ops.delete(bm,geom=bridges,context='FACES_ONLY')
owner=bm.faces.layers.int.new('surface_owner')
# Proxy fallbacks sometimes assigned wrist/gauntlet patches to Shoulder or Hips. Use the
# supplied anatomical joint positions to correct confident limb regions before wrapping.
radii={'Arm':.11,'ForeArm':.09,'Hand':.075,'Hips':.20,'Spine':.18,'Spine1':.19,'Spine2':.20,'Neck':.075,'Head':.15,'UpLeg':.13,'Leg':.10,'Foot':.09}
segments=[]
for i,ends in bones.items():
    kind=clean(names[i]).replace('Left','').replace('Right','')
    if kind in radii:segments.append((families[i],ends,radii[kind]))
for face in bm.faces:
    totals=[sum(sum(w for i,w in v[deform].items() if families[i]==f) for v in face.verts) for f in range(3)]
    selected=max(range(3),key=lambda f:totals[f])
    point=body.matrix_world@face.calc_center_median()
    scores=[min((distance(point,*ends)/radius for family_id,ends,radius in segments if family_id==f),default=99) for f in range(3)]
    limb=1 if scores[1]<scores[2] else 2
    if scores[limb]<1.8 and scores[limb]<scores[0]*.9:selected=limb
    face[owner]=selected
# Full boundaries, including the proximal end. A partial slit can be reconnected by hole filling.
seam=[e for e in bm.edges if len(e.link_faces)==2 and e.link_faces[0][owner]!=e.link_faces[1][owner]]
# split_edges leaves vertex-only contacts shared on nonmanifold scans. Split whole face
# groups so a vertex can never be simultaneously owned by an arm and the torso.
for own in (1,2):
    faces=[face for face in bm.faces if face[owner]==own]
    if faces:bmesh.ops.split(bm,geom=faces,use_only_faces=True)
for vertex in bm.verts:
    if not vertex.link_faces:continue
    own=vertex.link_faces[0][owner]
    if any(face[owner]!=own for face in vertex.link_faces):raise RuntimeError('Unsplit ownership boundary')
    weights={i:w for i,w in vertex[deform].items() if families[i]==own}
    point=body.matrix_world@vertex.co
    hips_weight=sum(w for i,w in weights.items() if clean(names[i])=='Hips')
    upper_spine=next((rig.matrix_world@b.head_local for b in rig.data.bones if clean(b.name)=='Spine1'),None)
    wrong_hand = any(w > .8 and 'Hand' in clean(names[i]) and distance(point,*bones[i]) > .14 for i,w in weights.items() if i in bones)
    if sum(weights.values())<.02 or wrong_hand or (own==0 and hips_weight>.9 and upper_spine and point.z>upper_spine.z+.06):
        weights=nearest(point,own)
    if own == 0:
        # Belt/upper skirt follows the pelvis, rather than being pulled apart by thigh/spine weights.
        hips = next((b for b in rig.data.bones if clean(b.name)=='Hips'),None)
        if hips:
            pelvis=(rig.matrix_world@hips.head_local).z
            amount=max(0,min(1,(.065-abs(point.z-pelvis))/.035))
            if amount>0:
                hip_index=next(i for i,n in names.items() if clean(n)=='Hips')
                weights={i:w*(1-amount) for i,w in weights.items()}
                weights[hip_index]=weights.get(hip_index,0)+amount
    top=sorted(weights.items(),key=lambda e:e[1],reverse=True)[:4]
    total=sum(w for _,w in top)
    vertex[deform].clear()
    for i,w in top:vertex[deform][i]=w/total
# Only holes on the repaired contact boundary, identified by mixed ownership at coincident positions.
# Exclude source vents and the original cloth hems.
keys={}
for edge in bm.edges:
    if not edge.is_boundary:continue
    key=tuple(sorted(tuple(round(c,5) for c in v.co) for v in edge.verts))
    keys.setdefault(key,[]).append(edge)
contact=set()
for edges in keys.values():
    if len({e.link_faces[0][owner] for e in edges})>1:contact.update(edges)
mat=bpy.data.materials.get('contact_underside') or bpy.data.materials.new('contact_underside')
mat.diffuse_color=(.018,.014,.012,1);mat.use_nodes=True
principled=mat.node_tree.nodes.get('Principled BSDF')
principled.inputs['Base Color'].default_value=(.018,.014,.012,1)
principled.inputs['Roughness'].default_value=.9
body.data.materials.append(mat);cap_index=len(body.data.materials)-1
filled=[]
for own in range(3):
    edges=[e for e in contact if e.is_valid and e.is_boundary and e.link_faces[0][owner]==own]
    result=bmesh.ops.holes_fill(bm,edges=edges,sides=0)['faces'] if edges else []
    for face in result:face[owner]=own;face.material_index=cap_index
    filled.extend(result)
if filled:bmesh.ops.recalc_face_normals(bm,faces=filled)
# Never remove disconnected components: they include the supplied fingers and armour fittings.
bm.to_mesh(body.data);bm.free()
for material in body.data.materials:
    if material:material.use_backface_culling=False
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_animations=False,export_all_influences=False)
print('SEALED_CONTACTS',len(bridges),'old bridge caps replaced;',len(seam),'boundary edges;',len(filled),'separate caps; all source components retained')
