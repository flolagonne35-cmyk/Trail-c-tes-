// Le logo : un seul dessin pour l'appli et les icônes ; on vérifie qu'il tient dans les zones sûres.
import assert from "node:assert/strict";
import { test } from "node:test";

import { EPAISSEUR, MASSIF, MONTEE, RAYON_SOMMET, SOMMET, svgMarque } from "./marque.ts";

test("la montée est continue, de plus en plus raide, et finit au sommet", () => {
  for (let i = 1; i < MONTEE.length; i++) assert.deepEqual(MONTEE[i].de, MONTEE[i - 1].a);
  const pentes = MONTEE.map((t) => (t.de[1] - t.a[1]) / (t.a[0] - t.de[0]));
  for (let i = 1; i < pentes.length; i++) assert.ok(pentes[i] > pentes[i - 1], `tronçon ${i} pas plus raide`);
  assert.deepEqual(MONTEE[MONTEE.length - 1].a, SOMMET);
  assert.ok(MASSIF.some(([x, y]) => x === SOMMET[0] && y === SOMMET[1]), "le sommet est sur l'arête");
});

test("symboles dans les zones sûres (Android 66 %, PWA maskable 80 %)", () => {
  // tout point de la montée (avec l'épaisseur du trait) doit rester dans le cercle de sécurité
  const dist = ([x, y]: [number, number], k: number) => Math.hypot((x - 50) * k, (y - 50) * k);
  const points = [...MONTEE.flatMap((t) => [t.de, t.a]), SOMMET];
  for (const [k, rayon] of [[0.62, 33], [0.8, 40]] as const) {
    const max = Math.max(...points.map((p) => dist(p, k))) + Math.max(EPAISSEUR / 2, RAYON_SOMMET) * k;
    assert.ok(max <= rayon, `échelle ${k} : ${max.toFixed(1)} > ${rayon}`);
  }
});

test("SVG : fond plein pour iOS, transparent pour Android, une couleur en monochrome", () => {
  assert.match(svgMarque(), /<rect [^>]*fill="#1B2A22"/);
  assert.doesNotMatch(svgMarque({ fond: false }), /<rect/);
  const mono = svgMarque({ fond: false, mono: true, k: 0.62 });
  const couleurs = new Set(mono.match(/#[0-9A-F]{6}/g));
  assert.deepEqual([...couleurs], ["#FFFFFF"]);
  assert.match(svgMarque({ taille: 48 }), /width="48" height="48"/);
});
