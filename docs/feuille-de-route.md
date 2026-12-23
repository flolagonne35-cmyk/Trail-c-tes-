# Feuille de route — de la maquette à une vraie application

Mise à jour : 17/11/2026. Trois parties : **ce que l'appli fait déjà**, **ce que tu dois faire
toi-même** (personne ne peut le faire à ta place : comptes, argent, juridique), et **ce qu'il
reste à construire**, par étapes.

---

## 1. Où on en est

### Retours du 01/12 : Ma course et le plan

Course écrite directement (« j'ai déjà ma course en tête »), dates dans n'importe quel format,
« Préparer » mène à Mon plan, durée du plan au choix (avec la durée conseillée expliquée), volume
visé commenté, semaine la plus chargée avant l'affûtage, suppression de la course. Détail :
`docs/retours-01-12.md`.

### Tes demandes (message du 05/11) : refonte

Tout est détaillé dans **`docs/refonte.md`** : nouvelle organisation en 5 rubriques bien distinctes
(Aujourd'hui, Explorer, Programme, Courses, Mon monde), réponses sur la nutrition, le monde de points
et la boutique, l'avatar, la météo, la boussole, les gadgets, et l'ordre de construction.

| Demande | État |
|---|---|
| Côtes : plus d'air entre les chiffres | ✅ fiches aérées, données en pastilles, espacements agrandis dans toute l'appli |
| « Passage le plus raide » fait doublon | ✅ retiré des filtres et du tri ; pastille « mur à 18 % » seulement quand un passage change vraiment la côte |
| « Distance du point de départ » prête à confusion | ✅ « Jusqu'à combien de km de toi ? » et « 2,3 km de toi » sur chaque côte |
| Le tri se ferme, la carte est entre le tri et les résultats | ✅ tri toujours ouvert, juste au-dessus des résultats ; la page repart du haut après « Voir les côtes » |
| Carte peu esthétique | ✅ web (16/12) : Plan IGN vectoriel redessiné à nos couleurs (`scripts/style_carte.py` → `app/public/carte/style.json`, MapLibre GL) : routes blanches, chemins bruns, végétation et bâti adoucis, cadastre retiré, pour que les côtes ressortent. Repli automatique sur les images Plan IGN si WebGL ou le style manquent. ✅ appli téléphone (22/12) : même carte vectorielle, dessinée par MapLibre Native (`FondNatif.native.tsx`) |
| Calendrier mis à jour chaque jour | ✅ workflow quotidien ; prix, places, inscriptions : voir refonte § 5.1 |
| Rubriques bien distinctes | ✅ Aujourd'hui, Explorer, Programme, Courses, Mon monde ; sous-onglets toujours visibles ; plus de menu caché |
| Accueil | ✅ séance du jour, ma semaine, prochaine course, lumière du jour |
| Programme sur mesure | ✅ records → allures personnelles, jours disponibles, jour de sortie longue, relief, blessure |
| Sorties du jour (3, 5 ou 10) | ✅ avec le D+ de la séance ; « Je pars courir » au moment de partir |
| Calendrier par mois | ✅ rangée de mois jusqu'à fin 2027 |
| Nutrition personnelle | ✅ test de pesée et profil de sel (restent sur le téléphone) |
| Gadgets | ✅ minuteur de côtes, convertisseur d'allure, lever/coucher du soleil, retour au départ (flèche, sans réseau) |
| Feuille du jour J | ✅ Ma course → Jour J : sections, heures de passage, conseils, ravitos, barrières horaires, sac, GPX avec ravitos |
| Sac à produits | ✅ gels, boisson, compotes, sel… par heure et pour la course, avec le coût |
| Monde de points | ✅ Mon aventure : chemin animé, défis, badges, boutique de décors ; 🔜 ligues et équipement avec le serveur |
| Y aller et dormir | ✅ sur chaque course du calendrier : voiture (itinéraire IGN, coût du carburant du jour, partage à plusieurs), covoiturage (BlaBlaCar pré-rempli), gare la plus proche, trains directs de la veille et du jour J avec leurs horaires (TGV, OUIGO, Intercités, TER : GTFS SNCF chaque jour) et leur prix (sauf TER), logements à 8 km (OpenStreetMap), liens Booking / Airbnb pour la veille |
| Course connue | ✅ badge « Course connue » / « renommée internationale » d'après Wikipédia (Wikidata, CC0), mis à jour chaque jour |
| Prix, places, dates d'inscription, toutes les courses | ✅ prix, lien d'inscription et « complet » depuis la base complète DATAtourisme (sans clé, chaque jour) ; 🔜 places restantes et calendrier exhaustif : partenariat FFA ou plateformes d'inscription |
| Avatar 3D (taille, poids, morphologie, tenue, équipement) | ✅ corps et squelette MakeHuman CC0, three.js, vrais vêtements (t-shirt, débardeur, brassière, short, cuissard, collant), chaussures, 7 coiffures en mèches, sourcils et cils (objets MakeHuman CC0, `scripts/avatar_tenues.py`), barbe ; pose fixe, on le tourne au doigt ; reste : essai sur un vrai téléphone (toi) |
| Avis, météo | ✅ météo : accueil (heure par heure, meilleur moment, conseils) et Jour J (départ et sommet, nutrition), Open-Meteo / modèles Météo-France ; ⚠️ avant l'offre payante, changer de source (voir « Ce qui limite encore ») ; 🔜 avis : serveur |

### Coach (17/11) — sans clé, sans abonnement

**Programme → Coach**, trois niveaux, tous gratuits :

1. **Coach intégré** : répond tout de suite, sur le téléphone, sans réseau ni IA, à partir du
   programme (séance du jour, fatigue, douleur, séance manquée, nutrition, allures, objectif,
   météo, veille de course, renforcement, matériel). Rien n'est envoyé.
2. **Coach en ligne** (interrupteur, avec accord) : IA ouverte (Gemma, Llama) hébergée par
   Cloudflare, **Workers AI**, sur le même compte que le site. Quota gratuit de 10 000 « neurones »
   par jour (de l'ordre de quelques centaines de réponses), sans clé ni carte : quand il est épuisé,
   le coach intégré répond à sa place, et rien n'est jamais facturé sur l'offre gratuite. Branché
   par `app/wrangler.toml`, donc **rien à faire de ton côté** une fois le site publié (secrets
   Cloudflare déjà demandés plus haut).
3. **« Demander à mon IA »** : ouvre ChatGPT, Claude ou Le Chat avec la question et le résumé de
   l'entraînement déjà écrits ; le coureur envoie avec son propre compte.

Une question de douleur ou de malaise reçoit toujours la règle de prudence du coach intégré, sans
passer par l'IA.

Si un jour le coach en ligne est très utilisé : passer Cloudflare Workers en offre payante (5 $ par
mois, puis 0,011 $ par 1 000 neurones au-delà du quota gratuit), à décider à ce moment-là.

### Programme relu (17/11)

| Défaut trouvé | Correction |
|---|---|
| La « plus longue sortie récente » du questionnaire n'était pas utilisée | la sortie longue en part et monte de 10 % par semaine au plus (5 % après une blessure) |
| Aucune alerte quand la course est trop proche | avertissement « Préparation courte » avec ce qu'il manque |
| Une séance manquée était perdue | une séance clé manquée est proposée un jour libre (jamais la veille d'une autre séance clé) |
| Deux séances dures sur quatre | deux séances dures seulement à partir de 5 séances par semaine (4 pour un confirmé) ; sinon côtes et descentes en alternance |
| Pas de renforcement | renforcement de la semaine indiqué sous les séances |

### Tes demandes (message du 20/10)

| Demande | État | Où |
|---|---|---|
| Nutrition compréhensible | ✅ | Course → Nutrition : « Comment c'est calculé », routine horaire, conseil sur chaque réglage, sources |
| Tous les boutons qui marchent | ✅ vérifié | `scripts/audit_boutons.js` : 20 écrans, ≈ 420 boutons cliqués un par un, 0 sans effet, 0 erreur de page (20/10) |
| Filtrer à la valeur près, trier | ✅ | Côtes → « Que cherches-tu ? » : curseurs min–max pour la pente moyenne, le passage le plus raide, la longueur, le D+ et la distance, raccourcis en un geste, sol (goudronné ou non) ; résultats triés par distance, pente, passage le plus raide, longueur ou D+, croissant ou décroissant, et nombre affiché (3, 5, 10 meilleures ou toutes) |
| Enchaîner des côtes dans une boucle | ✅ Rennes et Nantes Métropole | Côtes → Boucle : distance, nombre de côtes, D+ visé, sans route, sans route passante |
| Export GPX vers la montre | ✅ | côte, séance et boucle ; s'importe dans Garmin Connect, Coros, Suunto, Strava |
| Sans réseau | ✅ web / 🟡 téléphone | version web : « Garder cette zone » garde côtes, boucles avec profil d'altitude, points d'eau, carte vectorielle (vérifié serveur coupé, `scripts/audit_hors_ligne.js`) ; à essayer sur un vrai téléphone en mode avion. Appli Android : carte seulement |
| Mes temps sur une même côte | ✅ | détail d'une côte → Mes passages (chrono pied → sommet, FC, record, m/h) |
| Sécurité (route fréquentée) | ✅ | trafic BD TOPO (importance, vitesse, voies) : badge ⚠, filtre, explication |
| Chercher un lieu, préparer à l'avance | ✅ | 35 000 communes sans réseau, adresses IGN, lieux récents |
| La séance, pas la côte (« 8 × 400 m à 10 % ») | ✅ | Côtes → Séance : 3 endroits, départ / arrivée de la portion, durée, GPX |
| Préparer ma course près de chez moi | ✅ | Course → Prépa : passages-clés du GPX et côte équivalente + répétitions |
| Les descentes | ✅ | Côtes → Descentes (et séances en descente) |
| Prévisions à mon allure | ✅ | allure apprise par tranche de pente dans mes GPX (S'entraîner → Mes progrès) ; Course → « À ton allure » |
| Plus d'onglets, bien rangés | ✅ | 5 onglets en bas + menu ☰ par catégorie (Explorer, S'entraîner, Courses, Moi, Infos) |
| Nutrition visible | ✅ | onglet à part entière, aussi sans GPX (pour une durée) |
| Courses dans le coin | ✅ France / 🟡 monde | « Courses à venir » : ≈ 400 courses à pied (trail et route) en France (DATAtourisme + OpenAgenda, Licence Ouverte, chaque lundi). Où : ville (« À Rennes », « Autour de Rennes ≤ 30 km », « Ailleurs en Bretagne »), département ou région ; liste ou carte ; filtres période, trail/route, format (5 km… ultra), tri ; « Préparer le 10 km » ouvre le plan. Couverture inégale selon les offices de tourisme (ex. 4 courses en Ille-et-Vilaine, 13 en Loire-Atlantique) : voir § 2.6 |
| Trouver sa course, plan personnalisé | ✅ | Course : par nom (catalogue de référence), par format (« trail 30 km 1500 m ») ou GPX ; questionnaire (niveau, séances, volume, objectif, date) ; plan semaine par semaine dont chaque séance ouvre l'endroit où la faire |
| Sortie sur mesure (« 2 h sur du plat ») | ✅ | S'entraîner → Sortie : durée ou distance, plat / vallonné / avec côtes, chemins, GPX |
| Côtes seulement après la recherche | ✅ | Côtes : « Que cherches-tu ? » puis les résultats |
| Points d'eau, position partagée, état des sentiers | ✅ points d'eau ; ✅ prévenir un proche, position en cas de problème (SMS, 112, 114) ; 🔜 état des sentiers | voir 3.2 et `docs/retours-16-12.md` |
| Ponts, tunnels, autoroutes | ✅ | exclus du calcul des pentes depuis le début (BD TOPO `position_par_rapport_au_sol`, natures) |
| Données qui partent sans le savoir | ✅ aujourd'hui | tout reste sur le téléphone ; à garder avec les comptes (voir 2.4) |

### Appli web en ligne (PWA)

En ligne sur https://trail-cotes.pages.dev, publiée par GitHub à chaque changement et chaque jour
(workflow « Appli web en ligne », secrets Cloudflare en place). Installable sur l'écran d'accueil ;
s'ouvre sans réseau, et « Garder cette zone » met côtes, boucles, points d'eau et carte de côté
(vérifié par `scripts/audit_hors_ligne.js`, serveur coupé).

### Ce qui limite encore

- **Côtes : toute la France** (≈ 2,07 millions de côtes, 36 805 tuiles de 4 km, terminé le
  03/11), servies par département sur le site de l'appli.
- **Boucles : réseau de toute la France** (terminé le 03/11) (workflow « Réseau des boucles
  (France) », mêmes tuiles, publié par blocs de 12 km dans /reseau/). L'appli charge seulement les
  blocs à la distance utile pour la boucle demandée. Les données de Rennes et Nantes embarquées ont
  été retirées le 03/11 (appli deux fois plus légère) : il faut une connexion pour charger une zone.
- **Hors réseau** : tout marche dans une zone gardée, profil d'altitude des boucles compris (16/12 :
  tuiles d'altitude IGN RGE ALTI gardées avec la zone, ≈ 25 Mo, D+ à moins de 2 % du service en
  ligne ; voir `docs/retours-16-12.md`). ✅ Appli téléphone (22/12) : même « Garder cette zone » (données dans le dossier de l'appli, carte en pack MapLibre, altitudes comprises).
- **Météo et offre payante** : l'API gratuite d'Open-Meteo est réservée à un usage non commercial
  (https://open-meteo.com/en/terms). Tant que rien n'est payant, tout va bien. **Avant d'activer
  Trail-côtes+**, à faire par toi : soit l'abonnement Open-Meteo (usage commercial), soit une clé
  gratuite Météo-France (portail-api.meteofrance.fr, Licence Ouverte) que l'on branchera derrière une
  fonction Cloudflare (la clé ne doit pas être dans l'appli). Le code ne change qu'à un endroit :
  `app/src/calcul/meteo.ts` (`urlOpenMeteo`, `lireOpenMeteo`).
- **Minutes GitHub Actions** (23/12) : le dépôt est privé, 2 000 minutes par mois sur un compte gratuit ;
  quota atteint le 21/12. Réglages : calculs France seulement à la demande ou à une nouvelle édition
  BD TOPO, Côtes Rennes seulement quand le calcul des côtes change, APK une fois par nuit si l'appli a
  changé, points d'eau tous les 3 mois (relance automatique limitée à 3), calendrier des courses et
  publication du site (horaires SNCF) le lundi, APK seulement à la demande (Actions → « Appli Android à
  installer » → Run workflow), dépendances npm en cache, plus de compilation web en double dans les tests.
  Calculs France lançables sur quelques départements (input `departements`), relances limitées aux
  départements incomplets. Attendu : ≈ 250 à 350 min par mois, plus ≈ 3 min par envoi de code.
- **Pas de serveur** : pas de compte, pas de classement entre coureurs. ✅ Changement de téléphone
  (21/12) : « Sauvegarder mes données » crée un fichier que le coureur garde lui-même (Fichiers,
  Drive, mail), « Restaurer » le relit, aussi depuis le premier écran (« J'ai une sauvegarde »).
  Mon monde → Mon coureur → Mes données. Format : `app/src/calcul/sauvegarde.ts`.
- **Appli téléphone** : une APK de test Android se fabrique à la demande (Actions → workflow « Appli Android
  à installer (APK de test) » → Run workflow) ; depuis le 22/12 elle a la même carte vectorielle et les mêmes zones gardées que le web.
- La difficulté technique d'un sentier (racines, cailloux) n'existe dans aucune donnée publique :
  elle viendra des retours des coureurs.

---

## 2. Ce que TU dois faire

Dans l'ordre. Je te prépare tout le reste (configuration, textes, captures).

### 2.1 Tout de suite (gratuit)

1. **Essayer l'appli sur ton téléphone Android** : sur le téléphone, connecté à GitHub, ouvrir le
   dépôt → **Releases** → « Appli Android de test » → `trail-cotes.apk` →
   ouvrir le fichier et autoriser l'installation depuis le navigateur. Une nouvelle version se fabrique avec *Actions* → « Appli Android à installer »
   → *Run workflow*. (Sur iPhone, il faut le compte Apple : voir 2.2.)
2. **Créer un compte Expo** sur expo.dev, puis un *access token* (Settings → Access tokens) et
   l'ajouter dans GitHub : dépôt → Settings → Secrets and variables → Actions → *New repository
   secret* → nom `EXPO_TOKEN`. Il sert aux versions iPhone et aux stores (workflow « Appli iPhone
   et stores (EAS) »).
3. **Trouver 12 testeurs traileurs** (Mathieu, Théo, ton club). Google l'exige : un compte
   développeur personnel doit faire tester l'appli à **au moins 12 personnes pendant 14 jours**
   avant de pouvoir la publier.

### 2.2 Avant la publication (≈ 120 € la première année)

| Quoi | Coût | Pourquoi |
|---|---|---|
| Apple Developer Program (developer.apple.com) | 99 $ / an | obligatoire pour l'iPhone (TestFlight puis App Store). Ensuite : App Store Connect → Utilisateurs et accès → Intégrations → créer une clé API, et l'ajouter en secrets GitHub (`EXPO_ASC_KEY_ID`, `EXPO_ASC_ISSUER_ID`, `EXPO_ASC_API_KEY` = contenu du .p8, `EXPO_APPLE_TEAM_ID`) |
| Google Play Console (play.google.com/console) | 25 $ une fois | obligatoire pour Android ; pièce d'identité demandée |
| Nom de domaine (ex. trailcotes.fr) | ≈ 10 € / an | site, adresse mail de contact, page de confidentialité |

Les deux stores demandent ton identité (ou celle d'une société), une adresse et un téléphone.

### 2.3 Nom et identité

- Vérifier que le nom est libre : base des marques sur **data.inpi.fr** (et les stores). Déposer
  la marque coûte ≈ 190 € (1 classe) : utile si l'appli marche, pas urgent.
- Icône (1024 × 1024), écran de démarrage, captures pour les stores : je les prépare.

### 2.4 Juridique (avant d'ouvrir les comptes et les cadeaux)

- ✅ **Politique de confidentialité** et **mentions légales** (23/12) : dans l'appli (Mes données, et
  dès le premier écran) et en ligne (https://trail-cotes.pages.dev/confidentialite, l'adresse à donner
  aux stores), même texte (`app/src/calcul/confidentialite.ts`). « Effacer toutes mes données » ajouté.
  Réponses aux formulaires des stores : `docs/stores-confidentialite.md`. **À toi** : compléter
  l'éditeur (nom, adresse, contact), relecture par un juriste conseillée avant l'offre payante.
- **RGPD** : la position est une donnée personnelle, la **fréquence cardiaque peut être une
  donnée de santé** (régime renforcé). Règle simple, qui répond à « des données qui partent
  sans le savoir » : tout reste sur le téléphone par défaut ; rien n'est envoyé sans un choix
  explicite (classement, partage de position), hébergement en Europe.
- **Cadeaux de fin d'année** : c'est un jeu-concours. Il faut un règlement (gratuit, sans
  obligation d'achat, dotations, modalités) ; le dépôt chez un commissaire de justice n'est plus
  obligatoire mais protège en cas de litige.
- **Encaisser de l'argent** (abonnement) : il faut un statut, la micro-entreprise suffit au
  début. Apple et Google prennent 15 % (programmes « petites entreprises »).

### 2.6 Calendrier de toutes les courses (avec dates d'inscription)

Fait sans partenariat : **« Courses à venir »** lit deux sources ouvertes et légales (Licence
Ouverte 2.0, réutilisation commerciale permise en citant la source) :
- **DATAtourisme** : les événements saisis par les offices de tourisme, export quotidien sur
  data.gouv.fr ; environ 320 courses à pied à venir (trails, marathons, foulées, corridas…) ;
- **OpenAgenda** : agendas publics des communes et associations ; une vingtaine de plus.
Workflow « Calendrier des courses » chaque lundi, script `scripts/courses_ouvertes.py`.

Ce qui manque encore, et comment l'obtenir :
1. **Plus de courses françaises, gratuitement** : demander aux organisateurs et aux offices de
   tourisme de publier leur course sur OpenAgenda ou dans leur base touristique : elle apparaît
   alors dans l'appli. Une clé API DATAtourisme (gratuite, formulaire sur datatourisme.fr) donnerait
   des champs plus riches (tarifs, réservation) : **à demander par toi**, puis secret
   `DATATOURISME_CLE` dans GitHub.
2. **Dates d'ouverture des inscriptions et courses du monde** : seulement par partenariat (ITRA,
   UTMB World, plateformes d'inscription comme njuko) : démarche commerciale **à faire par toi**.
3. **Ouvrir l'appli aux organisateurs** : un formulaire où ils déclarent leur course (je le
   construis avec les comptes en ligne, étape 3.1).

### 2.5 Décider

- **Modèle** : gratuit (côtes, recherche, nutrition) + abonnement (séances, boucles, prépa de
  course, hors ligne complet, comparaison de passages) ? Ce que tes testeurs diraient payer est la
  meilleure réponse.

---

## 3. Ce qu'il reste à construire

### 3.1 Étape 1 — une vraie appli de test (2 à 4 semaines)

- ✅ **Version installable Android** : APK fabriqué sur GitHub (workflow « Appli Android à
  installer », ≈ 15 min), publié dans la release « apk » ; icône et écran de démarrage, permissions
  minimales expliquées en français.
- **iPhone et stores** : workflow EAS prêt, attend les comptes (2.1 et 2.2). Identifiant choisi :
  `fr.trailcotes.app` (à changer avant la première publication si le nom change).
- ✅ **Couverture : toute la France** (métropole, Corse et outre-mer) : 36 805 carrés de 4 × 4 km,
  2 066 485 côtes et le réseau des boucles (20 millions de tronçons), calculés par les workflows
  « Précalcul des côtes (France) » et « Réseau des boucles (France) » (16 machines GitHub en
  parallèle, reprise automatique) ; rangés par département dans les releases « donnees-cotes » et
  « donnees-reseau », l'appli ne charge que le département utile. Relancer ces workflows pour
  mettre à jour les données (BD TOPO change chaque trimestre).
- **Base géographique** : les côtes et le réseau dans une base (PostgreSQL + PostGIS, ou
  Supabase hébergé en Europe) ; l'appli ne télécharge que la zone utile et la garde pour le hors
  ligne.
- ✅ **Hors connexion (version web)** : l'appli s'ouvre sans réseau (service worker) ; les côtes,
  boucles, points d'eau et la carte déjà consultés restent disponibles ; bouton « Garder cette zone
  hors connexion » (côtes à 40 km, boucles jusqu'à 30 km, carte à 5 km) ; bandeau « hors connexion ».
  Appli native (22/12) : tout se garde aussi (src/zoneNative.native.ts).
- **Carte hors ligne** : « Télécharger cette zone » (tuiles Plan IGN de la zone, quelques dizaines
  de Mo). Sur le web, la zone gardée prend la carte vectorielle (style, symboles, polices, tuiles
  z10 à 16 dans 5 km). ✅ Appli téléphone (22/12) : pack hors ligne MapLibre Native. Reste : rotation, relief.
  Pour régénérer le style après un changement de l'IGN : relancer le workflow « Carte IGN
  (échantillon) », puis `python3 scripts/style_carte.py resultats/carte_ign/…/standard.json
  app/public/carte/style.json`.
- **Comptes** (Supabase Auth : e-mail, Apple, Google) pour la sauvegarde et le classement.
- **Suivi des plantages** (Sentry) et mesures d'usage anonymes, hébergées en Europe.

### 3.2 Étape 2 — ce qui fait revenir chaque semaine

- ✅ **Prévisions à mon allure** : allure réelle par tranche de pente (−20 % … +25 %) apprise des GPX,
  utilisée partout (côtes, séances, boucles, plan, Jour J) ; écart prévu / couru sur chaque sortie importée
  (voir `docs/retours-08-12.md`).
- ✅ **Points d'eau** : fontaines et robinets d'eau potable OpenStreetMap (toute la France, mis à
  jour chaque mois) sur la carte de la boucle, avec le km de passage, le caractère saisonnier et la
  date de dernière vérification ; ajoutés au GPX pour la montre ; sur la carte des côtes, ceux à
  moins de 300 m du pied ou du sommet (pour les répétitions).
- ✅ **Sécurité sans serveur** : prévenir un proche (heure de retour), suivi en direct par WhatsApp,
  Localiser ou la montre, position exacte en un geste par SMS en cas de problème, 112 et 114,
  retour au départ sans réseau (voir `docs/retours-16-12.md`).
- **Sécurité avec l'appli installée** : alerte si arrêt prolongé (demande la localisation en
  arrière-plan : à justifier auprès d'Apple et Google).
- **Signalements** des coureurs : boue, arbre tombé, chemin fermé, technicité réelle ; validés
  par les signalements suivants.
- **Calendrier des courses** : sans recopier d'autres sites (interdit) ; inscription des
  organisateurs eux-mêmes, ou partenariat / données ouvertes.
- ✅ **Séances marathon et trail variées** (19/12, idée de Théo) : la séance dure change chaque semaine selon
  le profil de la course (route, marathon, trail roulant, trail de montagne) : seuil, VMA, côtes longues,
  descentes, sortie longue avec fin à allure marathon (Pfitzinger), allures personnelles dans le titre
  (`src/calcul/seancesVariees.ts`). ✅ Crampes et ventre : Nutrition → « Crampes : ce qui marche vraiment »
  et « Entraîner ton ventre » au-delà de 2 h 30 (Schwellnus, Miller, ISSN, Jeukendrup).

### 3.3 Étape 3 — la France entière

- ✅ Précalcul de toute la France (côtes et réseau des boucles, terminé le 03/11).
- 🟡 **Mise à jour BD TOPO** (21/12, revu le 23/12) : deux fois par mois, le workflow « Mise à jour BD TOPO »
  lit la date de la dernière édition IGN (`scripts/edition_bdtopo.py`). Une nouvelle édition est
  **signalée** (avertissement, `edition_disponible.json`) mais **pas recalculée toute seule** : refaire
  toute la France coûte ≈ 50 000 min pour les côtes (≈ 36 800 tuiles × ≈ 80 s), plus le réseau des
  boucles, hors de portée des 2 000 min par mois d'un dépôt privé. Pour la faire : dépôt public (minutes
  illimitées), puis copier `edition_disponible.json` en `edition.json` dans les releases et lancer les deux
  calculs France ; chaque tuile est refaite, les anciennes données restent servies en attendant. Piste
  moins coûteuse : BD TOPO « différentiel » de l'IGN, pour ne refaire que les tuiles où des routes ont changé.
- ⚠️ **Incident du 21/12** : téléchargement raté de la base → recalcul « depuis zéro » → base partielle
  envoyée par-dessus la base complète. Côtes perdues en partie : Charente-Maritime (17 : 277 tuiles à
  refaire), Côte-d'Or (21 : 318), Dordogne (24 : 331). Corrigé : une base existante non téléchargée arrête
  tout. Reste : relancer « Précalcul des côtes (France) » avec `departements` = `17,21,24` (≈ 1 000 min).
- Classement par région, défis du mois, lots de fin d'année.
- Abonnement.

### 3.4 Design : ce qui changera le plus la perception

- ✅ **Une vraie identité** (20/12) : logo « la côte en couleurs » (la montée aux couleurs de pente de
  la carte), toutes les icônes générées depuis un seul dessin (`app/scripts/icones.mjs`), police
  Barlow Condensed (licence libre OFL) pour les titres et les gros chiffres, illustrations des écrans
  vides, logo dans les PDF. Charte : `docs/identite.md`. Reste à toi : vérifier puis déposer la
  marque à l'INPI.
- ✅ **Carte plein écran** (19/12, téléphone) : les côtes trouvées s'affichent sur une carte qui prend
  tout l'écran, barre de départ compacte posée dessus, liste dans un panneau qu'on tire vers le haut
  (3 crans ; toucher la poignée monte d'un cran). Ordinateur et tablette : carte et liste côte à côte
  comme avant. ✅ Boucles aussi (19/12) : la boucle choisie sur la carte plein écran, choix du parcours en
  haut, détail (profil, côtes, points d'eau, GPX, PDF) dans le panneau.
- ✅ **Animations et retours tactiles** (19/12) : vibration légère au choix d'une option, au cran du
  panneau et à la réussite (réglable dans Mon monde → Mon coureur, coupée si « réduire les animations ») ;
  fondu à chaque changement d'écran ; squelettes de chargement (météo, profil de la boucle).
  Safari sur iPhone ne vibre pas (le web n'y a pas accès) ; l'appli installée, si.
- ✅ **Mode sombre** (19/12) : réglage Auto (suit le téléphone) / Clair / Sombre dans Mon monde → Mon coureur ;
  carte vectorielle en version sombre (`scripts/style_carte.py --sombre`) ; contrastes vérifiés (tests
  `src/calcul/contraste.test.ts` et scan de chaque écran). Appli installée : le choix s'applique au prochain lancement.
- Tests avec 5 vrais coureurs, en les regardant utiliser l'appli sans rien expliquer.

---

## Vérifications automatiques

- `pytest -q` (scripts), `cd app && npm test` (calculs de l'appli), `npm run typecheck`.
- `scripts/audit_boutons.js` : clique chaque bouton de chaque écran sur la version web au format
  téléphone et signale toute erreur ou tout bouton sans effet.
