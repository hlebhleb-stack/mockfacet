from source import b,D,s,path,members,Matrix,display
def mat(name,rgb,metal,rough,spec=.35):
 m=D.materials.new(name);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF')
 for k,v in [('Base Color',(*rgb,1)),('Roughness',rough),('Metallic',metal),('Specular IOR Level',spec)]:p.inputs[k].default_value=v
 return m
def boundaries(mesh):
 from collections import Counter, defaultdict
 edges=Counter(tuple(sorted(edge)) for face in mesh.polygons for edge in face.edge_keys)
 adj=defaultdict(list)
 for (a,b),count in edges.items():
  if count==1:adj[a].append(b);adj[b].append(a)
 assert all(len(v)==2 for v in adj.values())
 rings=[]
 while adj:
  v=next(iter(adj));ring=[]
  while v in adj:
   ring.append(tuple(mesh.vertices[v].co))
   a,b=adj.pop(v)
   v=a if a in adj else b
  rings.append(ring)
 return rings
# Separate the three coplanar glass layers only for the depth buffer.
for o in members:
 offset={'EHjrGDH':13,'ajlSZFA':30,'TbrMzrv':45}.get(o.name[:7])
 if offset:o.data.transform(Matrix.Translation((0,0,-offset*1e-6)))
rings=boundaries(display.data)
# The browser composites its own screenshot. Prevent the factory wallpaper
# from illuminating the rim and leaking through the reflection pass.
display.active_material=mat('Screen off',(.002,.002,.003),.1,.12,.19)
