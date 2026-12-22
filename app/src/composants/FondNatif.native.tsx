// Fond de carte vectoriel dans l'appli installée (Android, iOS) : le même Plan IGN vectoriel et le
// même style Trail-côtes que sur le web (public/carte/style.json, servi par le site), dessinés par
// MapLibre Native (@maplibre/maplibre-react-native, licence BSD-2). Textes nets, routes et chemins
// lisibles, version sombre en mode sombre.
//
// Comme sur le web (FondVectoriel.tsx), seul le fond change : la carte (Carte.tsx) garde ses tracés,
// numéros et boutons par-dessus et pilote ce fond (centre, zoom), qui ne réagit pas lui-même aux
// doigts. Hors réseau, MapLibre lit les tuiles gardées avec la zone (cartesHorsLigne.ts, « packs »
// hors ligne) ; si le style ne se charge pas, la carte repasse sur les images Plan IGN.

import { Camera, Map } from "@maplibre/maplibre-react-native";
import { useRef } from "react";
import { View } from "react-native";

import type { Position } from "../calcul/geo.ts";
import { SOMBRE } from "../theme.ts";

/** Adresse du style, identique à celle des zones gardées (sinon MapLibre ne les retrouve pas). */
export const STYLE_NATIF = `https://trail-cotes.pages.dev${SOMBRE ? "/carte/style-sombre.json" : "/carte/style.json"}`;
export const FOND_NATIF_POSSIBLE = true;

export function FondNatif({ centre, zoom, largeur, hauteur, onEtat }: {
  centre: Position; zoom: number; largeur: number; hauteur: number;
  onEtat: (e: "pret" | "echec") => void;
}) {
  const pret = useRef(false);
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: largeur, height: hauteur }}>
      <Map style={{ flex: 1 }} mapStyle={STYLE_NATIF}
           dragPan={false} touchZoom={false} doubleTapZoom={false} doubleTapHoldZoom={false} touchRotate={false} touchPitch={false}
           logo={false} attribution={false} compass={false}
           onDidFinishLoadingMap={() => { pret.current = true; onEtat("pret"); }}
           onDidFailLoadingMap={() => { if (!pret.current) onEtat("echec"); }}>
        {/* tuiles de 512 px : un cran de zoom de moins que la carte de l'appli (tuiles de 256 px) */}
        <Camera center={[centre.lon, centre.lat]} zoom={zoom - 1} duration={0} />
      </Map>
    </View>
  );
}
