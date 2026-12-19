// Panneau qu'on tire vers le haut sur la carte plein écran (le geste des applis de cartes) :
// trois crans, replié (la carte d'abord), moitié (carte et liste), déplié (la liste d'abord).

export type Cran = "replie" | "moitie" | "deplie";
export const CRANS: Cran[] = ["replie", "moitie", "deplie"];

/** Hauteur du panneau replié : poignée et titre des résultats, rien de la liste. */
export const HAUTEUR_REPLIE = 128;

/**
 * Hauteur de chaque cran pour un écran de `hauteur` px dont `haut` px sont pris par la barre posée
 * sur la carte. Déplié : le panneau monte jusque sous la barre. Moitié : la moitié de l'écran, mais
 * toujours entre les deux autres.
 */
export function hauteursCrans(hauteur: number, haut: number): Record<Cran, number> {
  const deplie = Math.max(HAUTEUR_REPLIE + 80, hauteur - haut - 8);
  const moitie = Math.min(deplie - 40, Math.max(HAUTEUR_REPLIE + 40, Math.round(hauteur * 0.5)));
  return { replie: HAUTEUR_REPLIE, moitie, deplie };
}

/**
 * Cran où se pose le panneau quand on le lâche à la hauteur `h` (px) avec la vitesse verticale `vy`
 * (px/ms, positive vers le bas). Un geste vif (plus de 0,5 px/ms) passe au cran suivant dans son sens ;
 * sinon, le cran le plus proche.
 */
export function cranAuLacher(h: number, vy: number, crans: Record<Cran, number>, depart: Cran): Cran {
  const i = CRANS.indexOf(depart);
  if (vy < -0.5) return CRANS[Math.min(CRANS.length - 1, Math.max(i + 1, CRANS.findIndex((c) => crans[c] >= h)))] ?? "deplie";
  if (vy > 0.5) {
    const sous = [...CRANS].reverse().find((c) => crans[c] <= h) ?? "replie";
    return CRANS[Math.min(CRANS.indexOf(sous), Math.max(0, i - 1))];
  }
  return CRANS.reduce((a, c) => (Math.abs(crans[c] - h) < Math.abs(crans[a] - h) ? c : a), depart);
}

/** Toucher la poignée : monter d'un cran, et du haut revenir en bas. */
export const cranSuivant = (c: Cran): Cran => (c === "deplie" ? "replie" : CRANS[CRANS.indexOf(c) + 1]);
