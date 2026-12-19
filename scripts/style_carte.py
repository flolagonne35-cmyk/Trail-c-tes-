"""Style de carte Trail-côtes, tiré du style officiel Plan IGN vectoriel.

Le Plan IGN « standard » est fait pour tout montrer : routes rouges et jaunes, beaucoup de
pictogrammes. Sur une carte de côtes, les routes colorées se confondent avec nos côtes (orange à
rouge). On garde les couches et les filtres de l'IGN (justes et entretenus), et on change :
- les couleurs, vers la palette de l'appli : fond papier, végétation vert doux, eau bleu clair,
  routes blanches bordées de gris (plus de rouge ni de jaune), bâti discret ;
- les chemins et sentiers, mis en valeur en brun (le terrain du traileur) ;
- les courbes de niveau, gardées en brun clair (le relief se lit) ;
- les couches inutiles à la course retirées (cadastre, bornes kilométriques).

Licence des données et du style d'origine : Etalab 2.0 (IGN, Géoplateforme).

    python scripts/style_carte.py resultats/carte_ign/data.geopf.fr/annexes/.../standard.json \
        app/public/carte/style.json
    python scripts/style_carte.py … --sombre app/public/carte/style-sombre.json   (mode sombre)
"""

from __future__ import annotations

import argparse
import colorsys
import json
import re
from pathlib import Path

# palette de l'appli (app/src/theme.ts)
CLAIR = {
    "FOND": "#F6F4EF",
    "VEGETATION": (0.30, 0.22, 0.64, 0.28),  # teinte, saturation, clarté de base + écart (HSL) : vert doux
    "EAU_SURFACE": "#CFE1EC", "EAU_LIGNE": "#8DB6D3", "EAU_TEXTE": "#2F6F9F",
    "ROUTE": "#FFFFFF", "ROUTE_BORD": "#CFC8BA", "CHEMIN": "#9A7550", "COURBE": "#CDBBA2",
    "BATI": "#E4DFD4", "BATI_BORD": "#D3CCBE", "FER": "#A3A39C", "LIMITE": "#C3B3CF",
    "TEXTE": "#3F463F", "HALO": "#FFFFFF",
    "AUTRES": (0.45, 0.80, 0.18),  # saturation × , clarté de base + écart des autres surfaces
}
# mode sombre (app/src/theme.ts, SOMBRE_P) : fond vert-noir, routes gris foncé, chemins brun clair,
# textes clairs à halo sombre ; les côtes (orange) et l'eau ressortent toujours
SOMBRE = {
    "FOND": "#101713",
    "VEGETATION": (0.30, 0.20, 0.12, 0.08),
    "EAU_SURFACE": "#1A2C3A", "EAU_LIGNE": "#2F5675", "EAU_TEXTE": "#8FBFE3",
    "ROUTE": "#3A433D", "ROUTE_BORD": "#222A25", "CHEMIN": "#B08A62", "COURBE": "#4A4236",
    "BATI": "#232B26", "BATI_BORD": "#2E3731", "FER": "#5E625C", "LIMITE": "#5B4E66",
    "TEXTE": "#D5DCD4", "HALO": "#101713",
    "AUTRES": (0.30, 0.12, 0.08),
}
P = dict(CLAIR)

RETIRER = re.compile(r"^(parcellaire|toponyme_parcellaire|toponyme_routier_borne)")


def hsl(couleur: str) -> tuple[float, float, float, float] | None:
    """(teinte, saturation, luminosité, opacité) d'une couleur CSS #rgb, #rrggbb, rgb(a) ou hsl(a)."""
    c = couleur.strip().lower()
    m = re.fullmatch(r"#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})", c)
    if m:
        h = m.group(1)
        if len(h) == 3:
            h = "".join(x * 2 for x in h)
        r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
        a = int(h[6:8], 16) / 255 if len(h) == 8 else 1.0
    else:
        m = re.fullmatch(r"rgba?\(([^)]*)\)", c)
        if m:
            p = [float(x) for x in re.split(r"[\s,/]+", m.group(1).strip()) if x]
            r, g, b = (x / 255 for x in p[:3])
            a = p[3] if len(p) > 3 else 1.0
        else:
            m = re.fullmatch(r"hsla?\(([^)]*)\)", c)
            if not m:
                return None
            p = [float(x.rstrip("%")) for x in re.split(r"[\s,/]+", m.group(1).strip()) if x]
            return (p[0] / 360 % 1, p[1] / 100, p[2] / 100, p[3] if len(p) > 3 else 1.0)
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    return (h, s, l, a)


def css(h: float, s: float, l: float, a: float = 1.0) -> str:
    r, g, b = colorsys.hls_to_rgb(h % 1, max(0, min(1, l)), max(0, min(1, s)))
    hexa = "#" + "".join(f"{round(x * 255):02X}" for x in (r, g, b))
    return hexa if a >= 0.999 else f"rgba({round(r * 255)},{round(g * 255)},{round(b * 255)},{round(a, 3)})"


def avec_opacite(cible: str, a: float) -> str:
    h, s, l, _ = hsl(cible)
    return css(h, s, l, a)


def recolorer(couche: dict, propriete: str, couleur: str) -> str:
    """Nouvelle couleur d'après la famille de la couche et la propriété peinte."""
    v = hsl(couleur)
    if v is None:
        return couleur
    h, s, l, a = v
    sl = couche.get("source-layer", "")
    texte = propriete.startswith("text-")
    if propriete == "text-halo-color" or propriete == "icon-halo-color":
        return avec_opacite(P["HALO"], a)
    if texte:
        return avec_opacite(P["EAU_TEXTE"] if sl.startswith("toponyme_hydro") else P["TEXTE"], a)
    if couche.get("type") == "background" or sl == "fond_opaque":
        return P["FOND"]
    if sl.startswith("routier_chemin"):
        return avec_opacite(P["CHEMIN"], a)
    if sl.startswith("routier"):
        # bordure (couleur sombre) ou cœur de la route (couleur claire)
        return avec_opacite(P["ROUTE_BORD"] if l < 0.62 else P["ROUTE"], a)
    if sl.startswith("hydro"):
        return avec_opacite(P["EAU_SURFACE"] if couche.get("type") == "fill" else P["EAU_LIGNE"], a)
    if sl.startswith(("oro_courbe", "oro_lin")):
        return avec_opacite(P["COURBE"], a)
    if sl.startswith("bati"):
        return avec_opacite(P["BATI_BORD"] if couche.get("type") == "line" else P["BATI"], a)
    if sl.startswith("ferre"):
        return avec_opacite(P["FER"], a)
    if sl.startswith("limite"):
        return avec_opacite(P["LIMITE"], a)
    if sl.startswith("ocs_vegetation"):
        # garder les écarts de clarté de l'IGN (bois plus foncé que prairie), dans notre vert
        v = P["VEGETATION"]
        return css(v[0], v[1], v[2] + v[3] * l, a)
    # autres surfaces (sol nu, sable, glacier…) : couleur d'origine adoucie vers le papier
    k = P["AUTRES"]
    return css(h, s * k[0], k[1] + k[2] * l, a)


def parcourir(valeur, couche: dict, propriete: str):
    if isinstance(valeur, str):
        return recolorer(couche, propriete, valeur) if hsl(valeur) else valeur
    if isinstance(valeur, list):
        return [parcourir(x, couche, propriete) for x in valeur]
    if isinstance(valeur, dict):
        return {k: parcourir(x, couche, propriete) for k, x in valeur.items()}
    return valeur


def styler(style: dict) -> dict:
    couches = []
    for c in style["layers"]:
        if RETIRER.match(c.get("source-layer", "")):
            continue
        c = json.loads(json.dumps(c))
        paint = c.get("paint") or {}
        for p in list(paint):
            if "color" in p:
                paint[p] = parcourir(paint[p], c, p)
        sl = c.get("source-layer", "")
        if sl.startswith("routier_chemin") and c.get("type") == "line":
            # sentiers bien visibles dès le zoom 13
            largeur = paint.get("line-width")
            if isinstance(largeur, (int, float)):
                paint["line-width"] = max(largeur, 1.4)
        if sl.startswith("oro_courbe") and c.get("type") == "line":
            paint["line-opacity"] = 0.8
        if c.get("type") == "fill-extrusion":
            continue  # pas de 3D : carte à plat, lisible
        couches.append(c)
    nouveau = {k: v for k, v in style.items() if k != "layers"}
    # tuiles déclarées directement (sans le fichier de métadonnées, une requête de moins et rien de
    # plus à garder hors connexion) ; détaillées jusqu'au zoom 16, agrandies au-delà (comme l'appli
    # « Cartes IGN » : https://github.com/IGNF/cartes-ign-app, offline-maps.js)
    sources = {}
    for nom, src in style.get("sources", {}).items():
        src = {k: v for k, v in src.items() if k != "url"}
        if src.get("type") == "vector":
            src.setdefault("maxzoom", 16)
            src.setdefault("attribution", "© IGN")
        sources[nom] = src
    nouveau["sources"] = sources
    nouveau["name"] = "Trail-côtes (d'après Plan IGN standard, Etalab 2.0)"
    nouveau["layers"] = couches
    return nouveau


def main() -> None:
    a = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    a.add_argument("entree")
    a.add_argument("sortie")
    a.add_argument("--sombre", action="store_true", help="version sombre (mode sombre de l'appli)")
    args = a.parse_args()
    P.update(SOMBRE if args.sombre else CLAIR)
    style = styler(json.loads(Path(args.entree).read_text()))
    Path(args.sortie).parent.mkdir(parents=True, exist_ok=True)
    Path(args.sortie).write_text(json.dumps(style, ensure_ascii=False, separators=(",", ":")))
    print(f"{len(style['layers'])} couches → {args.sortie}")


if __name__ == "__main__":
    main()
