// Séance de répétitions : « 8 × 400 m à 10 % » → les endroits les plus proches qui collent.
// On cherche, dans le profil de chaque côte (montée ou descente), la portion de la longueur
// demandée dont la pente est la plus proche de la cible.

import { correspond, enDescente, type Cote, type Filtres, type Sens } from "./cotes.ts";
import { distanceM, interp, type Position } from "./geo.ts";
import { coutMinetti } from "./nutrition.ts";
import type { Segment } from "./profil.ts";

export type Seance = {
  repetitions: number; longueurM: number; pente: number | null;
  /** répétitions en temps (« 6 × 2 min ») : durée de chacune, en secondes ; la longueur est alors estimée à ton allure */
  dureeS?: number;
  /** récupération écrite par le coach (« r 1'30 »), en secondes ; sinon : redescendre en trottinant */
  recupS?: number;
};

const UNITE_TEMPS = "(min|mn|'|’|sec|s|\"|secondes?)";
/** « 2 min », « 1'30 », « 90 s », « 1 min 30 » → secondes. */
function secondes(n: string, unite: string, reste?: string): number {
  const v = parseFloat(n);
  return /^(min|mn|'|’)$/.test(unite) ? Math.round(v * 60 + (reste ? parseInt(reste, 10) : 0)) : Math.round(v);
}

/**
 * « 8 × 400 m à 10 % », « 8x400 10% », « 6 x 1 km à 6 % », « 10 × 200 m », et en temps : « 6 × 2 min à 8 % »,
 * « 10 × 30 s », « 5 x 1'30 r 2' » → séance (null si illisible). Récupération facultative : « r 1'30 », « récup 2 min ».
 */
export function lireSeance(texte: string): Seance | null {
  const t = texte.toLowerCase().replace(/(\d),(\d)/g, "$1.$2").replace(/\s+/g, " ").trim();
  const recupM = t.match(new RegExp(`\\b(?:récup(?:ération)?|recup(?:eration)?|r)\\.? ?:? ?(\\d+(?:\\.\\d+)?) ?${UNITE_TEMPS} ?(\\d{1,2})?`));
  const recupS = recupM ? secondes(recupM[1], recupM[2], recupM[3]) : undefined;
  const sansRecup = recupM ? t.slice(0, recupM.index) + t.slice(recupM.index! + recupM[0].length) : t;
  const penteM = sansRecup.match(/(\d+(?:\.\d+)?)\s*%/);
  const tm = sansRecup.match(new RegExp(`^(\\d{1,2})\\s*[x×*]\\s*(\\d+(?:\\.\\d+)?)\\s*${UNITE_TEMPS}\\s*(\\d{1,2})?`));
  if (tm) {
    const repetitions = parseInt(tm[1], 10);
    const dureeS = secondes(tm[2], tm[3], tm[4]);
    const pente = penteM ? parseFloat(penteM[1]) : null;
    if (repetitions < 1 || dureeS < 10 || dureeS > 1800 || (pente !== null && (pente < 1 || pente > 40))) return null;
    // longueur provisoire (allure de 5:30/km sur le plat) : remplacée par celle du coureur dans longueurAMonAllure
    const s: Seance = { repetitions, longueurM: longueurPourDuree(dureeS, pente, () => 0.33), pente, dureeS };
    if (recupS) s.recupS = recupS;
    return s;
  }
  const m = sansRecup.match(/^(\d{1,2})\s*[x×*]\s*(\d+(?:\.\d+)?)\s*(km|m)?\b(?:.*?(\d+(?:\.\d+)?)\s*%)?/);
  if (!m) return null;
  const repetitions = parseInt(m[1], 10);
  let longueurM = parseFloat(m[2]) * (m[3] === "km" ? 1000 : 1);
  if (!m[3] && longueurM < 10) longueurM *= 1000; // « 6 x 1 » : des kilomètres
  const pente = m[4] ? parseFloat(m[4]) : null;
  if (repetitions < 1 || longueurM < 50 || longueurM > 5000 || (pente !== null && (pente < 1 || pente > 40))) return null;
  const res: Seance = { repetitions, longueurM, pente };
  if (recupS) res.recupS = recupS;
  return res;
}

/** Pente retenue pour estimer une longueur quand le coach n'en donne pas (« le plus raide possible ») : 8 %. */
const PENTE_PAR_DEFAUT = 8;

/** Longueur (m, arrondie à 10 m) couverte en `dureeS` secondes sur cette pente, à l'allure d'effort donnée (s/m selon la pente). */
export function longueurPourDuree(dureeS: number, pente: number | null, allureEffort: (pentePct: number) => number): number {
  const L = dureeS / allureEffort(pente ?? PENTE_PAR_DEFAUT);
  return Math.max(50, Math.min(5000, Math.round(L / 10) * 10));
}

/**
 * Allure d'effort en répétition : les côtes se courent plus vite que la sortie habituelle. Repère :
 * effort de 3 à 10 km, environ 15 % plus vite que l'allure d'endurance pour les répétitions courtes
 * (jusqu'à 3 min), 10 % au-delà (Barnes et al. 2013, IJSPP 8:639 : répétitions en côte de 8 s à
 * 4 min à 85-120 % de la VMA ; l'allure d'endurance est autour de 65-75 % de la VMA).
 * `allure` : secondes par mètre selon la pente (mesurée sur tes sorties, ou estimée).
 */
export function allureEffort(allure: (pentePct: number) => number, dureeS = 120): (pentePct: number) => number {
  const f = dureeS <= 180 ? 0.85 : 0.9;
  return (p) => allure(p) * f;
}

/** La séance avec sa longueur recalculée à ton allure (séance en temps) ; inchangée sinon. */
export function longueurAMonAllure(s: Seance, allure: (pentePct: number) => number): Seance {
  if (!s.dureeS) return s;
  return { ...s, longueurM: longueurPourDuree(s.dureeS, s.pente, allureEffort(allure, s.dureeS)) };
}

/** Allure Minetti à partir d'une allure du plat (min/km) : secondes par mètre selon la pente. */
export const allureMinetti = (allurePlatMinKm: number) => (p: number) => (allurePlatMinKm * 60 / 1000) * coutMinetti(p / 100) / coutMinetti(0);

export type Nature = { nom: string; but: string; intensite: string; recup: string };

/**
 * Ce que la séance travaille et comment la courir, selon la durée d'une répétition (en montée) ou en
 * descente. Repères : Barnes et al. 2013 (IJSPP, côtes courtes et économie de course) ; Ferley et al.
 * 2013 (J Strength Cond Res 27:1549, répétitions en pente : performance en course) ; descente :
 * travail excentrique qui protège les cuisses des courbatures de course (« repeated bout effect »,
 * Hoffman et al. 2014, Int J Sports Physiol Perform).
 */
export function natureSeance(dureeRepS: number, sens: Sens): Nature {
  if (sens === "descente") {
    return { nom: "Descentes : cuisses et technique", but: "Habituer les quadriceps au freinage (excentrique) pour ne pas exploser en fin de course, et descendre plus vite sans se crisper.",
             intensite: "Contrôlée (6/10) : pas courts et rapides, regard 3 à 5 m devant, buste légèrement en avant. Pas de sprint.",
             recup: "Remonter en marchant ou en trottinant. Commence par 4 à 6 descentes : les courbatures arrivent 1 à 2 jours après." };
  }
  if (dureeRepS <= 75) {
    return { nom: "Côtes courtes : force et puissance", but: "Gagner en force dans les jambes et en économie de course (foulée plus efficace).",
             intensite: "Très soutenue (8-9/10), sans sprinter : genoux hauts, bras moteurs, appuis sur l'avant du pied.",
             recup: "Complète : redescendre en marchant ou en trottinant tranquillement (2 à 3 fois le temps de l'effort)." };
  }
  if (dureeRepS <= 240) {
    return { nom: "VMA en côte", but: "Monter la VMA et la puissance aérobie, avec moins de chocs que sur le plat.",
             intensite: "Soutenue (8/10), effort d'une course de 3 à 5 km. Régulier : la dernière aussi vite que la première.",
             recup: "Redescendre en trottinant (à peu près le temps de la montée)." };
  }
  return { nom: "Côtes longues : seuil, allure trail", but: "Tenir un effort long en montée, comme en course : seuil et endurance de force.",
           intensite: "Assez soutenue (7/10), effort tenable environ 1 h ; respiration rythmée. Avec bâtons si tu cours avec.",
           recup: "Redescendre en trottinant ou en marchant : 2 à 3 min suffisent." };
}

export type Proposition = {
  cote: Cote; // dans le sens de la séance (montée ou descente)
  sens: Sens;
  debutM: number; // portion retenue, depuis le début de la côte
  finM: number;
  pente: number; // pente moyenne de la portion (%), positive
  dplusM: number; // dénivelé d'une répétition
  depart: Position;
  arrivee: Position;
  distance_m: number; // du point de départ de l'utilisateur au début de la portion
  ecartPente: number;
  courte: boolean; // côte un peu plus courte que la longueur demandée
  minutesEffort: number;
  minutesTotal: number; // répétitions + récupérations en trottinant
};

/** Position le long de la géométrie (simplifiée) d'une côte, à `s` mètres du début. */
export function pointA(cote: Cote, s: number): Position {
  const g = cote.geometrie;
  if (g.length < 2) return { lat: cote.lat, lon: cote.lon };
  const c = [0];
  for (let i = 1; i < g.length; i++) c.push(c[i - 1] + distanceM({ lat: g[i - 1][1], lon: g[i - 1][0] }, { lat: g[i][1], lon: g[i][0] }));
  const echelle = c[c.length - 1] / Math.max(cote.longueur_m, 1); // géométrie et profil n'ont pas tout à fait la même longueur
  const sq = s * echelle;
  return { lat: interp(sq, c, g.map((p) => p[1])), lon: interp(sq, c, g.map((p) => p[0])) };
}

/** Meilleure portion de `L` mètres : pente la plus proche de `cible` (ou la plus raide sans cible). */
export function meilleurePortion(cote: Cote, L: number, cible: number | null): { debut: number; pente: number } | null {
  const { d, z } = cote.profil;
  if (d.length < 2) return null;
  const longueur = d[d.length - 1];
  const portion = Math.min(L, longueur);
  let meilleur: { debut: number; pente: number; score: number } | null = null;
  for (let s = 0; s + portion <= longueur + 0.01; s += 10) {
    const pente = ((interp(s + portion, d, z) - interp(s, d, z)) / portion) * 100;
    const score = cible === null ? -pente : Math.abs(pente - cible);
    if (!meilleur || score < meilleur.score) meilleur = { debut: s, pente, score };
  }
  return meilleur && { debut: meilleur.debut, pente: meilleur.pente };
}

/**
 * Les `limite` meilleurs endroits pour la séance : pente à ±`tolerance` points de la cible
 * d'abord (puis les plus proches de la cible), et, à égalité, les plus près de `position`.
 */
export function chercherSeance(cotes: Cote[], position: Position, seance: Seance, sens: Sens, filtres: Filtres,
                               allurePlatMinKm = 5.5, limite = 3, tolerance = 1.5, allure?: (pentePct: number) => number): Proposition[] {
  const parPente = allure ?? allureMinetti(allurePlatMinKm);
  const effort = allureEffort(parPente, seance.dureeS ?? 120);
  const props: Proposition[] = [];
  for (const brute of cotes) {
    // filtres de voie, de sol et de trafic seulement : la séance fixe la pente et la longueur
    const voie = { rayonM: filtres.rayonM, penteMin: 0, types: filtres.types, sols: filtres.sols, eviterPassant: filtres.eviterPassant };
    if (!correspond(brute, voie)) continue;
    if (brute.longueur_m < seance.longueurM * 0.8) continue;
    const cote = sens === "descente" ? enDescente(brute) : brute;
    // en descente, le profil descend : on cherche la pente la plus négative / la plus proche de −cible
    const sig = sens === "descente" ? -1 : 1;
    const portion = meilleurePortion(
      { ...cote, profil: { d: cote.profil.d, z: cote.profil.z.map((v) => sig * v) } }, seance.longueurM, seance.pente);
    if (!portion || portion.pente <= 0) continue;
    const L = Math.min(seance.longueurM, cote.longueur_m);
    const depart = pointA(cote, portion.debut);
    const minutesEffort = seance.dureeS ? seance.dureeS / 60 : (L * effort(sig * portion.pente)) / 60;
    // récupération du coach, sinon revenir au départ en trottinant (environ 30 % plus lent que l'allure du plat)
    const recup = seance.recupS ? seance.recupS / 60 : (L * parPente(0) * 1.3) / 60;
    props.push({
      cote, sens, debutM: portion.debut, finM: portion.debut + L, pente: Math.round(portion.pente * 10) / 10,
      dplusM: Math.round(portion.pente * L / 100), depart, arrivee: pointA(cote, portion.debut + L),
      distance_m: distanceM(position, depart),
      ecartPente: seance.pente === null ? 0 : Math.abs(portion.pente - seance.pente),
      courte: cote.longueur_m < seance.longueurM,
      minutesEffort, minutesTotal: seance.repetitions * minutesEffort + (seance.repetitions - 1) * recup,
    });
  }
  if (seance.pente === null) {
    // « le plus raide possible » : les plus raides dans le rayon de recherche d'abord (avant : la plus proche, même douce)
    const dedans = (p: Proposition) => (p.distance_m <= filtres.rayonM ? 0 : 1);
    return props.sort((a, b) => Number(a.courte) - Number(b.courte) || dedans(a) - dedans(b) || b.pente - a.pente || a.distance_m - b.distance_m)
      .slice(0, limite);
  }
  const bon = (p: Proposition) => (p.ecartPente <= tolerance && !p.courte ? 0 : 1);
  return props
    .sort((a, b) => bon(a) - bon(b) || (bon(a) ? a.ecartPente - b.ecartPente : a.distance_m - b.distance_m))
    .slice(0, limite);
}

export const EXEMPLES_SEANCES = ["10 × 30 s", "10 × 200 m à 8 %", "8 × 400 m à 10 %", "6 × 2 min à 6 %", "6 × 800 m à 6 %", "3 × 6 min à 7 %"];

// ---------------------------------------------------------------------------- préparer une course

export type Equivalent = {
  segment: Segment;
  sens: Sens;
  cote: Cote & { distance_m: number };
  repetitions: number; // pour retrouver le dénivelé du passage
  ecartPente: number;
};

/**
 * Passages-clés d'un parcours (les plus grosses montées et descentes) et, pour chacun, la côte
 * proche dont la pente est la plus semblable, avec le nombre de répétitions qui redonne son dénivelé.
 */
export function passagesCles(segments: Segment[], cotes: Cote[], position: Position, nombreMax = 4,
                             rayonM = 25000): Equivalent[] {
  const cles = segments
    .filter((s) => s.type !== "plat" && (s.type === "montée" ? s.dplus_m : s.dmoins_m) >= 50)
    .sort((a, b) => (b.type === "montée" ? b.dplus_m : b.dmoins_m) - (a.type === "montée" ? a.dplus_m : a.dmoins_m))
    .slice(0, nombreMax)
    .sort((a, b) => a.km_debut - b.km_debut);
  const proches = cotes
    .map((c) => ({ c, d: distanceM(position, { lat: c.lat, lon: c.lon }) }))
    .filter((x) => x.d <= rayonM);
  const resultat: Equivalent[] = [];
  for (const s of cles) {
    const sens: Sens = s.type === "montée" ? "montee" : "descente";
    const pente = Math.abs(s.pente_moy_pct);
    // pente semblable d'abord (± 2 points), puis la plus longue (plus proche de l'effort réel), puis la plus proche
    const choix = proches
      .map(({ c, d }) => ({ c, d, ecart: Math.abs(c.pente_moy_pct - pente) }))
      .sort((a, b) => Number(a.ecart > 2) - Number(b.ecart > 2) || (a.ecart > 2 ? a.ecart - b.ecart : 0)
                      || b.c.dplus_m - a.c.dplus_m || a.d - b.d)[0];
    if (!choix) continue;
    const cote = sens === "descente" ? enDescente(choix.c) : choix.c;
    const denivele = sens === "montee" ? s.dplus_m : s.dmoins_m;
    resultat.push({ segment: s, sens, cote: { ...cote, distance_m: choix.d }, ecartPente: choix.ecart,
                    repetitions: Math.max(1, Math.ceil(denivele / Math.max(choix.c.dplus_m, 1))) });
  }
  return resultat;
}
