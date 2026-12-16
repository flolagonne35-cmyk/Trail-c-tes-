import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

import * as THREE from "three";

import { CORPS_DEFAUT, corpsPour, lireCorps, morphoser, poidsCibles } from "./corps.ts";
import { lirePiece, piecesDe, pixelsRGBA, placerPiece, plaquerSousCasquette, rayonHorizontal, trianglesVisibles } from "./pieces.ts";
import { matricesOs, rotationsPose } from "./pose.ts";

const lire = (f: string) => { const b = readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const d = lireCorps(lire("public/avatar/corps.bin"));
const piece = (nom: string) => lirePiece(lire(`public/avatar/pieces/${nom}.bin`));

test("chaque pièce portable existe et se lit", () => {
  const fichiers = new Set(readdirSync("public/avatar/pieces").map((f) => f.replace(/\.bin$/, "")));
  for (const coupe of ["courts", "attaches", "chignon", "carre", "tresse", "longs", "afro"] as const) {
    for (const haut of ["tshirt", "debardeur", "brassiere"] as const) {
      for (const bas of ["short", "cuissard", "collant"] as const) {
        for (const nom of piecesDe({ ...CORPS_DEFAUT, coupe, haut, bas })) assert.ok(fichiers.has(nom), nom);
      }
    }
  }
  assert.ok(!piecesDe({ ...CORPS_DEFAUT, coupe: "rases" }).some((n) => n.startsWith("cheveux")));
  for (const nom of fichiers) {
    const p = piece(nom);
    assert.equal(p.indices.length, p.triangles * 3);
    assert.ok(Math.max(...p.ancres) < d.sommets, nom);
    assert.ok(Math.max(...p.indices) < p.sommets, nom);
    assert.equal(pixelsRGBA(p.texture).length, p.texture.cote ** 2 * 4);
  }
});

test("le vêtement tient sur le corps, suit la morphologie et la pose", () => {
  const t = piece("tshirt");
  const repos = morphoser(d, poidsCibles(corpsPour("homme"), d.nomsCibles));
  const auRepos = placerPiece(d, repos, t, null, new Float32Array(t.sommets * 3));
  // chaque sommet reste près de ses accroches (moins de 1,5 cm : le tissu est posé sur la peau)
  for (let i = 0; i < t.sommets; i++) {
    const a = t.ancres[i * 3];
    const ecart = Math.hypot(auRepos[i * 3] - repos[a * 3], auRepos[i * 3 + 1] - repos[a * 3 + 1], auRepos[i * 3 + 2] - repos[a * 3 + 2]);
    assert.ok(ecart < 1.5, `sommet ${i} : ${ecart.toFixed(2)} dm`);
  }
  // matrices identité : même résultat qu'au repos
  const id = d.os.map(() => new THREE.Matrix4());
  const pose0 = placerPiece(d, repos, t, id, new Float32Array(t.sommets * 3));
  for (let i = 0; i < auRepos.length; i++) assert.ok(Math.abs(pose0[i] - auRepos[i]) < 1e-3);
  // bras le long du corps : les manches descendent, le col ne bouge presque pas
  const m = matricesOs(d, d.pivots, rotationsPose(d, d.pivots, "debout"));
  const pose = placerPiece(d, repos, t, m, new Float32Array(t.sommets * 3));
  let bougeMax = 0;
  for (let i = 0; i < t.sommets; i++) bougeMax = Math.max(bougeMax, Math.abs(pose[i * 3 + 1] - auRepos[i * 3 + 1]));
  assert.ok(bougeMax > 0.3, "les manches suivent les bras");
  // un coureur plus lourd : le t-shirt s'élargit avec lui
  const lourd = morphoser(d, poidsCibles({ ...corpsPour("homme"), poidsKg: 95 }, d.nomsCibles));
  const large = (p: Float32Array) => { let min = Infinity, max = -Infinity; for (let i = 0; i < t.sommets; i++) { min = Math.min(min, p[i * 3 + 2]); max = Math.max(max, p[i * 3 + 2]); } return max - min; };
  assert.ok(large(placerPiece(d, lourd, t, null, new Float32Array(t.sommets * 3))) > large(auRepos) * 1.05);
});

test("la peau sous les vêtements n'est pas dessinée", () => {
  const portes = ["tshirt", "short", "chaussures"].map(piece);
  const visibles = trianglesVisibles(d, portes);
  assert.ok(visibles.length < d.indices.length * 0.8);
  assert.ok(visibles.length > d.indices.length * 0.3);
  assert.equal(trianglesVisibles(d, []).length, d.indices.length);
  // le cuissard (collant coupé au genou) laisse les mollets visibles
  assert.ok(piece("cuissard").caches.length < piece("collant").caches.length);
});

test("casquette : les cheveux du dessus passent sous la calotte, ceux qui pendent restent", () => {
  const repos = morphoser(d, poidsCibles(corpsPour("femme"), d.nomsCibles));
  for (const nom of ["cheveux-courts", "cheveux-longs", "cheveux-attaches", "cheveux-afro"]) {
    const p = piece(nom);
    const pos = placerPiece(d, repos, p, null, new Float32Array(p.sommets * 3));
    let yMax = -Infinity, yMin = Infinity, x = 0, z = 0;
    for (let i = 0; i < pos.length; i += 3) { yMax = Math.max(yMax, pos[i + 1]); yMin = Math.min(yMin, pos[i + 1]); x += pos[i]; z += pos[i + 2]; }
    const h = yMax - yMin, n = pos.length / 3;
    const k = { cx: x / n, cy: yMax - 0.6 * h, cz: z / n, rayon: 0.4 * h, elargi: 1, yBord: yMax - 0.4 * h };
    const corr = plaquerSousCasquette(pos, k);
    const apres = placerPiece(d, repos, p, null, new Float32Array(p.sommets * 3), corr);
    let bouges = 0, pendants = 0;
    for (let i = 0; i < apres.length; i += 3) {
      const dedans = Math.hypot(apres[i] - k.cx, apres[i + 1] - k.cy, apres[i + 2] - k.cz) <= k.rayon * 0.951;
      if (pos[i + 1] > k.yBord) assert.ok(dedans, `${nom} : un cheveu traverse la calotte`);
      else { pendants++; assert.equal(corr[i] + corr[i + 1] + corr[i + 2], 0, `${nom} : une mèche sous le bord a bougé`); }
      if (corr[i] || corr[i + 1] || corr[i + 2]) bouges++;
    }
    assert.ok(bouges > 0, `${nom} : rien de plaqué`);
    if (nom !== "cheveux-courts") assert.ok(pendants > 0.2 * n, `${nom} : plus rien ne pend sous le bord`);
  }
  assert.equal(rayonHorizontal(new Float32Array([1, 0, 0, 0, 0, 2, 0, 5, 9]), 0, 0, -1, 1), 2);
});
