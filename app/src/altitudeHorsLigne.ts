// Altitudes d'un tracé : le service d'altitude IGN en ligne, et sans réseau les tuiles d'altitude
// IGN de la zone gardée (src/calcul/altitudeTuiles.ts, même donnée RGE ALTI, D+ à moins de 2 %).

import { altitudesParTuiles } from "./calcul/altitudeTuiles.ts";
import { altitudesIgn } from "./calcul/ign.ts";
import type { Altitudes } from "./calcul/parcours.ts";
import { ZONE_WEB_POSSIBLE } from "./zoneHorsLigne.ts";

/** Part de points sans altitude au-delà de laquelle le profil n'est pas fiable (même règle qu'en ligne). */
const MANQUE_MAX = 0.05;

/** Contenu d'une tuile gardée sur le téléphone (zone gardée ou cache automatique de la carte), sans réseau. */
async function tuileGardee(url: string): Promise<ArrayBuffer | null> {
  const r = await caches.match(url);
  return r ? r.arrayBuffer() : null;
}

/**
 * Fonction d'altitudes pour analyserGpx. `viaZone()` dit après coup si les altitudes viennent des
 * tuiles gardées (pour le dire au coureur).
 */
export function altitudesAvecZone(): { altitudes: Altitudes; viaZone: () => boolean } {
  let viaZone = false;
  const altitudes: Altitudes = async (lat, lon, onProgres) => {
    const horsLigne = typeof navigator !== "undefined" && navigator.onLine === false;
    if (!horsLigne || !ZONE_WEB_POSSIBLE) {
      try {
        return await altitudesIgn(lat, lon, onProgres, 150, 2);
      } catch (e) {
        if (!ZONE_WEB_POSSIBLE) throw e;
      }
    }
    const z = await altitudesParTuiles(lat, lon, tuileGardee);
    if (z.filter((v) => v === null).length > MANQUE_MAX * z.length) throw new Error("Zone non gardée : pas d'altitudes sur le téléphone.");
    viaZone = true;
    onProgres?.(lat.length, lat.length);
    return z;
  };
  return { altitudes, viaZone: () => viaZone };
}
