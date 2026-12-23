"""Édition de la BD TOPO : savoir quand l'IGN en publie une nouvelle, et faire recalculer les tuiles.

L'IGN publie une édition de la BD TOPO chaque trimestre (mars, juin, septembre, décembre). Le
service WFS que nous interrogeons sert toujours la dernière ; les bases déjà calculées, elles,
gardent l'ancienne. Ici :

- `edition_actuelle()` lit la date de la dernière édition sur le service de téléchargement de la
  Géoplateforme (API ouverte, réponse Atom : une entrée par fichier, dont le nom finit par la date
  d'édition, ex. « BDTOPO_3-5_TOUSTHEMES_GPKG_LAMB93_D035_2026-09-15 »).
  Doc : https://cartes.gouv.fr/aide/fr/guides-developpeur/geoplateforme/ (API Téléchargement) ;
  https://www.data.gouv.fr/dataservices/api-geoplateforme-telechargement
- `appliquer_edition()` note l'édition dans la base ; si elle change, les tuiles terminées passent
  « a_refaire » : le calcul les reprend une à une, et en attendant leurs anciennes données restent
  servies par l'appli (jamais de trou pendant la mise à jour).
"""

from __future__ import annotations

import re
import sqlite3

URL_TELECHARGEMENT = "https://data.geopf.fr/telechargement/resource/BDTOPO"
A_REFAIRE = "a_refaire"
_DATE = re.compile(r"BDTOPO[0-9A-Za-z_.-]*?_(\d{4}-\d{2}-\d{2})\b")


def lire_edition(texte: str) -> str | None:
    """Date (AAAA-MM-JJ) de l'édition la plus récente citée dans une réponse du service, ou None."""
    dates = sorted(set(_DATE.findall(texte)))
    return dates[-1] if dates else None


def edition_actuelle(zone: str = "D035", delai: float = 30) -> tuple[str | None, str]:
    """(édition, extrait de la réponse) ; édition None si le service ne répond pas ou change de format.

    Une seule zone suffit : l'édition est nationale (tous les départements sortent le même jour).
    """
    import requests

    try:
        r = requests.get(URL_TELECHARGEMENT, params={"zone": zone, "limit": 50}, timeout=delai,
                         headers={"Accept": "application/atom+xml, application/xml, application/json"})
        return (lire_edition(r.text) if r.ok else None), f"HTTP {r.status_code} : {r.text[:800]}"
    except requests.RequestException as exc:
        return None, f"{type(exc).__name__}: {exc}"


def appliquer_edition(con: sqlite3.Connection, edition: str | None, precedente: str | None = None) -> int:
    """Note l'édition dans la base. Renvoie le nombre de tuiles à refaire (0 si rien ne change).

    Base sans édition notée (calculée avant ce suivi, ou passage manqué) : elle est supposée dans
    l'édition `precedente` (celle en vigueur avant la nouvelle, notée par le workflow) ; sans elle,
    on note seulement, sans tout recalculer.
    """
    con.execute("CREATE TABLE IF NOT EXISTS meta (cle TEXT PRIMARY KEY, valeur TEXT)")
    if not edition:
        return 0
    ligne = con.execute("SELECT valeur FROM meta WHERE cle = 'edition_bdtopo'").fetchone()
    avant = ligne[0] if ligne else (precedente or None)
    n = 0
    if avant is not None and edition > avant:
        n = con.execute(f"UPDATE tuiles SET statut = '{A_REFAIRE}' WHERE statut IN ('ok', 'vide')").rowcount
    if ligne is None or edition > avant:
        con.execute("INSERT OR REPLACE INTO meta VALUES ('edition_bdtopo', ?)", (edition,))
    con.commit()
    return n


def edition_de(con: sqlite3.Connection) -> str | None:
    try:
        ligne = con.execute("SELECT valeur FROM meta WHERE cle = 'edition_bdtopo'").fetchone()
    except sqlite3.OperationalError:
        return None
    return ligne[0] if ligne else None
