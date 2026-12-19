// Fond de carte vectoriel (version web) : Plan IGN en tuiles vectorielles (Géoplateforme, Etalab
// 2.0) dessiné par MapLibre GL avec le style Trail-côtes (public/carte/style.json, tiré du style
// officiel par scripts/style_carte.py : routes blanches, chemins en brun, végétation et eau
// douces, pour que les côtes orange ressortent). Les textes restent nets à tous les zooms.
//
// Seul le fond change : la carte (src/composants/Carte.tsx) garde ses tracés, numéros et boutons
// par-dessus, et pilote ce fond (centre, zoom). Sans WebGL, ou si le style ne se charge pas (sans
// réseau, zone non gardée), la carte reste sur les images Plan IGN d'avant.
//
// MapLibre est servi comme module du navigateur (public/carte/maplibre/, scripts/maplibre.mjs) et
// chargé seulement quand une carte s'affiche.

import type { Map as CarteMapLibre } from "maplibre-gl";
import type React from "react";
import { useEffect, useRef } from "react";
import { Platform, View } from "react-native";
import { SOMBRE } from "../theme.ts";

import type { Position } from "../calcul/geo.ts";

type MapLibre = typeof import("maplibre-gl");

/** Style de la carte vectorielle (scripts/style_carte.py) : version sombre en mode sombre. */
export const STYLE_CARTE = SOMBRE ? "/carte/style-sombre.json" : "/carte/style.json";
const MODULE = "/carte/maplibre/maplibre-gl.mjs";
/** Fichiers de MapLibre à garder pour une zone hors connexion. */
export const MODULES_MAPLIBRE = [MODULE, "/carte/maplibre/maplibre-gl-worker.mjs", "/carte/maplibre/maplibre-gl.css"];

// import() du navigateur, hors de l'assembleur (Metro chercherait le fichier dans les sources)
const importer = new Function("u", "return import(u)") as (u: string) => Promise<MapLibre>;
let chargement: Promise<MapLibre> | null = null;
function maplibre(): Promise<MapLibre> {
  if (!chargement) {
    if (typeof document !== "undefined" && !document.querySelector(`link[data-maplibre]`)) {
      const css = document.createElement("link");
      css.rel = "stylesheet";
      css.href = "/carte/maplibre/maplibre-gl.css";
      css.setAttribute("data-maplibre", "");
      document.head.appendChild(css);
    }
    chargement = importer(MODULE).catch((e) => { chargement = null; throw e; });
  }
  return chargement;
}

/** Vrai si le navigateur sait dessiner la carte vectorielle (WebGL). */
export const VECTEUR_POSSIBLE = (() => {
  if (Platform.OS !== "web" || typeof document === "undefined") return false;
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
})();

/** Zoom MapLibre (tuiles de 512 px) pour un zoom de la carte de l'appli (tuiles de 256 px). */
export const zoomMapLibre = (z: number) => z - 1;

export function FondVectoriel({ centre, zoom, largeur, hauteur, onEtat }: {
  centre: Position; zoom: number; largeur: number; hauteur: number;
  /** « pret » : le fond est dessiné ; « echec » : rester sur les images */
  onEtat: (e: "pret" | "echec") => void;
}) {
  const boite = useRef<React.ComponentRef<typeof View>>(null);
  const carte = useRef<CarteMapLibre | null>(null);
  const vue = useRef({ centre, zoom });
  vue.current = { centre, zoom };
  const rappel = useRef(onEtat);
  rappel.current = onEtat;

  useEffect(() => {
    let fini = false;
    const element = boite.current as unknown as HTMLElement | null;
    if (!element) return;
    maplibre().then((ml) => {
      if (fini) return;
      const { centre: c, zoom: z } = vue.current;
      const m = new ml.Map({
        container: element, style: STYLE_CARTE, center: [c.lon, c.lat], zoom: zoomMapLibre(z),
        interactive: false, attributionControl: false, fadeDuration: 0,
        // le style a des noms en français ; pas de 3D ni de rotation
        maxPitch: 0,
      });
      carte.current = m;
      let pret = false;
      m.once("load", () => { pret = true; rappel.current("pret"); });
      // style ou tuiles injoignables avant le premier dessin : rester sur les images
      m.on("error", () => { if (!pret) rappel.current("echec"); });
    }).catch(() => rappel.current("echec"));
    return () => { fini = true; carte.current?.remove(); carte.current = null; };
  }, []);

  useEffect(() => { carte.current?.jumpTo({ center: [centre.lon, centre.lat], zoom: zoomMapLibre(zoom) }); }, [centre.lat, centre.lon, zoom]);
  useEffect(() => { carte.current?.resize(); }, [largeur, hauteur]);

  return <View ref={boite} pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: largeur, height: hauteur }} />;
}

