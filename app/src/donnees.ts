// Fichiers de données publiés sur le site de l'appli (côtes, réseau des boucles, points d'eau) et
// tuiles d'altitude IGN : réseau d'abord, copie gardée sur le téléphone sinon.
//
// - Web : le service worker (public/sw.js) s'en charge, on demande simplement le fichier.
// - Appli installée : « Garder cette zone » (zoneNative.native.ts) range les fichiers dans le
//   dossier de l'appli (Documents/zones/) ; sans réseau, on lit cette copie. Mêmes fichiers que
//   ceux gardés par la version web (src/calcul/horsLigne.ts, urlsZone).

import { Directory, File, Paths } from "expo-file-system";
import { Platform } from "react-native";

export const SITE = "https://trail-cotes.pages.dev";
const NATIF = Platform.OS !== "web";

/** Adresse à demander : chemin du site (« /cotes/x.json ») ou adresse complète (tuile IGN). */
export const adresse = (chemin: string) => (chemin.startsWith("/") && NATIF ? SITE + chemin : chemin);

/** Emplacement de la copie gardée d'un fichier (appli installée). */
export function fichierGarde(chemin: string): File {
  if (chemin.startsWith("/")) return new File(Paths.document, "zones", ...chemin.slice(1).split("/"));
  // adresse externe (tuile d'altitude IGN) : un nom de fichier sûr tiré de l'adresse
  return new File(Paths.document, "zones", "ext", encodeURIComponent(chemin).slice(-200));
}

function copie(chemin: string): File | null {
  if (!NATIF) return null;
  try {
    const f = fichierGarde(chemin);
    return f.exists ? f : null;
  } catch {
    return null;
  }
}

/** Réponse du réseau, ou de la copie gardée si le réseau ne répond pas (appli installée). */
export async function chercher(chemin: string): Promise<Response> {
  try {
    const r = await fetch(adresse(chemin));
    if (r.ok || !copie(chemin)) return r;
  } catch (e) {
    if (!copie(chemin)) throw e;
  }
  return new Response(await copie(chemin)!.text(), { status: 200, headers: { "Content-Type": "application/json" } });
}

/** Contenu binaire de la copie gardée (tuile d'altitude), ou null. */
export async function octetsGardes(chemin: string): Promise<ArrayBuffer | null> {
  const f = copie(chemin);
  return f ? f.arrayBuffer() : null;
}

/** Télécharge un fichier dans la zone gardée s'il n'y est pas déjà ; renvoie sa taille. */
export async function garderFichier(chemin: string): Promise<number> {
  const f = fichierGarde(chemin);
  if (!f.exists) {
    const dossier = f.parentDirectory;
    if (!dossier.exists) dossier.create({ intermediates: true });
    await File.downloadFileAsync(adresse(chemin), f);
  }
  return f.size ?? 0;
}

/** Efface toutes les copies gardées. */
export function effacerFichiersGardes() {
  const d = new Directory(Paths.document, "zones");
  if (d.exists) d.delete();
}
