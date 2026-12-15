"""Pack Apple's four USD material variants into one GLB, sharing geometry and maps."""
import json, os, struct, subprocess, sys, tempfile
from pathlib import Path

FINISHES = ('Silver', 'Black', 'Glacier', 'Burgundy')
EXT = 'KHR_materials_variants'


def export(filename):
    from source import b, members, Matrix
    b.ops.object.select_all(action="DESELECT")
    for obj in members:
        if obj.active_material.name.startswith('KSynYqG'):
            obj.name = 'Display'
        obj.data.transform(Matrix.Diagonal((1,-1,-1,1)))
        obj.select_set(True)
    b.context.view_layer.update()
    b.ops.export_scene.gltf(filepath=filename, export_yup=False, use_selection=True,
                            export_format='GLB', export_extras=False)


def read(path):
    data = path.read_bytes()
    length, = struct.unpack_from('<I', data, 12)
    return json.loads(data[20:20+length]), bytearray(data[28+length:])


def block(data, view):
    start = view.get('byteOffset', 0)
    return bytes(data[start:start+view['byteLength']])


def pack(folder):
    base, binary = read(folder/'Silver.glb')
    images = {block(binary, base['bufferViews'][im['bufferView']]): i
              for i, im in enumerate(base['images'])}
    parts = [mesh['primitives'][0] for mesh in base['meshes']]
    remaps = []
    for color in FINISHES[1:]:
        g, data = read(folder/(color+'.glb'))
        for key in ('nodes', 'meshes', 'accessors', 'samplers', 'textures'):
            assert base[key][:len(g[key])] == g[key], (color, key)
        for a in g['accessors']:
            i = a['bufferView']
            assert block(binary, base['bufferViews'][i]) == block(data, g['bufferViews'][i])

        def texture(index):
            tex = g['textures'][index].copy()
            image = g['images'][tex['source']]
            raw = block(data, g['bufferViews'][image['bufferView']])
            if raw not in images:
                images[raw] = len(base['images'])
                base['images'].append(dict(image, bufferView=len(base['bufferViews'])))
                base['bufferViews'].append(dict(buffer=0, byteOffset=len(binary), byteLength=len(raw)))
                binary.extend(raw)
                binary.extend(bytes(-len(binary) % 4))
            tex['source'] = images[raw]
            if tex not in base['textures']:
                base['textures'].append(tex)
            return base['textures'].index(tex)

        def remap(obj):
            for key, value in obj.items():
                if key.endswith('Texture') and isinstance(value, dict):
                    value['index'] = texture(value['index'])
                elif isinstance(value, dict):
                    remap(value)

        indices = {}
        for i, mat in enumerate(g['materials']):
            assert mat['name'] == base['materials'][i]['name']
            # The editor supplies its own wallpaper. Keep one shared display.
            if mat['name'].startswith('KSynYqG'):
                continue
            remap(mat)
            if mat not in base['materials']:
                base['materials'].append(mat)
            indices[i] = base['materials'].index(mat)
        remaps.append(indices)

    base['extensionsUsed'].append(EXT)
    base.setdefault('extensions', {})[EXT] = {'variants': [{'name': c} for c in FINISHES]}
    for part in parts:
        default = part['material']
        mappings = {}
        for variant, indices in enumerate(remaps, 1):
            target = indices.get(default, default)
            if target != default:
                mappings.setdefault(target, []).append(variant)
        if mappings:
            part.setdefault('extensions', {})[EXT] = {'mappings': [
                dict(material=k, variants=v) for k,v in mappings.items()]}
    base['buffers'][0]['byteLength'] = len(binary)
    meta = json.dumps(base, separators=(',', ':')).encode()
    meta += b' ' * (-len(meta) % 4)
    header = struct.pack('<4sIII4s', b'glTF', 2, 28+len(meta)+len(binary), len(meta), b'JSON')
    Path('assets/iphone.glb').write_bytes(header + meta + struct.pack('<I4s', len(binary), b'BIN\0') + binary)


if __name__ == '__main__':
    if len(sys.argv) > 1:
        export(sys.argv[1])
    else:
        with tempfile.TemporaryDirectory() as tmp:
            for finish in FINISHES:
                subprocess.run([sys.executable, __file__, str(Path(tmp)/(finish+'.glb'))],
                               env=dict(os.environ, APPLE_FINISH=finish), check=True)
            pack(Path(tmp))
