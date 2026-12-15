"""Calibrate the imported handset to the grip in the Noir photograph."""
import json
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation

# Intersections of the display tangents, in pixels on the 1671px plate.
targets=np.array([[360,255],[576,233],[699,710],[479,739]])*850/1671
targets-=np.array([8,34])*850/1671
center=targets.mean(0)
# Cover the edge of the stand-in while preserving the photographed thumb.
targets=center+(targets-center)*[1.022,1.013]
vertices=np.array([[-33.25,-72.34,0],[33.25,-72.34,0],[33.25,72.34,0],[-33.25,72.34,0]])
def project(p):
 points=Rotation.from_rotvec(p[:3]).apply(vertices)+p[3:6]
 return points[:,:2]/points[:,2:]*p[6]+center

def error(p):
 return np.r_[(project(p)-targets).ravel(),(p[6]-2600)/2500]

pose=least_squares(error,[-.34,-.36,-.16,0,0,740,1300],
 bounds=([-1,-1,-1,-40,-40,250,650],[1,1,1,40,40,4000,9500])).x
print('Fitted corners',project(pose)*1671/850,pose)
with open('model/selected.json') as file:
 poses=json.load(file)
poses['38']=[pose.tolist(),center.tolist()]
with open('model/selected.json','w') as file:
 json.dump(poses,file,indent=2)
