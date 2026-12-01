// Plan d'entraînement personnalisé pour une course : semaine par semaine, de la reprise au jour J.
//
// Repères (à adapter avec un coach ; ce n'est pas un avis médical) :
// - charge mesurée en km-effort (km + D+ / 100, la mesure de l'ITRA) ;
// - progression de 10 % par semaine au plus, et une semaine allégée (− 30 %) toutes les 4 :
//   les hausses brutales de volume (> 30 % en deux semaines) augmentent le risque de blessure chez
//   les coureurs peu entraînés (Nielsen et al. 2014, JOSPT) ;
// - environ 80 % du temps en endurance facile, 20 % en séances dures (Seiler 2010) ;
// - affûtage : volume réduit de 40 à 60 % sur 1 à 3 semaines, intensité et fréquence gardées
//   (Bosquet et al. 2007 ; Wang et al. 2023, méta-analyses) ;
// - spécificité : la part de dénivelé de l'entraînement rejoint peu à peu celle de la course ;
// - sortie longue : jamais plus de 10 % au-dessus de la plus longue sortie des 30 derniers jours.
//   Une séance qui dépasse ce seuil augmente nettement le risque de blessure (Schuster Frandsen,
//   Nielsen et al. 2025, Br J Sports Med, 5 200 coureurs) ;
// - renforcement : deux courtes séances par semaine ; le renforcement musculaire réduit les
//   blessures de surcharge de près de moitié (Lauersen et al. 2014, Br J Sports Med, méta-analyse).

export type Niveau = "debutant" | "intermediaire" | "confirme";
export type ObjectifCourse = "finir" | "performance";

export type CourseCible = { nom: string; distance_km: number; dplus_m: number; date?: string; site?: string };

export type Questionnaire = {
  niveau: Niveau;
  seances: number; // séances par semaine (3 à 6)
  volume_km: number; // km par semaine en ce moment
  plus_longue_km: number; // plus longue sortie des 4 dernières semaines
  objectif: ObjectifCourse;
  // questions facultatives (programme sur mesure) ; absentes = comportement d'avant
  records?: Partial<Record<CleRecord, number>>; // meilleurs temps récents, en minutes
  jours?: number[]; // jours où je peux courir (0 = lundi … 6 = dimanche)
  jourLongue?: number; // jour de la sortie longue
  blessure?: boolean; // blessure ou longue coupure ces 6 derniers mois : progression plus douce
  terrain?: Terrain; // relief accessible près de chez moi
  duree_semaines?: number; // durée du plan choisie (sinon : jusqu'à la course, 24 semaines au plus)
  volume_vise_km?: number; // km par semaine que je veux atteindre à la pointe (sinon : volume conseillé)
};

export type CleRecord = "5" | "10" | "21" | "42";
export const RECORDS: [CleRecord, string, number][] = [["5", "5 km", 5], ["10", "10 km", 10], ["21", "Semi", 21.0975], ["42", "Marathon", 42.195]];
export type Terrain = "plat" | "cotes" | "montagne";
export const JOURS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

/**
 * VDOT de Jack Daniels (Daniels' Running Formula) : VO2 de la course à la vitesse v (m/min),
 * divisé par la part de VO2max tenable pendant t minutes. Sert à tirer des allures d'entraînement
 * d'un record récent.
 */
export function vdot(distanceKm: number, minutes: number): number {
  const v = (distanceKm * 1000) / minutes;
  const vo2 = -4.6 + 0.182258 * v + 0.000104 * v * v;
  const part = 0.8 + 0.1894393 * Math.exp(-0.012778 * minutes) + 0.2989558 * Math.exp(-0.1932605 * minutes);
  return vo2 / part;
}

/** Meilleur VDOT parmi mes records (null sans record). */
export function meilleurVdot(records: Questionnaire["records"]): number | null {
  const v = RECORDS.filter(([k]) => (records?.[k] ?? 0) > 0).map(([k, , d]) => vdot(d, records![k]!));
  return v.length ? Math.max(...v) : null;
}

/** Allure (min/km) qui demande `part` du VDOT (inverse de la formule du VO2). */
function allureA(v: number, part: number): number {
  const vo2 = v * part;
  const vitesse = (-0.182258 + Math.sqrt(0.182258 ** 2 + 4 * 0.000104 * (vo2 + 4.6))) / (2 * 0.000104); // m/min
  return 1000 / vitesse;
}

export type Allures = { facile: [number, number]; marathon: number; seuil: number; vma: number };

/**
 * Allures d'entraînement (min/km) selon les zones de Daniels : facile 59–74 % du VDOT, marathon
 * ≈ 81 %, seuil ≈ 88 %, intervalles (VMA) ≈ 98 %.
 */
export function allures(v: number): Allures {
  return { facile: [allureA(v, 0.74), allureA(v, 0.62)], marathon: allureA(v, 0.815), seuil: allureA(v, 0.88), vma: allureA(v, 0.98) };
}

export const allureTexte = (min: number) => {
  const s = Math.round(min * 60);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export type Phase = "Base" | "Spécifique" | "Affûtage" | "Course";

export type Seance = {
  /** jour prévu (0 = lundi … 6 = dimanche), si j'ai indiqué mes jours disponibles */
  jour?: number;
  type: "longue" | "cotes" | "descentes" | "seuil" | "vma" | "footing" | "repos" | "course";
  titre: string;
  detail: string;
  minutes: number;
  /** séance à chercher autour de soi (Programme → Séance) */
  seance?: string;
  /** sortie à composer (Programme → Sorties) */
  sortie?: { km: number; relief: "plat" | "vallonne" | "cotes"; dplus_m?: number };
  /** 2e sortie longue de l'enchaînement (ultra) : placée la veille de la sortie longue */
  enchainement?: boolean;
};

export type Semaine = {
  n: number;
  debut: string; // AAAA-MM-JJ (lundi)
  phase: Phase;
  km_effort: number;
  km: number;
  dplus_m: number;
  allegee: boolean;
  /** semaine la plus chargée du plan (fin de la phase spécifique, avant l'affûtage) */
  pointe?: boolean;
  seances: Seance[];
  /** complément hors course à pied (renforcement), à caser les jours sans séance dure */
  complement: string;
};

export const NIVEAUX: [Niveau, string, string][] = [
  ["debutant", "Débutant", "Moins d'un an de course régulière, pas encore de course de ce format"],
  ["intermediaire", "Intermédiaire", "Plusieurs courses finies, je cours toute l'année"],
  ["confirme", "Confirmé", "Je m'entraîne avec des séances structurées et je vise un chrono ou un classement"],
];

export const kmEffort = (km: number, dplus: number) => km + dplus / 100;

/** Volume hebdomadaire de pointe (km-effort) conseillé pour une course et un niveau. */
export function volumePointe(course: CourseCible, q: Questionnaire): number {
  const e = kmEffort(course.distance_km, course.dplus_m);
  // plus la course est longue, plus la semaine de pointe est courte par rapport à elle
  const f = e <= 25 ? 2.2 : e <= 50 ? 1.6 : e <= 100 ? 1.05 : 0.75;
  const parNiveau = { debutant: 0.8, intermediaire: 1, confirme: 1.2 }[q.niveau] * (q.objectif === "performance" ? 1.1 : 1);
  return Math.round(Math.min(160, Math.max(20, e * f * parNiveau)));
}

/** Semaines d'affûtage selon l'effort de la course. */
export function semainesAffutage(course: CourseCible): number {
  const e = kmEffort(course.distance_km, course.dplus_m);
  return e <= 25 ? 1 : e <= 100 ? 2 : 3;
}

const lundi = (d: Date) => {
  const x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7));
  return x;
};
const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Semaines entre aujourd'hui et la course, semaine de course comprise (non borné). */
export function semainesAvant(date: string | undefined, aujourdHui = new Date()): number {
  if (!date) return 12;
  const [a, m, j] = date.split("-").map(Number);
  return Math.round((lundi(new Date(a, m - 1, j)).getTime() - lundi(aujourdHui).getTime()) / (7 * 86400000)) + 1;
}

/** Durée du plan : 2 à 24 semaines (au-delà, le plan commence 24 semaines avant la course). */
export const semainesJusqua = (date: string | undefined, aujourdHui = new Date()) =>
  Math.max(2, Math.min(24, semainesAvant(date, aujourdHui)));

/** Part du D+ dans l'effort de la course (0 sur route plate, ≈ 0,4 en montagne). */
const partDplus = (course: CourseCible) => course.dplus_m / 100 / kmEffort(course.distance_km, course.dplus_m);

/** Durée réelle du plan : celle que j'ai choisie, sans dépasser le temps qui reste avant la course. */
export function dureePlan(course: CourseCible, q: Questionnaire, aujourdHui = new Date()): number {
  if (!q.duree_semaines) return semainesJusqua(course.date, aujourdHui);
  const reste = course.date ? semainesAvant(course.date, aujourdHui) : Infinity;
  return Math.max(2, Math.min(30, q.duree_semaines, reste));
}

/** Pointe visée (km-effort) : mon volume voulu s'il est donné, sinon le volume conseillé. */
export function pointeVisee(course: CourseCible, q: Questionnaire): number {
  if (!q.volume_vise_km) return volumePointe(course, q);
  return Math.round(Math.min(200, Math.max(15, q.volume_vise_km / (1 - partDplus(course) * 0.7))));
}

/**
 * Durée de préparation conseillée, et pourquoi. Repères des plans de référence : 8 à 12 semaines
 * pour un 10 km ou un semi, 12 à 18 pour un marathon (Pfitzinger et Douglas, « Advanced
 * Marathoning »), 16 à 24 pour un ultra (Koop, « Training Essentials for Ultrarunning ») ; plus
 * long quand le volume actuel est loin de celui de la course, puisqu'il ne monte que de 10 % par
 * semaine (Nielsen et al. 2014).
 */
export function dureeConseillee(course: CourseCible, q: Questionnaire): { semaines: number; raisons: string[] } {
  const e = kmEffort(course.distance_km, course.dplus_m);
  const [base, repere] = e <= 25 ? [8, "8 semaines suffisent pour un format court (10 km, trail court)"]
    : e <= 50 ? [12, "12 semaines : la durée des plans classiques de semi-marathon et de trail moyen"]
    : e <= 100 ? [16, "16 semaines : la durée des plans de marathon et de trail long (Pfitzinger et Douglas)"]
    : e <= 200 ? [20, "20 semaines pour un ultra : le corps a besoin de temps pour encaisser les longues heures (Koop)"]
    : [24, "24 semaines pour un très long ultra : c'est la préparation des coureurs de 100 miles (Koop)"];
  const raisons = [repere];
  let s = base;
  // semaines qu'il faut pour monter de mon volume actuel à la pointe, à + 10 % par semaine
  // pleine et une semaine allégée sur 4, plus l'affûtage et la semaine de course
  const depart = q.volume_km / (1 - partDplus(course) * 0.4);
  const pointe = pointeVisee(course, q);
  if (depart > 0 && depart < pointe * 0.9) {
    const pleines = Math.ceil(Math.log(pointe / depart) / Math.log(q.blessure ? 1.05 : 1.1)) + 1;
    const besoin = Math.ceil(pleines * 4 / 3) + semainesAffutage(course) + 1;
    if (besoin > s) {
      raisons.push(besoin > 24
        ? `Tu cours ${Math.round(q.volume_km)} km par semaine : à + ${q.blessure ? 5 : 10} % par semaine au plus, il faudrait environ ${besoin} semaines pour atteindre le volume conseillé ; en 24 semaines tu n'y seras pas tout à fait, alors monte ton volume dès maintenant et vise d'abord de finir`
        : `Tu cours ${Math.round(q.volume_km)} km par semaine : pour monter à la pointe sans te blesser (+ ${q.blessure ? 5 : 10} % par semaine au plus), il faut environ ${besoin} semaines`);
      s = besoin;
    }
  }
  if (q.niveau === "debutant" && s < base + 4) { s = base + 4; raisons.push("Premier format de ce type : 4 semaines de plus pour construire la base"); }
  if (q.niveau === "confirme" && depart >= pointe * 0.8 && s > 8) {
    s = Math.max(8, s - 4); raisons.push("Tu cours déjà presque le volume de la course : 4 semaines de moins suffisent");
  }
  return { semaines: Math.max(6, Math.min(24, s)), raisons };
}

/**
 * Conseil sur le volume que je vise (« je veux faire 100 km par semaine ») : comparé au volume
 * utile pour la course et à ce que je peux atteindre depuis mon volume actuel dans le temps du plan.
 */
export function conseilVolume(course: CourseCible, q: Questionnaire, aujourdHui = new Date()): {
  conseille_km: number; atteignable_km: number; avis: "coherent" | "trop_vite" | "trop_haut" | "juste" | null; texte: string;
} {
  const r = partDplus(course) * 0.7; // part de D+ moyenne sur le plan (40 % au début, 100 % à la fin)
  const conseille = Math.round(volumePointe(course, q) * (1 - r) / 5) * 5;
  const n = dureePlan(course, q, aujourdHui);
  const construction = Math.max(0, n - Math.min(semainesAffutage(course), n - 2) - 1);
  const pleines = construction - Math.floor(construction / 4);
  const atteignable = Math.round(Math.max(q.volume_km, 10) * (q.blessure ? 1.05 : 1.1) ** Math.max(0, pleines - 1) / 5) * 5;
  const dplusSemaine = Math.round(conseille * partDplus(course) / (1 - partDplus(course)) * 100 / 100) * 100;
  const base = `Pour cette course, une semaine de pointe autour de ${conseille} km${dplusSemaine >= 300 ? ` et ${dplusSemaine} m D+` : ""} suffit (niveau ${q.niveau === "debutant" ? "débutant" : q.niveau === "confirme" ? "confirmé" : "intermédiaire"}, objectif ${q.objectif === "performance" ? "chrono" : "finir"}).`;
  const v = q.volume_vise_km;
  if (!v) return { conseille_km: conseille, atteignable_km: atteignable, avis: null, texte: base };
  if (v > atteignable * 1.05) {
    return { conseille_km: conseille, atteignable_km: atteignable, avis: "trop_vite", texte: `${base} ${v} km par semaine en ${n} semaines, depuis tes ${Math.round(q.volume_km)} km actuels, c'est monter trop vite : à + ${q.blessure ? 5 : 10} % par semaine, tu peux atteindre environ ${atteignable} km. Allonge le plan ou vise ${Math.min(atteignable, Math.max(conseille, 10))} km.` };
  }
  if (v > conseille * 1.3) {
    return { conseille_km: conseille, atteignable_km: atteignable, avis: "trop_haut", texte: `${base} ${v} km, c'est bien plus que nécessaire : plus de risque de blessure et de fatigue pour peu de gain. Si tu as déjà couru ces volumes sans souci, garde-le ; sinon vise ${conseille} à ${Math.round(conseille * 1.2 / 5) * 5} km.` };
  }
  if (v < conseille * 0.7) {
    return { conseille_km: conseille, atteignable_km: atteignable, avis: "juste", texte: `${base} ${v} km, c'est juste pour cette course : ça peut suffire pour finir en gérant, mais vise plutôt ${Math.round(conseille * 0.85 / 5) * 5} km si ton emploi du temps le permet.` };
  }
  return { conseille_km: conseille, atteignable_km: atteignable, avis: "coherent", texte: `${base} ${v} km par semaine à la pointe : c'est cohérent avec la course et avec ton volume actuel.` };
}

/**
 * Volume le plus haut (km-effort) qui tient dans mes séances : sortie longue à son plafond,
 * 2e sortie longue en ultra, séances dures, footings de 2 h au plus. Au-delà, il faut une séance de plus.
 */
export function capaciteSemaine(course: CourseCible, q: Questionnaire, allureMinKm = 6): number {
  const e = kmEffort(course.distance_km, course.dplus_m);
  const longue = e > 60 ? 300 : e > 30 ? 210 : Math.max(70, e * allureMinKm * 1.1);
  const assez = q.seances >= 5 || (q.seances === 4 && q.niveau === "confirme");
  const dures = q.niveau === "debutant" || !assez ? 1 : 2;
  const deux = e > 60 && q.seances - 1 - dures >= 2 ? 1 : 0;
  const footings = Math.max(0, q.seances - 1 - dures - deux);
  const plafondFooting = Math.min(120, longue * 0.7);
  return Math.floor((longue + deux * longue * 0.6 + dures * 70 + footings * plafondFooting) / allureMinKm);
}

export function genererPlan(course: CourseCible, q: Questionnaire, allureMinKm = 6, aujourdHui = new Date()): Semaine[] {
  const n = dureePlan(course, q, aujourdHui);
  // moins de 4 semaines : trop tard pour construire, on arrive frais (affûtage seulement)
  const affutage = n < 4 ? n - 1 : Math.min(semainesAffutage(course), n - 2);
  const construction = n - affutage - 1; // la dernière semaine est celle de la course
  const ratioDplus = course.dplus_m / 100 / kmEffort(course.distance_km, course.dplus_m); // part du D+ dans l'effort
  // la pointe ne dépasse pas ce qui tient dans mes séances (sinon des semaines toutes pareilles au plafond)
  const pointe = Math.min(pointeVisee(course, q), Math.max(20, capaciteSemaine(course, q, allureMinKm) * 0.95));
  // on part de mon volume actuel ; déjà au niveau de la pointe, on repart un peu plus bas (85 %)
  // pour avoir une vraie progression jusqu'à la semaine la plus chargée
  const depart = Math.max(10, Math.min(q.volume_km * (1 + ratioDplus) * (q.blessure ? 0.85 : 1), pointe * 0.85));
  const hausse = q.blessure ? 1.05 : 1.1; // après une blessure : + 5 % par semaine au plus

  // volume de chaque semaine de construction : une semaine allégée sur 4 ; les semaines pleines
  // montent régulièrement (+ 10 % au plus) pour atteindre la pointe à la DERNIÈRE semaine avant
  // l'affûtage, et pas des semaines plus tôt (sinon des semaines toutes pareilles au plafond)
  const estAllegee = (i: number) => (i + 1) % 4 === 0 && i < construction - 1;
  const pleines = Array.from({ length: construction }, (_, i) => i).filter((i) => !estAllegee(i)).length;
  const pas = pleines > 1 ? Math.min(hausse, Math.max(1, (pointe / depart) ** (1 / (pleines - 1)))) : 1;
  const volumes: { v: number; allegee: boolean }[] = [];
  let v = depart;
  for (let i = 0; i < construction; i++) {
    if (estAllegee(i)) volumes.push({ v: Math.round(v * 0.7), allegee: true });
    else {
      volumes.push({ v: Math.round(v), allegee: false });
      v = Math.min(pointe, v * pas);
    }
  }
  const base = Math.ceil(construction * 0.45);
  const semaines: Semaine[] = [];
  // plafond de la sortie longue (minutes) : part de ma plus longue sortie récente (au moins 45 min),
  // + 10 % par semaine pleine (+ 5 % après une blessure), sans hausse en semaine allégée
  let plafondLongue = Math.max(45, q.plus_longue_km * allureMinKm) * hausse;
  // le plan finit la semaine de la course : il commence plus tard si la course est loin
  const debut = new Date(lundi(aujourdHui).getTime() + Math.max(0, semainesAvant(course.date, aujourdHui) - n) * 7 * 86400000);
  const ajouter = (phase: Phase, ke: number, allegee: boolean, i: number) => {
    // le D+ rejoint peu à peu celui de la course : 40 % de sa part au début, 100 % en fin de construction
    const progres = Math.min(1, i / Math.max(1, construction - 1));
    const part = ratioDplus * (0.4 + 0.6 * progres);
    const lundiSemaine = new Date(debut.getTime() + i * 7 * 86400000);
    const seances = placerJours(seancesSemaine(phase, ke, ke * part * 100, course, q, allureMinKm, allegee, plafondLongue, i % 2 === 1), q, phase);
    const longue = seances.find((x) => x.type === "longue");
    // la semaine suivante part de ce qui a vraiment été couru cette semaine
    if (longue && !allegee && phase !== "Affûtage") plafondLongue = Math.max(plafondLongue, longue.minutes) * (longue.minutes >= plafondLongue - 5 ? hausse : 1);
    // volume réel de la semaine : la somme des séances (les footings sont plafonnés)
    const keReel = seances.filter((x) => x.type !== "course").reduce((t, x) => t + x.minutes, 0) / allureMinKm;
    const dplus = Math.round(keReel * part * 100);
    semaines.push({ n: i + 1, debut: iso(lundiSemaine), phase, km_effort: Math.round(keReel), km: Math.round(keReel - dplus / 100),
                    dplus_m: dplus, allegee, seances, complement: complementDe(phase, course) });
  };
  volumes.forEach((x, i) => ajouter(i < base ? "Base" : "Spécifique", x.v, x.allegee, i));
  // l'affûtage se règle sur la semaine la plus chargée réellement courue
  const fin = semaines.length ? Math.max(...semaines.map((s) => s.km_effort)) : depart;
  for (let k = 0; k < affutage; k++) {
    // affûtage progressif : de − 30 % à − 50 % du volume de pointe
    const reduction = affutage === 1 ? 0.5 : 0.3 + (0.2 * k) / (affutage - 1);
    ajouter("Affûtage", fin * (1 - reduction), false, construction + k);
  }
  ajouter("Course", fin * 0.35, false, n - 1);
  // la semaine la plus chargée (avant l'affûtage) est signalée : c'est le sommet du plan
  const avantAffutage = semaines.filter((s) => s.phase === "Base" || s.phase === "Spécifique");
  if (avantAffutage.length) {
    const max = Math.max(...avantAffutage.map((s) => s.km_effort));
    avantAffutage.filter((s) => s.km_effort === max).at(-1)!.pointe = true;
  }
  return semaines;
}

const minutesDe = (kmE: number, allure: number) => Math.round((kmE * allure) / 5) * 5;

/** Renforcement de la semaine, selon la phase et le relief de la course. */
function complementDe(phase: Phase, course: CourseCible): string {
  if (phase === "Course") return "Pas de renforcement cette semaine : repos, sommeil, hydratation.";
  if (phase === "Affûtage") return "Renforcement léger 1 × 15 min (gainage, mobilité) : on entretient sans fatiguer.";
  const descente = course.dplus_m / Math.max(course.distance_km, 1) >= 25;
  return `Renforcement 2 × 20 min, les jours sans séance dure : gainage, fentes, montées sur pointes (mollets)${descente
    ? ", et squats lents à la descente (excentrique) pour protéger les quadriceps en descente" : ""}.`;
}

function seancesSemaine(phase: Phase, ke: number, dplus: number, course: CourseCible, q: Questionnaire,
                        allure: number, allegee: boolean, plafondRecent = Infinity, alterner = false): Seance[] {
  const eCourse = kmEffort(course.distance_km, course.dplus_m);
  const raide = course.dplus_m / Math.max(course.distance_km, 1) >= 25; // ≥ 25 m de D+ par km : course montagneuse
  const res: Seance[] = [];
  if (phase === "Course") {
    res.push({ type: "footing", titre: "Footing avec quelques accélérations", detail: "30 min facile + 4 × 20 s vite, 2 à 3 jours avant",
               minutes: 35 });
    res.push({ type: "course", titre: `Jour J : ${course.nom}`, detail: `${course.distance_km} km, ${course.dplus_m} m D+ : pars prudemment, mange et bois dès la première heure`,
               minutes: Math.round(eCourse * allure) });
    return res;
  }
  // sortie longue : ~ 30 % du volume, plafonnée selon la course (pas plus de 3 h 30 sauf ultra, 5 h)
  const plafondLongue = eCourse > 60 ? 300 : eCourse > 30 ? 210 : Math.max(70, eCourse * allure * 1.1);
  // en ultra, la sortie longue pèse plus lourd (habituer le corps aux longues heures)
  const longueKe = ke * (phase === "Affûtage" ? 0.25 : phase === "Spécifique" && eCourse > 60 ? 0.4 : 0.32);
  // … et jamais plus de 10 % au-dessus de ma plus longue sortie récente (plafondRecent)
  const longueMin = Math.max(30, Math.round(Math.min(plafondLongue, minutesDe(longueKe, allure), plafondRecent) / 5) * 5);
  res.push({ type: "longue", titre: `Sortie longue ${heures(longueMin)}`,
             detail: phase === "Spécifique" && course.dplus_m > 300
               ? `Sur un terrain proche de la course : ≈ ${Math.round((longueMin / allure))} km, ≈ ${Math.round(dplus * 0.45)} m D+ ; teste ta nutrition`
               : `Allure facile, en aisance respiratoire${phase === "Affûtage" ? " ; raccourcie pour arriver frais" : ""}`,
             minutes: longueMin,
             sortie: { km: Math.max(5, Math.round(longueMin / allure)), relief: course.dplus_m > 300 && phase !== "Base" ? "cotes" : course.dplus_m > 300 ? "vallonne" : "plat",
                       // le D+ annoncé dans le détail de la séance : les parcours proposés le visent
                       ...(phase === "Spécifique" && course.dplus_m > 300 ? { dplus_m: Math.round(dplus * 0.45) } : {}) } });
  // séances dures : 1 en base et en semaine allégée ; 2 en spécifique seulement avec 5 séances ou plus
  // (ou 4 pour un coureur confirmé) : au-delà d'une séance dure sur trois, on sort de la règle des 80/20
  const assez = q.seances >= 5 || (q.seances === 4 && q.niveau === "confirme");
  const dures = allegee || phase === "Base" || !assez || q.niveau === "debutant" ? 1 : 2;
  const qualite: Seance[] = [];
  if (phase === "Base") {
    qualite.push(course.dplus_m > 150
      ? { type: "cotes", titre: "Côtes courtes (force)", detail: "Échauffement 20 min, puis montées toniques, retour en trottinant", minutes: 60, seance: q.niveau === "debutant" ? "6 × 150 m à 8 %" : "10 × 200 m à 8 %" }
      : { type: "vma", titre: "Fractionné court", detail: "Échauffement 20 min, 10 × 30 s vite / 30 s lent, 10 min retour au calme", minutes: 50 });
  } else if (phase === "Spécifique") {
    qualite.push(raide
      ? { type: "cotes", titre: "Côtes longues (allure course)", detail: "Montées longues à l'effort de la course, avec bâtons si tu en prends", minutes: 75, seance: "5 × 800 m à 7 %" }
      : course.dplus_m > 150
        ? { type: "cotes", titre: "Côtes moyennes", detail: "Montées soutenues, retour en trottinant", minutes: 65, seance: "8 × 400 m à 6 %" }
        : { type: "seuil", titre: "Seuil", detail: "Échauffement 20 min, 3 × 10 min à allure semi-marathon, 2 min de récupération", minutes: 65 });
    qualite.push(raide
      ? { type: "descentes", titre: "Descentes (quadriceps)", detail: "Descentes rapides en relâchant, remontées en marchant", minutes: 60, seance: "6 × 400 m à 8 %" }
      : { type: "seuil", titre: "Allure course", detail: `${q.objectif === "performance" ? "3 × 15" : "2 × 15"} min à l'allure visée le jour J`, minutes: 70 });
  } else {
    qualite.push({ type: "seuil", titre: "Rappel d'allure", detail: "Échauffement, 3 × 6 min à l'allure de course, retour au calme", minutes: 50 });
  }
  // allures personnelles (d'après mes records) et relief accessible
  const al = (() => { const v = meilleurVdot(q.records); return v ? allures(v) : null; })();
  for (const x of qualite) {
    if (al && (x.type === "seuil")) x.detail += x.titre === "Seuil" ? ` (seuil ≈ ${allureTexte(al.seuil)} /km)` : ` (repère seuil ${allureTexte(al.seuil)} /km)`;
    if (al && x.type === "vma") x.detail += ` (rapide ≈ ${allureTexte(al.vma)} /km)`;
    if (q.terrain === "plat" && (x.type === "cotes" || x.type === "descentes")) {
      // pas de côte près de chez moi : escaliers, ponts, parkings, ou tapis incliné
      x.detail += x.type === "cotes" ? " — sans côte près de chez toi : tapis à 6–8 %, escaliers, rampes de pont ou de parking"
        : " — sans descente près de chez toi : escaliers en descente, ou renforcement (fentes, squats excentriques)";
    }
  }
  // une seule séance dure par semaine : on alterne les deux d'une semaine sur l'autre (côtes puis
  // descentes, seuil puis allure course), pour que chaque qualité soit travaillée
  if (dures === 1 && alterner && qualite.length > 1) qualite.reverse();
  res.push(...qualite.slice(0, dures));
  // ultra, phase spécifique : deux sorties longues sur deux jours (« back-to-back »), pour courir
  // fatigué comme en fin de course sans une sortie unique trop longue (Koop, « Training
  // Essentials for Ultrarunning »)
  if (eCourse > 60 && phase === "Spécifique" && !allegee && q.seances - res.length >= 2) {
    const m = Math.max(45, Math.round(longueMin * 0.6 / 5) * 5);
    res.push({ type: "footing", titre: `Sortie longue n° 2 ${heures(m)} (enchaînement)`, enchainement: true,
               detail: "La veille de la sortie longue, en endurance facile, sur terrain vallonné : tu cours la sortie longue avec de la fatigue dans les jambes, comme en fin d'ultra",
               minutes: m, sortie: { km: Math.max(5, Math.round(m / allure)), relief: course.dplus_m > 300 ? "vallonne" : "plat" } });
  }
  // le reste en footing facile (la règle des 80/20), jamais plus long que la sortie longue ;
  // quand le volume de la semaine monte, les footings s'allongent (jusqu'à 2 h) pour l'atteindre
  const restant = Math.max(0, q.seances - res.length);
  const minutesRestantes = Math.max(0, ke * allure - res.reduce((t, s) => t + s.minutes, 0));
  const plafondFooting = Math.min(120, Math.max(phase === "Affûtage" ? 60 : 45, longueMin * 0.7),
    Math.max({ debutant: 50, intermediaire: 75, confirme: 90 }[q.niveau], minutesRestantes / Math.max(restant, 1)));
  for (let i = 0; i < restant; i++) {
    const m = Math.min(Math.round(plafondFooting / 5) * 5, Math.max(30, Math.round(minutesRestantes / Math.max(restant, 1) / 5) * 5));
    res.push({ type: "footing", titre: `Footing ${heures(m)}`,
               detail: `Endurance facile : tu peux parler en courant${al ? ` (≈ ${allureTexte(al.facile[0])} à ${allureTexte(al.facile[1])} /km)` : ""}`, minutes: m,
               sortie: { km: Math.max(4, Math.round(m / allure)), relief: "plat" } });
  }
  return res;
}

/**
 * Place les séances sur mes jours disponibles : la sortie longue sur son jour, les séances dures
 * loin d'elle et entre elles (au moins un jour d'écart si possible), les footings ailleurs.
 */
export function placerJours(seances: Seance[], q: Questionnaire, phase: Phase): Seance[] {
  const jours = q.jours?.length ? [...q.jours].sort() : null;
  if (!jours || phase === "Course") return seances;
  const libres = new Set(jours);
  const ecart = (a: number, b: number) => Math.min(Math.abs(a - b), 7 - Math.abs(a - b));
  const pris: number[] = [];
  const prendre = (j: number) => { libres.delete(j); pris.push(j); return j; };
  const resultat = seances.map((x) => ({ ...x }));
  const longue = resultat.find((x) => x.type === "longue");
  if (longue) {
    const voulu = q.jourLongue !== undefined && libres.has(q.jourLongue) ? q.jourLongue : [...libres].includes(6) ? 6 : [...libres].includes(5) ? 5 : jours.at(-1)!;
    longue.jour = prendre(voulu);
  }
  // séances dures : le jour libre le plus éloigné des jours déjà pris
  for (const x of resultat.filter((s) => s.type !== "longue" && s.type !== "footing" && s.type !== "repos")) {
    if (!libres.size) break;
    const meilleur = [...libres].sort((a, b) => Math.min(...pris.map((p) => ecart(b, p)), 7) - Math.min(...pris.map((p) => ecart(a, p)), 7) || a - b)[0];
    x.jour = prendre(meilleur);
  }
  // 2e sortie longue de l'enchaînement : la veille de la sortie longue (ou le lendemain)
  const deux = resultat.find((x) => x.enchainement);
  if (deux && longue?.jour !== undefined) {
    const veille = (longue.jour + 6) % 7, lendemain = (longue.jour + 1) % 7;
    if (libres.has(veille)) deux.jour = prendre(veille);
    else if (libres.has(lendemain)) deux.jour = prendre(lendemain);
  }
  for (const x of resultat.filter((s) => s.jour === undefined)) {
    if (!libres.size) break;
    x.jour = prendre([...libres][0]);
  }
  // séances sans jour (plus de séances que de jours) : retirées, mieux vaut moins que trop serré
  return resultat.filter((x) => x.jour !== undefined).sort((a, b) => a.jour! - b.jour!);
}

/**
 * Le plan suffit-il pour la course ? Renvoie un avertissement quand il manque trop de semaines :
 * volume de pointe atteint à moins de 75 % du volume conseillé, ou sortie la plus longue trop
 * courte par rapport à la durée de la course (moins d'un tiers en ultra, de la moitié sinon).
 */
export function faisabilite(course: CourseCible, q: Questionnaire, plan: Semaine[], allureMinKm = 6): string | null {
  const pointe = pointeVisee(course, q);
  const atteint = Math.max(...plan.map((s) => s.km_effort));
  const longue = Math.max(0, ...plan.flatMap((s) => s.seances.filter((x) => x.type === "longue").map((x) => x.minutes)));
  const dureeCourse = kmEffort(course.distance_km, course.dplus_m) * allureMinKm;
  const partVoulue = dureeCourse > 360 ? 1 / 3 : 0.5;
  // au-delà de 3 h 30 de sortie longue, on ne demande pas plus, quelle que soit la course
  const longueCourte = longue < Math.min(dureeCourse * partVoulue, 210) - 10;
  if (atteint >= pointe * 0.75 && !longueCourte) return null;
  const manque = longueCourte ? `ta plus longue sortie sera de ${heures(longue)} pour une course d'environ ${heures(Math.round(dureeCourse / 5) * 5)}`
    : `tu atteindras ${atteint} km-effort par semaine sur les ${pointe} conseillés`;
  return `Préparation courte pour cette course : ${manque}. On ne rattrape pas le temps en forçant : `
    + "vise de finir sans chrono, choisis un format plus court, ou une course plus tardive.";
}

function heures(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${String(m).padStart(2, "0")}` : `${h} h`;
}

/** « trail 30 km 1500 m », « 42 km », « 80 km 3500 D+ » → distance et D+ (null si illisible). */
export function lireFormat(texte: string): { distance_km: number; dplus_m: number } | null {
  const t = texte.toLowerCase().replace(",", ".");
  const d = t.match(/(\d+(?:\.\d+)?)\s*(?:km|k)\b/);
  if (!d) return null;
  const reste = t.replace(d[0], " ");
  const p = reste.match(/(\d{2,5})\s*(?:m\b|d\+|m\s*d\+|mètres)/) ?? reste.match(/d\+\s*(\d{2,5})/);
  const distance = parseFloat(d[1]);
  if (!(distance > 0 && distance < 500)) return null;
  return { distance_km: distance, dplus_m: p ? parseInt(p[1], 10) : 0 };
}
