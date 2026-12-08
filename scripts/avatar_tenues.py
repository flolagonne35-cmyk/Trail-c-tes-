"""Prépare les vrais vêtements, chaussures et cheveux de l'avatar 3D à partir de la bibliothèque
d'objets MakeHuman (licence CC0 : libre, y compris dans une appli payante, sans attribution
obligatoire ; on la cite quand même). Retour de Florian : « l'avatar n'a pas progressé », les
vêtements en « peau colorée » et les cheveux en sphères faisaient jouet.

Entrées :
- `--objets` : le dossier des objets MakeHuman (clothes/, hair/, eyebrows/, eyelashes/), tels que
  publiés par makehumancommunity (paquet « makehuman-system-assets ») ;
- `--base` : le maillage de base `makehuman/data/3dobjs/base.obj` (le même que avatar_corps.py).

Comment un vêtement MakeHuman tient sur le corps (format .mhclo) : chacun de ses sommets est
accroché à 3 sommets du corps de base, avec 3 poids et un petit décalage (x, y, z), mis à l'échelle
selon la distance entre deux sommets repères du corps (x_scale, y_scale, z_scale). Quand le corps
change (taille, poids, musculature) ou bouge, le vêtement suit. MakeHuman accroche parfois les
vêtements à des « aides » (collant, jupe, cheveux invisibles) que l'appli ne charge pas : on
raccroche alors le sommet au sommet du corps le plus proche, en recalculant le décalage.
La liste `delete_verts` donne les sommets du corps cachés sous le vêtement : l'appli ne dessine pas
ces triangles (sinon la peau traverse le tissu).

Sortie : un fichier par pièce dans app/public/avatar/pieces/<nom>.bin, chargé seulement si le
coureur la porte. Format : 4 octets (longueur L de l'en-tête), L octets d'en-tête JSON, puis,
alignés sur 4 octets : ancres Uint16 (n×3, indices des sommets du corps de corps.bin), poids
Float32 (n×3), décalages Float32 (n×3, décimètres), coordonnées de texture Float32 (n×2),
triangles Uint16 (t×3, les « fixes » à la fin : chaussettes, qu'on ne teinte pas), sommets du corps
cachés Uint16, puis la texture (largeur × hauteur × canaux octets : 1 = luminance, 2 = luminance et
opacité). La texture est en niveaux de gris : l'appli la multiplie par la couleur choisie (tissu,
chaussures, cheveux), ce qui garde les plis, coutures et mèches.

    python scripts/avatar_tenues.py --objets <dossier> --base <base.obj> [--sortie app/public/avatar/pieces]
"""

from __future__ import annotations

import argparse
import json
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from avatar_corps import GROUPES, ZONES, lire_obj, zones

BRAS = {ZONES.index(z) for z in ("bras_haut", "bras_bas", "avant_bras", "main")}
SOUS_GENOU = {ZONES.index(z) for z in ("mollet_haut", "mollet_bas", "pied")}

# Pièces de l'appli : (nom, dossier MakeHuman, partie, découpe, texture (côté en pixels, canaux))
# - partie : « haut » / « bas » = morceau le plus haut / le plus bas du vêtement (les tenues MakeHuman
#   sont des ensembles haut + bas, en morceaux séparés) ; None = tout ;
# - découpe : zones du corps dont on retire le tissu (débardeur = t-shirt sans manches,
#   cuissard = collant coupé au-dessus du genou).
PIECES = [
    ("tshirt", "clothes/male_casualsuit06", "haut", None, (512, 1)),
    ("debardeur", "clothes/male_casualsuit06", "haut", BRAS, (512, 1)),
    ("brassiere", "clothes/female_sportsuit01", "haut", None, (512, 1)),
    ("short", "clothes/female_casualsuit02", "bas", None, (512, 1)),
    ("collant", "clothes/female_sportsuit01", "bas", None, (512, 1)),
    ("cuissard", "clothes/female_sportsuit01", "bas", SOUS_GENOU, (512, 1)),
    ("chaussures", "clothes/shoes06", None, None, (512, 1)),
    ("cheveux-courts", "hair/short02", None, None, (512, 2)),
    ("cheveux-attaches", "hair/ponytail01", None, None, (512, 2)),
    ("cheveux-chignon", "hair/bob02", None, None, (512, 2)),
    ("cheveux-carre", "hair/bob01", None, None, (512, 2)),
    ("cheveux-longs", "hair/long01", None, None, (512, 2)),
    ("cheveux-tresse", "hair/braid01", None, None, (512, 2)),
    ("cheveux-afro", "hair/afro01", None, None, (512, 2)),
    ("sourcils", "eyebrows/eyebrow006", None, None, (128, 2)),
    ("cils", "eyelashes/eyelashes02", None, None, (128, 2)),
]


def lire_mhclo(chemin: Path):
    """Références (3 sommets, 3 poids, décalage), échelles, sommets cachés et noms de fichiers."""
    refs, echelles, cacher, infos = [], {}, [], {}
    section = ""
    for ligne in chemin.read_text().splitlines():
        t = ligne.split()
        if not t or t[0].startswith("#"):
            continue
        if t[0] in ("x_scale", "y_scale", "z_scale"):
            echelles[t[0][0]] = (int(t[1]), int(t[2]), float(t[3]))
        elif t[0] in ("obj_file", "material"):
            infos[t[0]] = t[1]
        elif t[0] == "verts":
            section = "verts"
        elif t[0] == "delete_verts":
            section = "delete"
        elif section == "verts" and len(t) == 9:
            refs.append(([int(x) for x in t[:3]], [float(x) for x in t[3:6]], [float(x) for x in t[6:9]]))
        elif section == "verts" and len(t) == 1 and t[0].isdigit():
            refs.append(([int(t[0])] * 3, [1.0, 0.0, 0.0], [0.0, 0.0, 0.0]))
        elif section == "delete" and t[0].isdigit():
            i = 0
            while i < len(t):
                if i + 2 < len(t) and t[i + 1] == "-":
                    cacher += range(int(t[i]), int(t[i + 2]) + 1)
                    i += 3
                else:
                    cacher.append(int(t[i]))
                    i += 1
        else:
            section = "" if section != "verts" else section
    return refs, echelles, cacher, infos


def lire_obj_uv(chemin: Path):
    """Sommets, coordonnées de texture et faces (sommet, uv) d'un .obj de vêtement."""
    v, vt, f = [], [], []
    for ligne in chemin.read_text().splitlines():
        t = ligne.split()
        if not t:
            continue
        if t[0] == "v":
            v.append([float(x) for x in t[1:4]])
        elif t[0] == "vt":
            vt.append([float(x) for x in t[1:3]])
        elif t[0] == "f":
            f.append([(int(p.split("/")[0]) - 1, int(p.split("/")[1]) - 1 if "/" in p and p.split("/")[1] else -1) for p in t[1:]])
    return np.array(v), np.array(vt) if vt else np.zeros((1, 2)), f


def morceaux(nb: int, faces) -> np.ndarray:
    """Numéro de morceau (composante connexe) de chaque sommet."""
    parent = list(range(nb))

    def racine(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a
    for f in faces:
        for s, _ in f[1:]:
            parent[racine(s)] = racine(f[0][0])
    return np.array([racine(i) for i in range(nb)])


def plus_proches(points: np.ndarray, cibles: np.ndarray) -> np.ndarray:
    """Indice du point de `cibles` le plus proche de chaque point (force brute par paquets)."""
    res = np.empty(len(points), dtype=np.int64)
    for a in range(0, len(points), 512):
        d = ((points[a:a + 512, None, :] - cibles[None, :, :]) ** 2).sum(-1)
        res[a:a + 512] = d.argmin(1)
    return res


def texture(chemin: Path, cote: int, canaux: int, uvs: np.ndarray) -> bytes:
    """Texture en niveaux de gris (et opacité), normalisée pour que le tissu le plus clair vaille 1 :
    multipliée par la couleur choisie, elle donne cette couleur avec les plis et les ombres."""
    im = Image.open(chemin).convert("RGBA").resize((cote, cote), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32) / 255
    lum = 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]
    # niveau de référence : la luminance des pixels réellement utilisés par le maillage (et opaques)
    px = np.clip((uvs[:, 0] * cote).astype(int), 0, cote - 1)
    py = np.clip(((1 - uvs[:, 1]) * cote).astype(int), 0, cote - 1)
    utiles = lum[py, px][a[py, px, 3] > 0.5]
    ref = np.percentile(utiles, 92) if len(utiles) else 1.0
    lum = np.clip(lum / max(ref, 0.05), 0, 1)
    # WebGL lit la première ligne comme le bas de l'image (v = 0) : on retourne l'image
    lum, a = lum[::-1], a[::-1]
    if canaux == 1:
        return (lum * 255).round().astype(np.uint8).tobytes()
    return np.stack([lum, a[..., 3]], -1).__mul__(255).round().astype(np.uint8).tobytes()


def construire(objets: Path, base: Path, sortie: Path) -> list[str]:
    sommets, faces = lire_obj(base)
    garder = sorted({i for g in GROUPES for f in faces[g] for i in f})
    nouvel = {ancien: k for k, ancien in enumerate(garder)}
    tous = np.array(sommets)
    corps = tous[garder]
    zone_de = np.array(zones(sommets, faces, garder))
    oeil = {ZONES.index(z) for z in ("oeil_blanc", "iris", "pupille")}
    peau = np.array([k for k in range(len(garder)) if zone_de[k] not in oeil])  # pas d'accroche aux yeux
    lignes = []
    sortie.mkdir(parents=True, exist_ok=True)
    cache_vetement: dict[str, tuple] = {}
    for nom, dossier, partie, decoupe, (cote, canaux) in PIECES:
        d = objets / dossier
        if dossier not in cache_vetement:
            mhclo = next(d.glob("*.mhclo"))
            refs, echelles, cacher, infos = lire_mhclo(mhclo)
            v, vt, f = lire_obj_uv(d / infos.get("obj_file", mhclo.stem + ".obj"))
            assert len(refs) == len(v), (dossier, len(refs), len(v))
            # échelle sur le corps de base (≈ 1) : MakeHuman multiplie les décalages par distance / référence
            ech = np.array([abs(tous[echelles[a][0], k] - tous[echelles[a][1], k]) / echelles[a][2] if a in echelles else 1.0
                            for k, a in enumerate("xyz")])
            ids = np.array([r[0] for r in refs])
            w = np.array([r[1] for r in refs])
            off = np.array([r[2] for r in refs]) * ech
            p = (tous[ids] * w[..., None]).sum(1) + off
            # raccrocher au corps gardé (sans les yeux) : les aides invisibles vont au sommet de peau le plus proche
            uniques = np.unique(ids)
            vers = {int(u): nouvel[int(u)] if int(u) in nouvel and zone_de[nouvel[int(u)]] not in oeil else None for u in uniques}
            manquants = [u for u, k in vers.items() if k is None]
            if manquants:
                pp = plus_proches(tous[manquants], corps[peau])
                for u, k in zip(manquants, pp):
                    vers[u] = int(peau[k])
            ancres = np.vectorize(vers.get)(ids)
            off2 = p - (corps[ancres] * w[..., None]).sum(1)
            echelles_k = [[*(vers.get(echelles[a][0]) or plus_proches(tous[[echelles[a][0]]], corps)[0],
                             vers.get(echelles[a][1]) or plus_proches(tous[[echelles[a][1]]], corps)[0])]
                          if a in echelles else None for a in "xyz"]
            echelles_k = [[int(e[0]), int(e[1]), float(abs(corps[e[0], k] - corps[e[1], k]))] if e else None
                          for k, e in enumerate(echelles_k)]
            mor = morceaux(len(v), f)
            # sommets cachés : chacun revient au sommet du vêtement le plus proche (pour les découper par pièce)
            caches = np.array([nouvel[c] for c in cacher if c in nouvel], dtype=np.int64)
            proche = plus_proches(corps[caches], p) if len(caches) else np.zeros(0, dtype=np.int64)
            # (le .obj du vêtement est souvent décalé par rapport au corps : on se fie aux accroches)
            lignes.append(f"{dossier} : {len(v)} sommets, {len(manquants)} accroches sur des aides, raccrochées au corps")
            cache_vetement[dossier] = (v, vt, f, ancres, w, off2, echelles_k, mor, caches, proche, infos)
        v, vt, f, ancres, w, off2, echelles_k, mor, caches, proche, infos = cache_vetement[dossier]
        # sommets retenus : la partie (morceau le plus haut ou le plus bas), moins la découpe
        garde = np.ones(len(v), dtype=bool)
        if partie:
            hauteurs = {m: v[mor == m, 1].mean() for m in np.unique(mor)}
            grands = sorted((m for m in hauteurs if (mor == m).sum() > 0.15 * len(v)), key=hauteurs.get)
            cible = grands[-1] if partie == "haut" else grands[0]
            # petits morceaux (ceinture, nœud) : avec la partie dont ils sont le plus proches en hauteur
            autres = [m for m in hauteurs if m not in grands]
            choisis = {cible} | {m for m in autres if min(grands, key=lambda g: abs(hauteurs[g] - hauteurs[m])) == cible}
            garde &= np.isin(mor, list(choisis))
        if decoupe:
            dominante = ancres[np.arange(len(v)), w.argmax(1)]
            garde &= ~np.isin(zone_de[dominante], list(decoupe))
        # sommets de sortie : un par couple (sommet, uv), pour garder les coutures de texture
        cle: dict[tuple[int, int], int] = {}
        triangles, fixes = [], []
        diffuse = _diffuse(d)
        # vêtements : la carte d'ombrage (plis, coutures) plutôt que l'image imprimée, qui porte le
        # logo « MakeHuman » (pas de marque réelle sur le coureur) ; chaussures et cheveux : l'image
        ao = sorted(d.glob("*_ao.png"))
        teinte = ao[0] if ao and dossier.startswith("clothes/") and nom != "chaussures" else diffuse
        rgb = np.asarray(Image.open(diffuse).convert("RGB").resize((256, 256))).astype(np.float32) / 255
        for face in f:
            if not all(garde[s] for s, _ in face):
                continue
            q = []
            for s, t in face:
                q.append(cle.setdefault((s, t), len(cle)))
            tris = [q[0], q[1], q[2]] + ([q[0], q[2], q[3]] if len(q) == 4 else [])
            # chaussettes (blanches, peu saturées) : on ne les teinte pas
            fixe = False
            if nom == "chaussures":
                uv = vt[[t for _, t in face]].mean(0)
                c = rgb[min(255, int((1 - uv[1]) * 256)), min(255, int(uv[0] * 256))]
                fixe = c.max() - c.min() < 0.12 and c.mean() > 0.55
            (fixes if fixe else triangles).extend(tris)
        ordre = sorted(cle, key=cle.get)
        s_idx = np.array([s for s, _ in ordre])
        uv = np.array([vt[t] if t >= 0 else (0.0, 0.0) for _, t in ordre])
        retenus = set(np.nonzero(garde)[0].tolist())
        cache = {int(c) for c, pr in zip(caches, proche) if int(pr) in retenus}
        if decoupe:
            # pièce découpée : la peau des zones découpées reste visible, ainsi qu'une rangée de sommets
            # au bord de la découpe (sinon un liseré de vide apparaît entre le tissu et la peau)
            cache = {c for c in cache if zone_de[c] not in decoupe}
            for _ in range(2):
                bord = set()
                for fc in faces["body"]:
                    q = [nouvel[i] for i in fc]
                    if any(k not in cache for k in q):
                        bord.update(q)
                cache -= bord
        cache = sorted(cache)
        n = len(ordre)
        assert n < 65536
        entete = json.dumps({"version": 1, "nom": nom, "sommets": n, "triangles": (len(triangles) + len(fixes)) // 3,
                             "trianglesFixes": len(fixes) // 3, "caches": len(cache), "echelles": echelles_k,
                             "texture": {"cote": cote, "canaux": canaux},
                             "source": f"MakeHuman (CC0), {dossier.split('/')[-1]}"}, ensure_ascii=False).encode()
        blocs = [ancres[s_idx].astype("<u2").tobytes(), w[s_idx].astype("<f4").tobytes(), off2[s_idx].astype("<f4").tobytes(),
                 uv.astype("<f4").tobytes(), np.array(triangles + fixes, dtype="<u2").tobytes(), np.array(cache, dtype="<u2").tobytes(),
                 texture(teinte, cote, canaux, uv)]
        octets = bytearray(struct.pack("<I", len(entete)) + entete)
        for b in blocs:
            while len(octets) % 4:
                octets.append(0)
            octets += b
        (sortie / f"{nom}.bin").write_bytes(bytes(octets))
        lignes.append(f"  {nom}.bin : {n} sommets, {len(triangles) // 3} + {len(fixes) // 3} triangles, {len(cache)} sommets cachés, {len(octets) // 1024} Ko")
    return lignes


def _diffuse(d: Path) -> Path:
    """Texture de couleur du dossier (…_diffuse.png, ou la seule image pour sourcils et cils)."""
    liste = sorted(d.glob("*diffuse*.png")) or sorted(p for p in d.glob("*.png") if "normal" not in p.name and "_ao" not in p.name)
    return liste[0]


def main(argv=None) -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--objets", required=True, help="dossier des objets MakeHuman (clothes/, hair/…)")
    p.add_argument("--base", required=True, help="makehuman/data/3dobjs/base.obj")
    p.add_argument("--sortie", default=str(Path(__file__).resolve().parents[1] / "app/public/avatar/pieces"))
    a = p.parse_args(argv)
    for ligne in construire(Path(a.objets), Path(a.base), Path(a.sortie)):
        print(ligne)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
