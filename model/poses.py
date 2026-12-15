import numpy as np,json
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation
# Correspondences in 850-wide photo space, estimated intersections before corner rounding.
shots={
23:[[400,198],[513,217],[463,471],[334,440]],26:[[346,189],[447,192],[435,408],[339,394]],27:[[360,96],[484,99],[495,354],[366,358]],
0:[[283,239],[423,182],[582,426],[425,495]],
10:[[390,109],[493,113],[469,339],[366,331]],
5:[[370,48],[545,104],[418,464],[252,399]],
7:[[414,126],[572,123],[559,462],[399,444]],
2:[[462,141],[610,154],[544,486],[386,433]],
4:[[204,165],[351,132],[433,399],[268,435]],
3:[[513,118],[706,241],[433,631],[223,508]]}
out={}
for i,q in shots.items():
 q=np.array(q)
 q=(q-q.mean(0))*[1.035,1.035]+q.mean(0)
 pts=np.array([[-35.9,-75,0],[35.9,-75,0],[35.9,75,0],[-35.9,75,0]])
 def project(params,pts=pts):
  f=params[6];p=Rotation.from_rotvec(params[:3]).apply(pts)+params[3:6]
  return p[:,:2]/p[:,2:]*f+q.mean(0)
 def err(p):return np.r_[(project(p)-q).ravel(),(p[6]-1200)/280]
 r=q[1]-q[0]
 trials=[least_squares(err,[a,b,np.arctan2(r[1],r[0]),0,0,1200*72/np.linalg.norm(r),1200],bounds=([-2,-2,-2,-80,-80,140,500],[2,2,2,80,80,2400,4600])) for a in [-.5,.5] for b in [-.4,.4]]
 p=min(trials,key=lambda t:t.cost).x
 predicted=project(p)
 print(i,p.round(2),predicted.round(1).tolist(),np.max(np.abs(predicted-q)).round(2))
 out[i]=[p.tolist(),q.mean(0).tolist()]
json.dump(out,open('model/poses.json','w'))
