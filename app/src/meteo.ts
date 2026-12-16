// Chargement des prévisions (Open-Meteo, voir src/calcul/meteo.ts). Une prévision est gardée une
// heure sur le téléphone, par point arrondi à ≈ 5 km : on ne redemande pas à chaque écran, et sans
// réseau on montre la dernière reçue (12 h au plus), en le disant. Seule la position arrondie part
// vers Open-Meteo, sans aucun identifiant.

import { useEffect, useState } from "react";

import { lireOpenMeteo, urlOpenMeteo, type HeureMeteo } from "./calcul/meteo.ts";

const FRAIS_MS = 3600000; // une heure : les modèles sont recalculés toutes les heures au mieux
const VIEUX_MS = 12 * 3600000; // au-delà, sans réseau, on n'affiche plus rien
const DELAI_MS = 8000;
const PREFIXE = "trail-cotes.meteo.";

type Garde = { date: number; heures: HeureMeteo[] };
const memoire = new Map<string, Garde>();

const cle = (lat: number, lon: number, jours: number, altitude?: number) =>
  `${(Math.round(lat * 20) / 20).toFixed(2)},${(Math.round(lon * 20) / 20).toFixed(2)},${jours},${altitude === undefined ? "" : Math.round(altitude / 50) * 50}`;

function lireGarde(k: string): Garde | null {
  const m = memoire.get(k);
  if (m) return m;
  try { const g = JSON.parse(localStorage.getItem(PREFIXE + k) ?? "null") as Garde | null; if (g) memoire.set(k, g); return g; } catch { return null; }
}

function garder(k: string, g: Garde) {
  memoire.set(k, g);
  try {
    // ménage : on ne garde que les prévisions récentes
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const c = localStorage.key(i);
      if (!c?.startsWith(PREFIXE)) continue;
      const v = JSON.parse(localStorage.getItem(c) ?? "null") as Garde | null;
      if (!v || Date.now() - v.date > VIEUX_MS) localStorage.removeItem(c);
    }
    localStorage.setItem(PREFIXE + k, JSON.stringify(g));
  } catch { /* stockage indisponible : la mémoire suffit pour la séance */ }
}

export type Prevision = { heures: HeureMeteo[]; date: number; ancienne: boolean };

/** Prévision heure par heure autour d'un point ; null si rien (pas de réseau ni de copie récente). */
export async function prevision(lat: number, lon: number, jours = 2, altitude?: number): Promise<Prevision | null> {
  const k = cle(lat, lon, jours, altitude);
  const g = lireGarde(k);
  if (g && Date.now() - g.date < FRAIS_MS) return { ...g, ancienne: false };
  const controle = new AbortController();
  const minuterie = setTimeout(() => controle.abort(), DELAI_MS);
  try {
    const r = await fetch(urlOpenMeteo(lat, lon, jours, altitude), { signal: controle.signal });
    if (!r.ok) throw new Error(String(r.status));
    const heures = lireOpenMeteo(await r.json());
    if (!heures.length) throw new Error("vide");
    const neuve = { date: Date.now(), heures };
    garder(k, neuve);
    return { ...neuve, ancienne: false };
  } catch {
    return g && Date.now() - g.date < VIEUX_MS ? { ...g, ancienne: true } : null;
  } finally {
    clearTimeout(minuterie);
  }
}

export type EtatMeteo = { etat: "chargement" } | { etat: "indisponible" } | ({ etat: "ok" } & Prevision);

/** Prévision pour un point ; `actif` à faux pour ne rien demander (course trop lointaine…). */
export function useMeteo(lat: number | undefined, lon: number | undefined, jours = 2, altitude?: number, actif = true): EtatMeteo {
  const [e, setE] = useState<EtatMeteo>({ etat: "chargement" });
  useEffect(() => {
    if (!actif || lat === undefined || lon === undefined || !Number.isFinite(lat) || !Number.isFinite(lon)) { setE({ etat: "indisponible" }); return; }
    let vivant = true;
    setE({ etat: "chargement" });
    prevision(lat, lon, jours, altitude).then((p) => { if (vivant) setE(p ? { etat: "ok", ...p } : { etat: "indisponible" }); });
    return () => { vivant = false; };
  }, [lat, lon, jours, altitude, actif]);
  return e;
}
