// Version web : les zones gardées passent par le navigateur (src/zoneHorsLigne.ts). L'appli
// installée prend zoneNative.native.ts, choisi par l'assembleur.

import type { Position } from "./calcul/geo.ts";
import type { ZoneGardee } from "./zoneHorsLigne.ts";

export const ZONE_NATIVE_POSSIBLE = false;
export const zonesGardeesNatives = (): ZoneGardee[] => [];
export async function garderZoneNative(_c: Position, _n: string, _p: (f: number, t: number) => void, _a?: () => boolean) {
  return { echecs: 1, echecsCarte: 0, octets: 0 };
}
export async function oublierZonesNatives() { /* rien sur le web */ }
