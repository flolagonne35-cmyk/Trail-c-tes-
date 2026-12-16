"""Échantillon réel de la carte Plan IGN vectorielle autour de Rennes, pour tester le style de
l'appli hors réseau (ce conteneur de développement n'accède pas à data.geopf.fr).

Télécharge, depuis la Géoplateforme IGN (licence Etalab 2.0) :
- le style officiel PLAN.IGN « standard » (base de notre style, voir scripts/style_carte.py) ;
- les pictogrammes (sprite PlanIgn, 1x et 2x) ;
- les polices (glyphes) des 512 premiers caractères pour chaque police du style ;
- les tuiles vectorielles (.pbf) des zooms 10 à 16 dans un rayon de 1,5 km autour de Rennes.

Les fichiers gardent le chemin du service (data.geopf.fr/…) : le test de l'appli (Playwright)
répond aux requêtes vers data.geopf.fr avec ces fichiers.

    python scripts/carte_ign_echantillon.py --sortie resultats/carte_ign
"""

from __future__ import annotations

import argparse
import json
import math
import time
from pathlib import Path
from urllib.parse import quote

import requests

HOTE = "https://data.geopf.fr"
STYLE = "/annexes/ressources/vectorTiles/styles/PLAN.IGN/standard.json"
SPRITE = "/annexes/ressources/vectorTiles/styles/PLAN.IGN/sprite/PlanIgn"
GLYPHES = "/annexes/ressources/vectorTiles/fonts/{fontstack}/{range}.pbf"
TUILES = "/tms/1.0.0/PLAN.IGN/{z}/{x}/{y}.pbf"
RENNES = (48.1113, -1.68)


def tuile(lat: float, lon: float, z: int) -> tuple[int, int]:
    n = 2**z
    x = int((lon + 180) / 360 * n)
    y = int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)
    return x, y


def tuiles_autour(lat: float, lon: float, rayon_m: float, zooms: range) -> list[tuple[int, int, int]]:
    d_lat = rayon_m / 111_200
    d_lon = rayon_m / (111_200 * math.cos(math.radians(lat)))
    liste = []
    for z in zooms:
        x0, y0 = tuile(lat + d_lat, lon - d_lon, z)
        x1, y1 = tuile(lat - d_lat, lon + d_lon, z)
        liste += [(z, x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]
    return liste


def polices(style: dict) -> set[str]:
    """Toutes les piles de polices citées par le style (valeurs simples ou expressions)."""
    trouvees: set[str] = set()

    def parcourir(v):
        if isinstance(v, list):
            if v and all(isinstance(x, str) for x in v) and any(" " in x or x[:1].isupper() for x in v):
                trouvees.add(",".join(v))
            for x in v:
                parcourir(x)
        elif isinstance(v, dict):
            for x in v.values():
                parcourir(x)

    for couche in style.get("layers", []):
        parcourir((couche.get("layout") or {}).get("text-font"))
    return trouvees


def main() -> None:
    a = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    a.add_argument("--sortie", default="resultats/carte_ign")
    a.add_argument("--rayon", type=float, default=1500)
    args = a.parse_args()
    sortie = Path(args.sortie)
    session = requests.Session()
    rapport: dict = {"date": time.strftime("%Y-%m-%d %H:%M"), "fichiers": 0, "octets": 0, "erreurs": []}

    def telecharger(chemin: str) -> bytes | None:
        cible = sortie / "data.geopf.fr" / chemin.lstrip("/")
        try:
            r = session.get(HOTE + chemin, timeout=30)
            if r.status_code == 204:  # tuile vide (mer, hors couverture)
                return b""
            r.raise_for_status()
        except requests.RequestException as e:
            rapport["erreurs"].append(f"{chemin} : {e}")
            return None
        cible.parent.mkdir(parents=True, exist_ok=True)
        cible.write_bytes(r.content)
        rapport["fichiers"] += 1
        rapport["octets"] += len(r.content)
        return r.content

    brut = telecharger(STYLE)
    if brut is None:
        raise SystemExit("style PLAN.IGN introuvable")
    style = json.loads(brut)
    rapport["style"] = {"sources": style.get("sources"), "glyphs": style.get("glyphs"), "sprite": style.get("sprite"),
                        "couches": len(style.get("layers", []))}
    for suffixe in ("", "@2x"):
        for ext in (".json", ".png"):
            telecharger(SPRITE + suffixe + ext)
    rapport["polices"] = sorted(polices(style))
    for pile in rapport["polices"]:
        for plage in ("0-255", "256-511"):
            telecharger(GLYPHES.format(fontstack=quote(pile), range=plage))
    liste = tuiles_autour(*RENNES, args.rayon, range(10, 17))
    rapport["tuiles"] = len(liste)
    for z, x, y in liste:
        telecharger(TUILES.format(z=z, x=x, y=y))
        time.sleep(0.05)  # service public partagé
    (sortie / "rapport.json").write_text(json.dumps(rapport, ensure_ascii=False, indent=1))
    print(json.dumps({k: v for k, v in rapport.items() if k != "style"}, ensure_ascii=False)[:2000])
    if rapport["erreurs"]:
        raise SystemExit(f"{len(rapport['erreurs'])} erreurs")


if __name__ == "__main__":
    main()
