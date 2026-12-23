// Politique de confidentialité et mentions légales de Trail-côtes : une seule source pour l'écran de
// l'appli (src/ecrans/Confidentialite.tsx), la page publique exigée par les stores
// (public/confidentialite.html) et la copie de travail (docs/confidentialite.md), fabriquées par
// scripts/confidentialite.mjs.
//
// Écrite d'après le fonctionnement réel de l'appli (inventaire des envois du 23/12/2026) et :
// - RGPD, articles 5, 6, 9 et 13 (information des personnes) : https://eur-lex.europa.eu/eli/reg/2016/679/oj
// - CNIL, « Rédiger une politique de confidentialité » et règles sur les traceurs (le stockage
//   strictement nécessaire au service n'exige pas de consentement) : https://www.cnil.fr
// - Loi pour la confiance dans l'économie numérique (LCEN), article 6 III : mentions légales
//   (éditeur, hébergeur) : https://www.legifrance.gouv.fr/loda/id/JORFTEXT000000801164
// - Google Play, « Sécurité des données », et App Store, « Confidentialité de l'app » : une adresse
//   publique de la politique est obligatoire.
//
// À tenir à jour à chaque fonction qui envoie quelque chose hors du téléphone.

export const DATE_POLITIQUE = "23 décembre 2026";
export const ADRESSE_PUBLIQUE = "https://trail-cotes.pages.dev/confidentialite";

/** À compléter par l'éditeur avant publication sur les stores (laissé visible tant que ce n'est pas fait). */
export const EDITEUR = {
  nom: "[Nom de l'éditeur ou de la société]",
  adresse: "[Adresse postale]",
  contact: "[Adresse e-mail de contact]",
};

export type Bloc = {
  titre: string;
  paragraphes?: string[];
  liste?: string[];
  tableau?: { entetes: string[]; lignes: string[][] };
};

export const RESUME =
  "Trail-côtes marche sans compte. Ton profil, tes sorties, ta fréquence cardiaque, tes courses et tes réglages restent "
  + "sur ton téléphone : nous ne les recevons pas. Pour fonctionner, l'appli interroge des services publics (cartes, "
  + "adresses, altitudes, météo) sans rien qui t'identifie. Le coach en ligne et la lecture de capture d'écran n'envoient "
  + "quelque chose que si tu les utilises. Ni publicité, ni revente, ni traceur.";

export const POLITIQUE: Bloc[] = [
  {
    titre: "Qui est responsable",
    paragraphes: [
      `${EDITEUR.nom}, ${EDITEUR.adresse}. Contact : ${EDITEUR.contact}.`,
      "Cette politique s'applique à l'appli Trail-côtes (Android, iPhone) et au site trail-cotes.pages.dev.",
    ],
  },
  {
    titre: "Ce qui reste sur ton téléphone",
    paragraphes: [
      "Ces données sont enregistrées uniquement sur ton téléphone (ou dans ton navigateur pour la version web). "
      + "Nous ne les recevons pas, nous ne pouvons pas les lire.",
    ],
    liste: [
      "ton profil : prénom ou pseudo, avatar (taille, poids et silhouette si tu les règles), équipement, points ;",
      "tes sorties importées (fichiers GPX : trace, horaires, altitudes, fréquence cardiaque si ta montre l'enregistre) et les chiffres lus sur tes captures ;",
      "ton questionnaire et ton plan d'entraînement, tes courses et leur check-list, tes chronos ;",
      "tes tests de pesée et ton profil de sel (nutrition) ;",
      "tes lieux récents et favoris, ton point de départ ;",
      "la conversation avec le coach ;",
      "tes réglages (thème, vibrations, coach en ligne) et les zones gardées hors réseau.",
    ],
  },
  {
    titre: "Ta fréquence cardiaque et ton poids",
    paragraphes: [
      "La fréquence cardiaque de tes sorties est une donnée de santé au sens du RGPD (article 9). Elle sert seulement "
      + "à calculer, sur ton téléphone, tes allures et tes zones d'effort ; elle n'est jamais envoyée, ni au coach en ligne, "
      + "ni à personne. Il en va de même pour ton poids.",
    ],
  },
  {
    titre: "Ce qui est envoyé, à qui, et pourquoi",
    paragraphes: [
      "Sans compte ni identifiant. Comme pour tout site, ces services voient l'adresse IP de la connexion.",
    ],
    tableau: {
      entetes: ["Quand", "Ce qui part", "À qui", "Pourquoi"],
      lignes: [
        ["La carte s'affiche", "les carrés de carte de la zone regardée", "IGN (Géoplateforme, France)", "dessiner le Plan IGN"],
        ["Tu cherches une adresse", "le texte tapé et ta position arrondie au kilomètre", "IGN (géocodage)", "trouver l'adresse, en proposant d'abord les plus proches"],
        ["Tu ouvres une côte, un trajet", "la position du pied de la côte et ton point de départ", "IGN (géocodage, itinéraire)", "adresse, trajet en voiture et à pied"],
        ["Tu importes le GPX d'une course", "les points du parcours (pas tes sorties)", "IGN (altimétrie)", "altitudes du parcours"],
        ["Écran d'accueil, Jour J", "une position arrondie à ≈ 5 km (et l'altitude arrondie à 50 m)", "Open-Meteo", "la météo"],
        ["Tu cherches des côtes, des boucles", "le nom des fichiers de la zone (département, bloc de 12 km)", "le site Trail-côtes (hébergé par Cloudflare)", "charger les données de la zone"],
        ["Coach en ligne, si tu l'actives", "tes messages et un résumé de ton entraînement (voir plus bas)", "Cloudflare Workers AI", "répondre à tes questions"],
        ["Tu fais lire une capture d'écran", "l'image, réduite", "Cloudflare Workers AI", "lire les chiffres de la capture"],
      ],
    },
  },
  {
    titre: "Ce qui ne part jamais",
    liste: [
      "tes sorties, leurs traces GPS et ta fréquence cardiaque ;",
      "ton prénom, ton poids, ta position exacte ;",
      "le contenu de ta sauvegarde (le fichier, c'est toi qui le gardes).",
      "Les boucles, les séances, la nutrition, la recherche de ville et les calculs d'allure se font sur le téléphone.",
    ],
  },
  {
    titre: "Le coach",
    paragraphes: [
      "Le coach intégré répond sur ton téléphone, à partir de ton programme : rien n'est envoyé.",
      "Le coach en ligne est facultatif, et c'est toi qui l'actives sur l'écran du coach. Une intelligence artificielle "
      + "ouverte (Gemma de Google ou Llama de Meta), hébergée par Cloudflare, reçoit tes messages et un résumé de ton "
      + "entraînement : course visée, niveau, séances et volume par semaine, records et allures, jours pour courir, relief, "
      + "blessure récente (oui ou non), programme de la semaine. Tu peux lire ce résumé mot pour mot sur l'écran du coach. "
      + "Ni ton prénom, ni ta position, ni tes traces, ni ta fréquence cardiaque n'en font partie.",
      "Cloudflare ne garde pas les messages envoyés au modèle et ne s'en sert pas pour entraîner de modèle. Pour partager "
      + "équitablement le quota gratuit, notre serveur compte les messages par adresse IP et par jour ; ce compteur s'efface "
      + "tout seul en deux jours au plus.",
      "« Demander à mon IA » ouvre ChatGPT, Claude ou Le Chat avec ta question déjà écrite : c'est toi qui l'envoies, "
      + "avec ton compte, selon les conditions de ce service.",
      "N'écris pas d'informations médicales précises au coach : ses réponses peuvent être fausses et ne remplacent pas un médecin.",
    ],
  },
  {
    titre: "La lecture de capture d'écran",
    paragraphes: [
      "Quand tu ajoutes la capture d'une sortie (Strava, Garmin…) ou du profil d'une course, l'image réduite est lue par "
      + "une intelligence artificielle ouverte (Mistral Small) hébergée par Cloudflare, qui renvoie les chiffres. L'image n'est "
      + "ni gardée ni journalisée. Une capture peut montrer ton nom ou une carte de ton parcours : recadre-la si tu préfères, "
      + "ou saisis les chiffres à la main.",
    ],
  },
  {
    titre: "Ta position",
    paragraphes: [
      "L'appli demande ta position seulement quand elle est ouverte, pour trouver les côtes et les boucles autour de toi, "
      + "te ramener au départ et préparer un message d'aide. Tu peux refuser : cherche alors une ville ou une adresse. "
      + "L'appli ne suit pas ta position en arrière-plan.",
      "« Prévenir un proche » et « En cas de problème » préparent un SMS ou un message avec ta position : c'est toi qui "
      + "l'envoies, depuis ton application de messages, à qui tu choisis.",
    ],
  },
  {
    titre: "Hébergement, sous-traitants et transferts",
    liste: [
      "IGN, Institut national de l'information géographique et forestière (France) : cartes, adresses, itinéraires, altitudes. Conditions : cartes.gouv.fr.",
      "Open-Meteo : prévisions météo. Conditions : open-meteo.com.",
      "Cloudflare, Inc. (États-Unis) : hébergement du site et des fichiers de données, coach en ligne et lecture de capture. "
      + "Les traitements peuvent avoir lieu hors de l'Union européenne ; Cloudflare est certifié au Data Privacy Framework "
      + "UE–États-Unis et applique les clauses contractuelles types de la Commission européenne.",
      "La carte de l'appli (MapLibre) ne renvoie aucune mesure d'usage.",
    ],
  },
  {
    titre: "Pourquoi nous avons le droit (bases légales)",
    liste: [
      "faire fonctionner ce que tu demandes (carte, adresse, météo, données de la zone) : l'exécution du service que tu utilises ;",
      "coach en ligne et lecture de capture : ton consentement, donné en l'activant ou en ajoutant l'image, retirable à tout moment ;",
      "compteur anti-abus du coach : notre intérêt légitime à partager un quota gratuit.",
    ],
  },
  {
    titre: "Combien de temps",
    liste: [
      "sur ton téléphone : tant que tu ne les effaces pas, ou jusqu'à la désinstallation ;",
      "compteur du coach en ligne : deux jours au plus ;",
      "messages au coach, captures : pas conservés après la réponse ;",
      "journaux techniques de l'hébergeur et des services publics : selon leurs propres règles.",
    ],
  },
  {
    titre: "Stockage sur ton appareil",
    paragraphes: [
      "L'appli range tes données et les zones gardées dans la mémoire du téléphone ou du navigateur. Ce stockage sert "
      + "uniquement au fonctionnement de l'appli : il n'y a ni cookie publicitaire, ni mesure d'audience, ni traceur.",
    ],
  },
  {
    titre: "Tes droits",
    paragraphes: [
      "Tes données étant sur ton téléphone, tu les gardes en main : Mon monde → Mon coureur → « Mes données » pour les "
      + "sauvegarder dans un fichier ou tout effacer d'un geste (« Effacer toutes mes données », zones gardées comprises). "
      + "Désinstaller l'appli supprime aussi tout. "
      + "Tu peux désactiver le coach en ligne d'un geste et effacer sa conversation.",
      `Tu as un droit d'accès, de rectification, d'effacement, d'opposition et de limitation sur les rares données qui passent `
      + `par nos serveurs (RGPD, articles 15 à 21) : écris à ${EDITEUR.contact}. Tu peux aussi saisir la CNIL (cnil.fr).`,
    ],
  },
  {
    titre: "Moins de 15 ans",
    paragraphes: [
      "Le coach en ligne et la lecture de capture demandent ton accord : avant 15 ans, il faut aussi celui d'un parent "
      + "(loi Informatique et Libertés, article 45).",
    ],
  },
  {
    titre: "Changements",
    paragraphes: [
      "Si l'appli envoie un jour autre chose (comptes, classements, signalements), cette page sera mise à jour avant, et "
      + "l'appli te le dira. Les comptes resteront facultatifs.",
    ],
  },
];

export const MENTIONS: Bloc[] = [
  {
    titre: "Mentions légales",
    liste: [
      `Éditeur : ${EDITEUR.nom}, ${EDITEUR.adresse}, ${EDITEUR.contact}. Directeur de la publication : [nom].`,
      "Hébergeur du site et des données : Cloudflare, Inc., 101 Townsend St, San Francisco, CA 94107, États-Unis (cloudflare.com).",
      "Données cartographiques : © IGN, Licence Ouverte Etalab 2.0. Points d'eau : © contributeurs OpenStreetMap (ODbL). "
      + "Météo : Open-Meteo (CC BY 4.0). Sources détaillées dans l'appli : Mon monde → Mon coureur → « Mes données ».",
    ],
  },
];

/** Version texte (Markdown) : docs/confidentialite.md. */
export function enMarkdown(): string {
  const md = (b: Bloc) => [
    `## ${b.titre}`,
    ...(b.paragraphes ?? []),
    ...(b.liste ? [b.liste.map((l) => `- ${l}`).join("\n")] : []),
    ...(b.tableau ? [[`| ${b.tableau.entetes.join(" | ")} |`, `|${b.tableau.entetes.map(() => "---").join("|")}|`,
      ...b.tableau.lignes.map((l) => `| ${l.join(" | ")} |`)].join("\n")] : []),
  ].join("\n\n");
  return [`# Politique de confidentialité de Trail-côtes`, `Mise à jour : ${DATE_POLITIQUE}. Adresse publique : ${ADRESSE_PUBLIQUE}`,
    `> ${RESUME}`, ...POLITIQUE.map(md), ...MENTIONS.map(md)].join("\n\n") + "\n";
}

const echapper = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Page publique (public/confidentialite.html) : lisible sans JavaScript, aux couleurs de l'appli. */
export function enHtml(logoSvg: string): string {
  const bloc = (b: Bloc) => `<section><h2>${echapper(b.titre)}</h2>`
    + (b.paragraphes ?? []).map((p) => `<p>${echapper(p)}</p>`).join("")
    + (b.liste ? `<ul>${b.liste.map((l) => `<li>${echapper(l)}</li>`).join("")}</ul>` : "")
    + (b.tableau ? `<div class="t"><table><tr>${b.tableau.entetes.map((e) => `<th>${echapper(e)}</th>`).join("")}</tr>`
      + b.tableau.lignes.map((l) => `<tr>${l.map((c) => `<td>${echapper(c)}</td>`).join("")}</tr>`).join("") + "</table></div>" : "")
    + "</section>";
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Politique de confidentialité · Trail-côtes</title><meta name="description" content="${echapper(RESUME)}">
<style>
@font-face{font-family:BC;src:url(/polices/BarlowCondensed-ExtraBoldItalic.woff2) format("woff2");font-display:swap}
body{margin:0;background:#F6F4EF;color:#14231B;font:16px/1.55 -apple-system,system-ui,"Segoe UI",sans-serif}
main{max-width:760px;margin:0 auto;padding:28px 22px 60px}.m{display:flex;align-items:center;gap:10px;font:italic 800 26px BC,system-ui}
.m svg{width:40px;height:40px;border-radius:9px}.m i{color:#D9541E}h1{font-size:28px;line-height:1.2;margin:22px 0 6px}
.d{color:#535D57;margin:0 0 18px}.r{background:#fff;border-radius:16px;padding:16px 18px;box-shadow:0 1px 3px rgba(0,0,0,.06)}
h2{font-size:19px;margin:30px 0 8px}ul{padding-left:22px}li{margin:4px 0}.t{overflow-x:auto}
table{border-collapse:collapse;width:100%;font-size:14px;background:#fff;border-radius:12px}th,td{text-align:left;vertical-align:top;padding:8px 10px;border-bottom:1px solid #ECE8DF}
th{background:#E2DCCE}@media (prefers-color-scheme:dark){body{background:#101713;color:#E8EDE6}.d{color:#A6B0A9}.r,table{background:#19221C}th{background:#2B352E}td,th{border-color:#252F28}}
</style></head><body><main>
<div class="m">${logoSvg}<span>Trail<i>·</i>côtes</span></div>
<h1>Politique de confidentialité</h1><p class="d">Mise à jour : ${DATE_POLITIQUE}</p>
<p class="r">${echapper(RESUME)}</p>
${POLITIQUE.map(bloc).join("\n")}
${MENTIONS.map(bloc).join("\n")}
</main></body></html>
`;
}
