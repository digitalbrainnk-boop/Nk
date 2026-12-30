"""Prépare les personnages réalistes pour le téléphone.

Entrées : fichiers GLB exportés par ara3d (personnages CC0 MakeHuman, code MIT),
déjà simplifiés par simplifier.mjs.

- personnage : toutes les parties (peau, yeux, vêtements, cheveux…) sont réunies
  en un seul maillage et une seule image « atlas » (.webp), pour un seul appel
  de dessin par personnage. Les motifs de tissu répétés restent répétés : le jeu
  lit pour chaque sommet la case de l'atlas (attribut _CELLULE) et replie les
  coordonnées dans la case.
- armes : fusil et pistolet (repère de l'os WeaponR), une couleur par sommet.
- animations : squelette et clips seuls, rotations sur 16 bits.

Usage :
  python3 -I empaqueter.py personnage <proche.glb>[:<loin.glb>] <dossier sortie> <nom> [matières à recolorer]
  python3 -I empaqueter.py armes <fusil.glb> <pistolet.glb> <sortie.glb>
  python3 -I empaqueter.py animations <entree.glb> <sortie.glb>
"""
import io
import json
import struct
import sys

import numpy as np
from PIL import Image

TYPES = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8, 5122: np.int16}
NB = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


class Glb:
    def __init__(self, chemin):
        b = open(chemin, 'rb').read()
        n = struct.unpack_from('<I', b, 12)[0]
        self.j = json.loads(b[20:20 + n])
        self.bin = b[20 + n + 8:]

    def acc(self, i):
        a = self.j['accessors'][i]
        v = self.j['bufferViews'][a['bufferView']]
        dt = TYPES[a['componentType']]
        nc = NB[a['type']]
        off = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        pas = v.get('byteStride', 0)
        taille = np.dtype(dt).itemsize * nc
        if pas and pas != taille:
            brut = np.frombuffer(self.bin, dtype=np.uint8, count=pas * a['count'], offset=off).reshape(a['count'], pas)
            x = brut[:, :taille].copy().view(dt).reshape(a['count'], nc)
        else:
            x = np.frombuffer(self.bin, dtype=dt, count=a['count'] * nc, offset=off).reshape(a['count'], nc)
        if a.get('normalized'):
            x = x.astype(np.float32) / np.iinfo(dt).max
        return x

    def image(self, i):
        im = self.j['images'][i]
        v = self.j['bufferViews'][im['bufferView']]
        o = v.get('byteOffset', 0)
        return Image.open(io.BytesIO(self.bin[o:o + v['byteLength']])).convert('RGBA')


class Ecrivain:
    """Construit un GLB : accesseurs alignés sur 4 octets."""

    def __init__(self):
        self.bin = bytearray()
        self.vues = []
        self.accs = []

    def ajouter(self, tableau, ctype, type_, cible=None, normalise=False, minmax=False):
        tableau = np.ascontiguousarray(tableau)
        while len(self.bin) % 4:
            self.bin.append(0)
        off = len(self.bin)
        self.bin += tableau.tobytes()
        vue = {'buffer': 0, 'byteOffset': off, 'byteLength': tableau.nbytes}
        if cible:
            vue['target'] = cible
        self.vues.append(vue)
        a = {'bufferView': len(self.vues) - 1, 'componentType': ctype, 'count': int(tableau.shape[0]), 'type': type_}
        if normalise:
            a['normalized'] = True
        if minmax:
            a['min'] = [float(x) for x in tableau.min(0)]
            a['max'] = [float(x) for x in tableau.max(0)]
        self.accs.append(a)
        return len(self.accs) - 1

    def ecrire(self, j, chemin):
        j['bufferViews'] = self.vues
        j['accessors'] = self.accs
        while len(self.bin) % 4:
            self.bin.append(0)
        j['buffers'] = [{'byteLength': len(self.bin)}]
        texte = json.dumps(j, separators=(',', ':')).encode()
        texte += b' ' * ((4 - len(texte) % 4) % 4)
        total = 12 + 8 + len(texte) + 8 + len(self.bin)
        with open(chemin, 'wb') as f:
            f.write(struct.pack('<III', 0x46546C67, 2, total))
            f.write(struct.pack('<II', len(texte), 0x4E4F534A) + texte)
            f.write(struct.pack('<II', len(self.bin), 0x004E4942) + bytes(self.bin))


def srgb_vers_lin(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def lin_vers_srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def taille_case(nom, image, repete, src):
    """Taille d'une case pour un atlas de 512 x 512 (doublée dans l'atlas HD de 1024 x 1024)."""
    if image is None:
        return 8
    if nom == 'Skin':
        return 320
    if nom == 'Eyes':
        return 40
    if nom in ('Eyebrows', 'Eyelashes'):
        return 80
    if repete:
        return 96
    w = src.size[0]
    return 224 if w >= 2048 else 160 if w >= 1024 else 96


def ranger(liste, W, H):
    """Rangement « ligne d'horizon » : chaque case va le plus bas possible."""
    hauteurs = np.zeros(W, np.int32)
    for c in liste:
        s = c['s']
        S = s + 2 * c['pad']
        meilleur = None
        for x in range(0, W - S + 1, 4):
            y = int(hauteurs[x:x + S].max())
            if y + S <= H and (meilleur is None or y < meilleur[1]):
                meilleur = (x, y)
        if meilleur is None:
            return False
        x, y = meilleur
        hauteurs[x:x + S] = y + S
        c['rect'] = (x + c['pad'], y + c['pad'], s, s)
    return True


def personnage(entrees, dossier, nom, teinte):
    """entrees : un GLB par niveau de détail (proche, loin), mêmes matières et même squelette."""
    g = Glb(entrees[0])
    j = g.j
    niveaux = [g] + [Glb(e) for e in entrees[1:]]
    prims = j['meshes'][0]['primitives']
    a_teindre = set(x for x in teinte.split(',') if x)
    pos = g.acc(prims[0]['attributes']['POSITION'])
    nor = g.acc(prims[0]['attributes']['NORMAL'])
    uv = g.acc(prims[0]['attributes']['TEXCOORD_0'])
    jt = g.acc(prims[0]['attributes']['JOINTS_0'])
    pd = g.acc(prims[0]['attributes']['WEIGHTS_0']).astype(np.float32)

    # cases de l'atlas
    cases = {}
    morceaux = []
    for p in prims:
        idx = g.acc(p['indices']).ravel()
        m = j['materials'][p['material']]
        pbr = m.get('pbrMetallicRoughness', {})
        fac = tuple(round(x, 4) for x in pbr.get('baseColorFactor', [1, 1, 1, 1]))
        t = pbr.get('baseColorTexture')
        img = j['textures'][t['index']]['source'] if t else None
        u = uv[np.unique(idx)]
        repete = bool(img is not None and (u.min() < -0.02 or u.max() > 1.02))
        cle = (img, fac, repete, m['name'] in a_teindre)
        if cle not in cases:
            src = g.image(img) if img is not None else None
            cases[cle] = {'nom': m['name'], 'src': src, 'fac': fac, 'repete': repete, 'teinte': m['name'] in a_teindre,
                          'alpha': m.get('alphaMode') in ('BLEND', 'MASK'), 'taille': taille_case(m['name'], img, repete, src)}
        morceaux.append((idx, cle))

    def morceaux_de(gl):
        res = []
        for p in gl.j['meshes'][0]['primitives']:
            m = gl.j['materials'][p['material']]
            pbr = m.get('pbrMetallicRoughness', {})
            fac = tuple(round(x, 4) for x in pbr.get('baseColorFactor', [1, 1, 1, 1]))
            t = pbr.get('baseColorTexture')
            img = gl.j['textures'][t['index']]['source'] if t else None
            idx = gl.acc(p['indices']).ravel()
            u = uv[np.unique(idx)]
            repete = bool(img is not None and (u.min() < -0.02 or u.max() > 1.02))
            cle = (img, fac, repete, m['name'] in a_teindre)
            if cle not in cases:
                cle = next(k for k in cases if k[0] == img and k[1] == fac)
            res.append((idx, cle))
        return res

    liste = sorted(cases.values(), key=lambda c: -c['taille'])
    # atlas HD de 1024 (visages et peau nets de près) ; la version 512 en est la réduction exacte
    W = H = 1024
    echelle = 1.0
    while True:
        for c in liste:
            c['s'] = max(16, int(c['taille'] * 2 * echelle) // 8 * 8)
            c['pad'] = 8 if c['s'] > 16 else 4
        if ranger(liste, W, H):
            break
        echelle *= 0.9
    if echelle < 1:
        print('  atlas réduit à', round(echelle, 2))
    atlas = np.zeros((H, W, 4), np.float32)
    for c in liste:
        x0, y0, s, _ = c['rect']
        pad = c['pad']
        if c['src'] is None:
            px = np.ones((s, s, 4), np.float32)
        else:
            px = np.asarray(c['src'].resize((s, s), Image.LANCZOS), np.float32) / 255
        f = np.array(c['fac'], np.float32)
        rgb = lin_vers_srgb(srgb_vers_lin(px[..., :3]) * f[:3])
        al = px[..., 3:] * f[3] if c['alpha'] else np.ones_like(px[..., 3:])
        px = np.concatenate([rgb, al], -1)
        mode = 'wrap' if c['repete'] else 'edge'
        px = np.pad(px, ((pad, pad), (pad, pad), (0, 0)), mode=mode)
        atlas[y0 - pad:y0 + s + pad, x0 - pad:x0 + s + pad] = px
    im = Image.fromarray((atlas * 255 + 0.5).clip(0, 255).astype(np.uint8), 'RGBA')
    a_alpha = any(c['alpha'] for c in liste)
    if not a_alpha:
        im = im.convert('RGB')
    im.save(f'{dossier}/{nom}_hd.webp', quality=82, method=6)
    im.resize((W // 2, H // 2), Image.LANCZOS).save(f'{dossier}/{nom}.webp', quality=80, method=6)

    ordre = {id(c): i for i, c in enumerate(liste)}
    e = Ecrivain()
    out = {'asset': {'version': '2.0', 'generator': 'AES LIB GAME (ara3d + meshoptimizer)'}}
    skin = j['skins'][0]
    ibm = g.acc(skin['inverseBindMatrices']).astype(np.float32)
    i_ibm = e.ajouter(ibm, 5126, 'MAT4')
    maillages = []
    resume = []
    for k, gl in enumerate(niveaux):
        mx = morceaux if k == 0 else morceaux_de(gl)
        tous = np.concatenate([m[0] for m in mx])
        utilises = np.unique(tous)
        renum = np.full(pos.shape[0], -1, np.int64)
        renum[utilises] = np.arange(len(utilises))
        cellule = np.zeros((pos.shape[0], 4), np.uint8)
        for idx, cle in mx:
            c = cases[cle]
            v = np.unique(idx)
            cellule[v, 0] = ordre[id(c)]
            cellule[v, 1] = 1 if c['repete'] else 0
            cellule[v, 2] = 1 if c['teinte'] else 0
            # matière : 1 = peau (diffusion sous la surface, léger brillant), 2 = yeux (humides)
            cellule[v, 3] = 1 if c['nom'] == 'Skin' else 2 if c['nom'] in ('Eyes', 'Cornea', 'Eye_occlusion') else 0
        indices = renum[tous].astype(np.uint16 if len(utilises) < 65536 else np.uint32)
        w = pd[utilises]
        w = w / np.maximum(w.sum(1, keepdims=True), 1e-6)
        Wq = np.round(w * 255).astype(np.int32)
        Wq[np.arange(len(Wq)), Wq.argmax(1)] += 255 - Wq.sum(1)
        attrs = {
            'POSITION': e.ajouter(pos[utilises].astype(np.float32), 5126, 'VEC3', 34962, minmax=True),
            'NORMAL': e.ajouter(nor[utilises].astype(np.float32), 5126, 'VEC3', 34962),
            'TEXCOORD_0': e.ajouter(uv[utilises].astype(np.float32), 5126, 'VEC2', 34962),
            'JOINTS_0': e.ajouter(jt[utilises].astype(np.uint8), 5121, 'VEC4', 34962),
            'WEIGHTS_0': e.ajouter(Wq.clip(0, 255).astype(np.uint8), 5121, 'VEC4', 34962, normalise=True),
            '_CELLULE': e.ajouter(cellule[utilises], 5121, 'VEC4', 34962),
        }
        i_idx = e.ajouter(indices.reshape(-1, 1), 5123 if indices.dtype == np.uint16 else 5125, 'SCALAR', 34963)
        maillages.append({'name': nom if k == 0 else f'{nom}_loin', 'primitives': [{'attributes': attrs, 'indices': i_idx, 'material': 0}]})
        resume.append(f'{len(indices) // 3} tri / {len(utilises)} sommets')
        if k == 0:
            hauteur = float(pos[utilises][:, 1].max())
    # repère : hauteur des hanches au repos (pour adapter les clips) et taille
    noms = [n.get('name') for n in j['nodes']]
    hanches = j['nodes'][noms.index('Hips')].get('translation', [0, 1, 0])
    nodes = [dict(n) for n in j['nodes']]
    noeud_maillage = next(i for i, n in enumerate(nodes) if 'mesh' in n)
    scenes = json.loads(json.dumps(j['scenes']))
    for k in range(1, len(maillages)):
        nodes.append({'name': maillages[k]['name'], 'mesh': k, 'skin': 0})
        scenes[0]['nodes'].append(len(nodes) - 1)
    out['nodes'] = nodes
    out['scenes'] = scenes
    out['scene'] = j.get('scene', 0)
    out['skins'] = [{'joints': skin['joints'], 'inverseBindMatrices': i_ibm, **({'skeleton': skin['skeleton']} if 'skeleton' in skin else {})}]
    out['materials'] = [{'name': 'atlas', 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': 0.85}}]
    cellules = [[round(c['rect'][0] / W, 6), round(c['rect'][1] / H, 6), round(c['rect'][2] / W, 6), round(c['rect'][3] / H, 6)] for c in liste]
    for m in maillages:
        m['extras'] = {'cellules': cellules, 'hanches': float(hanches[1]), 'hauteur': hauteur, 'alpha': a_alpha}
    out['meshes'] = maillages
    assert nodes[noeud_maillage].get('skin') == 0
    e.ecrire(out, f'{dossier}/{nom}.glb')
    print(f'{nom} : ' + ', '.join(resume) + f', {len(liste)} cases, atlas {W}x{H}')


def armes(fusil, pistolet, sortie):
    e = Ecrivain()
    out = {'asset': {'version': '2.0', 'generator': 'AES LIB GAME'}, 'nodes': [], 'meshes': [], 'scenes': [{'nodes': []}], 'scene': 0,
           'materials': [{'name': 'arme', 'pbrMetallicRoughness': {'metallicFactor': 0.4, 'roughnessFactor': 0.55}}]}
    for nom, chemin in (('fusil', fusil), ('pistolet', pistolet)):
        g = Glb(chemin)
        P, N, C, I = [], [], [], []
        base = 0
        for p in g.j['meshes'][0]['primitives']:
            pos = g.acc(p['attributes']['POSITION'])
            nor = g.acc(p['attributes']['NORMAL'])
            idx = g.acc(p['indices']).ravel()
            f = g.j['materials'][p['material']]['pbrMetallicRoughness'].get('baseColorFactor', [1, 1, 1, 1])
            v = np.unique(idx)
            ren = np.full(pos.shape[0], -1)
            ren[v] = np.arange(len(v)) + base
            P.append(pos[v]); N.append(nor[v])
            C.append(np.tile(np.array(f[:3], np.float32) * 1.6, (len(v), 1)))
            I.append(ren[idx]); base += len(v)
        P = np.concatenate(P).astype(np.float32); N = np.concatenate(N).astype(np.float32)
        C = np.concatenate(C).clip(0, 1).astype(np.float32); I = np.concatenate(I).astype(np.uint16)
        # bouche du canon : point le plus éloigné de la poignée (origine)
        d = np.linalg.norm(P, axis=1)
        bouche = P[d.argmax()]
        attrs = {'POSITION': e.ajouter(P, 5126, 'VEC3', 34962, minmax=True), 'NORMAL': e.ajouter(N, 5126, 'VEC3', 34962),
                 'COLOR_0': e.ajouter(C, 5126, 'VEC3', 34962)}
        out['meshes'].append({'name': nom, 'primitives': [{'attributes': attrs, 'indices': e.ajouter(I.reshape(-1, 1), 5123, 'SCALAR', 34963), 'material': 0}],
                              'extras': {'bouche': [float(x) for x in bouche]}})
        out['nodes'].append({'name': nom, 'mesh': len(out['meshes']) - 1})
        out['scenes'][0]['nodes'].append(len(out['nodes']) - 1)
        print(nom, 'triangles', len(I) // 3, 'bouche', np.round(bouche, 3))
    e.ecrire(out, sortie)


def animations(entree, sortie):
    g = Glb(entree)
    j = g.j
    e = Ecrivain()
    noms = [n.get('name') for n in j['nodes']]
    # squelette seul : les os gardent leurs noms et leur pose de repos
    garde = [i for i, n in enumerate(j['nodes']) if 'mesh' not in n]
    nouv = {o: k for k, o in enumerate(garde)}
    nodes = []
    for o in garde:
        n = {k: v for k, v in j['nodes'][o].items() if k not in ('children', 'skin')}
        enf = [nouv[c] for c in j['nodes'][o].get('children', []) if c in nouv]
        if enf:
            n['children'] = enf
        nodes.append(n)
    racines = [nouv[o] for o in garde if not any(o in j['nodes'][p].get('children', []) for p in garde)]
    out = {'asset': {'version': '2.0', 'generator': 'AES LIB GAME'}, 'nodes': nodes, 'scenes': [{'nodes': racines}], 'scene': 0, 'animations': []}
    hanches = noms.index('Hips')
    for a in j['animations']:
        canaux, echs = [], []
        temps = {}
        for c in a['channels']:
            t = c['target']
            if t['path'] == 'weights' or t.get('node') not in nouv:
                continue
            if t['path'] == 'translation' and t['node'] != hanches:
                continue
            s = a['samplers'][c['sampler']]
            ent = g.acc(s['input']).astype(np.float32)
            sor = g.acc(s['output']).astype(np.float32)
            if t['path'] == 'scale':
                continue
            cle = s['input']
            if cle not in temps:
                temps[cle] = e.ajouter(ent, 5126, 'SCALAR', minmax=True)
            if t['path'] == 'rotation':
                q = np.round(sor * 32767).clip(-32767, 32767).astype(np.int16)
                i_s = e.ajouter(q, 5122, 'VEC4', normalise=True)
            else:
                i_s = e.ajouter(sor, 5126, 'VEC3')
            echs.append({'input': temps[cle], 'output': i_s, 'interpolation': s.get('interpolation', 'LINEAR')})
            canaux.append({'sampler': len(echs) - 1, 'target': {'node': nouv[t['node']], 'path': t['path']}})
        out['animations'].append({'name': a['name'], 'channels': canaux, 'samplers': echs})
    e.ecrire(out, sortie)
    print('animations :', len(out['animations']), 'clips,', len(e.bin) // 1024, 'Ko')


if __name__ == '__main__':
    mode = sys.argv[1]
    if mode == 'personnage':
        personnage(sys.argv[2].split(':'), sys.argv[3], sys.argv[4], sys.argv[5] if len(sys.argv) > 5 else '')
    elif mode == 'armes':
        armes(sys.argv[2], sys.argv[3], sys.argv[4])
    elif mode == 'animations':
        animations(sys.argv[2], sys.argv[3])
