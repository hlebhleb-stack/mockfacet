import os, sys, json, math
import bpy as b
import numpy as np
import shapely
from mathutils import Vector,Matrix,Quaternion
# Blender loads one USD colour per scene. Split mixed batches by finish.
black=[key for key in sys.argv[1:] if key in ('33','34','38')]
if black and len(black)<len(sys.argv)-1:
 import subprocess
 subprocess.run([sys.executable,__file__,*black],check=True)
 sys.argv[1:]=[key for key in sys.argv[1:] if key not in black]
 black=[]
os.environ['APPLE_FINISH']='Black' if black else 'Silver'
from handset import D,path,s,members,mat,rings
s.world=D.worlds.new("Interior");s.world.use_nodes=True
tree=s.world.node_tree
env=tree.nodes.new('ShaderNodeTexEnvironment');env.image=D.images.load(path('model/studio.hdr'))
mapping=tree.nodes.new('ShaderNodeMapping');tc=tree.nodes.new('ShaderNodeTexCoord')
tree.links.new(tc.outputs['Generated'],mapping.inputs[0]);tree.links.new(mapping.outputs[0],env.inputs[0])
bg=tree.nodes.get('Background');tree.links.new(env.outputs[0],bg.inputs[0])
b.ops.object.camera_add();cam=b.context.object;s.camera=cam;cam.data.clip_start=.01
s.render.engine='CYCLES';s.cycles.samples=int(os.getenv('SAMPLES','256'));s.cycles.max_bounces=3;s.cycles.use_denoising=True
s.cycles.denoiser='OPENIMAGEDENOISE'
s.cycles.denoising_input_passes='RGB_ALBEDO_NORMAL'
s.cycles.denoising_prefilter='ACCURATE'
s.cycles.use_adaptive_sampling=True
s.cycles.adaptive_threshold=.008
s.cycles.adaptive_min_samples=24
s.cycles.sample_clamp_direct=12
s.cycles.sample_clamp_indirect=1.5
s.cycles.pixel_filter_type='BLACKMAN_HARRIS'
s.cycles.filter_width=1.55
if os.getenv('METAL')=='1':
 pref=b.context.preferences.addons['cycles'].preferences
 pref.compute_device_type='METAL'
 for dev in pref.get_devices_for_type('METAL'):dev.use=dev.type=='METAL'
 s.cycles.device='GPU'
out=os.getenv('DEST','assets')
os.makedirs(out,exist_ok=True)
s.render.film_transparent=True;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA'
s.view_settings.view_transform='Standard';s.render.resolution_percentage=100
s.render.threads_mode='FIXED';s.render.threads=8
s.render.dither_intensity=0
# Derive true silhouette edges from the projected triangles, including small buttons.
# Sub-pixel alpha is rasterized deterministically at the requested display resolution.
def silhouette(transform,focal,center):
 shapes=[]
 T=np.array(transform)
 for o in members:
  mesh=o.data
  p=np.empty(3*len(mesh.vertices),dtype='float32')
  mesh.vertices.foreach_get('co',p)
  xyz=p.reshape(-1,3)@T[:3,:3].T + T[:3,3]
  uv=xyz[:,:2]*(focal/xyz[:,2:])+center
  tris=np.empty(3*len(mesh.loop_triangles),dtype='int32')
  mesh.loop_triangles.foreach_get('vertices',tris)
  if tris.size==0: continue
  faces=shapely.polygons(uv[tris.reshape(-1,3)])
  shape=shapely.union_all(faces[shapely.area(faces)>1e-10])
  if not shape.is_empty: shapes.append(shape)
 merged=shapely.union_all(shapes)
 hull=max(shapely.get_parts(merged),key=lambda obj:obj.area)
 assert hull.area>5000
 return np.asarray(hull.simplify(.003).exterior.coords)[:-1].round(5).tolist()
# A soft backlight follows the source in the upper left. A stripbox draws the
# length of the right-hand bevel without changing the composited UI texture.
def softbox(name,location,width,height):
 data=D.lights.new(name,'AREA')
 data.shape='RECTANGLE';data.size=width;data.size_y=height;data.energy=0
 obj=D.objects.new(name,data);s.collection.objects.link(obj)
 obj.location=location
 obj.rotation_euler=(-Vector(location)).to_track_quat('-Z','Y').to_euler()
 return data
keylight=softbox('Raking light',(-.17,-.135,.045),.14,.19)
striplight=softbox('Edge reflection',(.21,-.055,-.022),.032,.22)
palm=softbox('Warm palm bounce',(-.052,.128,.021),.085,.06)
palm.color=(1,.61,.41)
window=softbox('Noir window',(-.142,-.18,.103),.17,.30)
window.color=(1,.95,.90)
poses=json.load(open('model/selected.json'))
for key in sys.argv[1:]:
 p,center=poses[key];rv=Vector(p[:3]);rot=Quaternion(rv.normalized(),rv.length).to_matrix().to_4x4()
 transform=Matrix.Translation(Vector(p[3:6])*.001)@rot
 cam.matrix_world=transform.inverted()@Matrix.Diagonal(Vector((1,-1,-1,1)))
 size=int(os.getenv('SIZE','9' if int(key)>=40 else '5'))
 clean=int(key)>=40
 edge=320 if clean else {33:312,34:398,35:420,36:446,37:418,38:302}[int(key)]
 cam.data.lens=p[6]*36/edge
 s.render.resolution_x=s.render.resolution_y=edge*size
 bg.inputs[1].default_value={'41':.20,'42':.39,'43':.74,'44':.26,'45':.49,'46':.41}[key] if clean else {33:.100,34:.125,35:.145,36:.24,37:.36,38:.078}[int(key)]
 mapping.inputs['Rotation'].default_value=(1.19,.25,1.08 if clean else int(key)*1.13)
 keylight.energy={'36':1.65,'37':2.8}.get(key,0)
 striplight.energy={'36':.36,'37':.23}.get(key,0)
 keylight.color=(1,.72,.47) if key=='37' else (.95,.98,1)
 striplight.color=(1,.83,.68) if key=='37' else (.94,.98,1)
 window.energy=.145 if key=='38' else 0
 palm.energy=.015 if key=='38' else 0
 if key=='38':
  striplight.energy=.012
  mapping.inputs['Rotation'].default_value=(1.19,.25,33*1.13)
 b.context.view_layer.update()
 def proj(x,y):
  v=transform@Vector((x*.001,y*.001,-.000013));return [center[j]+p[6]*v[j]/v[2] for j in [0,1]]
 corners=[proj(x,y) for x,y in [(-33.25,-72.34),(33.25,-72.34),(33.25,72.34),(-33.25,72.34)]]
 outline=[[[round(q,6) for q in proj(x*1000,y*1000)] for x,y,z in ring] for ring in rings]
 contour=silhouette(transform,p[6],center)
 pose=dict(center=center,edge=edge,quad=corners,outline=outline,contour=contour)
 if key=='36':
  from silver import setup
  pose['integrated']=True
  prior=set(s.objects)
  keylight.energy=0;striplight.energy=0
  bg.inputs[1].default_value=.074
  setup(s,cam,p[6],center,mat,softbox)
 json.dump(pose,open(out+'/pose'+key+'.json','w'))
 s.render.filepath=path(out+('/photo' if key=='36' else '/device')+key+'.png')
 b.ops.render.render(write_still=True)
 if key=='36':
  for o in set(s.objects)-prior:D.objects.remove(o,do_unlink=True)
  cam.data.shift_x=cam.data.shift_y=0
  s.render.film_transparent=True
  s.render.image_settings.color_mode='RGBA'
