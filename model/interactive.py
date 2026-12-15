"""Pack the selected USD mesh in millimetres, preserving split normals and the real screen cutout."""
import gzip, struct
from pathlib import Path
import numpy as np
from handset import members

def finish(o):
    name=o.active_material.name.split('.')[0]
    if o.name.startswith('EHjrGDH'): return 1
    if o.name.startswith('nWyRni'): return 7
    return {'ZKYcumThEAllgKc':4, 'Black aluminium':2, 'Camera Control inset':3, 'Antenna':4,
            'Lens':5, 'Deep black glass':0, 'IxiedJEUxrDhLIX':6, 'WElbLmMkunjUugH':6,
            'obqsXOwHbuntmdg':8, 'nUqwlgVifodlmux':3, 'EHAmTpuIZfuQlCx':9,
            'fREYAZareuwsSmV':9, 'VHayjpcemEFwuHx':9, 'LcWrUUjMeaSXpwZ':9,
            'JledLPXRPXpnGDQ':5, 'rWTUuVcPAAIaxme':5}.get(name,0)

points=[]
faces=[]
for o in members:
    mesh=o.data
    xyz=np.array([v.co[:] for v in mesh.vertices])*1000
    normals=np.array([n.vector[:] for n in mesh.corner_normals])
    ids=np.array([l.vertex_index for l in mesh.loops])
    corners=np.column_stack([xyz[ids]*400,normals*32767,np.full(len(ids),finish(o))])
    pts,index=np.unique(corners.round().astype('<i2'),axis=0,return_inverse=True)
    triangles=np.array([t.loops[:] for t in mesh.loop_triangles])
    faces.append(index.reshape(-1)[triangles]+sum(map(len,points)))
    points.append(pts)
points=np.vstack(points)
faces=np.vstack(faces)
assert len(points)<65536
raw=struct.pack('<I',len(points))+points.tobytes()+faces.astype('<u2').tobytes()
Path('assets/handset.gz').write_bytes(gzip.compress(raw,mtime=0))
print(len(points),'vertices,',len(faces),'triangles')
