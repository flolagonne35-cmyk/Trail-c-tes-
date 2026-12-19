// Contrastes du texte, mode clair et mode sombre : WCAG 2.1 (critère 1.4.3), au moins 4,5 pour le
// texte courant et 3 pour les grands textes et les traits (https://www.w3.org/TR/WCAG21/#contrast-minimum).

import { test } from "node:test";
import assert from "node:assert/strict";

import { PALETTES } from "./palettes.ts";

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contraste = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

// [texte, fond, minimum] : les paires réellement utilisées dans l'appli
const PAIRES: [string, string, number][] = [
  ["encre", "fond", 4.5], ["encre", "blanc", 4.5], ["gris", "fond", 4.5], ["gris", "blanc", 4.5], ["gris", "sable", 4.5],
  ["encre", "sable", 4.5], ["fond", "encre", 4.5], // boutons pleins
  ["monteeFonce", "monteeClair", 4.5], ["descenteFonce", "descenteClair", 4.5], ["platFonce", "platClair", 4.5],
  ["clair", "foret", 4.5], ["clair", "bandeau", 4.5], ["pur", "montee", 3], ["pur", "descente", 3], ["pur", "foret", 4.5],
  ["montee", "fond", 3], ["descente", "fond", 3], ["montee", "blanc", 3], ["penteForte", "fond", 3], ["pur", "marqueur", 4.5], // traits et chiffres en couleur
];

for (const [nom, p] of Object.entries(PALETTES)) {
  test(`contrastes du mode ${nom}`, () => {
    for (const [t, f, min] of PAIRES) {
      const c = contraste(p[t as keyof typeof p], p[f as keyof typeof p]);
      assert.ok(c >= min, `${nom} : ${t} sur ${f} = ${c.toFixed(2)} (minimum ${min})`);
    }
  });
}
