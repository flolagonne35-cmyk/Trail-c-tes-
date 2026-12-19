// Séances dures variées : une forme différente chaque semaine, lisible par l'écran Séance, adaptée à la course.

import { test } from "node:test";
import assert from "node:assert/strict";

import { genererPlan, type Questionnaire } from "./plan.ts";
import { lireSeance } from "./seances.ts";
import { finAllureMarathon, profilCourse, seancesDures, type Profil } from "./seancesVariees.ts";

const AUJ = new Date("2026-01-05T08:00:00");
const q: Questionnaire = { niveau: "confirme", seances: 5, volume_km: 45, plus_longue_km: 22, objectif: "performance" };

test("profil de course : route courte, marathon, trail roulant, trail de montagne", () => {
  assert.equal(profilCourse(10, 40), "route_courte");
  assert.equal(profilCourse(42.195, 80), "marathon");
  assert.equal(profilCourse(30, 600), "trail_roulant");
  assert.equal(profilCourse(78, 3500), "trail_montagne");
});

test("quatre semaines de suite : quatre formes différentes, et les côtes restent lisibles par l'écran Séance", () => {
  for (const p of ["route_courte", "marathon", "trail_roulant", "trail_montagne"] as Profil[]) {
    for (const phase of ["Base", "Spécifique"] as const) {
      const titres = [0, 1, 2, 3].map((s) => seancesDures(p, phase, s).map((x) => x.titre).join(" + "));
      assert.equal(new Set(titres).size, 4, `${p} ${phase} : ${titres.join(" | ")}`);
      for (let s = 0; s < 4; s++) {
        for (const x of seancesDures(p, phase, s)) {
          if (x.type === "cotes" || x.type === "descentes") assert.ok(x.seance && lireSeance(x.seance), `${x.titre} : « ${x.seance} » illisible`);
          assert.ok(x.minutes >= 45 && x.minutes <= 90 && x.detail.length > 20);
        }
      }
    }
  }
  // copies : modifier une séance n'abîme pas la bibliothèque
  const a = seancesDures("marathon", "Base", 0)[0]; a.detail += " modifié";
  assert.ok(!seancesDures("marathon", "Base", 0)[0].detail.endsWith("modifié"));
});

test("plan marathon : séances variées, allure marathon, fin de sortie longue à allure marathon", () => {
  const plan = genererPlan({ nom: "Marathon de Rennes", distance_km: 42.195, dplus_m: 60, date: "2026-04-26" },
                           { ...q, records: { "21": 90 } }, 5.2, AUJ);
  const specifique = plan.filter((s) => s.phase === "Spécifique");
  const dures = specifique.flatMap((s) => s.seances.filter((x) => x.type === "seuil" || x.type === "vma").map((x) => x.titre));
  assert.ok(new Set(dures).size >= 4, dures.join(", "));
  assert.ok(specifique.some((s) => s.seances.some((x) => /allure marathon ≈ \d:\d\d \/km/.test(x.detail))));
  assert.ok(specifique.some((s) => s.seances.some((x) => x.type === "longue" && /derniers km à allure marathon/.test(x.detail))));
  assert.ok(!plan.filter((s) => s.phase !== "Spécifique").some((s) => s.seances.some((x) => /derniers km à allure marathon/.test(x.detail))));
});

test("plan trail de montagne : côtes et descentes de formes variées", () => {
  const plan = genererPlan({ nom: "Ultra", distance_km: 80, dplus_m: 4000, date: "2026-06-20" }, q, 6, AUJ);
  const cotes = new Set(plan.flatMap((s) => s.seances.filter((x) => x.type === "cotes" || x.type === "descentes").map((x) => x.titre)));
  assert.ok(cotes.size >= 5, [...cotes].join(", "));
});

test("bloc à allure marathon : grandit au fil du plan, jamais plus du tiers de la sortie", () => {
  assert.equal(finAllureMarathon(24, 0), "dont les 4 derniers km à allure marathon");
  assert.equal(finAllureMarathon(36, 1), "dont les 12 derniers km à allure marathon");
  assert.equal(finAllureMarathon(18, 1), "dont les 6 derniers km à allure marathon");
  assert.equal(finAllureMarathon(6, 1), null);
});
