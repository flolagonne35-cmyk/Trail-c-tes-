// Météo de la sortie : lecture des prévisions heure par heure, conseils de coureur et meilleur
// créneau de la journée. Calcul pur (testé hors réseau) ; le chargement est dans src/meteo.ts.
//
// Source des prévisions : Open-Meteo (https://open-meteo.com/en/docs), qui combine pour la France
// les modèles de Météo-France (AROME, ARPEGE) ; données sous licence CC BY 4.0, attribution
// affichée. L'API gratuite est réservée à un usage non commercial : avant d'activer l'offre payante,
// passer à l'abonnement Open-Meteo ou à l'API Météo-France (voir docs/feuille-de-route.md).
//
// Conseils, et d'où ils viennent :
// - Chaleur : la performance en endurance baisse dès que la température dépasse ≈ 10 °C (Ely et al.
//   2007, Med Sci Sports Exerc 39:487 ; El Helou et al. 2012, PLoS ONE 7:e37407). Risque de coup de
//   chaleur à l'effort quand il fait chaud et humide (ACSM, Armstrong et al. 2007, Med Sci Sports
//   Exerc 39:556). Boire selon la soif et la sueur, 0,4 à 0,8 L/h (ACSM, Sawka et al. 2007).
// - Froid et vent : température ressentie (refroidissement éolien, Environnement Canada) ; gelures
//   possibles en moins de 30 min sous −27 °C ressentis.
// - Orage : ni crêtes, ni sommets, ni arbres isolés (Météo-France, conseils de vigilance orages).
// - Vent fort : pas de forêt au-dessus de ≈ 60 km/h en rafales, risque de chutes de branches
//   (Office national des forêts).
// - UV : indice 6 et plus = élevé, se protéger (OMS, indice UV solaire mondial).

export type HeureMeteo = {
  t: number; // début de l'heure, en ms (UTC)
  temp: number; // °C
  ressenti: number; // °C (vent, humidité, soleil)
  humidite: number; // %
  probaPluie: number | null; // %
  pluie: number; // mm dans l'heure
  code: number; // code temps présent OMM
  vent: number; // km/h
  rafales: number; // km/h
  uv: number | null;
};

export const VARIABLES = ["temperature_2m", "apparent_temperature", "relative_humidity_2m", "precipitation_probability",
  "precipitation", "weather_code", "wind_speed_10m", "wind_gusts_10m", "uv_index"] as const;

/** Adresse de la prévision Open-Meteo (heures en temps universel, 16 jours au plus). */
export function urlOpenMeteo(lat: number, lon: number, jours = 2, altitude?: number): string {
  const p = new URLSearchParams({
    latitude: lat.toFixed(3), longitude: lon.toFixed(3), hourly: VARIABLES.join(","),
    timeformat: "unixtime", timezone: "auto", forecast_days: String(Math.max(1, Math.min(16, Math.round(jours)))),
  });
  // altitude du point (sommet d'un trail) : la température est recalculée pour cette altitude
  if (altitude !== undefined && Number.isFinite(altitude)) p.set("elevation", String(Math.round(altitude)));
  return `https://api.open-meteo.com/v1/forecast?${p}`;
}

type ReponseOpenMeteo = { hourly?: Record<string, (number | null)[]> & { time?: number[] } };

/** Heures lisibles d'une réponse Open-Meteo ; les heures incomplètes sont écartées. */
export function lireOpenMeteo(json: unknown): HeureMeteo[] {
  const h = (json as ReponseOpenMeteo)?.hourly;
  if (!h?.time?.length) return [];
  const v = (nom: string, i: number) => { const x = h[nom]?.[i]; return typeof x === "number" && Number.isFinite(x) ? x : null; };
  const heures: HeureMeteo[] = [];
  h.time.forEach((t, i) => {
    const temp = v("temperature_2m", i);
    if (temp === null || typeof t !== "number") return;
    heures.push({
      t: t * 1000, temp, ressenti: v("apparent_temperature", i) ?? temp, humidite: v("relative_humidity_2m", i) ?? 0,
      probaPluie: v("precipitation_probability", i), pluie: v("precipitation", i) ?? 0, code: v("weather_code", i) ?? 0,
      vent: v("wind_speed_10m", i) ?? 0, rafales: v("wind_gusts_10m", i) ?? 0, uv: v("uv_index", i),
    });
  });
  return heures;
}

/** Temps présent (codes OMM d'Open-Meteo) : pictogramme et mots. */
export function ciel(code: number): { icone: string; texte: string } {
  if (code >= 95) return { icone: "⛈️", texte: "orage" };
  if (code >= 85) return { icone: "🌨️", texte: "averses de neige" };
  if (code >= 80) return { icone: "🌦️", texte: "averses" };
  if (code >= 71) return { icone: "❄️", texte: "neige" };
  if (code >= 66) return { icone: "🧊", texte: "pluie verglaçante" };
  if (code >= 61) return { icone: "🌧️", texte: "pluie" };
  if (code >= 56) return { icone: "🧊", texte: "bruine verglaçante" };
  if (code >= 51) return { icone: "🌦️", texte: "bruine" };
  if (code >= 45) return { icone: "🌫️", texte: "brouillard" };
  if (code === 3) return { icone: "☁️", texte: "couvert" };
  if (code === 2) return { icone: "⛅", texte: "nuageux" };
  if (code === 1) return { icone: "🌤️", texte: "peu nuageux" };
  return { icone: "☀️", texte: "dégagé" };
}

export const orage = (h: HeureMeteo) => h.code >= 95;
const verglas = (h: HeureMeteo) => (h.code >= 56 && h.code <= 57) || (h.code >= 66 && h.code <= 67);

export type Conseil = { niveau: "info" | "attention" | "danger"; texte: string };

/** Conseils pour courir pendant ces heures (la pire valeur de chaque risque compte). */
export function conseils(heures: HeureMeteo[]): Conseil[] {
  if (!heures.length) return [];
  const max = (f: (h: HeureMeteo) => number) => Math.max(...heures.map(f));
  const min = (f: (h: HeureMeteo) => number) => Math.min(...heures.map(f));
  const c: Conseil[] = [];
  const chaud = max((h) => h.ressenti);
  const froid = min((h) => h.ressenti);
  const rafales = max((h) => h.rafales);
  const uv = max((h) => h.uv ?? 0);
  const pluie = heures.reduce((s, h) => s + h.pluie, 0);
  if (heures.some(orage)) c.push({ niveau: "danger", texte: "Orage prévu : ni crêtes, ni sommets, ni arbres isolés. Décale ta sortie ou reste en ville." });
  if (heures.some(verglas)) c.push({ niveau: "danger", texte: "Pluie verglaçante : routes et chemins glissants, préfère le tapis ou un autre jour." });
  if (chaud >= 32) c.push({ niveau: "danger", texte: `Chaleur forte (${Math.round(chaud)} °C ressentis) : risque de coup de chaleur. Cours tôt le matin, court et lentement, à l'ombre, avec de l'eau.` });
  else if (chaud >= 25) c.push({ niveau: "attention", texte: `Il fera chaud (${Math.round(chaud)} °C ressentis) : ralentis d'emblée, bois selon ta soif (0,4 à 0,8 L/h), sel si tu sues beaucoup, casquette.` });
  else if (chaud >= 18) c.push({ niveau: "info", texte: `Doux (${Math.round(chaud)} °C ressentis) : au-delà d'une heure, prends de l'eau. L'allure baisse un peu dès 15 °C, c'est normal.` });
  if (froid <= -27) c.push({ niveau: "danger", texte: `Froid extrême (${Math.round(froid)} °C ressentis) : gelures en moins de 30 min sur la peau nue. Reporte ou couvre tout.` });
  else if (froid <= -10) c.push({ niveau: "attention", texte: `Très froid (${Math.round(froid)} °C ressentis) : bonnet, gants, buff sur le visage, couches fines ; pars face au vent, reviens vent dans le dos.` });
  else if (froid <= 2) c.push({ niveau: "info", texte: `Froid (${Math.round(froid)} °C ressentis) : gants et bonnet ; habille-toi comme s'il faisait 10 °C de plus, tu vas te réchauffer.` });
  if (rafales >= 60) c.push({ niveau: "danger", texte: `Rafales jusqu'à ${Math.round(rafales)} km/h : évite les forêts (chutes de branches) et les crêtes.` });
  else if (rafales >= 40) c.push({ niveau: "attention", texte: `Vent fort (rafales ${Math.round(rafales)} km/h) : coupe-vent ; en séance, garde le vent de face à l'aller.` });
  if (pluie >= 2) c.push({ niveau: "attention", texte: `Pluie (≈ ${Math.round(pluie)} mm) : veste, chemins boueux et racines glissantes ; adapte l'allure en descente.` });
  else if (pluie >= 0.5) c.push({ niveau: "info", texte: "Quelques gouttes : une veste légère suffit." });
  if (uv >= 6) c.push({ niveau: "attention", texte: `UV ${uv >= 8 ? "très élevés" : "élevés"} (indice ${Math.round(uv)}) : casquette, lunettes, crème solaire.` });
  return c;
}

/** Inconfort d'une heure pour courir (0 = idéal ; plus c'est haut, pire c'est). */
export function inconfort(h: HeureMeteo): number {
  return h.pluie * 3 + (h.probaPluie ?? 0) / 20
    + (orage(h) ? 30 : 0) + (verglas(h) ? 30 : 0)
    + Math.max(0, h.rafales - 35) / 4
    // optimum de course entre 5 et 12 °C environ (Ely et al. 2007)
    + Math.max(0, h.ressenti - 12) * 0.5 + Math.max(0, 5 - h.ressenti) * 0.3;
}

export type Creneau = { debut: number; heures: HeureMeteo[]; inconfort: number };

/**
 * Meilleur moment pour une sortie de `dureeH` heures entre `depuis` et `jusqua` (ms), de jour
 * seulement si `jour` est donné (lever, coucher). Les heures pleines servent de départs possibles.
 */
export function meilleurCreneau(heures: HeureMeteo[], depuis: number, jusqua: number, dureeH = 1,
                                jour?: { lever: number; coucher: number }): Creneau | null {
  const n = Math.max(1, Math.ceil(dureeH));
  let meilleur: Creneau | null = null;
  for (let i = 0; i + n <= heures.length; i++) {
    const debut = heures[i].t;
    const fin = debut + dureeH * 3600000;
    if (debut < depuis - 3600000 || fin > jusqua) continue;
    if (jour && (debut < jour.lever || fin > jour.coucher)) continue;
    const morceau = heures.slice(i, i + n);
    const score = morceau.reduce((s, h) => s + inconfort(h), 0) / n;
    if (!meilleur || score < meilleur.inconfort - 0.01) meilleur = { debut: Math.max(debut, depuis), heures: morceau, inconfort: score };
  }
  return meilleur;
}

/** Heures qui recouvrent [debut, debut + durée]. */
export function heuresEntre(heures: HeureMeteo[], debut: number, dureeH: number): HeureMeteo[] {
  const fin = debut + dureeH * 3600000;
  return heures.filter((h) => h.t + 3600000 > debut && h.t < fin);
}

/** Résumé d'une période : « 9 à 12 °C, sec, vent 15 km/h ». */
export function resume(heures: HeureMeteo[]): string {
  if (!heures.length) return "";
  const t = heures.map((h) => Math.round(h.temp));
  const tMin = Math.min(...t), tMax = Math.max(...t);
  const pluie = heures.reduce((s, h) => s + h.pluie, 0);
  const vent = Math.round(Math.max(...heures.map((h) => h.vent)));
  const pire = heures.reduce((a, b) => (b.code > a.code ? b : a));
  const etat = orage(pire) ? "orage" : pluie >= 0.5 ? `${ciel(pire.code).texte}, ≈ ${pluie < 1 ? "< 1" : Math.round(pluie)} mm` : "sec";
  return `${tMin === tMax ? tMin : `${tMin} à ${tMax}`} °C, ${etat}, vent ${vent} km/h`;
}

/** Température moyenne pendant la course (pour l'eau et le sel du plan de nutrition). */
export function temperatureMoyenne(heures: HeureMeteo[]): number | null {
  return heures.length ? Math.round(heures.reduce((s, h) => s + h.temp, 0) / heures.length) : null;
}
