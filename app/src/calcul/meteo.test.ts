import assert from "node:assert/strict";
import test from "node:test";

import { ciel, conseils, heuresEntre, inconfort, lireOpenMeteo, meilleurCreneau, resume, temperatureMoyenne, urlOpenMeteo, type HeureMeteo } from "./meteo.ts";

// réponse Open-Meteo réduite (timeformat=unixtime), 16/12/2026 à partir de 6 h UTC
const T0 = Date.UTC(2026, 11, 16, 6) / 1000;
const brut = {
  utc_offset_seconds: 3600,
  hourly: {
    time: Array.from({ length: 12 }, (_, i) => T0 + i * 3600),
    temperature_2m: [2, 3, 5, 7, 9, 10, 11, 11, 10, 8, 6, null],
    apparent_temperature: [-1, 0, 3, 5, 8, 9, 10, 10, 8, 6, 3, 2],
    relative_humidity_2m: [90, 88, 80, 75, 70, 68, 66, 66, 70, 75, 80, 85],
    precipitation_probability: [80, 70, 40, 10, 5, 5, 5, 5, 20, 60, 90, 90],
    precipitation: [1.2, 0.8, 0.2, 0, 0, 0, 0, 0, 0, 0.5, 3, 3],
    weather_code: [61, 61, 51, 2, 1, 1, 0, 0, 2, 80, 95, 95],
    wind_speed_10m: [20, 18, 15, 12, 10, 10, 9, 9, 12, 25, 35, 35],
    wind_gusts_10m: [40, 35, 30, 25, 20, 20, 18, 18, 25, 50, 70, 70],
    uv_index: [0, 0, 0.5, 1, 1.5, 1.5, 1, 0.5, 0, 0, 0, 0],
  },
};

test("lecture Open-Meteo : heures en ms, heure incomplète écartée", () => {
  const h = lireOpenMeteo(brut);
  assert.equal(h.length, 11);
  assert.equal(h[0].t, T0 * 1000);
  assert.deepEqual([h[0].temp, h[0].ressenti, h[0].probaPluie, h[0].code], [2, -1, 80, 61]);
  assert.deepEqual(lireOpenMeteo({}), []);
  assert.deepEqual(lireOpenMeteo(null), []);
});

test("adresse : variables, temps universel, jours bornés, altitude du sommet", () => {
  const u = new URL(urlOpenMeteo(48.11134, -1.68, 30, 1234.6));
  assert.equal(u.hostname, "api.open-meteo.com");
  assert.equal(u.searchParams.get("latitude"), "48.111");
  assert.equal(u.searchParams.get("forecast_days"), "16");
  assert.equal(u.searchParams.get("timeformat"), "unixtime");
  assert.equal(u.searchParams.get("elevation"), "1235");
  assert.match(u.searchParams.get("hourly")!, /apparent_temperature/);
  assert.equal(new URL(urlOpenMeteo(48, -1)).searchParams.get("elevation"), null);
});

test("meilleur créneau : sec, doux, de jour ; pas l'orage du soir", () => {
  const h = lireOpenMeteo(brut);
  const c = meilleurCreneau(h, T0 * 1000, (T0 + 12 * 3600) * 1000, 1)!;
  const heure = new Date(c.debut).getUTCHours();
  assert.ok(heure >= 9 && heure <= 13, `créneau à ${heure} h UTC`);
  // de jour seulement : lever 8 h, coucher 16 h UTC
  const jour = { lever: Date.UTC(2026, 11, 16, 8), coucher: Date.UTC(2026, 11, 16, 16) };
  const c2 = meilleurCreneau(h, T0 * 1000, (T0 + 12 * 3600) * 1000, 2, jour)!;
  assert.ok(c2.debut >= jour.lever && c2.debut + 2 * 3600000 <= jour.coucher);
  assert.equal(c2.heures.length, 2);
  // plus rien après le coucher : aucun créneau
  assert.equal(meilleurCreneau(h, Date.UTC(2026, 11, 16, 17), Date.UTC(2026, 11, 16, 23), 1, jour), null);
});

test("conseils : orage, rafales, pluie, froid ; inconfort qui monte avec l'orage et la chaleur", () => {
  const h = lireOpenMeteo(brut);
  const soir = conseils(h.slice(9));
  assert.ok(soir.some((c) => c.niveau === "danger" && /Orage/.test(c.texte)));
  assert.ok(soir.some((c) => /Rafales jusqu'à 70 km\/h/.test(c.texte)));
  assert.ok(soir.some((c) => /Pluie/.test(c.texte)));
  assert.ok(conseils(h.slice(0, 2)).some((c) => /Froid \(-1 °C/.test(c.texte)));
  assert.deepEqual(conseils(h.slice(4, 7)).filter((c) => c.niveau !== "info"), []);
  const base: HeureMeteo = { t: 0, temp: 9, ressenti: 9, humidite: 70, probaPluie: 0, pluie: 0, code: 0, vent: 5, rafales: 10, uv: 1 };
  assert.equal(inconfort(base), 0);
  assert.ok(inconfort({ ...base, ressenti: 30 }) > inconfort({ ...base, ressenti: 20 }));
  assert.ok(inconfort({ ...base, code: 95 }) >= 30);
  const chaud = conseils([{ ...base, ressenti: 27, uv: 7 }]);
  assert.ok(chaud.some((c) => /0,4 à 0,8 L\/h/.test(c.texte)));
  assert.ok(chaud.some((c) => /UV élevés/.test(c.texte)));
});

test("résumé, heures d'une sortie et température moyenne", () => {
  const h = lireOpenMeteo(brut);
  const sortie = heuresEntre(h, (T0 + 4.5 * 3600) * 1000, 1.5);
  assert.equal(sortie.length, 2);
  assert.equal(resume(sortie), "9 à 10 °C, sec, vent 10 km/h");
  assert.match(resume(h.slice(9)), /orage/);
  assert.equal(temperatureMoyenne(sortie), 10);
  assert.equal(temperatureMoyenne([]), null);
  assert.deepEqual(ciel(95), { icone: "⛈️", texte: "orage" });
  assert.equal(ciel(0).texte, "dégagé");
});
