"""Fabrique les textures du jeu dans public/textures/ (512 x 512, raccordables).

- Textures « procédurales » (bruit spectral, donc parfaitement raccordables) :
  enduit, parpaing, banco, tôle ondulée, goudron, bois, toile, métal peint, béton.
  Elles sont en niveaux de gris : la couleur vient du décor (latérite, sable…).
- Textures photographiques reprises du paquet npm @dgreenheck/ez-tree (licence MIT,
  © 2024 Daniel Greenheck) : écorces (Poly Haven, CC0), feuilles, terre et herbe.

Utilisation :
  python3 -I scripts/generer-textures.py <dossier du paquet ez-tree> public/textures
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image

N = 512
GRAINE = np.random.default_rng(20261222)


def frequences(n=N, etire=(1.0, 1.0)):
    f = np.fft.fftfreq(n) * n
    fx, fy = np.meshgrid(f, f)
    return np.sqrt((fx * etire[0]) ** 2 + (fy * etire[1]) ** 2)


def bruit(beta, etire=(1.0, 1.0), coupe=0.0):
    """Bruit 1/f^beta raccordable, normalisé dans [-1, 1]."""
    k = frequences(etire=etire)
    k[0, 0] = 1
    spectre = np.fft.fft2(GRAINE.standard_normal((N, N))) / k**beta
    spectre[0, 0] = 0
    if coupe:
        spectre[k < coupe] = 0
    b = np.real(np.fft.ifft2(spectre))
    return b / (np.abs(b).max() + 1e-9)


def fissures(nb, longueur, largeur=1.2):
    """Masque de fissures (marches aléatoires), raccordable."""
    m = np.zeros((N, N))
    for _ in range(nb):
        x, y = GRAINE.uniform(0, N, 2)
        a = GRAINE.uniform(0, 2 * np.pi)
        for _ in range(longueur):
            a += GRAINE.normal(0, 0.07)
            x = (x + np.cos(a)) % N
            y = (y + np.sin(a)) % N
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    d = np.hypot(dx, dy)
                    if d <= largeur:
                        m[int(y + dy) % N, int(x + dx) % N] = max(m[int(y + dy) % N, int(x + dx) % N], 1 - d / (largeur + 0.5))
            if GRAINE.random() < 0.03:
                a += GRAINE.choice([-1, 1]) * 0.5
    return m


def flou(img, r):
    """Flou gaussien raccordable (par FFT)."""
    k = frequences()
    return np.real(np.fft.ifft2(np.fft.fft2(img) * np.exp(-2 * np.pi**2 * r**2 * (k / N) ** 2)))


def normale(h, force):
    """Carte de normales (convention OpenGL, vert = +Y) depuis une hauteur."""
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5 * force
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5 * force
    n = np.stack([-dx, dy, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return ((n * 0.5 + 0.5) * 255).clip(0, 255).astype(np.uint8)


def gris(a):
    return (np.clip(a, 0, 1) * 255).astype(np.uint8)


def ecrire(dossier, nom, albedo, hauteur, force):
    if albedo.ndim == 2:
        albedo = np.stack([albedo] * 3, -1)
    Image.fromarray(gris(albedo)).save(dossier / f"{nom}.jpg", quality=86, optimize=True)
    Image.fromarray(normale(hauteur, force)).save(dossier / f"{nom}_n.jpg", quality=90, optimize=True)


def enduit():
    # enduit ciment peint, avec taches, coulures de pluie et fissures (2,5 m)
    bosses = bruit(2.4)
    grain = bruit(0.6)
    taches = bruit(2.8)
    coulures = bruit(1.6, etire=(0.6, 6))
    f = fissures(3, 140, 0.8)
    alb = 0.86 + 0.06 * taches - 0.035 * grain - 0.07 * np.clip(coulures, 0, 1) - 0.14 * f
    h = 0.5 * bosses + 0.12 * grain - 0.6 * f
    return alb, h, 3.0


def parpaing():
    # parpaings 40 x 20 cm, joints de mortier ; la texture couvre 1,6 m
    y, x = np.mgrid[0:N, 0:N].astype(float)
    rang = (y // 64).astype(int)
    xb = (x + (rang % 2) * 64) % 128
    yb = y % 64
    joint = np.minimum.reduce([xb, 128 - xb, yb, 64 - yb])
    mortier = np.clip(1 - (joint - 1.5) / 1.5, 0, 1)
    pores = bruit(0.3)
    bloc_id = rang * 7 + ((x + (rang % 2) * 64) // 128).astype(int)
    teinte = (np.sin(bloc_id * 12.9898) * 43758.5453) % 1
    alb = 0.74 + 0.07 * teinte + 0.05 * bruit(2.0) - 0.06 * np.clip(pores, 0.2, 1) - 0.12 * mortier
    h = 0.35 * np.clip(pores, -1, 0) + 0.25 * bruit(1.8) - 1.4 * mortier
    return alb, h, 3.5


def banco():
    # mur en banco (terre crue) avec paille
    mottes = bruit(2.2)
    grain = bruit(0.8)
    paille = np.zeros((N, N))
    for _ in range(900):
        x, y = GRAINE.uniform(0, N, 2)
        a = GRAINE.uniform(0, np.pi)
        for t in range(int(GRAINE.uniform(6, 16))):
            paille[int(y + np.sin(a) * t) % N, int(x + np.cos(a) * t) % N] = 1
    paille = flou(paille, 0.7)
    alb = 0.82 + 0.08 * mottes - 0.05 * grain + 0.22 * np.clip(paille, 0, 1) - 0.1 * fissures(2, 140, 0.8)
    h = 0.8 * mottes + 0.2 * grain + 0.3 * paille
    return alb, h, 4.0


def tole():
    # tôle ondulée galvanisée avec rouille (1 m)
    y, x = np.mgrid[0:N, 0:N].astype(float)
    onde = np.sin(x / N * 2 * np.pi * 13)
    rouille = np.clip((bruit(2.3) + 0.25 * bruit(0.9)) * 2.2 - 0.9, 0, 1)
    coulures = np.clip(bruit(1.4, etire=(0.5, 8)) * 2 - 0.9, 0, 1)
    rouille = np.clip(rouille + coulures * 0.5, 0, 1)
    recouvrement = np.clip(1 - np.abs(y - 300) / 3, 0, 1)
    gal = 0.72 + 0.08 * bruit(1.5) + 0.06 * onde
    r = gal * (1 - rouille) + rouille * (0.55 + 0.1 * bruit(0.8))
    g = gal * (1 - rouille) + rouille * (0.30 + 0.06 * bruit(0.8))
    b = gal * (1 - rouille) + rouille * (0.17 + 0.04 * bruit(0.8))
    alb = np.stack([r, g, b], -1) * (1 - 0.35 * recouvrement[..., None])
    h = 3.0 * onde + 0.3 * bruit(0.7) * rouille - 2 * recouvrement
    return alb, h, 2.2


def bois():
    # planches verticales de 12 cm (la texture couvre 1 m)
    y, x = np.mgrid[0:N, 0:N].astype(float)
    planche = (x // 64).astype(int)
    xp = x % 64
    veine = bruit(1.2, etire=(1, 12))
    fibres = np.sin((x + 18 * veine + planche * 13) * 0.9)
    joint = np.clip(1 - np.minimum(xp, 64 - xp) / 1.6, 0, 1)
    teinte = ((np.sin(planche * 78.233) * 43758.5453) % 1)
    alb = 0.72 + 0.1 * teinte + 0.06 * fibres + 0.06 * bruit(2.0) - 0.35 * joint
    h = 0.25 * fibres + 0.3 * bruit(1.5) - 1.5 * joint
    return alb, h, 2.5


def toile():
    # toile de jute (sacs de sable, bâches)
    y, x = np.mgrid[0:N, 0:N].astype(float)
    trame = np.sin(x * np.pi / 3) * np.sign(np.sin(y * np.pi / 6))
    chaine = np.sin(y * np.pi / 3) * np.sign(np.sin(x * np.pi / 6 + np.pi / 2))
    tissage = 0.5 * (trame + chaine)
    alb = 0.8 + 0.07 * tissage + 0.07 * bruit(2.4) - 0.06 * np.clip(bruit(1.0), 0, 1)
    h = tissage + 0.2 * bruit(1.6)
    return alb, h, 2.0


def metal():
    # métal peint usé : rayures, poussière, éclats
    rayures = np.zeros((N, N))
    for _ in range(140):
        x, y = GRAINE.uniform(0, N, 2)
        a = GRAINE.uniform(0, np.pi)
        for t in range(int(GRAINE.uniform(10, 60))):
            rayures[int(y + np.sin(a) * t) % N, int(x + np.cos(a) * t) % N] = 1
    eclats = np.clip(bruit(1.8) * 4 - 2.9, 0, 1)
    poussiere = np.clip(bruit(2.4) + 0.3, 0, 1)
    alb = 0.86 - 0.08 * poussiere + 0.1 * rayures - 0.35 * eclats + 0.02 * bruit(0.6)
    h = 0.15 * bruit(0.9) - 0.6 * rayures - 0.8 * eclats
    return alb, h, 1.5


def beton():
    trous = np.clip(bruit(0.15) * 3 - 2.2, 0, 1)
    y, x = np.mgrid[0:N, 0:N].astype(float)
    coffrage = np.clip(1 - np.abs((y % 256) - 128) / 1.5, 0, 1) * 0.5
    alb = 0.78 + 0.07 * bruit(2.5) - 0.04 * bruit(0.7) - 0.25 * trous - 0.08 * coffrage - 0.1 * fissures(2, 140, 0.8)
    h = 0.3 * bruit(2.0) + 0.1 * bruit(0.6) - 1.2 * trous - 0.6 * coffrage
    return alb, h, 2.0


def touffe(dossier):
    """Touffe d'herbe sèche (paille) sur fond transparent, 256 x 256."""
    T = 256
    img = np.zeros((T, T, 4))
    teintes = np.array([[0.80, 0.65, 0.40], [0.70, 0.55, 0.32], [0.86, 0.74, 0.50], [0.62, 0.48, 0.28], [0.75, 0.62, 0.36]])
    for _ in range(170):
        x0 = GRAINE.normal(T / 2, T / 7)
        h = GRAINE.uniform(0.45, 0.98) * T
        pente = GRAINE.normal(0, 0.35)
        courbe = GRAINE.normal(0, 0.25)
        c = teintes[GRAINE.integers(len(teintes))] * GRAINE.uniform(0.85, 1.1)
        largeur = GRAINE.uniform(1.2, 2.6)
        for k in range(int(h)):
            t = k / h
            x = x0 + pente * k + courbe * k * t
            y = T - 1 - k
            l = largeur * (1 - t * 0.85)
            for dx in range(int(-l - 1), int(l + 2)):
                xi = int(x + dx)
                if 0 <= xi < T and 0 <= y < T:
                    a = np.clip(l - abs(x + dx - x - 0.0) + 0.5, 0, 1)
                    if a <= 0:
                        continue
                    ombre = 0.55 + 0.45 * t  # base plus sombre
                    img[y, xi, :3] = img[y, xi, :3] * (1 - a) + c * ombre * a
                    img[y, xi, 3] = max(img[y, xi, 3], a)
        # épi au bout de certaines tiges
        if GRAINE.random() < 0.3:
            x = x0 + pente * h + courbe * h
            for k in range(14):
                y = int(T - h + k)
                xi = int(x + GRAINE.normal(0, 1.2))
                if 0 <= xi < T and 0 <= y < T:
                    img[y, xi, :3] = c * 0.95
                    img[y, xi, 3] = 1
    Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8), "RGBA").save(dossier / "touffe.png", optimize=True)


def eau(dossier):
    """Rides de l'eau (carte de relief seule)."""
    h = 0.6 * bruit(2.0, coupe=3) + 0.4 * bruit(1.6, etire=(1, 0.6), coupe=6)
    Image.fromarray(normale(h, 6)).save(dossier / "eau_n.jpg", quality=90, optimize=True)


def photo(src, dossier, nom, taille=N, gris_detail=False, rgba=False):
    im = Image.open(src)
    im = im.convert("RGBA" if rgba else "RGB").resize((taille, taille), Image.LANCZOS)
    if gris_detail:
        a = np.asarray(im).astype(float) / 255
        lum = a @ np.array([0.2126, 0.7152, 0.0722])
        lum = lum / lum.mean() * 0.8
        lum = 0.8 + (lum - 0.8) * 0.75
        # garde un peu de la teinte d'origine pour la richesse
        couleur = a / (a.mean(axis=(0, 1)) + 1e-6) * 0.8
        a = 0.75 * np.stack([lum] * 3, -1) + 0.25 * couleur
        im = Image.fromarray(gris(a))
    if rgba:
        im.save(dossier / f"{nom}.png", optimize=True)
    else:
        im.save(dossier / f"{nom}.jpg", quality=86, optimize=True)


def principal():
    eztree = Path(sys.argv[1])
    dossier = Path(sys.argv[2])
    dossier.mkdir(parents=True, exist_ok=True)
    # le goudron vient des photos (voir textures-photos.py)
    for nom, f in [("enduit", enduit), ("parpaing", parpaing), ("banco", banco), ("tole", tole), ("bois", bois), ("toile", toile), ("metal", metal), ("beton", beton)]:
        alb, h, force = f()
        ecrire(dossier, nom, alb, h, force)
        print("fait :", nom)
    touffe(dossier)
    eau(dossier)
    print("touffe et eau : fait")
    lib = eztree / "src/lib/assets"
    app = eztree / "src/app/public"
    photo(app / "dirt_color.jpg", dossier, "sol", gris_detail=True)
    photo(app / "dirt_normal.jpg", dossier, "sol_n")
    photo(app / "grass.jpg", dossier, "herbe", gris_detail=True)
    photo(lib / "bark/oak_color_1k.jpg", dossier, "ecorce", 512)
    photo(lib / "bark/oak_normal_1k.jpg", dossier, "ecorce_n", 512)
    photo(lib / "bark/willow_color_1k.jpg", dossier, "ecorce2", 512)
    photo(lib / "bark/willow_normal_1k.jpg", dossier, "ecorce2_n", 512)
    photo(lib / "leaves/ash_color.png", dossier, "feuilles_neem", 512, rgba=True)
    photo(lib / "leaves/oak_color.png", dossier, "feuilles_larges", 512, rgba=True)
    print("photos : fait")


if __name__ == "__main__":
    principal()
