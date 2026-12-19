#!/usr/bin/env node
// Audit des filtres d'Explorer (côtes et descentes) sur la version web, format téléphone : pour
// chaque réglage (pente, distance, longueur, D+, sol, type de voie, routes passantes, sens), on le
// choisit dans l'appli comme le ferait un coureur, puis on compare :
// - le nombre annoncé (« N côtes correspondent ») avec un calcul indépendant fait ici sur les
//   mêmes fichiers de côtes (règles réécrites à part, pas le code de l'appli) ;
// - chaque côte affichée dans la liste avec le filtre (pente, longueur, distance).
// Retour du 08/12 : « vérifie tous les filtres de tout le site ».
//
//   npx expo export --platform web --output-dir <dossier>   (+ cotes/ et index.json des départements)
//   (servir <dossier> sur http://127.0.0.1:8765/)
//   node scripts/audit_filtres.js [url]
//
// Code de sortie 1 si un filtre ne correspond pas.

const { chromium } = require("playwright");

const URL_APP = process.argv[2] || "http://127.0.0.1:8765/";
const ICI = { latitude: 48.1113, longitude: -1.68 }; // Rennes
const CHROMIUM = process.env.CHROMIUM || ["/opt/pw-browsers/chromium", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"]
  .find((c) => require("fs").existsSync(c) && require("fs").statSync(c).isFile());

// ------------------------------------------------------------ calcul indépendant
const rad = (d) => (d * Math.PI) / 180;
function distanceM(a, b) {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.sqrt(h));
}
const goudronne = (c) => /^goudronn|^pav/i.test(c.revetement || "");
const possible = (c) => c.pente_moy_pct <= 40 && c.pente_max_pct <= 60 && c.dplus_m <= c.longueur_m / 2
  && Math.min(...(c.profil?.z ?? [0])) >= -500;
const DEFAUT = { rayon: 5, penteMin: 4, penteMax: Infinity, lMin: 0, lMax: Infinity, dMin: 0, dMax: Infinity,
                 sols: ["g", "t"], types: ["route", "piste cyclable", "chemin", "sentier"], passant: true };
function attendu(cotes, f, descente) {
  return cotes.filter((c) => possible(c) && c.pente_moy_pct >= f.penteMin && c.pente_moy_pct <= f.penteMax
    && c.longueur_m >= f.lMin && c.longueur_m <= f.lMax && c.dplus_m >= f.dMin && c.dplus_m <= f.dMax
    && f.sols.includes(goudronne(c) ? "g" : "t") && f.types.includes(c.type_voie) && (f.passant || c.trafic !== "passant")
    && distanceM(ICI2, descente ? { lat: c.geometrie.at(-1)[1], lon: c.geometrie.at(-1)[0] } : c) <= f.rayon * 1000).length;
}
const ICI2 = { lat: ICI.latitude, lon: ICI.longitude };

// ------------------------------------------------------------ cas
const raccourci = (etiquette, nom) => ({ role: "button", name: new RegExp(`^${etiquette}.* : ${nom.replace(/[+]/g, "\\+")}$`) });
const PLUS = { role: "button", name: /^Plus de critères/ };
const CAS = [
  { nom: "Réglage par défaut", f: {}, actions: [] },
  { nom: "Pente 6 à 10 %", f: { penteMin: 6, penteMax: 10 }, actions: [raccourci("Pente moyenne", "6 à 10 %")] },
  { nom: "Pente ≥ 10 %, 10 km", f: { penteMin: 10, rayon: 10 }, actions: [raccourci("Pente moyenne", "≥ 10 %"), raccourci("Jusqu'à", "10 km")] },
  { nom: "Rayon 2 km", f: { rayon: 2 }, actions: [raccourci("Jusqu'à", "2 km")] },
  { nom: "Longueur 300 à 800 m, D+ ≥ 20 m", f: { lMin: 300, lMax: 800, dMin: 20 },
    actions: [PLUS, raccourci("Longueur", "300 à 800 m"), raccourci("Dénivelé \\(D\\+\\)", "≥ 20 m")] },
  { nom: "Longueur < 300 m, 10 km", f: { lMax: 300, rayon: 10 }, actions: [PLUS, raccourci("Longueur", "< 300 m"), raccourci("Jusqu'à", "10 km")] },
  { nom: "Non goudronné seulement", f: { sols: ["t"] }, actions: [PLUS, { role: "checkbox", name: /^Goudronné/ }] },
  { nom: "Goudronné seulement, 10 km", f: { sols: ["g"], rayon: 10 }, actions: [PLUS, { role: "checkbox", name: /^Non goudronné/ }, raccourci("Jusqu'à", "10 km")] },
  { nom: "Sentiers seulement, 25 km", f: { types: ["sentier"], rayon: 25 },
    actions: [PLUS, { role: "checkbox", name: /^Route/ }, { role: "checkbox", name: /^Chemin/ }, raccourci("Jusqu'à", "25 km")] },
  { nom: "Sans routes passantes, 10 km", f: { passant: false, rayon: 10 }, actions: [PLUS, { role: "switch", name: /routes passantes/ }, raccourci("Jusqu'à", "10 km")] },
  { nom: "Descentes 6 à 10 %, 10 km", descente: true, f: { penteMin: 6, penteMax: 10, rayon: 10 },
    actions: [raccourci("Pente moyenne", "6 à 10 %"), raccourci("Jusqu'à", "10 km")] },
];

(async () => {
  // côtes servies avec le site (les départements de l'index)
  const index = await (await fetch(new URL("cotes/index.json", URL_APP))).json();
  const fichiers = Object.values(index.departements).flatMap((d) => d.fichiers);
  let cotes = [];
  for (const f of fichiers.filter(Boolean)) cotes = cotes.concat((await (await fetch(new URL(`cotes/${f}`, URL_APP))).json()).cotes);
  console.log(`${cotes.length} côtes chargées pour le calcul indépendant`);

  const nav = await chromium.launch({ executablePath: CHROMIUM, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const options = { viewport: { width: 390, height: 844 }, locale: "fr-FR", geolocation: ICI, permissions: ["geolocation"] };
  const ctx0 = await nav.newContext(options);
  const p0 = await ctx0.newPage();
  await p0.goto(URL_APP); await p0.waitForTimeout(1500);
  await p0.getByRole("button", { name: "Découvrir d'abord" }).click(); await p0.waitForTimeout(400);
  const etat = await ctx0.storageState(); await ctx0.close();

  let problemes = 0;
  for (const cas of CAS) {
    const ctx = await nav.newContext({ ...options, storageState: etat });
    const p = await ctx.newPage();
    const erreurs = []; p.on("pageerror", (e) => erreurs.push(e.message));
    await p.goto(URL_APP); await p.waitForTimeout(1200);
    await p.getByRole("tab", { name: "Explorer" }).click(); await p.waitForTimeout(2500);
    if (cas.descente) { await p.getByRole("tab", { name: "Descentes" }).first().click(); await p.waitForTimeout(800); }
    const ici = await p.getByRole("button", { name: /^Jusqu'à combien de km de/ }).first().getAttribute("aria-label").catch(() => "");
    for (const a of cas.actions) { await p.getByRole(a.role, { name: a.name }).first().click(); await p.waitForTimeout(300); }
    await p.waitForTimeout(600);
    const pastille = await p.getByText(/correspondent$|avec ces critères$/).first().textContent();
    const n = /^(\d[\d\s ]*)/.test(pastille) ? Number(pastille.match(/^([\d\s ]+)/)[1].replace(/\D/g, "")) : 0;
    const f = { ...DEFAUT, ...cas.f };
    const att = attendu(cotes, f, cas.descente);
    const lignes = [];
    if (n) {
      await p.getByRole("button", { name: /^Voir / }).last().click(); await p.waitForTimeout(1500);
      await p.getByRole("tab", { name: "Liste", exact: true }).click(); await p.waitForTimeout(800);
      for (const l of await p.getByRole("button", { name: /^(Côte|Descente) \d+ :/ }).all()) lignes.push(await l.getAttribute("aria-label"));
    }
    const fautes = [];
    if (n !== att) fautes.push(`annonce ${n}, attendu ${att}`);
    for (const l of lignes) {
      const m = l.match(/: (\d+) mètres à (?:moins )?([\d.]+) %, à ([\d,]+) (m|km)/);
      if (!m) { fautes.push(`ligne illisible « ${l} »`); continue; }
      const [lg, pente, d] = [Number(m[1]), Number(m[2]), Number(m[3].replace(",", ".")) * (m[4] === "km" ? 1000 : 1)];
      if (pente < f.penteMin || pente > f.penteMax) fautes.push(`pente ${pente} % hors filtre (${l})`);
      if (lg < f.lMin - 1 || lg > f.lMax + 1) fautes.push(`longueur ${lg} m hors filtre (${l})`);
      if (d > f.rayon * 1000 + 60) fautes.push(`à ${d} m, au-delà de ${f.rayon} km (${l})`);
    }
    if (erreurs.length) fautes.push(`erreur de page : ${erreurs[0]}`);
    problemes += fautes.length ? 1 : 0;
    console.log(`${fautes.length ? "✗" : "✓"} ${cas.nom} : ${n} annoncées (attendu ${att}), ${lignes.length} lignes vérifiées${ici ? "" : " (départ inconnu)"}`);
    for (const x of fautes.slice(0, 4)) console.log(`    ${x}`);
    await ctx.close();
  }
  // -------------------------------------------- Ma course · Trouver : période, distance, D+, type, rayon
  const courses = JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "../app/assets/data/courses.json"), "utf8")).courses;
  const aujourdhui = new Date().toISOString().slice(0, 10);
  // D+ de chaque format, réécrit à part : paires de l'annonce, sinon le seul format, sinon le plus long
  const formats = (c) => {
    if (!c.distances_km.length) return [[null, c.dplus_m]];
    const paires = new Map(c.dplus_formats ?? []);
    const max = Math.max(...c.distances_km);
    return c.distances_km.map((k) => [k, paires.has(k) ? paires.get(k) : c.distances_km.length === 1 || (k === max && !paires.size) ? c.dplus_m : null]);
  };
  const CAS_COURSES = [
    { nom: "Réglage par défaut (100 km)", f: { rayon: 100 }, actions: [] },
    { nom: "Trail, 15 à 30 km", f: { rayon: 100, type: "trail", km: [15, 30] }, actions: [["tab", "Trail"], ["button", "15 à 30 km"]] },
    { nom: "Route, plat", f: { rayon: 100, type: "route", dplus: [undefined, 300] }, actions: [["tab", "Route"], ["button", "Plat (moins de 300 m)"]] },
    { nom: "France, plus de 60 km et 1 500 m D+", f: { km: [60, undefined], dplus: [1500, undefined] },
      actions: [["button", "Toute la France"], ["button", "Plus de 60 km"], ["button", "Plus de 1 500 m"]] },
    { nom: "France, moins de 15 km, 300 à 1 500 m", f: { km: [undefined, 15], dplus: [300, 1500] },
      actions: [["button", "Toute la France"], ["button", "Moins de 15 km"], ["button", "300 à 1 500 m"]] },
    { nom: "30 km, 3 prochains mois", f: { rayon: 30, au: 3 }, actions: [["button", "30 km"], ["button", "3 prochains mois"]] },
  ];
  for (const cas of CAS_COURSES) {
    const f = cas.f;
    let au = "";
    if (f.au) { const d = new Date(); d.setMonth(d.getMonth() + f.au); au = d.toISOString().slice(0, 10); }
    const att = courses.filter((c) => c.date >= aujourdhui && (!au || c.date <= au) && (!f.type || c.type === f.type)
      && (!f.rayon || distanceM(ICI2, c) <= f.rayon * 1000)
      && formats(c).some(([k, d]) => (!f.km || (k !== null && k >= (f.km[0] ?? 0) && k <= (f.km[1] ?? Infinity)))
        && (!f.dplus || (d === null ? !f.dplus[0] && c.type === "route" : d >= (f.dplus[0] ?? 0) && d <= (f.dplus[1] ?? Infinity))))).length;
    const ctx = await nav.newContext({ ...options, storageState: etat });
    const p = await ctx.newPage();
    await p.goto(URL_APP); await p.waitForTimeout(1200);
    await p.getByRole("tab", { name: "Ma course" }).click(); await p.waitForTimeout(1000);
    for (const [role, nom] of cas.actions) { await p.getByRole(role, { name: nom, exact: true }).first().click(); await p.waitForTimeout(300); }
    await p.waitForTimeout(500);
    const titre = await p.getByRole("heading", { name: /^(\d+ courses?|Aucune course)$/ }).first().textContent();
    const n = Number(titre.match(/^(\d+)/)?.[1] ?? 0);
    // chaque carte affichée : le bon type, et un format dans la plage de distance
    const fautes = n === att ? [] : [`annonce ${n}, attendu ${att}`];
    const cartes = await p.getByText(/^(Trail|Route) · /).allTextContents();
    for (const t of cartes) {
      if (f.type && !t.toLowerCase().startsWith(f.type)) fautes.push(`type faux : ${t}`);
      const kms = [...t.split(" · ")[1]?.matchAll(/(\d+(?:,\d)?)/g) ?? []].map((m) => Number(m[1].replace(",", ".")));
      if (f.km && kms.length && !kms.some((k) => k >= (f.km[0] ?? 0) && k <= (f.km[1] ?? Infinity))) fautes.push(`aucun format dans la plage : ${t}`);
    }
    problemes += fautes.length ? 1 : 0;
    console.log(`${fautes.length ? "✗" : "✓"} Course · ${cas.nom} : ${n} annoncées (attendu ${att}), ${cartes.length} cartes vérifiées`);
    for (const x of fautes.slice(0, 4)) console.log(`    ${x}`);
    await ctx.close();
  }

  await nav.close();
  process.exit(problemes ? 1 : 0);
})();
