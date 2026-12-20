// Charte Trail-côtes (v2, 23/11 ; v2.1, 02/12) : un fond clair et chaud, une encre vert forêt profond,
// une seule couleur signature, l'orange « lever de soleil » des côtes, et le Sable #E2DCCE (retenu
// le 02/12 par Florian) pour les surfaces secondaires : boutons clairs, sélecteurs, puces, barre d'onglets. Beaucoup d'air : marges de
// 24 px, 28 px entre deux blocs, cartes sans bordure ni bande de couleur, ombre très douce.

import { Appearance, Platform, StyleSheet, type TextStyle } from "react-native";

import { POLICE_TITRE, POLICE_TITRE_ITALIQUE } from "./calcul/marque.ts";
import { PALETTES } from "./calcul/palettes.ts";

export { PALETTES };

/** Réglage du thème : « auto » suit le téléphone (clair le jour, sombre si le téléphone l'est). */
export type ChoixTheme = "auto" | "clair" | "sombre";
const CLE_THEME = "trail-cotes.theme";
export function preferenceTheme(): ChoixTheme {
  try {
    const v = globalThis.localStorage?.getItem(CLE_THEME);
    return v === "clair" || v === "sombre" ? v : "auto";
  } catch { return "auto"; }
}
/** Thème appliqué, décidé au lancement : les styles (S) sont calculés une fois pour toutes. */
export const SOMBRE = preferenceTheme() === "sombre" || (preferenceTheme() === "auto" && Appearance.getColorScheme() === "dark");
export const C = SOMBRE ? PALETTES.sombre : PALETTES.clair;
/**
 * Police des titres et des gros chiffres : Barlow Condensed ExtraBold (Jeremy Tribby, SIL Open Font
 * License 1.1, https://github.com/jpt/barlow). Étroite et nette, faite pour la signalétique : des chiffres
 * lisibles d'un coup d'œil en courant. Le texte courant reste en police du système (plus lisible en petit).
 * - web : fichiers woff2 servis par l'appli (public/polices/), gardés hors réseau par le service worker ;
 * - téléphone : fichiers ttf intégrés à la construction (plugin expo-font dans app.json).
 * Le nom de la police est celui du fichier, identique partout. En attendant la police (web, premier
 * chargement), le titre s'affiche en police du système (font-display: swap).
 */
export const SPORT: TextStyle = { fontFamily: POLICE_TITRE, fontWeight: Platform.OS === "web" ? "800" : "normal" };
export const SPORT_ITALIQUE: TextStyle = { fontFamily: POLICE_TITRE_ITALIQUE, fontWeight: Platform.OS === "web" ? "800" : "normal" };
if (Platform.OS === "web" && typeof document !== "undefined" && !document.getElementById("polices-trail-cotes")) {
  const style = document.createElement("style");
  style.id = "polices-trail-cotes";
  style.textContent = [[POLICE_TITRE, "normal"], [POLICE_TITRE_ITALIQUE, "italic"]].map(([nom, st]) =>
    `@font-face{font-family:"${nom}";src:url("/polices/${nom}.woff2") format("woff2");font-weight:100 900;font-style:${st};font-display:swap}`).join("");
  document.head.appendChild(style);
}

/** Change le thème : gardé sur le téléphone, puis la page se recharge pour tout redessiner (web). */
export function choisirTheme(t: ChoixTheme) {
  try { globalThis.localStorage?.setItem(CLE_THEME, t); } catch { /* stockage refusé : rien à garder */ }
  if (Platform.OS === "web" && typeof location !== "undefined") location.reload();
}


export const COULEUR_TYPE = {
  "montée": { trait: C.montee, fond: C.monteeClair, texte: C.monteeFonce },
  descente: { trait: C.descente, fond: C.descenteClair, texte: C.descenteFonce },
  plat: { trait: C.plat, fond: C.platClair, texte: C.platFonce },
} as const;

/** Espacements : on n'utilise que ces valeurs, pour un rythme régulier. */
export const ESPACE = { xs: 6, s: 10, m: 16, l: 24, xl: 32 };

/** Ombre très douce des cartes (les cartes n'ont ni bordure ni bande de couleur). */
export const OMBRE = Platform.select({
  web: { boxShadow: "0 1px 2px rgba(20,35,27,0.04), 0 6px 20px rgba(20,35,27,0.06)" } as object,
  default: { shadowColor: "#14231B", shadowOpacity: 0.07, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
});

export const S = StyleSheet.create({
  ecran: { flex: 1, backgroundColor: C.fond },
  contenu: { paddingHorizontal: ESPACE.l, paddingBottom: 40 },
  surtitre: { fontSize: 13, fontWeight: "700", letterSpacing: 1, textTransform: "uppercase", color: C.gris },
  titre: { fontSize: 32, lineHeight: 36, ...SPORT, color: C.encre, marginTop: 4, letterSpacing: 0.1 },
  sousTitre: { fontSize: 16, lineHeight: 23, color: C.gris, marginTop: 8 },
  h2: { fontSize: 20, lineHeight: 26, fontWeight: "800", color: C.encre, letterSpacing: -0.2 },
  carte: { backgroundColor: C.blanc, borderRadius: 22, padding: 20, marginTop: ESPACE.l, ...OMBRE },
  ligne: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: C.blanc, borderRadius: 18,
           paddingVertical: 16, paddingHorizontal: 18, ...OMBRE },
  petit: { fontSize: 14, lineHeight: 20, color: C.gris },
  texte: { fontSize: 16, lineHeight: 24, color: C.encre },
  fort: { fontSize: 17, lineHeight: 23, fontWeight: "700", color: C.encre },
  bouton: { minHeight: 54, borderRadius: 16, backgroundColor: C.encre, alignItems: "center", justifyContent: "center",
            paddingHorizontal: 20 },
  boutonTexte: { color: C.fond, fontSize: 16, fontWeight: "700" },
  boutonClair: { minHeight: 52, borderRadius: 16, backgroundColor: C.sable, alignItems: "center",
                 justifyContent: "center", paddingHorizontal: 20 },
  boutonClairTexte: { color: C.encre, fontSize: 16, fontWeight: "700" },
});

/**
 * Identité de chaque rubrique (retour du 23/11 : « chaque page un truc vraiment spécifique ») :
 * une couleur d'accent, un fond d'en-tête, une phrase et un motif dessiné, repris par les onglets.
 * - Aujourd'hui : l'orange du lever de soleil (la journée qui commence) ;
 * - Explorer : le vert des cartes topographiques (courbes de niveau) ;
 * - Ma course : le bleu du dossard et de la ligne d'arrivée ;
 * - Mon monde : l'or des médailles.
 */
export type Rubrique = "accueil" | "cotes" | "courses" | "monde" | "autre";
export const RUBRIQUES: Record<Rubrique, { accent: string; fond: string; clair: string; phrase: string }> = {
  // mode sombre : accents éclaircis et fonds teintés foncés (contraste ≥ 4,5 avec le texte, voir contraste.test.ts)
  accueil: { accent: C.montee, fond: SOMBRE ? "#2A1E16" : "#FBEBDD", clair: C.monteeClair, phrase: "Ta séance, ta semaine, ta prochaine course" },
  cotes: { accent: SOMBRE ? "#5DB381" : "#2E7A4F", fond: SOMBRE ? "#1A2A20" : "#E4ECDC", clair: SOMBRE ? "#22362A" : "#D6E6CF", phrase: "Côtes, parcours et lieux de séance autour de toi" },
  courses: { accent: SOMBRE ? "#6EA9D8" : "#2F6F9F", fond: SOMBRE ? "#17232D" : "#E2ECF5", clair: C.descenteClair, phrase: "Choisir, préparer et courir ta course" },
  monde: { accent: SOMBRE ? "#D9A345" : "#A8741A", fond: SOMBRE ? "#29231A" : "#F5ECD6", clair: SOMBRE ? "#3A2F1A" : "#F1E0B8", phrase: "Ta progression, ton coureur, tes chronos" },
  autre: { accent: C.encre, fond: C.fond, clair: C.sable, phrase: "" },
};
