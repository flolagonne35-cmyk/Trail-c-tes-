#!/usr/bin/env node
// Audit hors réseau de la version web (PWA), format téléphone, comme un coureur qui part en
// campagne : une seule visite du site, « Garder cette zone » avec le réseau, puis le serveur est
// VRAIMENT arrêté (pas seulement une simulation) et l'appli est rechargée. On vérifie qu'elle
// s'ouvre, que les côtes de la zone s'affichent et qu'une boucle se calcule, avec son profil
// d'altitude (tuiles d'altitude IGN gardées), sans erreur de page.
// Retour du 16/12 : la page restait blanche sans réseau si l'on n'avait ouvert le site qu'une fois.
//
//   npx expo export --platform web --output-dir <dossier> && node scripts/pwa.mjs <dossier>/index.html
//   (+ cotes/, reseau/, eau/ et leurs index dans <dossier>)
//   node scripts/audit_hors_ligne.js <dossier>
//
// Code de sortie 1 en cas de problème.

const { chromium } = require("playwright");
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

// Tuiles d'altitude IGN : ce conteneur ne joint pas data.geopf.fr. On sert la vraie tuile de
// l'échantillon (resultats/altitude_ign) quand on l'a, sinon un relief synthétique (collines de
// ±40 m) au même format x-bil 32 bits : l'audit vérifie la chaîne, les tests unitaires la précision.
const ECHANTILLON = path.join(__dirname, "..", "resultats", "altitude_ign");
const vraies = new Map();
try {
  for (const e of JSON.parse(fs.readFileSync(path.join(ECHANTILLON, "rapport.json"), "utf8").replace(/-?\b(NaN|Infinity)\b/g, "null")).essais) {
    if (e.fichier) vraies.set(`${e.z}/${e.ligne}/${e.col}`, path.join(ECHANTILLON, "data.geopf.fr", e.fichier));
  }
} catch { /* pas d'échantillon : relief synthétique partout */ }
function tuileAltitude(z, ligne, col) {
  const f = vraies.get(`${z}/${ligne}/${col}`);
  if (f) { const b = fs.readFileSync(f); return b.length === 262144 ? b : require("zlib").inflateSync(b); }
  const b = Buffer.alloc(262144); const pas = 180 / 2 ** z / 256;
  for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) {
    const lat = 90 - (ligne * 256 + j + 0.5) * pas; const lon = -180 + (col * 256 + i + 0.5) * pas;
    b.writeFloatLE(60 + 40 * Math.sin(lat * 400) * Math.cos(lon * 300), 4 * (j * 256 + i));
  }
  return b;
}

const DOSSIER = process.argv[2];
if (!DOSSIER) { console.error("usage : node scripts/audit_hors_ligne.js <dossier de la version web>"); process.exit(2); }
const PORT = 8767;
const URL_APP = `http://127.0.0.1:${PORT}/`;
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const serveur = spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1"], { cwd: DOSSIER, stdio: "ignore" });
  await attendre(800);
  const nav = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, locale: "fr-FR",
                                     geolocation: { latitude: 48.1113, longitude: -1.68 }, permissions: ["geolocation"] });
  let tuilesAlti = 0;
  await ctx.route(/data\.geopf\.fr\/wmts\?.*ELEVATION/, (r) => {
    const q = new URL(r.request().url()).searchParams;
    tuilesAlti++;
    return r.fulfill({ body: tuileAltitude(+q.get("TILEMATRIX"), +q.get("TILEROW"), +q.get("TILECOL")),
                       headers: { "content-type": "image/x-bil;bits=32", "access-control-allow-origin": "*" } });
  });
  const p = await ctx.newPage();
  const erreurs = []; p.on("pageerror", (e) => erreurs.push(e.message));
  const problemes = [];
  const texte = async () => (await p.locator("body").innerText()).replace(/\n+/g, " / ");
  try {
    // ---------------------------------------------------------------- avec réseau, une seule visite
    await p.goto(URL_APP); await p.waitForTimeout(2000);
    await p.getByRole("button", { name: "Découvrir d'abord" }).click(); await p.waitForTimeout(800);
    await p.getByRole("tab", { name: "Explorer" }).click(); await p.waitForTimeout(2500);
    await p.getByRole("button", { name: /^Voir / }).last().click(); await p.waitForTimeout(1500);
    await p.getByRole("button", { name: "Garder" }).click();
    for (let i = 0; i < 100 && !(await p.getByText(/Zone gardée|non gardés|Arrêté/).count()); i++) await p.waitForTimeout(3000);
    const garde = await p.getByText(/Zone gardée|non gardés|Arrêté/).first().textContent();
    console.log(`Garder : ${garde}`);
    if (!/^Zone gardée/.test(garde)) problemes.push(`zone non gardée : ${garde}`);
    const caches = await p.evaluate(async () => {
      const o = {}; for (const k of await caches.keys()) o[k] = (await (await caches.open(k)).keys()).map((r) => r.url); return o;
    });
    const appli = Object.entries(caches).filter(([k]) => k.startsWith("appli-")).flatMap(([, v]) => v);
    console.log(`Caches : ${Object.entries(caches).map(([k, v]) => `${k} ${v.length}`).join(", ")}`);
    if (!appli.some((u) => /\/_expo\/static\/js\//.test(u))) problemes.push("code de l'appli (/_expo/) non gardé : page blanche sans réseau");

    // ---------------------------------------------------------------- sans réseau
    serveur.kill(); await attendre(500);
    await ctx.setOffline(true);
    await p.reload(); await p.waitForTimeout(3000);
    if (!/Hors connexion/.test(await texte())) problemes.push("l'appli ne s'ouvre pas hors réseau (ou n'annonce pas « Hors connexion »)");
    await p.getByRole("tab", { name: "Explorer" }).click(); await p.waitForTimeout(3000);
    const n = (await texte()).match(/(\d+) côtes correspondent/);
    console.log(`Hors réseau, côtes : ${n ? n[1] : "aucune"}`);
    if (!n || Number(n[1]) === 0) problemes.push("aucune côte hors réseau dans la zone gardée");
    await p.getByRole("tab", { name: "Parcours" }).first().click(); await p.waitForTimeout(1500);
    await p.getByRole("button", { name: "Trouver mes parcours" }).click();
    const premier = p.getByRole("radio", { name: /^Parcours 1 :/ });
    for (let i = 0; i < 40 && !(await premier.count()) && !/Aucune boucle|n'ont pas pu être chargés/i.test(await texte()); i++) await p.waitForTimeout(1500);
    const boucle = (await premier.count()) ? await premier.first().getAttribute("aria-label") : null;
    console.log(`Hors réseau, boucle : ${boucle ?? "aucune"}`);
    if (!boucle) problemes.push("aucune boucle calculée hors réseau");
    // profil d'altitude de la boucle, d'après les tuiles d'altitude de la zone gardée
    console.log(`Tuiles d'altitude servies pendant « Garder » : ${tuilesAlti}`);
    for (let i = 0; i < 20 && /Altitudes IGN du tracé/.test(await texte()); i++) await p.waitForTimeout(1000);
    const profil = (await texte()).match(/De -?\d+ à -?\d+ m d'altitude · \+[\d  ]+ m[^)]*\)/);
    console.log(`Hors réseau, profil : ${profil ? profil[0] : "aucun"}`);
    if (!profil || !/zone gardée/.test(profil[0])) problemes.push("pas de profil d'altitude hors réseau (zone gardée)");
  } catch (e) {
    problemes.push(`audit interrompu : ${e.message.split("\n")[0]}`);
  } finally {
    serveur.kill();
    await nav.close();
  }
  for (const e of erreurs) problemes.push(`erreur de page : ${e}`);
  console.log(problemes.length ? `✗ ${problemes.length} problème(s)\n  ${problemes.join("\n  ")}` : "✓ hors réseau : appli, côtes et boucle sans erreur");
  process.exit(problemes.length ? 1 : 0);
})();
