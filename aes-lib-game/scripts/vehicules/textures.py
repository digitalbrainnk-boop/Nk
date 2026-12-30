# Extrait les images d'un GLB texturé (diffuse, normale, métal-rugosité) en webp réduits.
# Usage : python3 -I textures.py <entree.glb> <sortie sans extension> <taille diffuse>
import io, json, struct, sys
from PIL import Image
entree, sortie, taille = sys.argv[1], sys.argv[2], int(sys.argv[3])
b = open(entree, 'rb').read()
lj = struct.unpack_from('<I', b, 12)[0]
j = json.loads(b[20:20 + lj])
debut = 20 + lj + 8
def image(i):
    v = j['bufferViews'][j['images'][i]['bufferView']]
    o = debut + v.get('byteOffset', 0)
    return Image.open(io.BytesIO(b[o:o + v['byteLength']]))
m = j['materials'][0]
pbr = m['pbrMetallicRoughness']
src = lambda t: j['textures'][t['index']]['source']
d = image(src(pbr['baseColorTexture']))
print('  diffuse', d.size, d.mode)
d.convert('RGB').resize((taille, taille), Image.LANCZOS).save(sortie + '.webp', quality=82, method=6)
n = image(src(m['normalTexture']))
n.convert('RGB').resize((taille, taille), Image.LANCZOS).save(sortie + '_n.webp', quality=88, method=6)
mr = image(src(pbr['metallicRoughnessTexture']))
mr.convert('RGB').resize((taille // 2, taille // 2), Image.LANCZOS).save(sortie + '_mr.webp', quality=85, method=6)
