import { test } from "node:test";
import assert from "node:assert/strict";

import { cranAuLacher, cranSuivant, hauteursCrans, HAUTEUR_REPLIE } from "./panneau.ts";

const crans = hauteursCrans(640, 120); // téléphone : 640 px pour Explorer, barre de 120 px

test("crans : replié < moitié < déplié, déplié sous la barre", () => {
  assert.equal(crans.replie, HAUTEUR_REPLIE);
  assert.equal(crans.deplie, 640 - 120 - 8);
  assert.ok(crans.replie < crans.moitie && crans.moitie < crans.deplie);
  const petit = hauteursCrans(300, 120); // très petit écran (paysage) : l'ordre tient
  assert.ok(petit.replie < petit.moitie && petit.moitie < petit.deplie);
});

test("lâcher : cran le plus proche, ou le suivant si le geste est vif", () => {
  assert.equal(cranAuLacher(crans.moitie + 30, 0, crans, "moitie"), "moitie");
  assert.equal(cranAuLacher(crans.deplie - 20, 0.1, crans, "moitie"), "deplie");
  assert.equal(cranAuLacher(crans.replie + 20, -1.2, crans, "replie"), "moitie"); // petit coup vers le haut
  assert.equal(cranAuLacher(crans.moitie + 10, -1.2, crans, "moitie"), "deplie");
  assert.equal(cranAuLacher(crans.deplie - 15, 1.5, crans, "deplie"), "moitie"); // petit coup vers le bas
  assert.equal(cranAuLacher(crans.moitie - 10, 1.5, crans, "moitie"), "replie");
  assert.equal(cranAuLacher(crans.replie, 2, crans, "replie"), "replie");
  assert.equal(cranAuLacher(crans.deplie, -2, crans, "deplie"), "deplie");
});

test("toucher la poignée : replié → moitié → déplié → replié", () => {
  assert.deepEqual([cranSuivant("replie"), cranSuivant("moitie"), cranSuivant("deplie")], ["moitie", "deplie", "replie"]);
});
