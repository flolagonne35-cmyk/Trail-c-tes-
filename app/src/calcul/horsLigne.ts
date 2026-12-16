// « Garder cette zone hors connexion » : la liste des fichiers à mettre de côté pour que côtes,
// boucles (et leur profil d'altitude), points d'eau et carte marchent sans réseau autour d'un départ. Les mêmes règles que les
// chargements en ligne, pour que l'appli, hors connexion, ne demande que des fichiers gardés.

import { tuilesAltitudeZone, urlTuileAltitude } from "./altitudeTuiles.ts";
import { emprisesProches, type IndexDepartements } from "./departements.ts";
import { casesAutour } from "./eau.ts";
import type { Position } from "./geo.ts";
import { blocsAutour, rayonPourBoucle, type IndexReseau } from "./reseau.ts";
import { SOURCE_IGN, tuilesZone } from "./tuiles.ts";

/** Boucles jusqu'à 30 km (≈ 3 h) sans réseau ; carte détaillée à 5 km du départ. */
export const BOUCLE_MAX_KM = 30;
export const RAYON_CARTE_M = 5000;
export const ZOOMS_CARTE: [number, number] = [11, 16];
/** Rayon de chargement des côtes en ligne (src/cotesFrance.ts). */
export const RAYON_COTES_KM = 40;

/** Tuiles vectorielles Plan IGN (Géoplateforme) : détaillées jusqu'au zoom 16, agrandies au-delà. */
export const TUILE_VECTEUR = (z: number, x: number, y: number) => `https://data.geopf.fr/tms/1.0.0/PLAN.IGN/${z}/${x}/${y}.pbf`;
const ZOOM_MAX_VECTEUR = 16;

type StyleCarte = { sprite?: string; glyphs?: string; layers?: { layout?: Record<string, unknown> }[] };

/**
 * Fichiers dont la carte vectorielle a besoin en plus des tuiles : style, pictogrammes (1x et 2x),
 * polices (caractères 0 à 511 : accents français compris) de chaque police citée, module MapLibre.
 */
export function ressourcesStyle(style: StyleCarte, urlStyle: string, modules: string[]): string[] {
  const urls = [urlStyle, ...modules];
  if (typeof style.sprite === "string") for (const s of ["", "@2x"]) urls.push(`${style.sprite}${s}.json`, `${style.sprite}${s}.png`);
  const polices = new Set<string>();
  const chercher = (v: unknown) => {
    if (!Array.isArray(v)) return;
    if (v.length && v.every((x) => typeof x === "string") && !["literal", "get", "step", "zoom", "match", "case", "coalesce"].includes(v[0] as string)) {
      polices.add((v as string[]).join(","));
      return;
    }
    v.forEach(chercher);
  };
  for (const c of style.layers ?? []) chercher(c.layout?.["text-font"]);
  if (typeof style.glyphs === "string") {
    for (const p of polices) for (const r of ["0-255", "256-511"]) urls.push(style.glyphs.replace("{fontstack}", encodeURIComponent(p)).replace("{range}", r));
  }
  return urls;
}

/**
 * `vectoriel` : la carte du téléphone est vectorielle (web avec WebGL) ; on garde alors ses tuiles
 * et ressources (`ressources`, voir ressourcesStyle) au lieu des images.
 */
export function urlsZone(centre: Position, idxCotes: IndexDepartements | null, idxReseau: IndexReseau | null,
                         vectoriel: { ressources: string[] } | null = null): string[] {
  const urls: string[] = [];
  if (idxCotes) {
    urls.push("/cotes/index.json");
    for (const d of emprisesProches(idxCotes, centre, RAYON_COTES_KM)) urls.push(...idxCotes.departements[d].fichiers.map((f) => `/cotes/${f}`));
  }
  const rayon = rayonPourBoucle(BOUCLE_MAX_KM);
  if (idxReseau) {
    urls.push("/reseau/index.json");
    urls.push(...blocsAutour(idxReseau, centre, rayon).map((f) => `/reseau/${f}`));
  }
  // points d'eau : toutes les cases que peut toucher une boucle partie d'ici
  const dLat = rayon / 111.2;
  const dLon = rayon / (111.2 * Math.cos((centre.lat * Math.PI) / 180));
  const coins = [{ lat: centre.lat - dLat, lon: centre.lon - dLon }, { lat: centre.lat + dLat, lon: centre.lon + dLon }];
  urls.push(...casesAutour(coins).map((c) => `/eau/eau_${c}.json`));
  // altitudes IGN (RGE ALTI) de toute la zone des boucles : profil d'altitude sans réseau
  urls.push(...tuilesAltitudeZone(centre, rayon * 1000).map(urlTuileAltitude));
  if (vectoriel) {
    urls.push(...vectoriel.ressources);
    urls.push(...tuilesZone(centre, RAYON_CARTE_M, ZOOMS_CARTE[0] - 1, ZOOM_MAX_VECTEUR).map(([z, x, y]) => TUILE_VECTEUR(z, x, y)));
  } else {
    urls.push(...tuilesZone(centre, RAYON_CARTE_M, ...ZOOMS_CARTE).map(([z, x, y]) => SOURCE_IGN.url(z, x, y)));
  }
  return [...new Set(urls)];
}

/** « 48 Mo », « 850 ko ». */
export const tailleLisible = (octets: number) =>
  octets >= 1e6 ? `${Math.round(octets / 1e6)} Mo` : `${Math.max(1, Math.round(octets / 1e3))} ko`;
