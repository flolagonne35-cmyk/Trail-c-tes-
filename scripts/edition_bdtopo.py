#!/usr/bin/env python3
"""Date de la dernière édition de la BD TOPO (service de téléchargement de la Géoplateforme).

Écrit resultats/edition_bdtopo/rapport.json (édition trouvée et extrait de la réponse brute, pour
voir ce que renvoie le service si son format change). Code de sortie 0 si une édition est trouvée.
  python scripts/edition_bdtopo.py
"""

from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from trailcotes.edition import URL_TELECHARGEMENT, edition_actuelle  # noqa: E402


def main() -> int:
    edition, extrait = edition_actuelle()
    rapport = {"date_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"), "edition": edition,
               "source": URL_TELECHARGEMENT, "reponse_brute": extrait}
    sortie = Path("resultats/edition_bdtopo/rapport.json")
    sortie.parent.mkdir(parents=True, exist_ok=True)
    sortie.write_text(json.dumps(rapport, ensure_ascii=False, indent=2) + "\n")
    print(json.dumps({"edition": edition}))
    return 0 if edition else 1


if __name__ == "__main__":
    sys.exit(main())
