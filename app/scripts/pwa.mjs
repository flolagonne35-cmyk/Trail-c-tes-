// Après `expo export --platform web` : rend l'appli installable sur l'écran d'accueil (PWA).
// Le manifeste et les icônes sont dans public/ (copiés tels quels dans dist/) ; on ajoute ici
// les balises qui les déclarent, pour Android (manifeste) et pour l'iPhone (apple-touch-icon).
import { readFileSync, writeFileSync } from "node:fs";

const fichier = process.argv[2] ?? "dist/index.html";
const balises = '<link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/apple-touch-icon.png">'
  + '<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Trail-côtes">'
  + '<meta name="theme-color" content="#1B2A22">'
  // police des titres (Barlow Condensed) : demandée dès le début pour éviter le saut de police
  + '<link rel="preload" href="/polices/BarlowCondensed-ExtraBold.woff2" as="font" type="font/woff2" crossorigin>'
  // service worker (public/sw.js) : l'appli s'ouvre et garde ses données sans réseau
  // Le service worker démarre après le premier chargement : il n'a donc pas vu passer le code de
  // l'appli. On lui donne la liste des fichiers déjà chargés pour qu'il les garde tout de suite,
  // sinon une personne qui n'a ouvert le site qu'une fois aurait une page blanche sans réseau.
  + '<script>if("serviceWorker" in navigator)addEventListener("load",()=>{navigator.serviceWorker.register("/sw.js");'
  + 'navigator.serviceWorker.ready.then((r)=>r.active&&r.active.postMessage({garder:performance.getEntriesByType("resource")'
  + '.map((e)=>e.name).filter((u)=>u.startsWith(location.origin+"/")&&!/\\/(cotes|reseau|eau)\\//.test(u))}));});</script>';
const html = readFileSync(fichier, "utf8");
if (!html.includes("manifest.webmanifest")) writeFileSync(fichier, html.replace("</head>", `${balises}</head>`));
console.log("PWA : balises ajoutées à", fichier);
