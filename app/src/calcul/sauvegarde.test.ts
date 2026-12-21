import assert from "node:assert/strict";
import { test } from "node:test";

import { construireSauvegarde, lireSauvegarde, nomFichierSauvegarde, resumer, texteResume } from "./sauvegarde.ts";

const profil = JSON.stringify({ prenom: "Lucie", activites: [{}, {}, {}], apparence: {}, creeLe: "2026-01-01" });

test("garde les données du coureur et les réglages, pas les copies de données publiques", () => {
  const s = construireSauvegarde([
    ["trailcotes.profil.v1", profil], ["trailcotes.courses.v1", "[{},{}]"], ["trailcotes.checklist.abc", "[\"plan\"]"],
    ["trail-cotes.theme", "sombre"], ["trail-cotes.meteo.48.1_-1.7", "{}"], ["trail-cotes.zones-gardees", "[]"],
    ["autre.appli", "x"], ["trailcotes.plan.v1", null],
  ], new Date("2026-12-21T10:00:00Z"));
  assert.deepEqual(Object.keys(s.donnees).sort(), ["trail-cotes.theme", "trailcotes.checklist.abc", "trailcotes.courses.v1", "trailcotes.profil.v1"]);
  assert.equal(s.date, "2026-12-21T10:00:00.000Z");
});

test("aller-retour : ce qui est sauvegardé se relit à l'identique, avec un résumé", () => {
  const s = construireSauvegarde([["trailcotes.profil.v1", profil], ["trailcotes.courses.v1", "[{},{}]"],
    ["trailcotes.plan.v1", "{\"semaines\":[]}"], ["trailcotes.chiffres.v1", "{\"tests\":[{}],\"sel\":null}"]]);
  const r = lireSauvegarde(JSON.stringify(s));
  assert.ok(r.ok);
  assert.deepEqual(r.sauvegarde.donnees, s.donnees);
  const res = resumer(r.sauvegarde);
  assert.deepEqual({ ...res, date: "" }, { prenom: "Lucie", sorties: 3, courses: 2, plan: true, pesees: 1, lieux: 0, date: "" });
  assert.match(texteResume(res), /^Lucie · 3 sorties · 2 courses · un plan d'entraînement · 1 test de pesée · sauvegardée le /);
});

test("refuse proprement ce qui n'est pas une sauvegarde", () => {
  for (const texte of ["pas du json", "{}", JSON.stringify({ appli: "autre", format: 1, donnees: {} }), "<gpx/>"]) {
    const r = lireSauvegarde(texte);
    assert.equal(r.ok, false);
  }
  const future = lireSauvegarde(JSON.stringify({ appli: "trail-cotes", format: 99, date: "", donnees: { "trailcotes.profil.v1": profil } }));
  assert.ok(!future.ok && /plus récente/.test(future.erreur));
  const vide = lireSauvegarde(JSON.stringify({ appli: "trail-cotes", format: 1, date: "", donnees: { "pirate": "x" } }));
  assert.ok(!vide.ok && /vide/.test(vide.erreur));
  // marque d'ordre d'octets (fichier repassé par un éditeur Windows)
  assert.ok(lireSauvegarde("\uFEFF" + JSON.stringify(construireSauvegarde([["trailcotes.profil.v1", profil]]))).ok);
});

test("nom de fichier daté", () => {
  assert.equal(nomFichierSauvegarde(new Date(2026, 11, 21)), "trail-cotes-sauvegarde-2026-12-21.json");
});

test("le résumé tait ce qui est vide", () => {
  const r = { sorties: 0, courses: 0, plan: true, pesees: 0, lieux: 1, date: "" };
  assert.equal(texteResume(r), "un plan d'entraînement · 1 lieu");
});
