// Appli installée (Android, iOS) : « Garder cette zone hors connexion », comme la version web
// (src/zoneHorsLigne.ts) : côtes, réseau des boucles, points d'eau et altitudes IGN de la zone dans
// le dossier de l'appli (src/donnees.ts les relit sans réseau), et la carte vectorielle dans un
// « pack » hors ligne de MapLibre Native (style Trail-côtes, tuiles Plan IGN, pictogrammes, polices).
// Rien ne quitte le téléphone.

import { OfflineManager } from "@maplibre/maplibre-react-native";
import { File, Paths } from "expo-file-system";

import type { IndexDepartements } from "./calcul/departements.ts";
import type { Position } from "./calcul/geo.ts";
import { RAYON_CARTE_M, urlsZone } from "./calcul/horsLigne.ts";
import type { IndexReseau } from "./calcul/reseau.ts";
import { viderCarteHorsLigne } from "./cartesHorsLigne.ts";
import { STYLE_NATIF } from "./composants/FondNatif.native.tsx";
import { chercher, effacerFichiersGardes, garderFichier } from "./donnees.ts";
import type { ZoneGardee } from "./zoneHorsLigne.ts";

export const ZONE_NATIVE_POSSIBLE = true;
const SIMULTANES = 3; // services publics partagés : peu de requêtes à la fois
const liste = () => new File(Paths.document, "zones-gardees.json");

export function zonesGardeesNatives(): ZoneGardee[] {
  try {
    const f = liste();
    return f.exists ? (JSON.parse(f.textSync()) as ZoneGardee[]) : [];
  } catch {
    return [];
  }
}

function noter(z: ZoneGardee) {
  const f = liste();
  if (!f.exists) f.create();
  f.write(JSON.stringify([...zonesGardeesNatives().filter((x) => x.nom !== z.nom), z]));
}

async function lireIndex<T>(chemin: string): Promise<T | null> {
  try { const r = await chercher(chemin); return r.ok ? ((await r.json()) as T) : null; } catch { return null; }
}

/** Carte de la zone (5 km) : pack hors ligne MapLibre ; renvoie sa taille en octets (0 si échec). */
async function garderCarte(centre: Position, nom: string, annule: () => boolean): Promise<number> {
  const dLat = RAYON_CARTE_M / 111195;
  const dLon = RAYON_CARTE_M / (111195 * Math.cos((centre.lat * Math.PI) / 180));
  const existants = await OfflineManager.getPacks();
  for (const p of existants) if ((p.metadata as { nom?: string } | undefined)?.nom === nom) await OfflineManager.deletePack(p.id);
  return new Promise<number>((fini) => {
    OfflineManager.createPack(
      // zooms MapLibre (tuiles de 512 px) : 10 à 16, soit les zooms 11 à 16 et plus de la carte de l'appli
      { mapStyle: STYLE_NATIF, bounds: [centre.lon - dLon, centre.lat - dLat, centre.lon + dLon, centre.lat + dLat],
        minZoom: 10, maxZoom: 16, metadata: { nom } },
      (pack, etat) => {
        if (annule()) { pack.pause().catch(() => undefined); fini(0); }
        else if (etat.state === "complete") fini(etat.completedResourceSize);
      },
      () => fini(0),
    ).catch(() => fini(0));
  });
}

/**
 * Met la zone de côté. `onProgres(faits, total)` pour les fichiers de données ; la carte vient à la fin.
 * Les fichiers déjà gardés ne sont pas retéléchargés.
 */
export async function garderZoneNative(centre: Position, nom: string, onProgres: (faits: number, total: number) => void,
                                       annule: () => boolean = () => false): Promise<{ echecs: number; echecsCarte: number; octets: number }> {
  const [idxCotes, idxReseau] = await Promise.all([
    lireIndex<IndexDepartements>("/cotes/index.json"), lireIndex<IndexReseau>("/reseau/index.json")]);
  if (!idxCotes && !idxReseau) return { echecs: 1, echecsCarte: 0, octets: 0 }; // pas de réseau
  // données de la zone et altitudes IGN ; la carte en images n'est pas utile (pack vectoriel)
  const urls = urlsZone(centre, idxCotes, idxReseau).filter((u) => u.startsWith("/") || u.includes("ELEVATION"));
  const total = urls.length + 1;
  let faits = 0; let echecs = 0; let octets = 0; let suivante = 0;
  const travailleur = async () => {
    while (suivante < urls.length && !annule()) {
      try { octets += await garderFichier(urls[suivante++]); } catch { echecs++; }
      onProgres(++faits, total);
    }
  };
  await Promise.all(Array.from({ length: SIMULTANES }, travailleur));
  const carte = annule() ? 0 : await garderCarte(centre, nom, annule);
  onProgres(total, total);
  octets += carte;
  if (!annule()) noter({ nom, lat: centre.lat, lon: centre.lon, octets, date: new Date().toISOString().slice(0, 10) });
  return { echecs, echecsCarte: carte ? 0 : 1, octets };
}

/** Efface toutes les zones gardées (données et cartes). */
export async function oublierZonesNatives() {
  effacerFichiersGardes();
  viderCarteHorsLigne(); // anciennes tuiles en images
  for (const p of await OfflineManager.getPacks()) await OfflineManager.deletePack(p.id);
  const f = liste();
  if (f.exists) f.delete();
}
