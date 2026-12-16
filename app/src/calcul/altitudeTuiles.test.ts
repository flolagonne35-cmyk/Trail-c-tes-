// Tuiles d'altitude IGN : décodage et interpolation comparés au service d'altitude en ligne, sur les
// vraies tuiles et altitudes de référence de resultats/altitude_ign (scripts/altitude_ign_echantillon.py).

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { inflateSync } from "node:zlib";

import { altitudeDansTuile, altitudesParTuiles, lireBil, tuileAltitude, tuilesAltitudeZone, urlTuileAltitude } from "./altitudeTuiles.ts";

const DOSSIER = new URL("../../../resultats/altitude_ign/", import.meta.url);
type Essai = { lat: number; lon: number; z: number; col: number; ligne: number; fichier: string;
               references: { points: [number, number][]; altitudes: number[] } };
// (les premières versions de la sonde écrivaient NaN, que JSON ne connaît pas)
const rapport = JSON.parse(readFileSync(new URL("rapport.json", DOSSIER), "utf8").replace(/-?\b(NaN|Infinity)\b/g, "null")) as { essais: Essai[] };
// le serveur envoie les tuiles compressées (Content-Encoding: deflate) ; fichier brut ou décompressé
const tuile = (e: Essai) => {
  const brut = readFileSync(join(fileURLToPath(DOSSIER), "data.geopf.fr", e.fichier)) // nom avec « %2F » littéral;
  const b = brut.length === 4 * 256 * 256 ? brut : inflateSync(brut);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};

test("grille WGS84G : même tuile que celle demandée au service réel", () => {
  for (const e of rapport.essais) assert.deepEqual(tuileAltitude(e.lat, e.lon, e.z), { z: e.z, col: e.col, ligne: e.ligne });
  const u = urlTuileAltitude({ z: 12, col: 4057, ligne: 1909 });
  assert.ok(u.includes("TILEMATRIXSET=WGS84G_6_14&TILEMATRIX=12&TILEROW=1909&TILECOL=4057"));
  assert.ok(u.includes("FORMAT=image%2Fx-bil%3Bbits%3D32"));
});

test("zoom 12 : à moins d'un mètre en moyenne du service d'altitude, Bretagne et Alpes", () => {
  for (const e of rapport.essais.filter((x) => x.z === 12)) {
    const v = lireBil(tuile(e));
    assert.ok(v);
    const ecarts = e.references.points.map(([la, lo], i) => Math.abs(altitudeDansTuile(v!, e, la, lo)! - e.references.altitudes[i]));
    const moyen = ecarts.reduce((a, b) => a + b, 0) / ecarts.length;
    assert.ok(moyen < (e.lat < 46.5 ? 1.5 : 0.5), `${e.lat} : écart moyen ${moyen.toFixed(2)} m`);
    assert.ok(Math.max(...ecarts) < 5, `${e.lat} : écart max ${Math.max(...ecarts).toFixed(2)} m`);
  }
});

test("altitudes d'une liste : chaque tuile lue une fois, tuile absente → null", async () => {
  const e = rapport.essais.find((x) => x.z === 12 && x.lat < 46.5)!;
  const lues: string[] = [];
  const lire = async (url: string) => { lues.push(url); return url === urlTuileAltitude(e) ? tuile(e) : null; };
  const pts = e.references.points.slice(0, 5);
  const z = await altitudesParTuiles([...pts.map((p) => p[0]), 48.11], [...pts.map((p) => p[1]), -1.68], lire);
  assert.equal(lues.length, 2);
  z.slice(0, 5).forEach((v, i) => assert.ok(Math.abs(v! - e.references.altitudes[i]) < 5));
  assert.equal(z[5], null);
  assert.equal(lireBil(new ArrayBuffer(137)), null); // réponse d'erreur XML
});

test("sans donnée (−99999, mer) : pixels ignorés, null si tout manque", () => {
  const v = new Float32Array(256 * 256).fill(-99999);
  const t = tuileAltitude(48.1, -1.7, 12);
  assert.equal(altitudeDansTuile(v, t, 48.1, -1.7), null);
  v.fill(42);
  assert.equal(altitudeDansTuile(v, t, 48.1, -1.7), 42);
  assert.ok(tuilesAltitudeZone({ lat: 48.11, lon: -1.68 }, 16000).length < 110);
});
