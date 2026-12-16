"""Sonde réelle des tuiles d'altitude IGN (WMTS de la Géoplateforme, licence Etalab 2.0), pour le
profil d'altitude des boucles hors réseau (ce conteneur de développement n'accède pas à data.geopf.fr).

1. Lit les capacités WMTS et garde les couches d'altitude (formats, jeux de tuiles, zooms).
2. Lit la grille de tuiles (WGS84G, en degrés) et télécharge les tuiles x-bil de la couche haute
   résolution (RGE ALTI) autour de quelques points de France, zooms 11 à 14.
3. Demande au service d'altitude (RGE ALTI, déjà utilisé par l'appli) l'altitude de 36 points pris
   dans chaque tuile : le test hors réseau compare le décodage des tuiles à ces valeurs.

Les fichiers gardent le chemin du service (data.geopf.fr/…), comme scripts/carte_ign_echantillon.py.

    python scripts/altitude_ign_echantillon.py --sortie resultats/altitude_ign
"""

from __future__ import annotations

import argparse
import gzip
import json
import math
import re
import struct
import time
import xml.etree.ElementTree as ET
import zlib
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


def grilles(xml: bytes, utiles: set[str]) -> dict:
    """Définition des grilles de tuiles utiles : coin haut gauche (lat, lon), résolution, nombre de tuiles."""
    racine = ET.fromstring(xml)
    sortie: dict = {}
    for tms in racine.iterfind(".//w:Contents/w:TileMatrixSet", NS):
        ident = tms.findtext("ows:Identifier", "", NS)
        if ident not in utiles:
            continue
        sortie[ident] = {"crs": tms.findtext("ows:SupportedCRS", "", NS)}
        for tm in tms.iterfind("w:TileMatrix", NS):
            a, b = (float(v) for v in tm.findtext("w:TopLeftCorner", "", NS).split())
            sortie[ident][tm.findtext("ows:Identifier", "", NS)] = {
                "echelle": float(tm.findtext("w:ScaleDenominator", "0", NS)), "coin": [a, b],
                "largeur_px": int(tm.findtext("w:TileWidth", "256", NS)), "hauteur_px": int(tm.findtext("w:TileHeight", "256", NS)),
                "colonnes": int(tm.findtext("w:MatrixWidth", "0", NS)), "lignes": int(tm.findtext("w:MatrixHeight", "0", NS))}
    return sortie


# degrés par pixel en EPSG:4326 = échelle × 0,28 mm / (mètres par degré à l'équateur, OGC WMTS § 6.1)
METRES_PAR_DEGRE = 6378137 * 2 * math.pi / 360


def deg_par_px(g: dict) -> float:
    return g["echelle"] * 0.00028 / METRES_PAR_DEGRE


def tuile_grille(g: dict, lat: float, lon: float) -> tuple[int, int]:
    """Colonne, ligne d'un point dans une grille en degrés. Le coin est annoncé en lon, lat
    (« -180 90 » dans les capacités réelles de la Géoplateforme)."""
    r = deg_par_px(g)
    lon0, lat0 = g["coin"]
    return int((lon - lon0) / (r * g["largeur_px"])), int((lat0 - lat) / (r * g["hauteur_px"]))


def point_grille(g: dict, col: float, ligne: float) -> tuple[float, float]:
    r = deg_par_px(g)
    lon0, lat0 = g["coin"]
    return lat0 - ligne * r * g["hauteur_px"], lon0 + col * r * g["largeur_px"]


def apercu_flottants(octets: bytes) -> dict:
    """Premières valeurs lues en float32 petit et grand boutiste (pour reconnaître le format)."""
    n = min(len(octets) // 4, 8)
    def propre(v: float) -> float | None:  # NaN et infini ne sont pas du JSON valide
        return v if math.isfinite(v) else None
    return {"petit": [propre(v) for v in struct.unpack(f"<{n}f", octets[: 4 * n])],
            "grand": [propre(v) for v in struct.unpack(f">{n}f", octets[: 4 * n])]}


def main() -> None:
    a = argparse.ArgumentParser()
    a.add_argument("--sortie", type=Path, default=Path("resultats/altitude_ign"))
    sortie: Path = a.parse_args().sortie
    session = requests.Session()
    rapport: dict = {"date": time.strftime("%Y-%m-%d %H:%M"), "erreurs": [], "essais": []}

    def garder(chemin: str, contenu: bytes) -> None:
        f = sortie / "data.geopf.fr" / re.sub(r"[?&=;:]", "_", chemin.lstrip("/"))
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_bytes(contenu)

    r = session.get(HOTE + CAPACITES, timeout=60)
    r.raise_for_status()
    couches = couches_altitude(r.content)
    rapport["couches"] = couches
    print(f"{len(couches)} couches d'altitude :", [c["id"] for c in couches])

    rapport["grilles"] = grilles(r.content, {j["jeu"] for c in couches for j in c["jeux"]})

    # tuiles x-bil de la couche haute résolution (RGE ALTI) autour de chaque point, zooms 11 à 14,
    # avec la taille réellement transférée (compression gzip ou non)
    couche = next(c for c in couches if c["id"] == "ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES")
    jeu = couche["jeux"][0]["jeu"]
    for lat0, lon0 in POINTS:
        for z in (11, 12, 13, 14):
            g = rapport["grilles"][jeu].get(str(z))
            if not g:
                continue
            col, ligne = tuile_grille(g, lat0, lon0)
            params = {"SERVICE": "WMTS", "VERSION": "1.0.0", "REQUEST": "GetTile", "LAYER": couche["id"],
                      "STYLE": "normal", "FORMAT": couche["formats"][0], "TILEMATRIXSET": jeu,
                      "TILEMATRIX": str(z), "TILEROW": str(ligne), "TILECOL": str(col)}
            chemin = "/wmts?" + urlencode(params)
            essai = {"lat": lat0, "lon": lon0, "z": z, "col": col, "ligne": ligne}
            try:
                t = session.get(HOTE + chemin, timeout=30, stream=True, headers={"Accept-Encoding": "gzip"})
                brut = t.raw.read(decode_content=False)
                essai.update(statut=t.status_code, type=t.headers.get("content-type"),
                             encodage=t.headers.get("content-encoding"), transfere=len(brut))
                # le serveur réel répond en « deflate » (vu le 16/12) ; on garde la tuile décompressée
                encodage = t.headers.get("content-encoding")
                contenu = (gzip.decompress(brut) if encodage == "gzip" else zlib.decompress(brut) if encodage == "deflate" else brut)
                essai["octets"] = len(contenu)
                if t.ok:
                    garder(chemin, contenu)
                    essai["fichier"] = re.sub(r"[?&=;:]", "_", chemin.lstrip("/"))
                    essai["flottants"] = apercu_flottants(contenu)
                    # altitudes de référence RGE ALTI sur une grille 6×6 dans la tuile
                    pts = [point_grille(g, col + (i + 0.5) / 6, ligne + (j + 0.5) / 6) for j in range(6) for i in range(6)]
                    pa = {"lon": "|".join(f"{p[1]:.6f}" for p in pts), "lat": "|".join(f"{p[0]:.6f}" for p in pts),
                          "resource": "ign_rge_alti_wld", "delimiter": "|", "indent": "false", "measures": "false",
                          "zonly": "true"}
                    e = session.get(HOTE + ALTI, params=pa, timeout=30)
                    e.raise_for_status()
                    essai["references"] = {"points": pts, "altitudes": e.json()["elevations"]}
                else:
                    essai["texte"] = contenu[:200].decode("utf-8", "replace")
            except (requests.RequestException, KeyError, ValueError, OSError) as ex:
                rapport["erreurs"].append(f"{lat0},{lon0} z{z} : {ex}")
            rapport["essais"].append(essai)
            print(essai.get("statut"), z, lat0, lon0, essai.get("transfere"), essai.get("encodage"))

    sortie.mkdir(parents=True, exist_ok=True)
    (sortie / "rapport.json").write_text(json.dumps(rapport, ensure_ascii=False, indent=1))
    print(json.dumps({k: v for k, v in rapport.items() if k in ("erreurs",)}, ensure_ascii=False))


if __name__ == "__main__":
    main()
