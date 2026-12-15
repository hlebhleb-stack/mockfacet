import numpy as np,json
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation
out=json.load(open('model/selected.json'))
pts=np.array([[-33.25,-72.34,0],[33.25,-72.34,0],[33.25,72.34,0],[-33.25,72.34,0]])
for key,corners,initial in [
 (36,[[784.1,92.46],[1065.05,193.05],[784.29,838.53],[485.98,714.64]],[-.19,.32,.4]),
 (37,[[1031.71,128.53],[1255.33,225.16],[878,777.79],[657.22,668.42]],[-.36,.55,.53]),
 (34,[[1134.69,75.09],[1396.81,129.04],[1200.88,737.51],[938.42,666.23]],[-.2,.43,.28]),
 (35,[[388.21,125.35],[663.76,62.2],[970.51,671.04],[691.47,754.71]],[-.38,-.46,-.33])]:
 q=np.array(corners)*850/1672
 center=q.mean(0)
 q=(q-center)*1.02+center
 def project(p):
  xyz=Rotation.from_rotvec(p[:3]).apply(pts)+p[3:6]
  return xyz[:,:2]/xyz[:,2:]*p[6]+center
 def err(p):return np.r_[(project(p)-q).ravel(),(p[6]-1500)/3200]
 p=least_squares(err,[*initial,0,0,710,1500],bounds=([-1.5,-1.5,-1.5,-50,-50,125,480],[1.5,1.5,1.5,50,50,4700,9000])).x
 print(key,p,project(p),project(p)-q)
 out[str(key)]=[p.tolist(),center.tolist()]
# Camera coordinates X right, Y down, Z forwards. Each view is a separate Cycles render.
for key,angles,dist in [(41,(0,-33,0),465),(42,(0,0,0),640),(43,(0,32,0),455),(44,(-30,-27,-25),390),(45,(-21,32,19),430),(46,(-54,-25,-30),305)]:
 rv=Rotation.from_euler('xyz',angles,degrees=True).as_rotvec()
 out[str(key)]=[[*rv,0,0,dist,dist*1.72],[160,160]]
json.dump(out,open('model/selected.json','w'),indent=2)
