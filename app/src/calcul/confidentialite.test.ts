// La politique dit vrai : elle cite chaque service que l'appli contacte, et la page publique est à jour.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { enHtml, enMarkdown, POLITIQUE } from "./confidentialite.ts";
import { svgMarque } from "./marque.ts";

const texte = JSON.stringify(POLITIQUE);

test("chaque destinataire réel des envois est nommé", () => {
  for (const service of ["IGN", "Open-Meteo", "Cloudflare", "Workers AI"]) assert.ok(texte.includes(service), service);
  // la fréquence cardiaque (donnée de santé) n'est jamais envoyée, et c'est écrit
  assert.match(texte, /fréquence cardiaque[^"]*jamais envoyée|jamais envoyée[^"]*fréquence cardiaque/);
});

test("la page publique et la copie docs sont générées depuis la source (scripts/confidentialite.mjs)", () => {
  const ici = new URL(".", import.meta.url);
  assert.equal(readFileSync(new URL("../../public/confidentialite.html", ici), "utf8"), enHtml(svgMarque({ taille: 40 })),
    "relancer : node --experimental-strip-types scripts/confidentialite.mjs");
  assert.equal(readFileSync(new URL("../../../docs/confidentialite.md", ici), "utf8"), enMarkdown());
});
