"""Sonde réelle des tuiles d'altitude IGN (WMTS de la Géoplateforme, licence Etalab 2.0), pour le
profil d'altitude des boucles hors réseau (ce conteneur de développement n'accède pas à data.geopf.fr).

1. Lit les capacités WMTS et garde les couches d'altitude (formats, jeux de tuiles, zooms).
2. Télécharge, pour chaque format annoncé, des tuiles autour de Rennes (zooms 10 à 15).
3. Demande au service d'altitude (RGE ALTI, déjà utilisé par l'appli) l'altitude de points pris
   dans ces tuiles : le test hors réseau compare le décodage des tuiles à ces valeurs.

Les fichiers gardent le chemin du service (data.geopf.fr/…), comme scripts/carte_ign_echantillon.py.

    python scripts/altitude_ign_echantillon.py --sortie resultats/altitude_ign
"""

from __future__ import annotations

import argparse
import json
import math
import re
import struct
import time
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import urlencode

import requests

HOTE = "https://data.geopf.fr"
CAPACITES = "/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetCapabilities"
ALTI = "/altimetrie/1.0/calcul/alti/rest/elevation.json"
RENNES = (48.1113, -1.68)
# points variés : Rennes (plat), vallée de la Vilaine, collines du Mené, Monts d'Arrée, Alpes (Chamonix)
POINTS = [RENNES, (47.86, -1.80), (48.30, -2.55), (48.40, -3.90), (45.92, 6.87)]
NS = {"w": "http://www.opengis.net/wmts/1.0", "ows": "http://www.opengis.net/ows/1.1"}


def tuile(lat: float, lon: float, z: int) -> tuple[int, int]:
    n = 2**z
    x = int((lon + 180) / 360 * n)
    y = int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)
    return x, y


def latlon(z: int, x: float, y: float) -> tuple[float, float]:
    n = 2**z
    lon = x / n * 360 - 180
    lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n))))
    return lat, lon


def couches_altitude(xml: bytes) -> list[dict]:
    racine = ET.fromstring(xml)
    sortie = []
    for c in racine.iterfind(".//w:Contents/w:Layer", NS):
        ident = c.findtext("ows:Identifier", "", NS)
        if "ELEVATION" not in ident.upper() and "MNT" not in ident.upper():
            continue
        jeux = []
        for lien in c.iterfind("w:TileMatrixSetLink", NS):
            limites = [lim.findtext("w:TileMatrix", "", NS) for lim in lien.iterfind(".//w:TileMatrixLimits", NS)]
            jeux.append({"jeu": lien.findtext("w:TileMatrixSet", "", NS), "niveaux": limites})
        sortie.append({
            "id": ident,
            "titre": c.findtext("ows:Title", "", NS),
            "formats": [f.text for f in c.iterfind("w:Format", NS)],
            "styles": [s.findtext("ows:Identifier", "", NS) for s in c.iterfind("w:Style", NS)],
            "jeux": jeux,
            "url": [r.get("template") for r in c.iterfind("w:ResourceURL", NS)],
        })
    return sortie


def apercu_flottants(octets: bytes) -> dict:
    """Premières valeurs lues en float32 petit et grand boutiste (pour reconnaître le format)."""
    n = min(len(octets) // 4, 8)
    return {"petit": list(struct.unpack(f"<{n}f", octets[: 4 * n])),
            "grand": list(struct.unpack(f">{n}f", octets[: 4 * n]))}


def main() -> None:
    a = argparse.ArgumentParser()
    a.add_argument("--sortie", type=Path, default=Path("resultats/altitude_ign"))
    sortie: Path = a.parse_args().sortie
    session = requests.Session()
    rapport: dict = {"date": time.strftime("%Y-%m-%d %H:%M"), "erreurs": [], "essais": [], "references": []}

    def garder(chemin: str, contenu: bytes) -> None:
        f = sortie / "data.geopf.fr" / re.sub(r"[?&=;:]", "_", chemin.lstrip("/"))
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_bytes(contenu)

    r = session.get(HOTE + CAPACITES, timeout=60)
    r.raise_for_status()
    couches = couches_altitude(r.content)
    rapport["couches"] = couches
    print(f"{len(couches)} couches d'altitude :", [c["id"] for c in couches])

    choisies = [c for c in couches if c["id"].startswith("ELEVATION.ELEVATIONGRIDCOVERAGE")] or couches[:3]
    for c in choisies:
        for jeu in c["jeux"][:2]:
            for fmt in c["formats"]:
                for z in (10, 12, 14, 15):
                    x, y = tuile(*RENNES, z)
                    params = {"SERVICE": "WMTS", "VERSION": "1.0.0", "REQUEST": "GetTile", "LAYER": c["id"],
                              "STYLE": (c["styles"] or ["normal"])[0], "FORMAT": fmt, "TILEMATRIXSET": jeu["jeu"],
                              "TILEMATRIX": str(z), "TILEROW": str(y), "TILECOL": str(x)}
                    chemin = "/wmts?" + urlencode(params)
                    essai = {"couche": c["id"], "jeu": jeu["jeu"], "format": fmt, "style": params["STYLE"], "z": z, "x": x, "y": y}
                    try:
                        t = session.get(HOTE + chemin, timeout=30)
                        essai.update(statut=t.status_code, type=t.headers.get("content-type"), octets=len(t.content))
                        if t.ok:
                            garder(chemin, t.content)
                            essai["fichier"] = re.sub(r"[?&=;:]", "_", chemin.lstrip("/"))
                            if not t.headers.get("content-type", "").startswith(("image/png", "image/jpeg")):
                                essai["flottants"] = apercu_flottants(t.content)
                        else:
                            essai["texte"] = t.text[:300]
                    except requests.RequestException as e:
                        essai["erreur"] = str(e)
                    rapport["essais"].append(essai)
                    print(essai.get("statut"), c["id"], jeu["jeu"], fmt, z, essai.get("octets"))

    # altitudes de référence (RGE ALTI) : coins et centre de la tuile z15 de chaque point + grille 5×5
    for lat0, lon0 in POINTS:
        for z in (12, 15):
            x, y = tuile(lat0, lon0, z)
            pts = [latlon(z, x + (i + 0.5) / 5, y + (j + 0.5) / 5) for j in range(5) for i in range(5)]
            params = {"lon": "|".join(f"{p[1]:.6f}" for p in pts), "lat": "|".join(f"{p[0]:.6f}" for p in pts),
                      "resource": "ign_rge_alti_wld", "delimiter": "|", "indent": "false", "measures": "false",
                      "zonly": "true"}
            try:
                e = session.get(HOTE + ALTI, params=params, timeout=30)
                e.raise_for_status()
                rapport["references"].append({"z": z, "x": x, "y": y, "points": pts, "altitudes": e.json()["elevations"]})
            except (requests.RequestException, KeyError, ValueError) as ex:
                rapport["erreurs"].append(f"altitudes {lat0},{lon0} z{z} : {ex}")
            # et les tuiles de ces points, pour chaque essai réussi à Rennes
            for essai in [s for s in rapport["essais"] if s.get("statut") == 200 and s["z"] == z]:
                params_t = {"SERVICE": "WMTS", "VERSION": "1.0.0", "REQUEST": "GetTile", "LAYER": essai["couche"],
                            "STYLE": essai["style"], "FORMAT": essai["format"], "TILEMATRIXSET": essai["jeu"],
                            "TILEMATRIX": str(z), "TILEROW": str(y), "TILECOL": str(x)}
                ch = "/wmts?" + urlencode(params_t)
                t = session.get(HOTE + ch, timeout=30)
                if t.ok:
                    garder(ch, t.content)

    sortie.mkdir(parents=True, exist_ok=True)
    (sortie / "rapport.json").write_text(json.dumps(rapport, ensure_ascii=False, indent=1))
    print(json.dumps({k: v for k, v in rapport.items() if k in ("erreurs",)}, ensure_ascii=False))


if __name__ == "__main__":
    main()
