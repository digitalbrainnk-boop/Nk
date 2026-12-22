"""Textures de sol tirées de photos réelles prises au Burkina Faso (fournies par
l'auteur du jeu) : latérite gravillonnée, accotement en gravillons, goudron.

Méthode : on choisit automatiquement, dans le bas des photos (sol proche),
des carrés dont la couleur correspond à la matière voulue, puis on les
assemble en « courtepointe » avec des raccords fondus. Le résultat (512 x 512)
se répète sans couture visible. Une carte de relief est déduite de la photo.

Utilisation :
  python3 -I scripts/textures-photos.py <dossier des photos> public/textures
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image

N = 512
P = 176  # taille d'un morceau dans la texture finale
ALEA = np.random.default_rng(7)

# (photo, zone en fractions de l'image : x0, y0, x1, y1, taille du morceau source en px)
SOURCES = {
    "laterite": [
        ("96551f55-image.jpg", (0.10, 0.64, 1.00, 0.84), 150),
        ("a21fba61-image.jpg", (0.35, 0.78, 1.00, 0.96), 150),
        ("1c8dfe7a-image.jpg", (0.50, 0.52, 1.00, 0.72), 120),
    ],
    "gravillons": [
        ("96551f55-image.jpg", (0.00, 0.72, 0.65, 1.00), 160),
        ("a21fba61-image.jpg", (0.00, 0.80, 0.70, 1.00), 160),
        ("1c8dfe7a-image.jpg", (0.45, 0.55, 1.00, 0.85), 140),
    ],
    "goudron": [
        ("334e2b92-image.jpg", (0.00, 0.68, 1.00, 1.00), 200),
        ("0a67777a-image.jpg", (0.10, 0.62, 0.60, 0.95), 170),
    ],
}


def classe(m):
    """Matière d'un morceau d'après sa couleur moyenne (ou None)."""
    r, g, b = m.reshape(-1, 3).mean(0) / 255
    lum = 0.3 * r + 0.59 * g + 0.11 * b
    sat = (max(r, g, b) - min(r, g, b)) / (max(r, g, b) + 1e-6)
    if r > g * 1.22 and r > b * 1.4 and 0.38 < lum < 0.75:
        return "laterite"
    if sat < 0.16 and lum < 0.42:
        return "goudron"
    if 0.12 < sat < 0.34 and 0.42 < lum < 0.72 and r >= g >= b and r < g * 1.2:
        return "gravillons"
    return None


def homogene(m):
    """Rejette les morceaux à cheval sur deux matières, ombrés ou avec des déchets."""
    q = m.shape[0] // 2
    moyennes = [m[i : i + q, j : j + q].reshape(-1, 3).mean(0) for i in (0, q) for j in (0, q)]
    ecart = np.max(np.std(moyennes, axis=0))
    a = m.reshape(-1, 3).astype(float)
    lum = a @ np.array([0.3, 0.59, 0.11])
    sombre = np.mean(lum < 55)  # ombres d'arbres
    bleu = np.mean((a[:, 2] > a[:, 0] + 25) & (a[:, 2] > 120))  # bouteilles plastiques
    blanc = np.mean(lum > 225)  # sachets
    blanchatre = np.mean(lum > 200)
    return ecart < 7 and sombre < 0.04 and bleu < 0.001 and blanc < 0.002 and blanchatre < 0.01


def morceaux(dossier, matiere):
    res = []
    for fichier, (x0, y0, x1, y1), t in SOURCES[matiere]:
        chemin = dossier / fichier
        if not chemin.exists():
            print("photo absente :", fichier)
            continue
        im = np.asarray(Image.open(chemin).convert("RGB"))
        h, w, _ = im.shape
        for _ in range(500):
            x = int(ALEA.uniform(x0 * w, x1 * w - t))
            y = int(ALEA.uniform(y0 * h, y1 * h - t))
            if x < 0 or y < 0:
                continue
            m = im[y : y + t, x : x + t]
            if m.shape[:2] != (t, t) or classe(m) != matiere or not homogene(m):
                continue
            res.append(np.asarray(Image.fromarray(m).resize((P, P), Image.LANCZOS)).astype(float))
            if len(res) >= 60:
                return res
    return res


def fenetre():
    r = np.ones(P)
    f = P - PAS
    t = np.linspace(0, 1, f)
    lisse = t * t * (3 - 2 * t)
    r[:f] = lisse
    r[-f:] = lisse[::-1]
    return np.outer(r, r)[..., None] + 1e-4


def courtepointe(liste):
    """Morceaux posés au hasard (avec raccord périodique) et fondus en disque."""
    moyenne = np.mean([m.reshape(-1, 3).mean(0) for m in liste], axis=0)
    somme = np.zeros((N, N, 3))
    poids = np.zeros((N, N, 1))
    t = (np.arange(P) - (P - 1) / 2) / (P / 2)
    r2 = t[None, :] ** 2 + t[:, None] ** 2
    w = (np.clip(1 - r2, 0, 1) ** 2)[..., None] + 1e-5
    for k in range(90):
        m = liste[ALEA.integers(len(liste))].copy()
        if ALEA.random() < 0.5:
            m = m[:, ::-1]
        if ALEA.random() < 0.5:
            m = m[::-1]
        # rapproche la teinte de la moyenne (évite l'effet « damier »)
        m = m - 0.75 * (m.reshape(-1, 3).mean(0) - moyenne)
        y0, x0 = ALEA.integers(0, N, 2)
        ys = (np.arange(P) + y0) % N
        xs = (np.arange(P) + x0) % N
        somme[np.ix_(ys, xs)] += m * w
        poids[np.ix_(ys, xs)] += w
    vide = poids < 1e-3
    res = somme / np.maximum(poids, 1e-6)
    res[vide[..., 0]] = moyenne
    return np.clip(res, 0, 255)


def normale(alb, force):
    lum = alb @ np.array([0.3, 0.59, 0.11]) / 255
    # passe-haut : seul le grain fin fait du relief
    k = np.fft.fftfreq(N) * N
    kx, ky = np.meshgrid(k, k)
    bas = np.real(np.fft.ifft2(np.fft.fft2(lum) * np.exp(-(kx**2 + ky**2) / (2 * 40**2))))
    h = lum - bas
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5 * force
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5 * force
    n = np.stack([-dx, dy, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return ((n * 0.5 + 0.5) * 255).astype(np.uint8)


def principal():
    dossier = Path(sys.argv[1])
    sortie = Path(sys.argv[2])
    sortie.mkdir(parents=True, exist_ok=True)
    for matiere, force in [("laterite", 6), ("gravillons", 7), ("goudron", 4)]:
        liste = morceaux(dossier, matiere)
        print(matiere, ":", len(liste), "morceaux retenus")
        if len(liste) < 8:
            raise SystemExit(f"pas assez de morceaux pour {matiere}")
        alb = courtepointe(liste)
        if matiere == "laterite":
            # la latérite des photos tire sur le rouge-orangé : on ravive légèrement la teinte
            lum = (alb @ np.array([0.3, 0.59, 0.11]))[..., None]
            alb = np.clip(lum + (alb - lum) * 1.35, 0, 255)
        Image.fromarray(alb.astype(np.uint8)).save(sortie / f"{matiere}.jpg", quality=88, optimize=True)
        Image.fromarray(normale(alb, force)).save(sortie / f"{matiere}_n.jpg", quality=90, optimize=True)


if __name__ == "__main__":
    principal()
