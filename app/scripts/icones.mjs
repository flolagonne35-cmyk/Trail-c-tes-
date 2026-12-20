// Fabrique toutes les icônes de Trail-côtes depuis le dessin unique de src/calcul/marque.ts :
// iOS, Android adaptative (premier plan, fond, monochrome), écran de démarrage, favicon, PWA.
//
//   cd app && node --experimental-strip-types scripts/icones.mjs
//
// Le SVG est rendu par Chromium (Playwright déjà présent pour les audits), puis enregistré en PNG.
// Zones sûres respectées :
// - Android adaptative : symboles dans le cercle central de 66 % (échelle 0,62) ;
// - PWA « maskable » : cercle de 80 % (https://web.dev/articles/maskable-icon) → échelle 0,8 ;
// - iOS : carré plein sans transparence (le système arrondit les coins).

import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { COULEURS_MARQUE, svgMarque } from "../src/calcul/marque.ts";

const { chromium } = createRequire(import.meta.url)("playwright");
const APP = join(dirname(fileURLToPath(import.meta.url)), "..");

const ICONES = [
  ["assets/icon.png", { taille: 1024 }],
  ["assets/android-icon-foreground.png", { taille: 1024, fond: false, k: 0.62 }],
  ["assets/android-icon-monochrome.png", { taille: 1024, fond: false, k: 0.62, mono: true }],
  ["assets/splash-icon.png", { taille: 1024, fond: false, k: 0.9 }],
  ["assets/favicon.png", { taille: 48 }],
  ["public/icone-192.png", { taille: 192 }],
  ["public/icone-512.png", { taille: 512 }],
  ["public/icone-maskable-512.png", { taille: 512, k: 0.8 }],
  ["public/apple-touch-icon.png", { taille: 180 }],
];
const FOND_UNI = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><rect width="1024" height="1024" fill="${COULEURS_MARQUE.fond}"/></svg>`;

const navigateur = await chromium.launch();
const page = await navigateur.newPage({ deviceScaleFactor: 1 });

async function rendre(svg, taille, chemin) {
  await page.setViewportSize({ width: taille, height: taille });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
  await page.locator("svg").screenshot({ path: join(APP, chemin), omitBackground: true });
  console.log("écrit", chemin);
}

for (const [chemin, options] of ICONES) await rendre(svgMarque(options), options.taille, chemin);
await rendre(FOND_UNI, 1024, "assets/android-icon-background.png");
await navigateur.close();
