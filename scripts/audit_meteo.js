#!/usr/bin/env node
// Audit de la météo sur la version web, format téléphone, avec une réponse Open-Meteo simulée au
// bon format (heures en temps universel, température qui baisse avec l'altitude demandée) :
// - Accueil : météo actuelle, heures suivantes, meilleur moment, conseils, source ;
// - Jour J : course dans 3 jours (plan injecté), GPX de montagne importé, météo au départ et au
//   sommet (altitude envoyée), bouton « Régler la nutrition » repris par l'onglet Nutrition.
//
//   node scripts/audit_meteo.js [url]     (version web servie, par défaut http://127.0.0.1:8765/)
//
// Code de sortie 1 en cas de problème.
const { chromium } = require("playwright");
const fs = require("fs"); const os = require("os"); const path = require("path");
const URL_APP = process.argv[2] || "http://127.0.0.1:8765/";
// GPX de montagne : 300 m → 1 200 m → 300 m
const GPX = path.join(os.tmpdir(), "audit-meteo-montagne.gpx");
fs.writeFileSync(GPX, `<?xml version="1.0"?><gpx version="1.1" creator="audit"><trk><name>Trail test montagne</name><trkseg>${
  Array.from({ length: 130 }, (_, i) => { const f = i / 129; return `<trkpt lat="${(45.2 + 0.05 * f).toFixed(5)}" lon="${(5.8 + 0.03 * Math.sin(f * 6)).toFixed(5)}"><ele>${(300 + 900 * Math.sin(Math.PI * f)).toFixed(1)}</ele></trkpt>`; }).join("")
}</trkseg></trk></gpx>`);
const auj = new Date(); auj.setHours(0, 0, 0, 0);
const dans3 = new Date(auj.getTime() + 3 * 86400000);
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const appels = [];
function fausseMeteo(url) {
  const u = new URL(url); appels.push(u.search);
  const jours = Number(u.searchParams.get("forecast_days")); const alt = Number(u.searchParams.get("elevation") || 50);
  const t0 = auj.getTime() / 1000; const n = jours * 24;
  const h = { time: [], temperature_2m: [], apparent_temperature: [], relative_humidity_2m: [], precipitation_probability: [], precipitation: [], weather_code: [], wind_speed_10m: [], wind_gusts_10m: [], uv_index: [] };
  for (let i = 0; i < n; i++) {
    const heure = i % 24; const temp = 6 + 6 * Math.sin(((heure - 9) / 24) * 2 * Math.PI) - alt * 0.0065;
    const pluie = heure >= 18 && heure <= 21 ? 2 : 0;
    h.time.push(t0 + i * 3600); h.temperature_2m.push(+temp.toFixed(1)); h.apparent_temperature.push(+(temp - 2).toFixed(1));
    h.relative_humidity_2m.push(80); h.precipitation_probability.push(pluie ? 80 : 5); h.precipitation.push(pluie);
    h.weather_code.push(pluie ? 61 : heure > 10 && heure < 16 ? 1 : 3); h.wind_speed_10m.push(alt > 800 ? 30 : 10); h.wind_gusts_10m.push(alt > 800 ? 55 : 20); h.uv_index.push(1);
  }
  return { utc_offset_seconds: 3600, hourly: h };
}
(async () => {
  const nav = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, locale: "fr-FR", geolocation: { latitude: 48.1113, longitude: -1.68 }, permissions: ["geolocation"] });
  await ctx.route(/api\.open-meteo\.com/, (r) => r.fulfill({ json: fausseMeteo(r.request().url()), headers: { "access-control-allow-origin": "*" } }));
  await ctx.addInitScript((date) => { if (!localStorage.getItem("trailcotes.plan.v1")) localStorage.setItem("trailcotes.plan.v1", JSON.stringify({ cible: { nom: "Trail test", distance_km: 13, dplus_m: 900, date } })); }, iso(dans3));
  const p = await ctx.newPage();
  const erreurs = []; p.on("pageerror", (e) => erreurs.push(e.message));
  await p.goto(URL_APP); await p.waitForTimeout(1500);
  await p.getByRole("button", { name: "Découvrir d'abord" }).click(); await p.waitForTimeout(2500);
  const txt = (await p.locator("body").innerText()).replace(/\n+/g, " / ");
  const i = txt.indexOf("MÉTÉO"); console.log("ACCUEIL:", i >= 0 ? txt.slice(i, i + 900) : txt.slice(0, 500));
  await p.getByRole("tab", { name: "Ma course" }).click(); await p.waitForTimeout(1500);
  await p.getByRole("tab", { name: "Jour J" }).click(); await p.waitForTimeout(800);
  const [fc] = await Promise.all([p.waitForEvent("filechooser"), p.getByRole("button", { name: /GPX/ }).first().click()]);
  await fc.setFiles(GPX); await p.waitForTimeout(6000);
  const tabJ = p.getByRole("tab", { name: "Jour J" }); if (await tabJ.count()) { await tabJ.first().click(); await p.waitForTimeout(800); }
  const obj = p.getByLabel("Objectif de temps"); if (await obj.count()) { await obj.fill("2h30"); }
  const dep = p.getByLabel("Heure de départ"); if (await dep.count()) { await dep.fill("9:00"); }
  await p.waitForTimeout(3000);
  const t2 = (await p.locator("body").innerText()).replace(/\n+/g, " / ");
  const j = t2.search(/Météo du jour J/i); const jourJ = j >= 0 ? t2.slice(j, j + 1000) : ""; console.log("JOUR J:", jourJ || "(absent)");
  const bouton = p.getByRole("button", { name: /Régler la nutrition sur/ });
  let nutrition = "";
  if (await bouton.count()) {
    const n = (await bouton.textContent()).match(/-?\d+ °C/)[0];
    await bouton.click(); await p.waitForTimeout(500); await p.getByRole("tab", { name: "Nutrition" }).click(); await p.waitForTimeout(800);
    nutrition = ((await p.locator("body").innerText()).includes(`${n}.`) ? n : "");
    console.log("NUTRITION:", n, nutrition ? "repris" : "NON repris");
  }
  const altitudes = appels.map((a) => new URLSearchParams(a).get("elevation"));
  console.log("APPELS:", appels.length, altitudes.map((a) => a || "-").join(","));
  await nav.close();
  const problemes = [];
  if (!/Meilleur moment/.test(txt)) problemes.push("accueil : pas de meilleur moment");
  if (!/Open-Meteo/.test(txt)) problemes.push("accueil : source absente");
  if (!/Au départ, 9 h 00/.test(jourJ)) problemes.push("jour J : météo au départ absente");
  if (!/Au sommet \(1200 m/.test(jourJ)) problemes.push("jour J : météo au sommet absente");
  if (!altitudes.includes("1200")) problemes.push("altitude du sommet non envoyée");
  if (!nutrition) problemes.push("température non reprise par la nutrition");
  for (const e of erreurs) problemes.push(`erreur de page : ${e}`);
  console.log(problemes.length ? `✗ ${problemes.join("\n✗ ")}` : "✓ météo : accueil, jour J et nutrition");
  process.exit(problemes.length ? 1 : 0);
})();
