// Sauvegarde et restauration de mes données (voir src/calcul/sauvegarde.ts pour le format) :
// lecture du stockage du téléphone, fichier partagé ou téléchargé, fichier choisi puis relu.

import AsyncStorage from "@react-native-async-storage/async-storage";
import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import { Platform } from "react-native";

import { aSauvegarder, construireSauvegarde, nomFichierSauvegarde, type Sauvegarde } from "./calcul/sauvegarde.ts";
import { partagerFichier } from "./fichiers.ts";

/** Réglages rangés hors d'AsyncStorage (web : localStorage direct). */
function pairesLocalStorage(): [string, string | null][] {
  const ls = globalThis.localStorage;
  if (!ls) return [];
  const paires: [string, string | null][] = [];
  for (let i = 0; i < ls.length; i++) {
    const k = ls.key(i);
    if (k && aSauvegarder(k)) paires.push([k, ls.getItem(k)]);
  }
  return paires;
}

export async function lireMesDonnees(): Promise<Sauvegarde> {
  const cles = (await AsyncStorage.getAllKeys()).filter(aSauvegarder);
  const paires = [...(await AsyncStorage.multiGet(cles)), ...pairesLocalStorage()] as [string, string | null][];
  return construireSauvegarde(paires);
}

/** Crée le fichier : feuille de partage sur téléphone (Fichiers, Drive, mail…), téléchargement sur le web. */
export async function exporterMesDonnees(): Promise<Sauvegarde> {
  const s = await lireMesDonnees();
  await partagerFichier(nomFichierSauvegarde(), JSON.stringify(s, null, 1), "application/json");
  return s;
}

/** Ouvre le sélecteur de fichiers ; renvoie le texte, ou null si on annule. */
export async function choisirFichierSauvegarde(): Promise<string | null> {
  // « */* » : sur Android, un .json reçu par mail arrive souvent sans type reconnu
  const r = await DocumentPicker.getDocumentAsync({ type: "*/*", copyToCacheDirectory: true });
  if (r.canceled || !r.assets?.length) return null;
  const a = r.assets[0];
  return Platform.OS === "web" ? await (await fetch(a.uri)).text() : await new File(a.uri).text();
}

const abonnes = new Set<() => void>();
/** L'appli s'abonne pour tout relire après une restauration (téléphone : sans relancer l'appli). */
export function surRestauration(f: () => void): () => void {
  abonnes.add(f);
  return () => { abonnes.delete(f); };
}

/** Efface toutes les données du coureur et les zones gardées de ce téléphone (RGPD : droit à l'effacement). */
export async function effacerMesDonnees(oublierZones: () => Promise<void>): Promise<void> {
  // données du coureur, réglages, et copies locales (météo du coin, liste des zones)
  const aEffacer = (k: string) => aSauvegarder(k) || k.startsWith("trail-cotes.");
  await AsyncStorage.multiRemove((await AsyncStorage.getAllKeys()).filter(aEffacer));
  const ls = globalThis.localStorage;
  if (ls) for (const k of Array.from({ length: ls.length }, (_, i) => ls.key(i)).filter((k): k is string => !!k && aEffacer(k))) ls.removeItem(k);
  await oublierZones().catch(() => undefined);
  if (Platform.OS === "web" && typeof location !== "undefined") { location.reload(); return; }
  abonnes.forEach((f) => f());
}

/** Remplace les données de ce téléphone par la sauvegarde (les données absentes de la sauvegarde sont effacées). */
export async function restaurerMesDonnees(s: Sauvegarde): Promise<void> {
  const anciennes = (await AsyncStorage.getAllKeys()).filter(aSauvegarder);
  await AsyncStorage.multiRemove(anciennes);
  const ls = globalThis.localStorage;
  for (const [k] of pairesLocalStorage()) ls?.removeItem(k);
  await AsyncStorage.multiSet(Object.entries(s.donnees));
  // web : le thème est choisi au chargement de la page, on recharge pour tout appliquer
  if (Platform.OS === "web" && typeof location !== "undefined") { location.reload(); return; }
  abonnes.forEach((f) => f());
}
