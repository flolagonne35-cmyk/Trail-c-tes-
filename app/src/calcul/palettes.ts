// Palettes de l'appli (claire et sombre), sans dépendance : testées hors de l'appli (contraste.test.ts).

// Mode sombre (19/12) : même charte, fond vert-noir. « blanc » est la couleur des cartes et surfaces
// (blanche en clair, vert sombre en sombre) ; « pur » est le blanc des textes posés sur une couleur ;
// « clair » est le texte des bandeaux foncés (« foret », « bandeau »), foncés dans les deux modes.
export const CLAIR = {
  fond: "#F6F4EF",
  encre: "#14231B",
  foret: "#1F3D2E", // fonds sombres (barre latérale, encadrés), foncés dans les deux modes
  bandeau: "#14231B", // grands bandeaux (accueil, prochaine course, bienvenue)
  gris: "#535D57", // lisible aussi sur le Sable (contraste ≥ 4,5)
  sable: "#E2DCCE", // surfaces secondaires (boutons clairs, sélecteurs, puces)
  blanc: "#FFFFFF",
  pur: "#FFFFFF",
  clair: "#F6F4EF",
  aire: "#EAE5DA", // filets et fonds de jauges
  montee: "#D9541E",
  monteeDouce: "#E39A2D",
  monteeFonce: "#8A2F08",
  penteForte: "#8A2F08", // côtes ≥ 10 % sur la carte : la plus marquée des trois
  marqueur: "#14231B", // pastille foncée (départ, 1re côte) : texte blanc dans les deux modes
  monteeClair: "#FBE3D6",
  descente: "#2F6F9F",
  descenteFonce: "#1D4A6E",
  descenteClair: "#DCEAF4",
  plat: "#7A7F78",
  platFonce: "#3F463F",
  platClair: "#E6E6DF",
  carte: "#E3EAD9",
  carteRiviere: "#C9D6BD",
};
// contrastes vérifiés (WCAG AA ≥ 4,5 pour le texte) : encre/fond 15, gris/blanc 6,9, gris/sable 5,0,
// textes foncés sur fonds teintés, blanc sur couleurs ; vérifiés dans les deux modes par src/calcul/contraste.test.ts
export const SOMBRE_P: typeof CLAIR = {
  fond: "#101713",
  encre: "#E8EDE6",
  foret: "#1C3326",
  bandeau: "#1C3326",
  gris: "#A6B0A9",
  sable: "#2B352E",
  blanc: "#19221C",
  pur: "#FFFFFF",
  clair: "#F6F4EF",
  aire: "#252F28",
  montee: "#E8652E",
  monteeDouce: "#E8A33A",
  monteeFonce: "#FFAD85",
  penteForte: "#E5484D", // rouge : reste la plus marquée sur fond sombre
  marqueur: "#1C3326",
  monteeClair: "#3A2419",
  descente: "#5395CB",
  descenteFonce: "#A9CDEB",
  descenteClair: "#1A2C3A",
  plat: "#8E948C",
  platFonce: "#C8CEC5",
  platClair: "#2A2F2A",
  carte: "#1C241F",
  carteRiviere: "#26332B",
};
export const PALETTES = { clair: CLAIR, sombre: SOMBRE_P };
