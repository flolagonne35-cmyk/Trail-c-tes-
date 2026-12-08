// Courses à venir près de chez moi (calendrier issu de DATAtourisme et OpenAgenda, voir
// scripts/courses_ouvertes.py) : filtres et tri. Distances et D+ indicatifs, lus dans l'annonce.

import { distanceM, type Position } from "./geo.ts";
import { normaliser } from "./communes.ts";
import { DEPARTEMENTS, dansRegion, departementDeCp, nomRegion, REGIONS, regionDe } from "./regions.ts";

export type CourseAVenir = {
  id: string; nom: string; date: string; fin: string; lat: number; lon: number; commune: string; cp: string;
  distances_km: number[]; dplus_m: number | null; type: "trail" | "route";
  /** D+ de chaque format quand l'annonce l'associe à sa distance : [[km, D+], …] (scripts/courses_ouvertes.py) */
  dplus_formats?: [number, number][];
  site: string; source: string; auteur: string; maj: string;
  connue?: number; // nombre d'articles Wikipédia (Wikidata) : course connue du grand public
  prix_eur?: number[]; // montants relevés dans la description de l'organisateur
  inscription?: string; // phrase de la description qui parle d'inscription
  complet?: boolean;
  wikidata?: string;
  // base complète DATAtourisme (scripts/datatourisme_complet.py) : billetterie et période de vente
  reservation?: string; // lien d'inscription en ligne donné par l'organisateur
  inscription_debut?: string; inscription_fin?: string; // AAAA-MM-JJ
};

export type FiltresAgenda = {
  rayonKm: number; // autour du point de départ ; Infinity = toute la France
  moisMax: number; // dans les N prochains mois
  type: "toutes" | "trail" | "route";
  kmMin?: number; kmMax?: number; // au moins un format dans cette plage
  texte?: string; // nom ou commune
  tri: "date" | "distance" | "longueur";
  mois?: string; // « 2026-12 » : seulement ce mois-là (la période reste élargie à 1 an pour l'atteindre)
};

/** Les 14 prochains mois (« 2026-11 », « 2026-12 »…) pour la rangée de mois du calendrier (jusqu'à fin 2027). */
export function prochainsMois(aujourdHui = new Date(), n = 14): { cle: string; nom: string }[] {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(aujourdHui.getFullYear(), aujourdHui.getMonth() + i, 15);
    const nom = d.toLocaleDateString("fr-FR", { month: "short" }).replace(".", "");
    return { cle: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
             nom: d.getFullYear() !== aujourdHui.getFullYear() ? `${nom} ${String(d.getFullYear()).slice(2)}` : nom };
  });
}

export type CourseProche = CourseAVenir & { distance_m: number };

export const FILTRES_AGENDA: FiltresAgenda = { rayonKm: 50, moisMax: 6, type: "toutes", tri: "date" };

export type Format = { km: number | null; dplus: number | null };

/**
 * Formats d'une course, chacun avec son D+ quand on le connaît. L'annonce donne souvent un seul D+
 * pour plusieurs formats : c'est celui du plus long (le D+ relevé est le plus grand de l'annonce).
 * Retour du 08/12 (« les filtres ne correspondent pas ») : avant, « 10 km » + « D+ ≥ 2 000 m »
 * affichait une course dont seul le 85 km avait 2 000 m.
 */
export function formatsDe(c: CourseAVenir): Format[] {
  if (!c.distances_km.length) return [{ km: null, dplus: c.dplus_m }];
  const connus = new Map((c.dplus_formats ?? []).map(([km, d]) => [km, d]));
  const plusLong = Math.max(...c.distances_km);
  return c.distances_km.map((km) => ({
    km, dplus: connus.get(km) ?? (c.distances_km.length === 1 || (km === plusLong && !connus.size) ? c.dplus_m : null),
  }));
}

/**
 * D+ d'un format pour préparer la course : connu, sinon estimé au prorata du format dont on connaît le
 * D+ (même terrain, même massif), arrondi à 50 m ; null si l'annonce n'en donne aucun.
 */
export function dplusDuFormat(c: CourseAVenir, km: number | null): { dplus: number; estime: boolean } | null {
  const formats = formatsDe(c);
  const exact = formats.find((x) => x.km === km)?.dplus;
  if (exact != null) return { dplus: exact, estime: false };
  const ref = formats.filter((x) => x.km && x.dplus).sort((a, b) => b.km! - a.km!)[0];
  if (!ref || !km) return null;
  return { dplus: Math.round((ref.dplus! * km) / ref.km! / 50) * 50, estime: true };
}

/** « 10, 21 et 85 km · 5 300 m D+ sur le 85 km » (le D+ rattaché à son format quand il y en a plusieurs). */
export function resumeFormats(c: CourseAVenir): string {
  const f = formatsDe(c);
  const km = c.distances_km.length ? formatsLisibles(c.distances_km) : "";
  const avecDplus = f.filter((x) => x.dplus);
  const fr = (v: number) => String(v).replace(".", ",");
  const nb = (v: number) => (v >= 1000 ? `${Math.floor(v / 1000)}\u202f${String(v % 1000).padStart(3, "0")}` : String(v));
  const dplus = !avecDplus.length ? ""
    : c.distances_km.length <= 1 ? `${nb(avecDplus[0].dplus!)} m D+`
    : avecDplus.map((x) => `${nb(x.dplus!)} m D+ sur le ${fr(x.km!)} km`).join(", ");
  return [km, dplus].filter(Boolean).join(" · ");
}

export type CriteresFormat = { kmMin?: number; kmMax?: number; dplusMin?: number; dplusMax?: number };

/**
 * Le format de la course qui répond à la fois à la distance et au D+ demandés (null : aucun).
 * D+ inconnu : accepté seulement sans D+ minimum, et pour la route (souvent plate, rarement annoncé).
 */
export function formatQuiCorrespond(c: CourseAVenir, f: CriteresFormat): Format | null {
  const filtreKm = f.kmMin !== undefined || f.kmMax !== undefined;
  const filtreDplus = f.dplusMin !== undefined || f.dplusMax !== undefined;
  for (const x of formatsDe(c)) {
    if (filtreKm && (x.km === null || x.km < (f.kmMin ?? 0) || x.km > (f.kmMax ?? Infinity))) continue;
    if (filtreDplus && (x.dplus === null ? !!f.dplusMin || c.type !== "route"
                                          : x.dplus < (f.dplusMin ?? 0) || x.dplus > (f.dplusMax ?? Infinity))) continue;
    return x;
  }
  return null;
}

/** Formats de la course dans la plage voulue. */
function formatOk(c: CourseAVenir, min?: number, max?: number): boolean {
  return formatQuiCorrespond(c, { kmMin: min, kmMax: max }) !== null;
}

export function coursesAVenir(courses: CourseAVenir[], position: Position, f: FiltresAgenda, aujourdHui = new Date()): CourseProche[] {
  const debut = aujourdHui.toISOString().slice(0, 10);
  const limite = new Date(aujourdHui);
  limite.setMonth(limite.getMonth() + (f.mois ? 15 : f.moisMax));
  const fin = limite.toISOString().slice(0, 10);
  const mots = normaliser(f.texte ?? "").split(" ").filter((m) => m.length >= 2);
  const res = courses
    .filter((c) => c.fin >= debut && c.date <= fin)
    .filter((c) => !f.mois || c.date.startsWith(f.mois) || (c.date < f.mois && c.fin >= `${f.mois}-01`))
    .filter((c) => f.type === "toutes" || c.type === f.type)
    .filter((c) => formatOk(c, f.kmMin, f.kmMax))
    .filter((c) => !mots.length || mots.every((m) => normaliser(`${c.nom} ${c.commune} ${c.cp}`).includes(m)))
    .map((c) => ({ ...c, distance_m: distanceM(position, { lat: c.lat, lon: c.lon }) }))
    .filter((c) => c.distance_m <= f.rayonKm * 1000);
  const cle = { date: (c: CourseProche) => c.date, distance: (c: CourseProche) => c.distance_m,
                longueur: (c: CourseProche) => -(c.distances_km.at(-1) ?? 0) };
  return res.sort((a, b) => {
    const x = cle[f.tri](a);
    const y = cle[f.tri](b);
    return (x < y ? -1 : x > y ? 1 : 0) || a.date.localeCompare(b.date) || a.distance_m - b.distance_m;
  });
}

/** « 12, 25 et 42 km » */
export function formatsLisibles(d: number[]): string {
  const t = d.map((v) => String(v).replace(".", ","));
  return t.length > 1 ? `${t.slice(0, -1).join(", ")} et ${t.at(-1)} km` : t.length ? `${t[0]} km` : "";
}

/** Où chercher : autour d'un lieu (ville, adresse ou GPS), dans un département, dans une région. */
export type Zone = { mode: "autour" } | { mode: "departement"; code: string } | { mode: "region"; code: string };

export type Groupe = { titre: string; courses: CourseProche[] };

/** Rayon de « la ville elle-même » : une course à moins de 5 km du centre est « à Rennes ». */
export const RAYON_VILLE_KM = 5;

/** Département d'une course : son code postal, sinon celui de la commune la plus proche. */
export function departementDe(c: CourseAVenir, depPres: (p: Position) => string): string {
  return departementDeCp(c.cp) || depPres({ lat: c.lat, lon: c.lon });
}

/**
 * Courses rangées comme on les cherche :
 * - autour d'une ville : « À Rennes », « Autour de Rennes (≤ 30 km) », puis « Ailleurs en Bretagne » ;
 * - dans un département : ce département, puis le reste de sa région ;
 * - dans une région : un groupe par département.
 * Les autres filtres (période, type, format, texte) et le tri s'appliquent dans chaque groupe.
 */
export function grouperCourses(courses: CourseAVenir[], zone: Zone, lieu: { position: Position; nom: string; dep: string },
                               f: FiltresAgenda, depDe: (c: CourseAVenir) => string, aujourdHui = new Date()): Groupe[] {
  const toutes = coursesAVenir(courses, lieu.position, { ...f, rayonKm: Infinity }, aujourdHui);
  const avecDep = toutes.map((c) => ({ c, dep: depDe(c) }));
  const nonVides = (g: Groupe[]) => g.filter((x) => x.courses.length);
  if (zone.mode === "autour") {
    const region = regionDe(lieu.dep);
    const gps = lieu.nom === "Ma position";
    const ville = avecDep.filter(({ c }) => c.distance_m <= RAYON_VILLE_KM * 1000).map(({ c }) => c);
    const autour = avecDep.filter(({ c }) => c.distance_m > RAYON_VILLE_KM * 1000 && c.distance_m <= f.rayonKm * 1000).map(({ c }) => c);
    const ailleurs = avecDep.filter(({ c, dep }) => c.distance_m > f.rayonKm * 1000 && region && regionDe(dep) === region).map(({ c }) => c);
    return nonVides([
      { titre: gps ? `Tout près (≤ ${RAYON_VILLE_KM} km)` : `À ${lieu.nom}`, courses: ville },
      { titre: Number.isFinite(f.rayonKm) ? `${gps ? "Autour de toi" : `Autour de ${lieu.nom}`} (≤ ${f.rayonKm} km)` : "Partout en France", courses: autour },
      { titre: `Ailleurs ${dansRegion(region)}`, courses: ailleurs },
    ]);
  }
  if (zone.mode === "departement") {
    const region = regionDe(zone.code);
    return nonVides([
      { titre: `${DEPARTEMENTS[zone.code] ?? zone.code} (${zone.code})`, courses: avecDep.filter(({ dep }) => dep === zone.code).map(({ c }) => c) },
      { titre: `Ailleurs ${dansRegion(region)}`, courses: avecDep.filter(({ dep }) => dep !== zone.code && regionDe(dep) === region).map(({ c }) => c) },
    ]);
  }
  const region = REGIONS.find((r) => r.code === zone.code);
  if (!region) return [];
  return nonVides(region.departements.map((d) => ({
    titre: `${DEPARTEMENTS[d]} (${d})`, courses: avecDep.filter(({ dep }) => dep === d).map(({ c }) => c),
  })).sort((a, b) => b.courses.length - a.courses.length));
}

/** Titre de la zone : « Autour de Rennes », « Ille-et-Vilaine (35) », « Bretagne ». */
export function nomZone(zone: Zone, lieu: { nom: string }): string {
  if (zone.mode === "departement") return `${DEPARTEMENTS[zone.code] ?? zone.code} (${zone.code})`;
  if (zone.mode === "region") return nomRegion(zone.code);
  return lieu.nom === "Ma position" ? "Autour de toi" : `Autour de ${lieu.nom}`;
}

/** « Inscriptions ouvertes jusqu'au 10 mars », « Inscriptions à partir du 1er septembre », « Inscriptions closes ». */
export function periodeInscription(c: Pick<CourseAVenir, "inscription_debut" | "inscription_fin">, aujourdhui: string): string {
  const jour = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
  const { inscription_debut: d, inscription_fin: f } = c;
  if (f && f < aujourdhui) return "Inscriptions closes (selon l'office de tourisme)";
  if (d && d > aujourdhui) return `Inscriptions à partir du ${jour(d)}${f ? `, jusqu'au ${jour(f)}` : ""}`;
  if (f) return `Inscriptions ouvertes jusqu'au ${jour(f)}`;
  if (d) return `Inscriptions ouvertes depuis le ${jour(d)}`;
  return "";
}
