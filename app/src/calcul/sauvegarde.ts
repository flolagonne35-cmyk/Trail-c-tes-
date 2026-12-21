// Sauvegarde de mes données dans un fichier, et restauration (changement de téléphone, navigateur
// vidé, passage du web à l'appli). Sans serveur : le fichier reste chez le coureur (Fichiers, Drive,
// mail à soi-même). RGPD : rien ne part sans geste de sa part, et c'est lui qui garde la copie.
//
// Format : un JSON lisible, versionné, qui contient les valeurs telles qu'elles sont rangées sur le
// téléphone (clés « trailcotes.* » et réglages « trail-cotes.theme / vibrations »). Les copies de
// données publiques (météo, zones gardées hors réseau, tuiles de carte) n'y sont pas : elles se
// rechargent toutes seules, et peseraient des dizaines de Mo.

export const FORMAT_SAUVEGARDE = 1;
const APPLI = "trail-cotes";

/** Clés à sauvegarder : données du coureur et réglages. */
export function aSauvegarder(cle: string): boolean {
  return cle.startsWith("trailcotes.") || cle === "trail-cotes.theme" || cle === "trail-cotes.vibrations";
}

export type Sauvegarde = { appli: typeof APPLI; format: number; date: string; donnees: Record<string, string> };

export function construireSauvegarde(paires: [string, string | null][], date = new Date()): Sauvegarde {
  const donnees: Record<string, string> = {};
  for (const [k, v] of paires) if (v != null && aSauvegarder(k)) donnees[k] = v;
  return { appli: APPLI, format: FORMAT_SAUVEGARDE, date: date.toISOString(), donnees };
}

/** « trail-cotes-sauvegarde-2026-12-21.json » */
export function nomFichierSauvegarde(date = new Date()): string {
  const j = (n: number) => String(n).padStart(2, "0");
  return `trail-cotes-sauvegarde-${date.getFullYear()}-${j(date.getMonth() + 1)}-${j(date.getDate())}.json`;
}

/** Ce que contient la sauvegarde, en mots, pour confirmer avant de remplacer. */
export type Resume = { prenom?: string; sorties: number; courses: number; plan: boolean; pesees: number; lieux: number; date: string };

function lireJson(v: string | undefined): unknown {
  if (v == null) return undefined;
  try { return JSON.parse(v); } catch { return undefined; }
}
const longueur = (x: unknown) => (Array.isArray(x) ? x.length : 0);

export function resumer(s: Sauvegarde): Resume {
  const profil = lireJson(s.donnees["trailcotes.profil.v1"]) as { prenom?: string; activites?: unknown[] } | undefined;
  const chiffres = lireJson(s.donnees["trailcotes.chiffres.v1"]) as { tests?: unknown[] } | undefined;
  return {
    prenom: typeof profil?.prenom === "string" && profil.prenom.trim() ? profil.prenom.trim() : undefined,
    sorties: longueur(profil?.activites),
    courses: longueur(lireJson(s.donnees["trailcotes.courses.v1"])),
    plan: s.donnees["trailcotes.plan.v1"] != null && lireJson(s.donnees["trailcotes.plan.v1"]) != null,
    pesees: longueur(chiffres?.tests),
    lieux: longueur(lireJson(s.donnees["trailcotes.lieux.v1"])) + longueur(lireJson(s.donnees["trailcotes.favoris.v1"])),
    date: s.date,
  };
}

/** Lit un fichier de sauvegarde ; refuse proprement ce qui n'en est pas une (mauvais fichier, version future). */
export function lireSauvegarde(texte: string): { ok: true; sauvegarde: Sauvegarde } | { ok: false; erreur: string } {
  let brut: unknown;
  try { brut = JSON.parse(texte.replace(/^\uFEFF/, "")); } catch {
    return { ok: false, erreur: "Ce fichier n'est pas une sauvegarde Trail-côtes (il n'est pas lisible)." };
  }
  const s = brut as Partial<Sauvegarde> | null;
  if (!s || typeof s !== "object" || s.appli !== APPLI || typeof s.donnees !== "object" || s.donnees == null) {
    return { ok: false, erreur: "Ce fichier n'est pas une sauvegarde Trail-côtes." };
  }
  if (typeof s.format !== "number" || s.format > FORMAT_SAUVEGARDE) {
    return { ok: false, erreur: "Cette sauvegarde vient d'une version plus récente de l'appli : mets l'appli à jour, puis réessaie." };
  }
  const donnees: Record<string, string> = {};
  for (const [k, v] of Object.entries(s.donnees)) if (typeof v === "string" && aSauvegarder(k)) donnees[k] = v;
  if (!Object.keys(donnees).length) return { ok: false, erreur: "Cette sauvegarde est vide." };
  return { ok: true, sauvegarde: { appli: APPLI, format: s.format, date: typeof s.date === "string" ? s.date : "", donnees } };
}

/** « Lucie · 12 sorties · 2 courses · un plan · sauvegardée le 21/12/2026 » */
export function texteResume(r: Resume): string {
  const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;
  const morceaux = [
    r.prenom,
    r.sorties ? pluriel(r.sorties, "sortie") : undefined,
    r.courses ? pluriel(r.courses, "course") : undefined,
    r.plan ? "un plan d'entraînement" : undefined,
    r.pesees ? `${r.pesees} test${r.pesees > 1 ? "s" : ""} de pesée` : undefined,
    r.lieux ? pluriel(r.lieux, "lieu") : undefined,
  ].filter(Boolean);
  const d = new Date(r.date);
  if (!Number.isNaN(d.getTime())) morceaux.push(`sauvegardée le ${d.toLocaleDateString("fr-FR")}`);
  return morceaux.join(" · ");
}
