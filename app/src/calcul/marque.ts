// Identité de Trail-côtes : le dessin du logo, une seule fois, sur une grille de 100 × 100.
//
// Idée : ce que fait l'appli, en un signe. Une montagne dont la montée est tracée avec les
// couleurs de pente de la carte (plat sable → montée douce jaune → raide orange), jusqu'à un
// sommet blanc. Lisible à 16 px (favicon) comme sur un écran d'accueil.
//
// Utilisé par :
// - `src/composants/Marque.tsx` (logo dans l'appli, react-native-svg) ;
// - `scripts/icones.mjs` (icônes iOS, Android adaptative et monochrome, favicon, PWA),
//   via `svgMarque()`. Changer une couleur ou un point ici change tout d'un coup.
//
// Règles d'icône suivies : Android adaptative (zone sûre = cercle de 66 % au centre, premier plan
// 108 dp dont 72 visibles) https://developer.android.com/develop/ui/views/launch/icon_design_adaptive ;
// iOS (carré plein 1024 px, sans transparence, coins arrondis par le système)
// https://developer.apple.com/design/human-interface-guidelines/app-icons

export type Point = [number, number];

/** Couleurs de la marque (les mêmes que la carte et les profils, mode clair). */
export const COULEURS_MARQUE = {
  fond: "#1B2A22", // vert forêt nuit : fond de l'icône
  massif: "#2E4A3B", // la montagne
  plat: "#F1E6CF", // premier tronçon (presque plat)
  douce: "#E8A33A", // montée douce
  raide: "#D9541E", // montée raide (orange Trail-côtes)
  sommet: "#FFFFFF",
} as const;

/** Montagne : silhouette jusqu'aux bords (le masque Android la recadre sans trou). */
export const MASSIF: Point[] = [[0, 78], [18, 73], [38, 66], [55, 49], [65, 25], [80, 42], [100, 54], [100, 100], [0, 100]];

/** La montée, en trois tronçons de plus en plus raides, posée sur l'arête de la montagne. */
export const MONTEE: { de: Point; a: Point; couleur: keyof typeof COULEURS_MARQUE }[] = [
  { de: [19, 73], a: [38, 66], couleur: "plat" },
  { de: [38, 66], a: [55, 49], couleur: "douce" },
  { de: [55, 49], a: [65, 25], couleur: "raide" },
];
export const SOMMET: Point = [65, 25];
export const EPAISSEUR = 8.5;
export const RAYON_SOMMET = 6.5;

/** Mise à l'échelle autour du centre (pour la zone sûre Android : 0,62 ; écran de démarrage : 0,9). */
function echelle([x, y]: Point, k: number): Point {
  return [50 + (x - 50) * k, 50 + (y - 50) * k];
}

const f = (n: number) => Math.round(n * 100) / 100;

/**
 * Le logo en SVG (texte), pour fabriquer les icônes.
 * - `fond` : carré plein (iOS, favicon) ; sinon transparent (premier plan Android, démarrage).
 * - `k` : échelle des symboles (montée et sommet) ; la montagne garde ses bords.
 * - `mono` : version une couleur (icône « thème » d'Android 13+), le blanc seul compte.
 * - `taille` : côté en pixels.
 */
export function svgMarque({ taille = 1024, fond = true, k = 1, mono = false }: {
  taille?: number; fond?: boolean; k?: number; mono?: boolean;
} = {}): string {
  const c = COULEURS_MARQUE;
  // la montagne suit l'échelle verticale des symboles pour que la montée reste posée sur l'arête,
  // mais déborde toujours jusqu'aux bords gauche, droit et bas
  const massif = MASSIF.map((p, i) => {
    const [x, y] = echelle(p, k);
    const bord = i === 0 || p[0] === 0 ? 0 : p[0] === 100 ? 100 : x;
    return [bord, p[1] === 100 ? 100 : y] as Point;
  });
  const parties: string[] = [];
  if (fond) parties.push(`<rect width="100" height="100" fill="${c.fond}"/>`);
  if (!mono) parties.push(`<polygon points="${massif.map(([x, y]) => `${f(x)},${f(y)}`).join(" ")}" fill="${c.massif}"/>`);
  for (const t of MONTEE) {
    const [x1, y1] = echelle(t.de, k), [x2, y2] = echelle(t.a, k);
    parties.push(`<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${mono ? "#FFFFFF" : c[t.couleur]}" ` +
      `stroke-width="${f(EPAISSEUR * k)}" stroke-linecap="round"/>`);
  }
  const [sx, sy] = echelle(SOMMET, k);
  parties.push(`<circle cx="${f(sx)}" cy="${f(sy)}" r="${f(RAYON_SOMMET * k)}" fill="${c.sommet}"` +
    (mono ? "" : ` stroke="${c.raide}" stroke-width="${f(2.2 * k)}"`) + `/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${taille}" height="${taille}" viewBox="0 0 100 100">${parties.join("")}</svg>`;
}

/** Nom affiché : « Trail·côtes », le point médian en orange (il rappelle le sommet du logo). */
export const NOM_MARQUE = { avant: "Trail", point: "·", apres: "côtes" } as const;

/** Police des titres et chiffres : Barlow Condensed ExtraBold (SIL Open Font License 1.1). */
export const POLICE_TITRE = "BarlowCondensed-ExtraBold";
export const POLICE_TITRE_ITALIQUE = "BarlowCondensed-ExtraBoldItalic";
