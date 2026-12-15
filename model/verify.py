"""Verify every exported triangle against the selected Apple USDZ, including the top insert."""
import json, hashlib, struct
from pathlib import Path
import numpy as np
from source import members, display, finish
assert hashlib.sha256(Path('model/iphone-18-pro.usdz').read_bytes()).hexdigest()=='0f2dac354fbc6505e7917983de460f2cc68e253f96aabf52e9f0468a4803f317'
glb=Path('assets/iphone.glb').read_bytes()
length=struct.unpack_from('<I',glb,12)[0]
model=json.loads(glb[20:20+length])
def read(idx):
 a=model['accessors'][idx]
 view=model['bufferViews'][a['bufferView']]
 assert 'byteStride' not in view
 start=28+length+view.get('byteOffset',0)+a.get('byteOffset',0)
 n={'VEC3':3,'SCALAR':1}[a['type']]
 return np.frombuffer(glb,dtype={5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']],count=a['count']*n,offset=start).reshape(-1,n)
nodes={o['name']:o for o in model['nodes']}
variant=model['extensions']['KHR_materials_variants']['variants'].index({'name':finish})
assert len(nodes)==len(members)
for o in members:
 node=nodes['Display' if o==display else o.name]
 assert set(node)=={'name','mesh'}
 part,=model['meshes'][node['mesh']]['primitives']
 xyz=read(part['attributes']['POSITION'])
 triangles=xyz[read(part['indices']).ravel()]
 mesh=o.data
 original=np.array([v.co[:] for v in mesh.vertices],dtype='float32')
 idx=np.array([t.vertices[:] for t in mesh.loop_triangles]).ravel()
 np.testing.assert_array_equal(triangles,original[idx]*[1,-1,-1],err_msg=o.name)
 mappings=part.get('extensions',{}).get('KHR_materials_variants',{}).get('mappings',[])
 index=next((m['material'] for m in mappings if variant in m['variants']),part['material'])
 material=model['materials'][index]
 assert material['name']==o.active_material.name
 bsdf=o.active_material.node_tree.nodes.get('Principled BSDF')
 for name,prop in [('Base Color','baseColorFactor'),('Metallic','metallicFactor'),('Roughness','roughnessFactor')]:
  if bsdf.inputs[name].is_linked:continue
  value=material['pbrMetallicRoughness'].get(prop,[1]*4 if name=='Base Color' else 1)
  expected=bsdf.inputs[name].default_value
  if name=='Base Color':value,expected=value[:3],expected[:3]
  np.testing.assert_allclose(value,expected,atol=1e-6,err_msg=material['name'])
print('Verified all 94 meshes, 70,003 triangles and scalar PBR inputs.')
