"""Convert Apple's iPhone 17 eSIM AR scene to the shared camera space (Blender 4.5)."""
import hashlib
import tempfile
import sys
from pathlib import Path
from urllib.request import urlretrieve

import bpy
from mathutils import Matrix

url = 'https://www.apple.com/105/media/us/iphone-17/2025/b2c72de3-1cbc-4e24-b4d3-23c7abcec4ec/ar/iphone-17-e-sim.usdz'
with tempfile.TemporaryDirectory() as tmp:
    if len(sys.argv) > 1:
        source = Path(sys.argv[1]).resolve()
    else:
        source = Path(tmp) / 'iphone-17.usdz'
        urlretrieve(url, source)
    assert hashlib.sha256(source.read_bytes()).hexdigest() == '2eb04d020c595e12884e95e13b197dab706c13797450b45ca2fa8eefbfa9404b'
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.wm.usd_import(filepath=str(source))
    bpy.ops.object.select_all(action='DESELECT')
    # Keep every part. The OLED lies at z=0 with the rear cameras behind it.
    transform = Matrix(((1,0,0,0),(0,0,1,0),(0,-1,0,-.003975),(0,0,0,1)))
    for obj in list(bpy.context.scene.objects):
        if obj.type != 'MESH':
            continue
        world = obj.matrix_world.copy()
        obj.parent = None
        obj.matrix_world = Matrix.Identity(4)
        obj.data.transform(transform @ world)
        if obj.name.startswith('eXcdWRc'):
            obj.name = 'Display'
        obj.select_set(True)
    bpy.context.view_layer.update()
    assert len(bpy.context.selected_objects) == 75
    assert abs(bpy.data.objects['Display'].dimensions.y - .14491) < .00001
    bpy.ops.export_scene.gltf(filepath=str(Path('assets/iphone17.glb').resolve()),
                              export_yup=False, use_selection=True, export_format='GLB', export_extras=False)
