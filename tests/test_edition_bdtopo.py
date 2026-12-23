"""Nouvelle édition BD TOPO : détection et recalcul des tuiles, sans trou dans les données (hors réseau)."""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import precalcul  # noqa: E402
from trailcotes.base import ouvrir  # noqa: E402
from trailcotes.edition import appliquer_edition, edition_de, lire_edition  # noqa: E402

# extrait d'une réponse Atom du service de téléchargement (forme documentée par l'IGN)
ATOM = """<?xml version="1.0" encoding="UTF-8"?><feed xmlns="http://www.w3.org/2005/Atom">
<entry><id>https://data.geopf.fr/telechargement/resource/BDTOPO/BDTOPO_3-5_TOUSTHEMES_GPKG_LAMB93_D035_2026-06-15</id>
<title>BDTOPO_3-5_TOUSTHEMES_GPKG_LAMB93_D035_2026-06-15</title></entry>
<entry><title>BDTOPO_3-5_TOUSTHEMES_SQL_LAMB93_D035_2026-09-15</title></entry>
<entry><title>BDTOPO_3-4_TOUSTHEMES_GPKG_LAMB93_D035_2025-12-15</title></entry></feed>"""


def test_lire_edition():
    assert lire_edition(ATOM) == "2026-09-15"
    assert lire_edition("<feed></feed>") is None
    assert lire_edition('{"entries": [{"name": "BDTOPO_3-5_TOUSTHEMES_GPKG_LAMB93_D035_2027-03-15"}]}') == "2027-03-15"


def test_premiere_fois_on_note_sans_tout_refaire(tmp_path):
    base = tmp_path / "b.sqlite"
    assert precalcul.main(["--zone", "48.10,-1.70,48.11,-1.69", "--demo", "--base", str(base), "--tuile", "2000"]) == 0
    con = ouvrir(base)
    assert appliquer_edition(con, "2026-09-15") == 0
    assert edition_de(con) == "2026-09-15"
    assert appliquer_edition(con, "2026-09-15") == 0  # même édition : rien
    assert appliquer_edition(con, "2026-06-15") == 0  # plus ancienne (service en retard) : rien
    assert appliquer_edition(con, None) == 0
    assert edition_de(con) == "2026-09-15"


def test_nouvelle_edition_recalcule_sans_trou_ni_doublon(tmp_path):
    base = tmp_path / "b.sqlite"
    args = ["--zone", "48.10,-1.70,48.13,-1.65", "--demo", "--base", str(base), "--tuile", "2000"]
    assert precalcul.main(args + ["--edition", "2026-09-15"]) == 0
    con = ouvrir(base)
    n_tuiles = con.execute("SELECT COUNT(*) FROM tuiles").fetchone()[0]
    total = con.execute("SELECT COUNT(*) FROM cotes").fetchone()[0]
    assert total > 0
    # nouvelle édition : 2 tuiles recalculées seulement dans ce passage
    assert precalcul.main(args + ["--edition", "2026-12-15", "--max-tuiles", "2"]) == 0
    etat = dict(con.execute("SELECT statut, COUNT(*) FROM tuiles GROUP BY statut").fetchall())
    assert etat.get("a_refaire") == n_tuiles - 2
    # pendant la mise à jour, toutes les côtes restent là (pas de trou), sans doublon
    assert con.execute("SELECT COUNT(*) FROM cotes").fetchone()[0] == total
    rapport = json.loads((tmp_path / "rapport_b.json").read_text())["resume"]
    assert rapport["Édition BD TOPO"] == "2026-12-15" and rapport["Tuiles à refaire (nouvelle édition)"] == n_tuiles - 2
    assert "restantes" in rapport["Tuiles"] and f"({n_tuiles - 2} restantes)" in rapport["Tuiles"]
    # passage suivant (sans --edition, comme les relances automatiques) : le reste est recalculé
    assert precalcul.main(args) == 0
    assert con.execute("SELECT COUNT(*) FROM tuiles WHERE statut = 'a_refaire'").fetchone()[0] == 0
    assert con.execute("SELECT COUNT(*) FROM cotes").fetchone()[0] == total


def test_reseau_nouvelle_edition_garde_les_aretes_en_attendant(tmp_path):
    import reseau_france as rf
    base = tmp_path / "r.sqlite"
    args = ["--zone", "48.10,-1.70,48.13,-1.65", "--demo", "--base", str(base)]
    assert rf.main(args + ["--edition", "2026-09-15"]) == 0
    sortie = tmp_path / "avant"
    assert rf.main(["--base", str(base), "--exporter", str(sortie)]) == 0
    con = rf.ouvrir(base)
    assert appliquer_edition(con, "2026-12-15") > 0
    sortie2 = tmp_path / "pendant"
    assert rf.main(["--base", str(base), "--exporter", str(sortie2)]) == 0
    # tuiles « à refaire » : l'appli reçoit toujours le même réseau
    assert sorted(p.name for p in sortie.iterdir()) == sorted(p.name for p in sortie2.iterdir())
    assert rf.main(args) == 0
    assert con.execute("SELECT COUNT(*) FROM tuiles WHERE statut = 'a_refaire'").fetchone()[0] == 0


def test_base_sans_edition_notee_refaite_a_la_suivante(tmp_path):
    """Passage manqué : une base qui n'a jamais noté l'édition est refaite quand une nouvelle sort."""
    base = tmp_path / "b.sqlite"
    assert precalcul.main(["--zone", "48.10,-1.70,48.11,-1.69", "--demo", "--base", str(base), "--tuile", "2000"]) == 0
    con = ouvrir(base)
    assert edition_de(con) is None
    assert appliquer_edition(con, "2026-12-15", precedente="2026-09-15") > 0
    assert edition_de(con) == "2026-12-15"
    # même édition notée par le workflow, sans nouvelle sortie : rien à refaire
    base2 = tmp_path / "c.sqlite"
    assert precalcul.main(["--zone", "48.10,-1.70,48.11,-1.69", "--demo", "--base", str(base2), "--tuile", "2000"]) == 0
    assert appliquer_edition(ouvrir(base2), "2026-09-15", precedente="") == 0
