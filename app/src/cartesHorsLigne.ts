// Ancienne carte hors ligne de l'appli installée (tuiles Plan IGN en images dans le dossier de
// l'appli). Remplacée par les zones gardées (src/zoneNative.native.ts : pack vectoriel MapLibre) ;
// on lit encore les images déjà téléchargées, en repli si le fond vectoriel ne se charge pas, et
// « Effacer » les supprime avec les zones.

import { Directory, File, Paths } from "expo-file-system";
import { Platform } from "react-native";

const POSSIBLE = Platform.OS !== "web";
const fichier = (z: number, x: number, y: number) => new File(Paths.document, "tuiles", String(z), String(x), `${y}.png`);

// la carte se redessine à chaque glissement : on mémorise la réponse plutôt que d'interroger le disque
const connues = new Map<string, string | null>();

/** Adresse locale de la tuile si elle a été téléchargée, sinon null. */
export function tuileLocale(z: number, x: number, y: number): string | null {
  if (!POSSIBLE) return null;
  const cle = `${z}/${x}/${y}`;
  if (!connues.has(cle)) {
    try {
      const f = fichier(z, x, y);
      connues.set(cle, f.exists ? f.uri : null);
    } catch {
      connues.set(cle, null);
    }
  }
  return connues.get(cle)!;
}

/** Supprime toutes les tuiles en images téléchargées. */
export function viderCarteHorsLigne() {
  if (!POSSIBLE) return;
  const d = new Directory(Paths.document, "tuiles");
  if (d.exists) d.delete();
  connues.clear();
}
