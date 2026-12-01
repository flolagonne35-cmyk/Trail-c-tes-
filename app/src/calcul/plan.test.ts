import { test } from "node:test";
import assert from "node:assert/strict";

import { genererPlan, kmEffort, lireFormat, semainesJusqua, volumePointe, type Questionnaire } from "./plan.ts";

const AUJ = new Date(2026, 9, 20); // mardi 20 octobre 2026
const q: Questionnaire = { niveau: "intermediaire", seances: 4, volume_km: 30, plus_longue_km: 15, objectif: "finir" };
const templiers = { nom: "Trail test", distance_km: 80, dplus_m: 3500, date: "2027-02-14" };

test("format écrit et durée jusqu'à la course", () => {
  assert.deepEqual(lireFormat("trail 30 km 1500 m"), { distance_km: 30, dplus_m: 1500 });
  assert.deepEqual(lireFormat("80 km 3500 D+"), { distance_km: 80, dplus_m: 3500 });
  assert.deepEqual(lireFormat("semi 21,1 km"), { distance_km: 21.1, dplus_m: 0 });
  assert.equal(lireFormat("une belle course"), null);
  assert.equal(semainesJusqua("2026-10-25", AUJ), 2); // course dans 5 jours : 2 semaines au minimum
  assert.equal(semainesJusqua("2027-10-17", AUJ), 24); // course dans un an : plan de 24 semaines
  assert.equal(semainesJusqua("2027-01-17", AUJ), 13);
  assert.equal(semainesJusqua(undefined, AUJ), 12);
});

test("plan : phases dans l'ordre, progression ≤ 10 %, semaine allégée, affûtage de 40 à 60 %", () => {
  const plan = genererPlan(templiers, q, 6, AUJ);
  assert.equal(plan.length, semainesJusqua(templiers.date, AUJ));
  assert.equal(plan[0].debut, "2026-10-19"); // lundi de la semaine en cours
  const ordre = plan.map((s) => s.phase).filter((p, i, a) => a[i - 1] !== p);
  assert.deepEqual(ordre, ["Base", "Spécifique", "Affûtage", "Course"]);
  const construction = plan.filter((s) => s.phase === "Base" || s.phase === "Spécifique");
  for (let i = 1; i < construction.length; i++) {
    const a = construction[i - 1], b = construction[i];
    if (!a.allegee && !b.allegee) assert.ok(b.km_effort <= Math.ceil(a.km_effort * 1.1) + 1, `${a.km_effort} → ${b.km_effort}`);
  }
  assert.ok(construction.some((s) => s.allegee));
  const pointe = Math.max(...construction.map((s) => s.km_effort));
  assert.ok(pointe <= volumePointe(templiers, q));
  const affutage = plan.filter((s) => s.phase === "Affûtage");
  assert.equal(affutage.length, 3); // 115 km-effort : ultra, 3 semaines
  for (const s of affutage) assert.ok(s.km_effort <= pointe * 0.71 && s.km_effort >= pointe * 0.44, String(s.km_effort));
  // spécificité : la part de D+ augmente de la base au spécifique
  const part = (s: (typeof plan)[0]) => s.dplus_m / 100 / s.km_effort;
  assert.ok(part(plan.find((s) => s.phase === "Spécifique")!) > part(plan[0]));
  // séances : autant que demandé, une sortie longue, des côtes et des descentes pour un trail montagneux
  for (const s of construction) assert.equal(s.seances.length, 4);
  const types = new Set(plan.flatMap((s) => s.seances.map((x) => x.type)));
  for (const t of ["longue", "cotes", "descentes", "footing", "course"]) assert.ok(types.has(t as never), t);
  assert.equal(plan[plan.length - 1].seances.at(-1)!.type, "course");
});

test("plan : un débutant sur 10 km plat n'a ni côtes longues ni plus d'une séance dure", () => {
  const plan = genererPlan({ nom: "10 km", distance_km: 10, dplus_m: 30 }, { ...q, niveau: "debutant", seances: 3, volume_km: 12 }, 6.5, AUJ);
  for (const s of plan.filter((x) => x.phase !== "Course")) {
    assert.ok(s.seances.filter((x) => ["cotes", "seuil", "vma", "descentes"].includes(x.type)).length <= 1);
    assert.ok(!s.seances.some((x) => x.type === "descentes"));
  }
  assert.equal(plan.filter((s) => s.phase === "Affûtage").length, 1);
  assert.equal(kmEffort(10, 30), 10.3);
});

test("catalogue : recherche sans accents, par nom ou par lieu", async () => {
  const { chercherCourses } = await import("./catalogue.ts");
  assert.equal(chercherCourses("templiers")[0].nom, "Grand Trail des Templiers");
  assert.equal(chercherCourses("saintelyon")[0].nom, "SaintéLyon");
  assert.ok(chercherCourses("chamonix").length >= 4);
  assert.deepEqual(chercherCourses("marathon rennes").map((c) => c.nom), ["Marathon Vert de Rennes"]);
  assert.deepEqual(chercherCourses("x"), []);
});

test("plan : course lointaine → le plan commence 24 semaines avant ; course proche → pas de construction", () => {
  const loin = genererPlan({ ...templiers, date: "2027-10-17" }, q, 6, AUJ);
  assert.equal(loin.length, 24);
  assert.equal(loin.at(-1)!.debut, "2027-10-11"); // semaine de la course
  assert.equal(loin[0].debut, "2027-05-03");
  const proche = genererPlan({ ...templiers, date: "2026-11-01" }, q, 6, AUJ);
  assert.deepEqual(proche.map((s) => s.phase), ["Affûtage", "Course"]); // dans 12 jours : rien à construire
});

test("VDOT de Daniels : 20 min au 5 km ≈ 49,8 ; seuil ≈ 4:16 /km", async () => {
  const { vdot, allures, allureTexte, meilleurVdot } = await import("./plan.ts");
  assert.ok(Math.abs(vdot(5, 20) - 49.8) < 0.3);
  assert.ok(Math.abs(vdot(42.195, 180) - 53.5) < 0.5); // marathon en 3 h
  const a = allures(vdot(5, 20));
  assert.equal(allureTexte(a.seuil), "4:16");
  assert.ok(a.facile[0] < a.facile[1] && a.vma < a.seuil && a.seuil < a.marathon);
  // le meilleur record l'emporte
  assert.ok(Math.abs(meilleurVdot({ "5": 20, "42": 240 })! - vdot(5, 20)) < 1e-9);
  assert.equal(meilleurVdot(undefined), null);
});

test("jours choisis : sortie longue le dimanche, séances dures espacées, séance du jour par jour", async () => {
  const { genererPlan } = await import("./plan.ts");
  const { seanceDuJour } = await import("./jour.ts");
  const q = { niveau: "intermediaire" as const, seances: 4, volume_km: 35, plus_longue_km: 15, objectif: "finir" as const,
              jours: [1, 3, 5, 6], jourLongue: 6, records: { "10": 45 } };
  const plan = genererPlan({ nom: "Trail", distance_km: 30, dplus_m: 1200, date: "2027-04-18" }, q, 6, new Date(2026, 10, 5));
  const s = plan.find((x) => x.phase === "Spécifique")!;
  assert.equal(s.seances.find((x) => x.type === "longue")!.jour, 6);
  assert.ok(s.seances.every((x) => [1, 3, 5, 6].includes(x.jour!)));
  // allures personnelles dans le footing
  assert.match(s.seances.find((x) => x.type === "footing")!.detail, /\/km/);
  // jours cochés : mardi, jeudi, samedi, dimanche. Le dimanche : la sortie longue ; le mercredi : repos
  const lundi = new Date(`${s.debut}T12:00:00`);
  const dimanche = new Date(lundi); dimanche.setDate(lundi.getDate() + 6);
  const mercredi = new Date(lundi); mercredi.setDate(lundi.getDate() + 2);
  const r = seanceDuJour(plan, 0, "Trail", "2027-04-18", dimanche);
  assert.equal(r.cas === "seance" && r.seance.type, "longue");
  assert.equal(seanceDuJour(plan, 0, "Trail", "2027-04-18", mercredi).cas, "repos");
});

test("après une blessure, le volume monte plus doucement", async () => {
  const { genererPlan } = await import("./plan.ts");
  const base = { niveau: "intermediaire" as const, seances: 4, volume_km: 30, plus_longue_km: 12, objectif: "finir" as const };
  const c = { nom: "Semi", distance_km: 21, dplus_m: 0, date: "2027-03-28" };
  const sain = genererPlan(c, base, 6, new Date(2026, 10, 5));
  const blesse = genererPlan(c, { ...base, blessure: true }, 6, new Date(2026, 10, 5));
  assert.ok(blesse[0].km_effort < sain[0].km_effort);
});

test("sortie longue : part de ma plus longue sortie récente et monte de 10 % par semaine au plus", async () => {
  const { genererPlan, faisabilite } = await import("./plan.ts");
  const base = { niveau: "intermediaire" as const, seances: 4, volume_km: 60, plus_longue_km: 10, objectif: "finir" as const };
  const course = { nom: "Trail 50", distance_km: 50, dplus_m: 2500, date: "2027-05-30" };
  const plan = genererPlan(course, base, 6, new Date(2026, 10, 16));
  const longues = plan.filter((s) => s.phase === "Base" || s.phase === "Spécifique")
    .map((s) => ({ m: s.seances.find((x) => x.type === "longue")!.minutes, allegee: s.allegee }));
  // 10 km à 6 min/km = 60 min : la première sortie longue ne dépasse pas 60 × 1,1 (arrondi à 5 min)
  assert.ok(longues[0].m <= 70, `première sortie longue ${longues[0].m} min`);
  let max = longues[0].m;
  for (const l of longues.slice(1)) {
    assert.ok(l.m <= Math.ceil(max * 1.1 / 5) * 5 + 5, `${max} → ${l.m}`);
    max = Math.max(max, l.m);
  }
  assert.ok(max >= 180, `la sortie longue finit par monter (${max} min)`);
  assert.equal(faisabilite(course, base, plan, 6), null);
  assert.match(plan[0].complement, /Renforcement 2 × 20 min/);
  // même course dans 5 semaines : préparation trop courte, on le dit
  const court = genererPlan({ ...course, date: "2026-12-20" }, base, 6, new Date(2026, 10, 16));
  assert.match(faisabilite({ ...course, date: "2026-12-20" }, base, court, 6)!, /Préparation courte/);
});

test("une séance clé manquée se rattrape un jour libre, pas un footing", async () => {
  const { seanceDuJour } = await import("./jour.ts");
  const semaine = { n: 1, debut: "2026-11-16", phase: "Base" as const, km_effort: 30, km: 28, dplus_m: 200, allegee: false, complement: "",
                    seances: [{ type: "cotes" as const, titre: "Côtes", detail: "", minutes: 60, jour: 1 },
                              { type: "footing" as const, titre: "Footing", detail: "", minutes: 40, jour: 3 },
                              { type: "longue" as const, titre: "Longue", detail: "", minutes: 90, jour: 6 }] };
  const mercredi = new Date(2026, 10, 18, 9);
  const r = seanceDuJour([semaine], 0, "Trail", "2027-04-18", mercredi);
  assert.equal(r.cas, "rattrapage");
  assert.equal(r.cas === "rattrapage" && r.seance.titre, "Côtes");
  // déjà faite : simple repos
  assert.equal(seanceDuJour([semaine], 1, "Trail", "2027-04-18", mercredi).cas, "repos");
  // samedi, veille de la sortie longue : on ne rattrape pas
  assert.equal(seanceDuJour([semaine], 0, "Trail", "2027-04-18", new Date(2026, 10, 21, 9)).cas, "repos");
});

test("durée choisie, semaine la plus chargée juste avant l'affûtage, conseils de volume (retour du 01/12)", async () => {
  const { genererPlan, dureeConseillee, conseilVolume } = await import("./plan.ts");
  const AUJ2 = new Date(2026, 11, 1);
  const utmb = { nom: "UTMB", distance_km: 171, dplus_m: 10000, date: "2027-08-27" };
  const base = { niveau: "intermediaire" as const, seances: 5, volume_km: 60, plus_longue_km: 30, objectif: "finir" as const };
  // plan de 16 semaines choisi : il commence 16 semaines avant la course
  const p16 = genererPlan(utmb, { ...base, duree_semaines: 16 }, 6, AUJ2);
  assert.equal(p16.length, 16);
  assert.equal(p16.at(-1)!.phase, "Course");
  // la pointe est la dernière semaine avant l'affûtage, et elle dépasse nettement le début du plan
  const avant = p16.filter((s) => s.phase === "Base" || s.phase === "Spécifique");
  const sommet = p16.find((s) => s.pointe)!;
  assert.equal(sommet, avant.at(-1));
  assert.ok(sommet.km_effort > avant[0].km_effort * 1.25, `${avant[0].km_effort} → ${sommet.km_effort}`);
  // pas de longue suite de semaines identiques au plafond
  const pleines = avant.filter((s) => !s.allegee).map((s) => s.km_effort);
  assert.ok(new Set(pleines).size >= pleines.length - 2, pleines.join(" "));
  // ultra : 2e sortie longue la veille de la sortie longue en phase spécifique
  const specifique = genererPlan(utmb, { ...base, duree_semaines: 16, jours: [1, 2, 3, 5, 6], jourLongue: 6 }, 6, AUJ2)
    .find((s) => s.phase === "Spécifique" && !s.allegee)!;
  assert.equal(specifique.seances.find((x) => x.enchainement)?.jour, 5);
  // durée demandée plus longue que le temps restant : on fait ce qui reste
  assert.equal(genererPlan({ ...utmb, date: "2027-02-28" }, { ...base, duree_semaines: 24 }, 6, AUJ2).length, 13);
  // durées conseillées : courte pour un 10 km, longue pour un ultra, plus longue pour un débutant peu entraîné
  assert.equal(dureeConseillee({ nom: "10", distance_km: 10, dplus_m: 0 }, { ...base, volume_km: 30 }).semaines, 8);
  assert.equal(dureeConseillee(utmb, base).semaines, 24);
  const debutant = dureeConseillee({ nom: "Marathon", distance_km: 42.2, dplus_m: 0 }, { ...base, niveau: "debutant", volume_km: 15 });
  assert.ok(debutant.semaines >= 20 && debutant.raisons.length >= 2, JSON.stringify(debutant));
  // « je veux faire 100 km par semaine » : trop vite depuis 30 km en 10 semaines, cohérent depuis 60 km en 24
  assert.equal(conseilVolume(utmb, { ...base, volume_km: 30, duree_semaines: 10, volume_vise_km: 100 }, AUJ2).avis, "trop_vite");
  assert.equal(conseilVolume(utmb, { ...base, volume_vise_km: 100 }, AUJ2).avis, "coherent");
  assert.equal(conseilVolume({ nom: "10", distance_km: 10, dplus_m: 0 }, { ...base, volume_vise_km: 100 }, AUJ2).avis, "trop_haut");
  assert.match(conseilVolume(utmb, base, AUJ2).texte, /semaine de pointe autour de \d+ km/);
});
