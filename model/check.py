import bpy as b, os
b.ops.wm.read_factory_settings(use_empty=True)
b.ops.wm.usd_import(filepath=os.path.abspath('model/iphone-18-pro.usdz'))
for i,o in enumerate(b.context.scene.objects):
 if o.type=='MESH':
  print(i,o.name,*[tuple(round(q*1e3,3) for q in v) for v in [o.dimensions,o.matrix_world.translation]],len(o.data.vertices),[m.name for m in o.data.materials])
b.ops.wm.save_as_mainfile(filepath=os.path.abspath('model/base.blend'))
