// Illustrations des écrans vides : même langage que le logo (crêtes, montée orange, sommet), aux
// couleurs du thème (clair ou sombre). Décoratives : cachées aux lecteurs d'écran, le texte à côté
// dit tout.
//
// - « course » : pas encore de course choisie → un sentier qui monte vers un drapeau ;
// - « recherche » : rien trouvé avec ces réglages → une loupe sur les crêtes.

import { View } from "react-native";
import Svg, { Circle, Line, Path, Polygon } from "react-native-svg";

import { C } from "../theme.ts";

export type Scene = "course" | "recherche";

export function Illustration({ scene, hauteur = 120 }: { scene: Scene; hauteur?: number }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden
          style={{ height: hauteur, width: "100%", maxWidth: 360, alignSelf: "center" }}>
      <Svg width="100%" height="100%" viewBox="0 0 320 140" preserveAspectRatio="xMidYMax meet">
        <Circle cx={252} cy={38} r={20} fill={C.monteeClair} />
        <Polygon points="0,112 58,74 104,96 168,48 226,92 276,66 320,84 320,140 0,140" fill={C.aire} />
        <Polygon points="0,128 70,104 128,116 196,86 252,112 320,100 320,140 0,140" fill={C.sable} />
        {scene === "course" ? (
          <>
            {/* sentier en pointillés jusqu'au sommet, puis le drapeau d'arrivée */}
            <Path d="M40 130 C 90 118, 120 108, 132 96 S 160 66, 168 50" fill="none" stroke={C.montee}
                  strokeWidth={4} strokeLinecap="round" strokeDasharray="2 9" />
            <Line x1={168} y1={50} x2={168} y2={18} stroke={C.encre} strokeWidth={3} strokeLinecap="round" />
            <Path d="M168 18 L 194 25 L 168 33 Z" fill={C.montee} />
            <Circle cx={40} cy={130} r={5} fill={C.encre} />
          </>
        ) : (
          <>
            {/* loupe posée sur les crêtes : on cherche, rien ne correspond encore */}
            <Circle cx={150} cy={74} r={30} fill={C.blanc} fillOpacity={0.55} stroke={C.encre} strokeWidth={5} />
            <Line x1={172} y1={96} x2={196} y2={120} stroke={C.encre} strokeWidth={8} strokeLinecap="round" />
            <Path d="M132 82 L 146 70 L 156 78 L 168 64" fill="none" stroke={C.montee} strokeWidth={4}
                  strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
      </Svg>
    </View>
  );
}
