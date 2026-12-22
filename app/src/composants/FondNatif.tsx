// Version web : rien ici, le fond vectoriel du web est FondVectoriel.tsx (MapLibre GL JS).
// L'appli installée prend FondNatif.native.tsx (MapLibre Native), choisi par l'assembleur.

import type { Position } from "../calcul/geo.ts";

export const STYLE_NATIF = "";
export const FOND_NATIF_POSSIBLE = false;

export function FondNatif(_: {
  centre: Position; zoom: number; largeur: number; hauteur: number;
  onEtat: (e: "pret" | "echec") => void;
}) {
  return null;
}
