// Liste des fichiers gardés hors connexion : mêmes règles que les chargements en ligne.

import { test } from "node:test";
import assert from "node:assert/strict";

import { ressourcesStyle, tailleLisible, urlsZone } from "./horsLigne.ts";

const centre = { lat: 48.11, lon: -1.68 };
const idxCotes = { departements: {
  "35": { emprise: [47.6, -2.3, 48.7, -1.0], nombre: 10, fichiers: ["cotes_35.json", "cotes_35_2.json"] },
  "06": { emprise: [43.5, 6.6, 44.4, 7.7], nombre: 10, fichiers: ["cotes_06.json"] },
} };
const idxReseau = { blocs: [{ f: "reseau_35_1_2.json", e: [48.0, -1.8, 48.1, -1.6], n: 9 },
                            { f: "reseau_06_9_9.json", e: [43.6, 7.0, 43.7, 7.2], n: 9 }] };

test("zone gardée : côtes, réseau, points d'eau et carte autour du départ, sans doublon", () => {
  const u = urlsZone(centre, idxCotes, idxReseau);
  assert.ok(u.includes("/cotes/index.json") && u.includes("/cotes/cotes_35_2.json") && !u.includes("/cotes/cotes_06.json"));
  assert.ok(u.includes("/reseau/reseau_35_1_2.json") && !u.includes("/reseau/reseau_06_9_9.json"));
  assert.ok(u.includes("/eau/eau_48_-2.json"));
  const tuiles = u.filter((x) => x.includes("data.geopf.fr"));
  assert.ok(tuiles.length > 500 && tuiles.length < 1200 && tuiles.some((x) => x.includes("TILEMATRIX=16&")));
  assert.equal(u.length, new Set(u).size);
  // altitudes : toute la zone des boucles (rayon 16 km), zoom 12 (≈ 4,9 × 3,3 km par tuile)
  const alti = u.filter((x) => x.includes("ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES"));
  assert.ok(alti.length >= 60 && alti.length <= 110, String(alti.length));
  assert.ok(alti.every((x) => x.includes("TILEMATRIX=12&")));
  assert.deepEqual(urlsZone(centre, null, null).filter((x) => x.startsWith("/cotes") || x.startsWith("/reseau")), []);
});

test("carte vectorielle gardée : tuiles .pbf, style, pictogrammes, polices", () => {
  const style = {
    sprite: "https://data.geopf.fr/annexes/s/PlanIgn", glyphs: "https://data.geopf.fr/annexes/fonts/{fontstack}/{range}.pbf",
    layers: [{ layout: { "text-font": ["Source Sans Pro Regular"] } }, { layout: {} },
             { layout: { "text-font": ["step", ["zoom"], ["literal", ["Source Sans Pro Bold"]], 12, ["literal", ["Source Sans Pro Regular"]]] } }],
  };
  const r = ressourcesStyle(style, "/carte/style.json", ["/carte/maplibre/maplibre-gl.mjs"]);
  assert.ok(r.includes("https://data.geopf.fr/annexes/s/PlanIgn@2x.png") && r.includes("/carte/style.json"));
  assert.ok(r.includes("https://data.geopf.fr/annexes/fonts/Source%20Sans%20Pro%20Bold/256-511.pbf"));
  assert.equal(r.filter((u) => u.includes("/fonts/")).length, 4);
  const u = urlsZone(centre, null, null, { ressources: r });
  const tuiles = u.filter((x) => x.endsWith(".pbf") && x.includes("/tms/"));
  assert.ok(tuiles.length > 400 && tuiles.length < 1200 && tuiles.some((x) => x.includes("/PLAN.IGN/16/")));
  assert.ok(!u.some((x) => x.includes("wmts") && !x.includes("ELEVATION")) && u.includes("/carte/maplibre/maplibre-gl.mjs"));
});

test("tailles lisibles", () => {
  assert.equal(tailleLisible(48_200_000), "48 Mo");
  assert.equal(tailleLisible(850_000), "850 ko");
});
