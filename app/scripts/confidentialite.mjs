// Fabrique la page publique de la politique de confidentialité (public/confidentialite.html, servie à
// l'adresse /confidentialite, celle à donner aux stores) et la copie docs/confidentialite.md, depuis
// la source unique src/calcul/confidentialite.ts (le même texte que l'écran de l'appli).
//
//   cd app && node --experimental-strip-types scripts/confidentialite.mjs

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { enHtml, enMarkdown } from "../src/calcul/confidentialite.ts";
import { svgMarque } from "../src/calcul/marque.ts";

const APP = join(dirname(fileURLToPath(import.meta.url)), "..");
writeFileSync(join(APP, "public/confidentialite.html"), enHtml(svgMarque({ taille: 40 })));
writeFileSync(join(APP, "../docs/confidentialite.md"), enMarkdown());
console.log("écrit public/confidentialite.html et docs/confidentialite.md");
