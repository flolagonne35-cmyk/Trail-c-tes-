// Service worker de la version web (PWA) : l'appli s'ouvre et reste utilisable sans réseau.
//
// - Appli (page, code, icônes) : gardée à la première visite. La page est demandée au réseau
//   d'abord (nouvelle version dès qu'il y a du réseau), sinon lue dans le cache.
// - Données (/cotes/, /reseau/, /eau/) : réseau d'abord, copie gardée ; sans réseau, la copie sert.
//   Les zones gardées exprès (« Garder cette zone hors connexion ») sont dans un cache à part,
//   jamais vidé automatiquement.
// - Carte Plan IGN (data.geopf.fr) : images (/wmts), tuiles vectorielles (/tms), pictogrammes et
//   polices (/annexes) : cache d'abord (ils changent rarement), nombre limité.
// - Style de carte (/carte/style.json) : réseau d'abord ; MapLibre (/carte/maplibre/) : gardé, la
//   requête de son « worker » porte un numéro de version (?v=) ignoré pour la retrouver.
//
// Référence : https://developer.mozilla.org/fr/docs/Web/API/Service_Worker_API (stratégies de cache)

const VERSION = "v5";
const APPLI = `appli-${VERSION}`;
const DONNEES = "donnees";
const CARTE = "carte";
// cache « zones-gardees » : écrit par la page (src/zoneHorsLigne.ts), lu ici via caches.match
const MAX_DONNEES = 400; // fichiers de données gardés automatiquement (les plus anciens partent)
const MAX_CARTE = 3000; // tuiles gardées automatiquement (≈ 150 Mo au plus)

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(APPLI).then((c) => c.addAll(["/", "/manifest.webmanifest", "/icone-192.png"])));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((cles) => Promise.all(cles.filter((k) => k.startsWith("appli-") && k !== APPLI).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function limiter(nom, max) {
  const c = await caches.open(nom);
  const cles = await c.keys();
  for (const k of cles.slice(0, Math.max(0, cles.length - max))) await c.delete(k);
}

async function reseauDabord(req, nom, repli) {
  try {
    const r = await fetch(req);
    if (r.ok) {
      const copie = r.clone();
      caches.open(nom).then((c) => c.put(req, copie)).then(() => nom === DONNEES && limiter(DONNEES, MAX_DONNEES));
    }
    return r;
  } catch {
    return (await caches.match(req)) ?? (repli && (await caches.match(repli))) ?? Response.error();
  }
}

async function cacheDabord(req, nom) {
  const garde = await caches.match(req, { ignoreSearch: new URL(req.url).pathname.startsWith("/carte/maplibre/") });
  if (garde) return garde;
  const r = await fetch(req);
  if (r.ok) caches.open(nom).then((c) => c.put(req, r.clone()));
  return r;
}

// tuile Plan IGN : demandée en CORS pour garder une vraie réponse (une réponse « opaque » compte
// pour plusieurs Mo dans le quota du navigateur) ; si le serveur refuse, la tuile s'affiche sans être gardée
async function tuile(req) {
  const garde = await caches.match(req.url);
  if (garde) return garde;
  try {
    const r = await fetch(req.url, { mode: "cors" });
    // tuiles d'altitude : seulement demandées par « Garder cette zone », qui les range elle-même
    if (r.ok && !req.url.includes("ELEVATION")) {
      const c = await caches.open(CARTE);
      await c.put(req.url, r.clone());
      limiter(CARTE, MAX_CARTE);
    }
    return r;
  } catch {
    return fetch(req);
  }
}

// La page envoie la liste des fichiers de l'appli qu'elle a chargés avant que le service worker
// ne soit actif (premier passage) : on les garde, et on retire le code des versions précédentes
// (les noms des fichiers de /_expo/ changent à chaque mise à jour).
self.addEventListener("message", (e) => {
  const liste = e.data && Array.isArray(e.data.garder) ? e.data.garder : null;
  if (!liste) return;
  const urls = liste.filter((u) => typeof u === "string" && u.startsWith(self.location.origin + "/"));
  e.waitUntil(caches.open(APPLI).then(async (c) => {
    for (const k of await c.keys()) {
      if (new URL(k.url).pathname.startsWith("/_expo/") && !urls.includes(k.url)) await c.delete(k);
    }
    await Promise.all(urls.map((u) => c.match(u).then((garde) => garde || c.add(u).catch(() => undefined))));
  }));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (req.mode === "navigate") e.respondWith(reseauDabord(req, APPLI, "/"));
    else if (/^\/(cotes|reseau|eau)\//.test(url.pathname)) e.respondWith(reseauDabord(req, DONNEES));
    else if (/^\/carte\/style(-sombre)?\.json$/.test(url.pathname)) e.respondWith(reseauDabord(req, APPLI));
    else if (url.pathname !== "/sw.js") e.respondWith(cacheDabord(req, APPLI));
  } else if (url.hostname === "data.geopf.fr" && /^\/(wmts|tms|annexes)/.test(url.pathname)) {
    e.respondWith(tuile(req));
  }
});
