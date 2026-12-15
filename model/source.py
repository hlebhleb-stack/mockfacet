"""Common Blender geometry and materials for the stills and interactive viewer."""
import os
import bpy as b
from mathutils import Matrix
D=b.data
path=os.path.abspath
# Explicitly select Apple's variant before Blender reads the PBR inputs and textures.
finish=os.environ.get('APPLE_FINISH','Silver')
body_rgb={'Black':(.027,.026,.026),'Silver':(.855,.858,.839),'Glacier':(.561,.667,.955),'Burgundy':(.089,.041,.048)}
assert finish in body_rgb
b.ops.wm.read_factory_settings(use_empty=True)
b.ops.wm.usd_import(filepath=path('model/'+finish.lower()+'.usda'))
s=b.context.scene
members=[]
for o in list(s.objects):
 if o.type!='MESH':continue
 par=o; names=[]
 while par:
  names.append(par.name);par=par.parent
 if 'GqsDOaxrmGrqxUw' not in names:b.data.objects.remove(o,do_unlink=True);continue
 m=o.matrix_world.copy()
 o.parent=None
 o.matrix_world=Matrix.Identity(4)
 t=Matrix(((-1,0,0,.018581),(0,0,-1,0),(0,-1,0,-.004375),(0,0,0,1)))@m
 o.data.transform(t)
 members.append(o)

b.context.view_layer.update()
assert len(members)==94 and sum(len(o.data.loop_triangles) for o in members)==70003
display=next(o for o in members if o.active_material.name.startswith('KSynYqG'))
assert abs(display.dimensions.y-.14468)<.00001
body=next(o for o in members if o.name.startswith('tOqBb'))
color=body.active_material.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value
assert all(abs(a-b)<.001 for a,b in zip(color,body_rgb[finish])), tuple(color)
print('Apple iPhone 18 Pro',finish,tuple(color),flush=True)
