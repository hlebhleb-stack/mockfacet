"""Cycles set for Silver lines. The display is filled by the browser after rendering."""
import bpy as b, os, math
from mathutils import Vector, Matrix

def setup(scene,cam,focal,center,mat,softbox):
 width=int(os.getenv("SILVER_WIDTH",3840))
 scene.render.resolution_x=width
 scene.render.resolution_y=round(width*9/16)
 scene.render.film_transparent=False
 scene.render.image_settings.color_mode='RGB'
 cam.data.lens=focal*36/850
 cam.data.shift_x=(425-center[0])/850
 cam.data.shift_y=(center[1]-850*9/32)/850
 # The phone rests at a slight incline due to the raised camera lenses.
 silver=mat('Satin extruded silver',(.45,.46,.47),.79,.315)
 tree=silver.node_tree
 bsdf=tree.nodes.get('Principled BSDF')
 coord=tree.nodes.new('ShaderNodeTexCoord')
 mapping=tree.nodes.new('ShaderNodeVectorMath')
 mapping.operation='MULTIPLY'
 mapping.inputs[1].default_value=(380,5700,1500)
 noise=tree.nodes.new('ShaderNodeTexNoise')
 noise.inputs['Scale'].default_value=1
 noise.inputs['Detail'].default_value=2
 noise.inputs['Roughness'].default_value=.53
 bump=tree.nodes.new('ShaderNodeBump')
 bump.inputs['Strength'].default_value=.197
 bump.inputs['Distance'].default_value=.000044
 tree.links.new(coord.outputs['Object'],mapping.inputs[0])
 tree.links.new(mapping.outputs[0],noise.inputs['Vector'])
 tree.links.new(noise.outputs['Fac'],bump.inputs['Height'])
 tint=tree.nodes.new('ShaderNodeMapRange')
 tint.inputs['From Min'].default_value=.20;tint.inputs['From Max'].default_value=.8
 tint.inputs['To Min'].default_value=.42;tint.inputs['To Max'].default_value=.555
 tree.links.new(noise.outputs['Fac'],tint.inputs['Value'])
 tree.links.new(tint.outputs[0],bsdf.inputs['Base Color'])
 # Vary the finish over longer distances, independently of the fine brushing.
 finish=tree.nodes.new('ShaderNodeTexNoise')
 finish.inputs['Scale'].default_value=38
 finish.inputs['Detail'].default_value=5
 tree.links.new(coord.outputs['Object'],finish.inputs['Vector'])
 rough=tree.nodes.new('ShaderNodeMapRange')
 rough.inputs['To Min'].default_value=.275
 rough.inputs['To Max'].default_value=.38
 tree.links.new(finish.outputs['Fac'],rough.inputs['Value'])
 # Minor differences in the polish of independently finished profiles.
 info=tree.nodes.new('ShaderNodeObjectInfo')
 variation=tree.nodes.new('ShaderNodeMapRange')
 variation.inputs['To Min'].default_value=-.018
 variation.inputs['To Max'].default_value=.018
 tree.links.new(info.outputs['Random'],variation.inputs['Value'])
 add=tree.nodes.new('ShaderNodeMath')
 add.operation='ADD'
 tree.links.new(rough.outputs[0],add.inputs[0])
 tree.links.new(variation.outputs[0],add.inputs[1])
 tree.links.new(add.outputs[0],bsdf.inputs['Roughness'])
 tree.links.new(bump.outputs['Normal'],bsdf.inputs['Normal'])
 gray=mat('Light flag',(.006,)*3,0,.8)
 def box(name,dimensions,transform,material,bevel=0):
  b.ops.mesh.primitive_cube_add(size=1)
  o=b.context.object;o.name=name
  o.data.transform(Matrix.Diagonal(Vector((*dimensions,1))))
  o.matrix_world=transform
  o.data.materials.append(material)
  if bevel:
   edge=o.modifiers.new('Rolled edge','BEVEL')
   edge.width=bevel;edge.segments=16
   edge.harden_normals=True
   o.modifiers.new('Flat face normals','WEIGHTED_NORMAL')
  return o
 surface=Matrix.Translation((0,0,.01145))@Matrix.Rotation(-.037,4,'X')@Matrix.Rotation(.205,4,'Z')
 for j in range(-7,8):
  box('Brushed aluminium',(.65,.038,.024),surface@Matrix.Translation((0,j*.0395+.006,.012)),silver,.0075)
 box('Support',(.65,.64,.01),surface@Matrix.Translation((0,0,.026)),gray)
 # The same directional light hits the metal, the buttons and the glass.
 direction=Vector((-.87,-.225,-.695))
 sun=b.data.lights.new('Late daylight','SUN')
 sun.energy=3.65;sun.angle=.11;sun.color=(1,.984,.956)
 light=b.data.objects.new('Late daylight',sun);scene.collection.objects.link(light)
 light.rotation_euler=(-direction).to_track_quat('-Z','Y').to_euler()
 # A window reveal shades the edges of the set. Keep the centre unobstructed.
 for offset in (-.223,.235):
  flag=box('Window reveal',(.28,.65,.002),Matrix.Translation(direction*.27)@Matrix.Rotation(-.83,4,'Z')@Matrix.Translation((offset,0,0)),gray)
  flag.visible_camera=flag.visible_glossy=False
 softbox('Side bounce',(.18,-.075,-.12),.085,.24).energy=.071
 softbox('Rim card',(.21,-.055,-.022),.05,.14).energy=.053
 # A single broad window is visible only to glossy rays.
 reflection=b.data.materials.new('Reflected window');reflection.use_nodes=True
 nodes=reflection.node_tree.nodes
 panel=nodes.new('ShaderNodeEmission')
 panel.inputs['Strength'].default_value=.92
 reflection.node_tree.links.new(panel.outputs[0],nodes.get('Material Output').inputs[0])
 card=box('Window',(.16,.071,.0004),Matrix.Translation((-.075,-.12,-.212))@Matrix.Rotation(.065,4,'Z'),reflection)
 card.visible_camera=card.visible_shadow=card.visible_diffuse=card.visible_transmission=False
 reflection.cycles.emission_sampling='NONE'
