// Copie MapLibre GL (rendu de la carte vectorielle, licence BSD-3) dans public/carte/maplibre/ :
// l'appli web le charge à la demande comme module du navigateur, à côté de son « worker »
// (MapLibre 6 le trouve via import.meta.url, que l'assembleur Metro ne gère pas). Lancé avant
// chaque compilation web (npm run build:web) ; la version suit package.json.
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";

const source = "node_modules/maplibre-gl/dist/";
const cible = "public/carte/maplibre/";
mkdirSync(cible, { recursive: true });
for (const f of ["maplibre-gl.mjs", "maplibre-gl-worker.mjs", "maplibre-gl-shared.mjs", "maplibre-gl.css"]) copyFileSync(source + f, cible + f);
const { version } = JSON.parse(readFileSync("node_modules/maplibre-gl/package.json", "utf8"));
console.log(`MapLibre ${version} copié dans ${cible}`);
