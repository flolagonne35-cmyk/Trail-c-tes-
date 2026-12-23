# Consignes pour Claude — Trail-côtes

## Règle : face à une limite, chercher une solution

Quand tu butes sur quelque chose (donnée manquante, service bloqué, limite d'une source, cas
non géré), ne te contente pas de le signaler comme « limite connue » :

1. Cherche d'abord si la donnée existe déjà dans ce qu'on a (champs BD TOPO, rapport du dernier
   run, autre ressource IGN). Lis le `rapport.json` : il garde un exemple de réponse brute.
2. Sinon, cherche une autre source ouverte et légale (IGN, data.gouv.fr, OpenStreetMap…).
   Jamais de scraping de sites tiers.
3. Implémente la solution, avec un repli propre si la source ne répond pas, et un test hors réseau.
4. Si aucune solution ne tient (coût, licence, précision), explique pourquoi et propose la
   meilleure alternative. Ne demande à l'utilisateur que si le choix change vraiment le résultat
   (par exemple une licence qui impose des obligations).

## Règle : penser comme le meilleur développeur d'appli, traileur de haut niveau

Chaque fonction est pensée et livrée comme dans une appli de sport professionnelle, utilisée par
des coureurs exigeants partout en France :

1. **Se renseigner avant de coder** : comment la chose fonctionne vraiment (science du sport,
   format de fichier, service, règle des stores). Citer la source dans le code ou la doc
   (ex. recommandations nutrition ACSM / ISSN).
2. **Chaque réglage s'explique** dans l'appli : à quoi il sert, sur quoi il agit, valeurs
   conseillées. Jamais un chiffre sans contexte.
3. **Vérifier de bout en bout avant de livrer** : tests hors réseau, puis la version web au
   format téléphone (Playwright) en cliquant **chaque bouton** de chaque écran
   (`scripts/audit_boutons.js` ou équivalent), sans erreur de page. Captures : vérifier d'abord par
   le texte (erreurs de page, éléments présents, ordre) ; n'ouvrir une image qu'en cas de doute
   visuel, une ou deux au plus par tâche (elles coûtent cher en tokens, demande de Florian 05/11).
4. **Penser au coureur sur le terrain** : sans réseau, montre GPS (export GPX), sécurité (routes
   fréquentées, ponts et tunnels qui faussent les pentes), données personnelles qui restent sur
   le téléphone sauf accord explicite.
5. **Penser à l'échelle nationale** : précalcul par département, base géographique, l'appli ne
   charge que le rayon utile.
6. **Dire à l'utilisateur ce qu'il doit faire lui-même** (comptes développeur, stores, juridique)
   et tenir à jour `docs/feuille-de-route.md`.

## Règle : GitHub Actions, sobriété avant tout (incident du 21-23/12/2026)

Le 21 et le 23/12, des envois sans réfléchir ont relancé plus de 200 tâches inutiles (calculs France
sans rien à calculer) : ≈ 14 $ facturés, quota épuisé, et des côtes perdues dans 3 départements. Le
dépôt est public depuis le 24/12 (minutes gratuites), mais la règle reste : machines et services IGN
sont partagés, et une erreur de calcul peut détruire des données.

1. **Avant chaque envoi** (`git push`) : lister les workflows qu'il déclenche (`on: push: paths` de
   `.github/workflows/*.yml` comparés aux fichiers modifiés) et estimer le coût (tâches × durée). Si
   un calcul lourd part (calculs France, points d'eau, Côtes Rennes), ne pas envoyer : changer le
   déclenchement ou demander d'abord à Florian.
2. **Un seul envoi par tâche**, à la fin, après les vérifications en local (tests, typage, lint,
   build web, Playwright). Jamais d'envoi « pour voir si la CI passe ».
3. **Calculs France** (`precalcul-france.yml`, `reseau-france.yml`) : jamais lancés sans l'accord de
   Florian, et toujours limités aux départements utiles (input `departements`). Un recalcul complet
   de la France (≈ 50 000 min) ne se lance que sur sa décision.
4. **Nouveau workflow ou workflow modifié** : déclenchement sur push ciblé (chemins précis, pas le
   fichier du workflow lui-même pour un calcul lourd), relances automatiques bornées (progrès réel,
   nombre maximum), matrices réduites au nécessaire, `concurrency` pour annuler les doublons.
5. **Après un envoi** : vérifier la liste des exécutions lancées
   (`gh api repos/flolagonne35-cmyk/trail-c-tes-/actions/runs?per_page=10`). Une exécution imprévue
   est annulée tout de suite (`gh api -X POST …/actions/runs/<id>/cancel`) et signalée à Florian.
6. **Données** : une étape qui envoie une base ou des fichiers dans une release vérifie d'abord
   qu'elle part bien de la version existante ; en cas de doute, elle s'arrête sans rien écraser.
7. **Dire le coût** : dans le compte rendu d'une tâche, indiquer ce que l'envoi a lancé sur GitHub
   (ou « rien »).

## Projet

- Scripts dans `scripts/`, tests hors réseau dans `tests/` (`pytest -q`), résultats écrits par
  GitHub Actions dans `resultats/`.
- Ce conteneur n'accède pas à `data.geopf.fr` : on valide sur les services réels via le workflow
  « Côtes Rennes (API IGN) », puis on lit `resultats/*/rapport.json`.
- Code et commentaires en français, comme l'existant.
- Services vérifiés en réel : altimétrie `ign_rge_alti_wld` (lots de 150 points, ~0,8 s par
  requête, champ `acc` sans intérêt) ; WFS `BDTOPO_V3:troncon_de_route` (BBOX en lat,lon
  EPSG:4326, coordonnées renvoyées en lon,lat).
