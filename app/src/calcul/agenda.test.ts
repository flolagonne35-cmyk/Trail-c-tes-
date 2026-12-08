// Courses à venir : période, type, formats, recherche, rayon et tri.

import { test } from "node:test";
import assert from "node:assert/strict";

import { coursesAVenir, dplusDuFormat, FILTRES_AGENDA, formatQuiCorrespond, formatsDe, formatsLisibles, resumeFormats, type CourseAVenir } from "./agenda.ts";

const c = (id: string, date: string, lat: number, d: number[], type: "trail" | "route" = "trail", nom = `Course ${id}`): CourseAVenir => ({
  id, nom, date, fin: date, lat, lon: -1.68, commune: "Rennes", cp: "35000", distances_km: d, dplus_m: null, type,
  site: "", source: "DATAtourisme", auteur: "", maj: "",
});
const liste = [c("a", "2026-11-08", 48.12, [10, 21.1], "route", "Foulées de Rennes"), c("b", "2026-10-25", 48.30, [14, 32]),
               c("c", "2027-09-01", 48.12, [55]), c("d", "2026-10-01", 48.12, [10]), c("e", "2026-12-06", 47.2, [25])];
const ici = { lat: 48.11, lon: -1.68 };
const auj = new Date("2026-10-21T08:00:00Z");

test("courses à venir : période, rayon, type, formats, texte, tri", () => {
  const ids = (f: object) => coursesAVenir(liste, ici, { ...FILTRES_AGENDA, ...f }, auj).map((x) => x.id);
  assert.deepEqual(ids({}), ["b", "a"]); // d passée, c dans 10 mois, e à 100 km
  assert.deepEqual(ids({ rayonKm: Infinity }), ["b", "a", "e"]);
  assert.deepEqual(ids({ moisMax: 12 }), ["b", "a", "c"]);
  assert.deepEqual(ids({ type: "route" }), ["a"]);
  assert.deepEqual(ids({ kmMin: 30 }), ["b"]);
  assert.deepEqual(ids({ kmMax: 12 }), ["a"]);
  assert.deepEqual(ids({ texte: "foulees" }), ["a"]);
  assert.deepEqual(ids({ tri: "distance" }), ["a", "b"]);
  assert.deepEqual(ids({ tri: "longueur" }), ["b", "a"]);
  assert.equal(formatsLisibles([10, 21.1, 42.2]), "10, 21,1 et 42,2 km");
});

test("régions et départements : code postal, Corse, outre-mer", async () => {
  const { departementDeCp, regionDe, dansRegion } = await import("./regions.ts");
  assert.equal(departementDeCp("35000"), "35");
  assert.equal(departementDeCp("20000"), "2A");
  assert.equal(departementDeCp("20200"), "2B");
  assert.equal(departementDeCp("97400"), "974");
  assert.equal(departementDeCp(""), "");
  assert.equal(regionDe("44"), "PDL");
  assert.equal(dansRegion("BRE"), "en Bretagne");
});

test("courses rangées : dans la ville, autour, ailleurs dans la région ; par département ; par région", async () => {
  const { grouperCourses } = await import("./agenda.ts");
  const { departementDeCp } = await import("./regions.ts");
  const mk = (id: string, lat: number, lon: number, cp: string): CourseAVenir => ({ ...c(id, "2026-11-15", lat, [10]), lon, cp });
  const courses = [mk("rennes", 48.112, -1.68, "35000"), mk("bruz", 48.03, -1.75, "35170"),
                   mk("brest", 48.39, -4.49, "29200"), mk("nantes", 47.22, -1.55, "44000")];
  const depDe = (x: CourseAVenir) => departementDeCp(x.cp);
  const lieu = { position: ici, nom: "Rennes", dep: "35" };
  const f = { ...FILTRES_AGENDA, rayonKm: 30 };
  const g = (z: object) => grouperCourses(courses, z as never, lieu, f, depDe, auj).map((x) => `${x.titre}: ${x.courses.map((y) => y.id).join(",")}`);
  assert.deepEqual(g({ mode: "autour" }), ["À Rennes: rennes", "Autour de Rennes (≤ 30 km): bruz", "Ailleurs en Bretagne: brest"]);
  assert.deepEqual(g({ mode: "departement", code: "35" }), ["Ille-et-Vilaine (35): rennes,bruz", "Ailleurs en Bretagne: brest"]);
  assert.deepEqual(g({ mode: "region", code: "PDL" }), ["Loire-Atlantique (44): nantes"]);
});

test("un mois en un appui : seulement les courses de ce mois, même au-delà de la période", async () => {
  const { prochainsMois } = await import("./agenda.ts");
  const liste = [c("a", "2026-12-06", 48.1, [10]), c("b", "2027-03-14", 48.1, [21]), c("d", "2027-03-28", 48.1, [42])];
  const f = { ...FILTRES_AGENDA, rayonKm: Infinity, moisMax: 1, mois: "2027-03" };
  assert.deepEqual(coursesAVenir(liste, { lat: 48.1, lon: -1.68 }, f, new Date("2026-11-05")).map((x) => x.id), ["b", "d"]);
  const mois = prochainsMois(new Date(2026, 10, 5));
  assert.equal(mois[0].cle, "2026-11");
  assert.equal(mois[13].cle, "2027-12"); // jusqu'à fin 2027
});

test("période d'inscription (base complète DATAtourisme)", async () => {
  const { periodeInscription } = await import("./agenda.ts");
  assert.equal(periodeInscription({ inscription_fin: "2026-01-10" }, "2026-11-24"), "Inscriptions closes (selon l'office de tourisme)");
  assert.equal(periodeInscription({ inscription_debut: "2027-01-05", inscription_fin: "2027-03-10" }, "2026-11-24"),
               "Inscriptions à partir du 5 janvier, jusqu'au 10 mars");
  assert.equal(periodeInscription({ inscription_fin: "2027-03-10" }, "2026-11-24"), "Inscriptions ouvertes jusqu'au 10 mars");
  assert.equal(periodeInscription({}, "2026-11-24"), "");
});

test("distance et D+ sur le même format (retour du 08/12)", () => {
  const base: CourseAVenir = { id: "x", nom: "Luchon Aneto Trail", date: "2027-07-10", fin: "2027-07-10", lat: 42.8, lon: 0.6, commune: "Luchon", cp: "31110",
    distances_km: [10, 21, 85], dplus_m: 5300, type: "trail", site: "", source: "", auteur: "", maj: "" };
  // un seul D+ dans l'annonce : celui du plus long format
  assert.deepEqual(formatsDe(base).map((f) => f.dplus), [null, null, 5300]);
  assert.equal(formatQuiCorrespond(base, { kmMax: 12, dplusMin: 2000 }), null); // le 10 km n'a pas 2 000 m
  assert.equal(formatQuiCorrespond(base, { kmMin: 60, dplusMin: 2000 })?.km, 85);
  assert.equal(formatQuiCorrespond(base, { kmMax: 12 })?.km, 10);
  // D+ par format connu
  const c = { ...base, dplus_formats: [[10, 400], [85, 5300]] as [number, number][] };
  assert.equal(formatQuiCorrespond(c, { kmMax: 12, dplusMax: 500 })?.km, 10);
  assert.equal(formatQuiCorrespond(c, { kmMin: 15, kmMax: 30, dplusMin: 100 }), null); // D+ du 21 km inconnu
  assert.equal(resumeFormats(c), "10, 21 et 85 km · 400 m D+ sur le 10 km, 5 300 m D+ sur le 85 km");
  // préparer le 21 km : D+ estimé au prorata du 85 km, arrondi à 50 m
  assert.deepEqual(dplusDuFormat(c, 21), { dplus: 1300, estime: true });
  assert.deepEqual(dplusDuFormat(c, 10), { dplus: 400, estime: false });
  // route sans D+ annoncé : gardée avec un D+ maximum, écartée avec un minimum
  const route = { ...base, type: "route" as const, distances_km: [10], dplus_m: null };
  assert.ok(formatQuiCorrespond(route, { dplusMax: 200 }));
  assert.equal(formatQuiCorrespond(route, { dplusMin: 100 }), null);
});
