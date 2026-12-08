// Chargement du corps 3D (fichier préparé par scripts/avatar_corps.py), une seule fois par session,
// et des pièces portées (vêtements, chaussures, cheveux : scripts/avatar_tenues.py), à la demande.
// Web : servis avec le site (/avatar/…) ; téléphone : depuis le site de l'appli.

import { Platform } from "react-native";

import { lireCorps, type DonneesCorps } from "./corps.ts";
import { lirePiece, type Piece } from "./pieces.ts";

const RACINE = Platform.OS === "web" ? "/avatar" : "https://trail-cotes.pages.dev/avatar";
let enCours: Promise<DonneesCorps | null> | null = null;

const binaire = (url: string) => fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))));

export function chargerCorps(): Promise<DonneesCorps | null> {
  enCours ??= binaire(`${RACINE}/corps.bin`)
    .then(lireCorps)
    .catch(() => { enCours = null; return null; });
  return enCours;
}

/** Pièces déjà chargées (partagées par tous les avatars affichés). */
export const piecesChargees = new Map<string, Piece>();
const piecesEnCours = new Map<string, Promise<Piece | null>>();

/** Charge les pièces demandées (sans réessayer en boucle celles qui échouent pendant cette session). */
export function chargerPieces(noms: string[]): Promise<(Piece | null)[]> {
  return Promise.all(noms.map((nom) => {
    let p = piecesEnCours.get(nom);
    if (!p) {
      p = binaire(`${RACINE}/pieces/${nom}.bin`)
        .then((b) => { const piece = lirePiece(b); piecesChargees.set(nom, piece); return piece; })
        .catch(() => null);
      piecesEnCours.set(nom, p);
    }
    return p;
  }));
}
