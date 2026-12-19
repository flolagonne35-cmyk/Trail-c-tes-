// Séances dures variées (idée de Théo, 19/12) : au lieu de la même séance chaque semaine, chaque
// qualité a plusieurs formes qui tournent et progressent d'une semaine à l'autre, selon la course
// (route courte, marathon, trail roulant, trail montagneux).
//
// Sources :
// - Daniels, « Daniels' Running Formula » (3e éd., 2014) : intervalles à VO2max de 3 à 5 min (au plus
//   8 % du volume), seuil en « cruise intervals » (récupération courte, 1 min pour 5 min d'effort)
//   ou en tempo continu de 20 min.
// - Pfitzinger et Douglas, « Advanced Marathoning » (3e éd., 2019) : sorties longues avec des blocs à
//   allure marathon, tempo de 20 à 40 min, montées courtes (« hill sprints ») pour la force.
// - Koop, « Training Essentials for Ultrarunning » (2e éd., 2021) : montées longues à l'effort de course,
//   marche rapide en côte avec bâtons, descentes pour habituer les quadriceps (travail excentrique).
// - Seiler, « What is best practice for training intensity distribution? » (IJSPP, 2010) : 80 % facile,
//   20 % dur ; varier la forme de la séance dure, pas sa quantité.
//
// Les séances de côtes et de descentes gardent la forme « N × L m à P % » ou « N × M min à P % » :
// l'écran Séance la lit (seances.ts, lireSeance) pour trouver les côtes qui conviennent autour de soi.

import type { Seance } from "./plan.ts";

type Gabarit = Omit<Seance, "jour">;

/** Profil de la course, qui décide des séances utiles. */
export type Profil = "route_courte" | "marathon" | "trail_roulant" | "trail_montagne";

export function profilCourse(distanceKm: number, dplusM: number): Profil {
  const parKm = dplusM / Math.max(distanceKm, 1);
  if (parKm >= 25) return "trail_montagne";
  if (dplusM > 150) return "trail_roulant";
  return distanceKm >= 30 ? "marathon" : "route_courte";
}

// ---------------------------------------------------------------- phase de base : vitesse et force
const BASE_ROUTE: Gabarit[] = [
  { type: "vma", titre: "Fractionné court", detail: "Échauffement 20 min, 10 × 30 s vite / 30 s lent, 10 min retour au calme", minutes: 50 },
  { type: "cotes", titre: "Montées courtes (force)", detail: "Échauffement 20 min, montées vives de 30 s en restant relâché, retour en marchant : la force qui protège des blessures (Pfitzinger)", minutes: 50, seance: "8 × 150 m à 6 %" },
  { type: "vma", titre: "Fartlek", detail: "Échauffement 15 min, 8 × 1 min vite / 1 min trot, à la sensation, 10 min retour au calme", minutes: 50 },
  { type: "vma", titre: "Fractionné 200 m", detail: "Échauffement 20 min, 12 × 200 m vite, récupération 200 m en trottinant", minutes: 55 },
];
const BASE_TRAIL: Gabarit[] = [
  { type: "cotes", titre: "Côtes courtes (force)", detail: "Échauffement 20 min, puis montées toniques, retour en trottinant", minutes: 60, seance: "10 × 200 m à 8 %" },
  { type: "vma", titre: "Fartlek nature", detail: "Échauffement 15 min, 6 × 2 min soutenu dans les bosses du parcours, le reste facile", minutes: 55 },
  { type: "cotes", titre: "Montées sèches", detail: "Échauffement 20 min, montées très raides et courtes, au pas de course puis en poussant sur les cuisses ; descente en marchant", minutes: 55, seance: "8 × 1 min à 10 %" },
  { type: "vma", titre: "Fractionné court", detail: "Échauffement 20 min, 10 × 30 s vite / 30 s lent, 10 min retour au calme", minutes: 50 },
];

// ---------------------------------------------------------------- phase spécifique
const SEUIL: Gabarit[] = [
  { type: "seuil", titre: "Seuil", detail: "Échauffement 20 min, 3 × 10 min à allure seuil, 2 min de récupération", minutes: 65 },
  { type: "seuil", titre: "Seuil long", detail: "Échauffement 20 min, 2 × 15 min à allure seuil, 3 min de récupération", minutes: 70 },
  { type: "seuil", titre: "Seuil court", detail: "Échauffement 20 min, 5 × 6 min à allure seuil, 1 min de récupération (« cruise intervals » de Daniels)", minutes: 65 },
  { type: "seuil", titre: "Tempo", detail: "Échauffement 20 min, 25 min continues à allure seuil, 10 min retour au calme", minutes: 60 },
];
const ALLURE_MARATHON: Gabarit[] = [
  { type: "seuil", titre: "Allure marathon", detail: "Échauffement 15 min, 3 × 3 km à allure marathon, 1 km facile entre", minutes: 75 },
  { type: "seuil", titre: "Allure marathon longue", detail: "Échauffement 15 min, 2 × 5 km à allure marathon, 1 km facile entre", minutes: 85 },
  { type: "seuil", titre: "Progressif", detail: "12 km : 4 km facile, 4 km à allure marathon, 4 km un peu plus vite", minutes: 70 },
  { type: "seuil", titre: "Allure marathon continue", detail: "Échauffement 15 min, 8 km continus à allure marathon", minutes: 70 },
];
const VMA_10K: Gabarit[] = [
  { type: "vma", titre: "Fractionné 1000 m", detail: "Échauffement 20 min, 5 × 1000 m à allure 5 km, 2 min 30 de récupération", minutes: 60 },
  { type: "vma", titre: "Fractionné 800 m", detail: "Échauffement 20 min, 6 × 800 m à allure 5 km, 2 min de récupération", minutes: 60 },
  { type: "vma", titre: "Fractionné long", detail: "Échauffement 20 min, 4 × 1200 m à allure 5 km, 3 min de récupération", minutes: 60 },
  { type: "seuil", titre: "Allure course", detail: "Échauffement 20 min, 3 × 2000 m à l'allure visée le jour J, 2 min de récupération", minutes: 65 },
];
const COTES_MONTAGNE: Gabarit[] = [
  { type: "cotes", titre: "Côtes longues (allure course)", detail: "Montées longues à l'effort de la course, avec bâtons si tu en prends", minutes: 75, seance: "5 × 800 m à 7 %" },
  { type: "cotes", titre: "Montées à l'effort 10 km", detail: "Échauffement 20 min, montées soutenues de 4 min, retour en trottinant", minutes: 65, seance: "5 × 4 min à 8 %" },
  { type: "cotes", titre: "Seuil en montée", detail: "Échauffement 20 min, montées continues à allure seuil, retour en marchant (Koop)", minutes: 75, seance: "3 × 8 min à 6 %" },
  { type: "cotes", titre: "Rando-course", detail: "Une montée longue de 30 à 45 min en alternant course et marche rapide, mains sur les cuisses ou bâtons : le geste des pentes raides en course", minutes: 80, seance: "2 × 15 min à 10 %" },
];
const DESCENTES: Gabarit[] = [
  { type: "descentes", titre: "Descentes (quadriceps)", detail: "Descentes rapides en relâchant, remontées en marchant", minutes: 60, seance: "6 × 400 m à 8 %" },
  { type: "descentes", titre: "Montée-descente", detail: "Montée tonique puis descente vive sans s'arrêter : les cuisses apprennent à descendre fatiguées", minutes: 65, seance: "5 × 500 m à 7 %" },
  { type: "descentes", titre: "Descente technique", detail: "Sur sentier, pas courts et rapides, regard 3 m devant, bras écartés pour l'équilibre ; remontée en marchant", minutes: 60, seance: "6 × 300 m à 10 %" },
  { type: "descentes", titre: "Descente longue", detail: "Une montée facile puis une longue descente continue à bonne allure (travail excentrique, Koop)", minutes: 70, seance: "2 × 1200 m à 6 %" },
];
const COTES_ROULANT: Gabarit[] = [
  { type: "cotes", titre: "Côtes moyennes", detail: "Montées soutenues, retour en trottinant", minutes: 65, seance: "8 × 400 m à 6 %" },
  { type: "cotes", titre: "Côtes longues", detail: "Montées à l'effort semi-marathon, retour en trottinant", minutes: 65, seance: "6 × 600 m à 5 %" },
  { type: "cotes", titre: "Fartlek en côtes", detail: "Échauffement 15 min, chaque bosse du parcours montée vite, le plat et les descentes faciles", minutes: 60, seance: "10 × 1 min à 6 %" },
  { type: "cotes", titre: "Seuil en côtes", detail: "Échauffement 20 min, montées continues à allure seuil", minutes: 65, seance: "3 × 6 min à 5 %" },
];

const LISTES: Record<Profil, { base: Gabarit[]; specifique1: Gabarit[]; specifique2: Gabarit[] }> = {
  route_courte: { base: BASE_ROUTE, specifique1: SEUIL, specifique2: VMA_10K },
  marathon: { base: BASE_ROUTE, specifique1: SEUIL, specifique2: ALLURE_MARATHON },
  trail_roulant: { base: BASE_TRAIL, specifique1: COTES_ROULANT, specifique2: SEUIL },
  trail_montagne: { base: BASE_TRAIL, specifique1: COTES_MONTAGNE, specifique2: DESCENTES },
};

/**
 * Séances dures de la semaine `semaine` (0, 1, 2…). En base, une forme par semaine ; en spécifique,
 * les deux qualités de la course, chacune dans sa forme de la semaine. Copie : l'appelant peut ajouter
 * des allures personnelles au détail.
 */
export function seancesDures(profil: Profil, phase: "Base" | "Spécifique", semaine: number): Gabarit[] {
  const l = LISTES[profil];
  const prendre = (liste: Gabarit[], decalage = 0) => ({ ...liste[(semaine + decalage) % liste.length] });
  return phase === "Base" ? [prendre(l.base)] : [prendre(l.specifique1), prendre(l.specifique2, 1)];
}

/**
 * Marathon, phase spécifique : une sortie longue sur deux finit à allure marathon (Pfitzinger) ; le
 * bloc grandit de 4 à 12 km au fil du plan, sans dépasser le tiers de la sortie.
 */
export function finAllureMarathon(longueKm: number, progres: number): string | null {
  const km = Math.min(Math.round(longueKm / 3), Math.round(4 + 8 * Math.min(1, Math.max(0, progres))));
  return km >= 3 ? `dont les ${km} derniers km à allure marathon` : null;
}
