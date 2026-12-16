// Altitudes sans réseau : tuiles d'altitude IGN gardées avec la zone (« Garder cette zone »).
//
// Source : couche WMTS ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES de la Géoplateforme (RGE ALTI,
// Licence Ouverte Etalab 2.0), la même donnée que le service d'altitude utilisé en ligne
// (src/calcul/ign.ts), rééchantillonnée en grille. Vérifié sur le service réel
// (scripts/altitude_ign_echantillon.py, resultats/altitude_ign/rapport.json) :
// - grille WGS84G (degrés), coin haut gauche lon −180, lat 90 ; au zoom z une tuile couvre
//   180 / 2^z degrés de côté, 256 × 256 pixels ;
// - format image/x-bil;bits=32 : 256 × 256 flottants 32 bits petit-boutistes, ligne par ligne
//   du nord au sud, −99999 hors données (mer, étranger).

export const COUCHE_ALTITUDE = "ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES";
export const GRILLE_ALTITUDE = "WGS84G_6_14";
export const TAILLE_ALTITUDE = 256;
/**
 * Zoom gardé pour le profil hors réseau : pixel ≈ 19 m nord-sud × 13 m est-ouest à 48° N
 * (la boucle est lissée sur 30 m et échantillonnée tous les 50 m). Choix et mesure de l'écart
 * avec le service en ligne : docs/retours-16-12.md.
 */
export const ZOOM_ALTITUDE = 12;
const NODATA = -99998; // le service renvoie −99999 : tout ce qui est en dessous est « sans donnée »

export const degresTuile = (z: number) => 180 / 2 ** z;

export type TuileAlti = { z: number; col: number; ligne: number };

export function tuileAltitude(lat: number, lon: number, z = ZOOM_ALTITUDE): TuileAlti {
  const d = degresTuile(z);
  return { z, col: Math.floor((lon + 180) / d), ligne: Math.floor((90 - lat) / d) };
}

/** Adresse WMTS (KVP) de la tuile : la même chaîne sert au téléchargement et au cache. */
export function urlTuileAltitude(t: TuileAlti): string {
  return "https://data.geopf.fr/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile"
    + `&LAYER=${COUCHE_ALTITUDE}&STYLE=normal&FORMAT=image%2Fx-bil%3Bbits%3D32`
    + `&TILEMATRIXSET=${GRILLE_ALTITUDE}&TILEMATRIX=${t.z}&TILEROW=${t.ligne}&TILECOL=${t.col}`;
}

/** Tuiles qui couvrent un disque de `rayonM` autour du centre. */
export function tuilesAltitudeZone(centre: { lat: number; lon: number }, rayonM: number, z = ZOOM_ALTITUDE): TuileAlti[] {
  const dLat = rayonM / 111195;
  const dLon = rayonM / (111195 * Math.cos((centre.lat * Math.PI) / 180));
  const a = tuileAltitude(centre.lat + dLat, centre.lon - dLon, z);
  const b = tuileAltitude(centre.lat - dLat, centre.lon + dLon, z);
  const res: TuileAlti[] = [];
  for (let ligne = a.ligne; ligne <= b.ligne; ligne++) for (let col = a.col; col <= b.col; col++) res.push({ z, col, ligne });
  return res;
}

/** Contenu x-bil 32 bits → flottants (petit-boutiste quelle que soit la machine). */
export function lireBil(octets: ArrayBuffer): Float32Array | null {
  const n = TAILLE_ALTITUDE * TAILLE_ALTITUDE;
  if (octets.byteLength !== 4 * n) return null; // réponse d'erreur (XML) ou tronquée
  const vue = new DataView(octets);
  const z = new Float32Array(n);
  for (let i = 0; i < n; i++) z[i] = vue.getFloat32(4 * i, true);
  return z;
}

/**
 * Altitude d'un point dans sa tuile, par interpolation bilinéaire entre les 4 centres de pixels
 * voisins (bord de tuile : pixel le plus proche). Pixels sans donnée ignorés ; null si aucun.
 */
export function altitudeDansTuile(valeurs: Float32Array, t: TuileAlti, lat: number, lon: number): number | null {
  const pas = degresTuile(t.z) / TAILLE_ALTITUDE;
  const px = (lon + 180) / pas - t.col * TAILLE_ALTITUDE - 0.5;
  const py = (90 - lat) / pas - t.ligne * TAILLE_ALTITUDE - 0.5;
  const borne = (v: number) => Math.min(TAILLE_ALTITUDE - 1, Math.max(0, v));
  const x0 = borne(Math.floor(px)); const x1 = borne(Math.floor(px) + 1);
  const y0 = borne(Math.floor(py)); const y1 = borne(Math.floor(py) + 1);
  const fx = Math.min(1, Math.max(0, px - Math.floor(px)));
  const fy = Math.min(1, Math.max(0, py - Math.floor(py)));
  let somme = 0; let poids = 0;
  for (const [x, y, w] of [[x0, y0, (1 - fx) * (1 - fy)], [x1, y0, fx * (1 - fy)], [x0, y1, (1 - fx) * fy], [x1, y1, fx * fy]]) {
    const v = valeurs[y * TAILLE_ALTITUDE + x];
    if (v > NODATA && Number.isFinite(v) && w > 0) { somme += v * w; poids += w; }
  }
  if (poids > 0) return somme / poids;
  const v = valeurs[Math.round(borne(py)) * TAILLE_ALTITUDE + Math.round(borne(px))];
  return v > NODATA && Number.isFinite(v) ? v : null;
}

/**
 * Altitudes d'une liste de points d'après les tuiles. `lire(url)` rend le contenu d'une tuile
 * (cache du téléphone) ou null ; chaque tuile n'est lue qu'une fois.
 */
export async function altitudesParTuiles(lat: number[], lon: number[], lire: (url: string) => Promise<ArrayBuffer | null>,
                                         z = ZOOM_ALTITUDE): Promise<(number | null)[]> {
  const tuiles = new Map<string, Promise<Float32Array | null>>();
  return Promise.all(lat.map(async (la, i) => {
    const t = tuileAltitude(la, lon[i], z);
    const url = urlTuileAltitude(t);
    if (!tuiles.has(url)) tuiles.set(url, lire(url).then((o) => (o ? lireBil(o) : null)).catch(() => null));
    const valeurs = await tuiles.get(url)!;
    return valeurs ? altitudeDansTuile(valeurs, t, la, lon[i]) : null;
  }));
}
