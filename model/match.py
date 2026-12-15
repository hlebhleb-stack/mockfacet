import numpy as np,json
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation
# measured tangent intersections, inner lit display (1700-wide working view)
q=np.array([[335.1,163.48],[545.89,131.2],[802.24,587.56],[587.34,636.58]])*.5
q=(q-q.mean(0))*1.017+q.mean(0)
pts=np.array([[-33.25,-72.34,0],[33.25,-72.34,0],[33.25,72.34,0],[-33.25,72.34,0]])
for center in [q.mean(0),[425,239],[400,220],[280,180]]:
 def project(params,pts=pts):
  f=params[6];p=Rotation.from_rotvec(params[:3]).apply(pts)+params[3:6]
  return p[:,:2]/p[:,2:]*f+center
 def err(p):return np.r_[(project(p)-q).ravel(),(p[6]-1500)/4000]
 p=least_squares(err,[-.5,-.4,-.33,0,0,800,1500],bounds=([-2,-2,-2,-500,-500,150,500],[2,2,2,500,500,3600,6000])).x
 predicted=project(p)
 print(center,p.round(3),predicted.round(1).tolist(),np.max(np.abs(predicted-q)).round(2))
 if np.allclose(center,q.mean(0)):json.dump({'33':[p.tolist(),list(center)]},open('model/selected.json','w'))
