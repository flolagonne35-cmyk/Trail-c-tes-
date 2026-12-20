# Identité de Trail-côtes (20/12)

## Le logo

Une montagne dont la montée est tracée avec **les couleurs de pente de la carte** : sable (presque
plat), jaune (montée douce), orange (raide), jusqu'à un sommet blanc cerclé d'orange. Le logo dit ce
que fait l'appli : trouver la côte et sa pente.

- Dessin unique : `app/src/calcul/marque.ts` (grille 100 × 100). Toutes les icônes en sortent :
  `cd app && node --experimental-strip-types scripts/icones.mjs`.
- Fichiers produits : icône iOS (`assets/icon.png`, carré plein), Android adaptative (premier plan,
  fond, monochrome pour les icônes « thème » d'Android 13+), écran de démarrage, favicon, icônes PWA
  (`public/icone-192.png`, `icone-512.png`, `icone-maskable-512.png`, `apple-touch-icon.png`).
- Zones sûres vérifiées par un test (`marque.test.ts`) : cercle de 66 % pour Android
  ([guide Android](https://developer.android.com/develop/ui/views/launch/icon_design_adaptive)),
  80 % pour l'icône PWA « maskable » ([web.dev](https://web.dev/articles/maskable-icon)).
- Dans l'appli : `src/composants/Marque.tsx` (`Logo`, `NomMarque`, `Marque` = logo + nom), sur
  l'écran de première ouverture, la barre latérale (ordinateur) et l'en-tête des PDF.

## Le nom

« Trail·côtes » en Barlow Condensed ExtraBold italique, le point médian en orange (il rappelle le
sommet). En texte simple (stores, mails) : Trail-côtes.

## Couleurs

| Rôle | Couleur |
|---|---|
| Fond de l'icône, vert forêt nuit | `#1B2A22` |
| Montagne | `#2E4A3B` |
| Orange Trail-côtes (montée raide, boutons) | `#D9541E` |
| Montée douce | `#E8A33A` |
| Presque plat | `#F1E6CF` |

Les couleurs de l'interface (clair et sombre) sont dans `app/src/calcul/palettes.ts`, contrastes
vérifiés par `contraste.test.ts` (WCAG 2.1).

## Police

**Barlow Condensed ExtraBold** (droite et italique) pour les titres et les gros chiffres (kilomètres,
jours avant la course, chronos) : étroite et nette, faite pour la signalétique, elle se lit d'un coup
d'œil en courant. Le texte courant reste en police du système, plus lisible en petit.

- Licence : SIL Open Font License 1.1 (gratuite, usage commercial permis, à garder avec les fichiers :
  `app/assets/polices/OFL.txt`). Source : https://github.com/jpt/barlow
- Web : `public/polices/*.woff2` (≈ 23 Ko chacune), gardées hors réseau par le service worker.
  Téléphone : fichiers `.ttf` intégrés à la construction (plugin `expo-font` dans `app.json`).
- Dans le code : `SPORT` et `SPORT_ITALIQUE` (`src/theme.ts`).

## Illustrations

`src/composants/Illustration.tsx`, même langage que le logo (crêtes, montée orange), aux couleurs du
thème : « course » (pas encore de course : un sentier vers un drapeau) et « recherche » (rien trouvé :
une loupe sur les crêtes). Décoratives, cachées aux lecteurs d'écran.

## À faire par toi

1. **Vérifier que le nom et le logo sont libres** avant de les montrer largement : recherche gratuite
   sur [data.inpi.fr](https://data.inpi.fr) (marques françaises) et
   [TMview](https://www.tmdn.org/tmview) (marques européennes), classes 9 (logiciels, applis) et 41
   (sport, entraînement). Je ne peux pas le faire à ta place : le résultat engage juridiquement.
2. **Déposer la marque** si tu veux la protéger : INPI, ≈ 190 € pour une classe en ligne, + 40 € par
   classe en plus (tarifs INPI à vérifier le jour du dépôt). Dépôt au nom de la personne ou de la
   société qui exploitera l'appli.
3. Le nom de domaine `trailcotes.fr` (ou `.app`) si tu veux sortir de `pages.dev`.
