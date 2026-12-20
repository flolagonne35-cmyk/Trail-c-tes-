// Logo et nom de Trail-côtes dans l'appli, dessinés depuis src/calcul/marque.ts (la même source que
// les icônes du téléphone) : une montagne dont la montée prend les couleurs de pente de la carte.

import { Text, View } from "react-native";
import Svg, { Circle, Line, Polygon, Rect } from "react-native-svg";

import { COULEURS_MARQUE as M, EPAISSEUR, MASSIF, MONTEE, NOM_MARQUE, RAYON_SOMMET, SOMMET } from "../calcul/marque.ts";
import { C, SPORT_ITALIQUE } from "../theme.ts";

/** Le logo seul : carré aux coins arrondis comme une icône d'appli. */
export function Logo({ taille = 40 }: { taille?: number }) {
  return (
    <View style={{ width: taille, height: taille, borderRadius: taille * 0.23, overflow: "hidden" }}
          accessible accessibilityRole="image" accessibilityLabel="Logo Trail-côtes">
      <Svg width={taille} height={taille} viewBox="0 0 100 100">
        <Rect width={100} height={100} fill={M.fond} />
        <Polygon points={MASSIF.map(([x, y]) => `${x},${y}`).join(" ")} fill={M.massif} />
        {MONTEE.map((t) => (
          <Line key={t.couleur} x1={t.de[0]} y1={t.de[1]} x2={t.a[0]} y2={t.a[1]} stroke={M[t.couleur]}
                strokeWidth={EPAISSEUR} strokeLinecap="round" />
        ))}
        <Circle cx={SOMMET[0]} cy={SOMMET[1]} r={RAYON_SOMMET} fill={M.sommet} stroke={M.raide} strokeWidth={2.2} />
      </Svg>
    </View>
  );
}

/** Le nom « Trail·côtes » en Barlow Condensed italique, le point médian en orange (le sommet). */
export function NomMarque({ taille = 24, couleur = C.encre }: { taille?: number; couleur?: string }) {
  return (
    <Text style={{ ...SPORT_ITALIQUE, fontSize: taille, lineHeight: taille * 1.1, color: couleur, letterSpacing: 0.3 }}
          accessibilityLabel="Trail-côtes">
      {NOM_MARQUE.avant}<Text style={{ color: C.montee }}>{NOM_MARQUE.point}</Text>{NOM_MARQUE.apres}
    </Text>
  );
}

/** Logo et nom côte à côte (barre latérale, accueil, première ouverture). */
export function Marque({ taille = 24, couleur = C.encre }: { taille?: number; couleur?: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: taille * 0.45 }}>
      <Logo taille={taille * 1.45} />
      <NomMarque taille={taille} couleur={couleur} />
    </View>
  );
}
