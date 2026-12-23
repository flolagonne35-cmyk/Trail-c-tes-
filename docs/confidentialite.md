# Politique de confidentialité de Trail-côtes

Mise à jour : 23 décembre 2026. Adresse publique : https://trail-cotes.pages.dev/confidentialite

> Trail-côtes marche sans compte. Ton profil, tes sorties, ta fréquence cardiaque, tes courses et tes réglages restent sur ton téléphone : nous ne les recevons pas. Pour fonctionner, l'appli interroge des services publics (cartes, adresses, altitudes, météo) sans rien qui t'identifie. Le coach en ligne et la lecture de capture d'écran n'envoient quelque chose que si tu les utilises. Ni publicité, ni revente, ni traceur.

## Qui est responsable

[Nom de l'éditeur ou de la société], [Adresse postale]. Contact : [Adresse e-mail de contact].

Cette politique s'applique à l'appli Trail-côtes (Android, iPhone) et au site trail-cotes.pages.dev.

## Ce qui reste sur ton téléphone

Ces données sont enregistrées uniquement sur ton téléphone (ou dans ton navigateur pour la version web). Nous ne les recevons pas, nous ne pouvons pas les lire.

- ton profil : prénom ou pseudo, avatar (taille, poids et silhouette si tu les règles), équipement, points ;
- tes sorties importées (fichiers GPX : trace, horaires, altitudes, fréquence cardiaque si ta montre l'enregistre) et les chiffres lus sur tes captures ;
- ton questionnaire et ton plan d'entraînement, tes courses et leur check-list, tes chronos ;
- tes tests de pesée et ton profil de sel (nutrition) ;
- tes lieux récents et favoris, ton point de départ ;
- la conversation avec le coach ;
- tes réglages (thème, vibrations, coach en ligne) et les zones gardées hors réseau.

## Ta fréquence cardiaque et ton poids

La fréquence cardiaque de tes sorties est une donnée de santé au sens du RGPD (article 9). Elle sert seulement à calculer, sur ton téléphone, tes allures et tes zones d'effort ; elle n'est jamais envoyée, ni au coach en ligne, ni à personne. Il en va de même pour ton poids.

## Ce qui est envoyé, à qui, et pourquoi

Sans compte ni identifiant. Comme pour tout site, ces services voient l'adresse IP de la connexion.

| Quand | Ce qui part | À qui | Pourquoi |
|---|---|---|---|
| La carte s'affiche | les carrés de carte de la zone regardée | IGN (Géoplateforme, France) | dessiner le Plan IGN |
| Tu cherches une adresse | le texte tapé et ta position arrondie au kilomètre | IGN (géocodage) | trouver l'adresse, en proposant d'abord les plus proches |
| Tu ouvres une côte, un trajet | la position du pied de la côte et ton point de départ | IGN (géocodage, itinéraire) | adresse, trajet en voiture et à pied |
| Tu importes le GPX d'une course | les points du parcours (pas tes sorties) | IGN (altimétrie) | altitudes du parcours |
| Écran d'accueil, Jour J | une position arrondie à ≈ 5 km (et l'altitude arrondie à 50 m) | Open-Meteo | la météo |
| Tu cherches des côtes, des boucles | le nom des fichiers de la zone (département, bloc de 12 km) | le site Trail-côtes (hébergé par Cloudflare) | charger les données de la zone |
| Coach en ligne, si tu l'actives | tes messages et un résumé de ton entraînement (voir plus bas) | Cloudflare Workers AI | répondre à tes questions |
| Tu fais lire une capture d'écran | l'image, réduite | Cloudflare Workers AI | lire les chiffres de la capture |

## Ce qui ne part jamais

- tes sorties, leurs traces GPS et ta fréquence cardiaque ;
- ton prénom, ton poids, ta position exacte ;
- le contenu de ta sauvegarde (le fichier, c'est toi qui le gardes).
- Les boucles, les séances, la nutrition, la recherche de ville et les calculs d'allure se font sur le téléphone.

## Le coach

Le coach intégré répond sur ton téléphone, à partir de ton programme : rien n'est envoyé.

Le coach en ligne est facultatif, et c'est toi qui l'actives sur l'écran du coach. Une intelligence artificielle ouverte (Gemma de Google ou Llama de Meta), hébergée par Cloudflare, reçoit tes messages et un résumé de ton entraînement : course visée, niveau, séances et volume par semaine, records et allures, jours pour courir, relief, blessure récente (oui ou non), programme de la semaine. Tu peux lire ce résumé mot pour mot sur l'écran du coach. Ni ton prénom, ni ta position, ni tes traces, ni ta fréquence cardiaque n'en font partie.

Cloudflare ne garde pas les messages envoyés au modèle et ne s'en sert pas pour entraîner de modèle. Pour partager équitablement le quota gratuit, notre serveur compte les messages par adresse IP et par jour ; ce compteur s'efface tout seul en deux jours au plus.

« Demander à mon IA » ouvre ChatGPT, Claude ou Le Chat avec ta question déjà écrite : c'est toi qui l'envoies, avec ton compte, selon les conditions de ce service.

N'écris pas d'informations médicales précises au coach : ses réponses peuvent être fausses et ne remplacent pas un médecin.

## La lecture de capture d'écran

Quand tu ajoutes la capture d'une sortie (Strava, Garmin…) ou du profil d'une course, l'image réduite est lue par une intelligence artificielle ouverte (Mistral Small) hébergée par Cloudflare, qui renvoie les chiffres. L'image n'est ni gardée ni journalisée. Une capture peut montrer ton nom ou une carte de ton parcours : recadre-la si tu préfères, ou saisis les chiffres à la main.

## Ta position

L'appli demande ta position seulement quand elle est ouverte, pour trouver les côtes et les boucles autour de toi, te ramener au départ et préparer un message d'aide. Tu peux refuser : cherche alors une ville ou une adresse. L'appli ne suit pas ta position en arrière-plan.

« Prévenir un proche » et « En cas de problème » préparent un SMS ou un message avec ta position : c'est toi qui l'envoies, depuis ton application de messages, à qui tu choisis.

## Hébergement, sous-traitants et transferts

- IGN, Institut national de l'information géographique et forestière (France) : cartes, adresses, itinéraires, altitudes. Conditions : cartes.gouv.fr.
- Open-Meteo : prévisions météo. Conditions : open-meteo.com.
- Cloudflare, Inc. (États-Unis) : hébergement du site et des fichiers de données, coach en ligne et lecture de capture. Les traitements peuvent avoir lieu hors de l'Union européenne ; Cloudflare est certifié au Data Privacy Framework UE–États-Unis et applique les clauses contractuelles types de la Commission européenne.
- La carte de l'appli (MapLibre) ne renvoie aucune mesure d'usage.

## Pourquoi nous avons le droit (bases légales)

- faire fonctionner ce que tu demandes (carte, adresse, météo, données de la zone) : l'exécution du service que tu utilises ;
- coach en ligne et lecture de capture : ton consentement, donné en l'activant ou en ajoutant l'image, retirable à tout moment ;
- compteur anti-abus du coach : notre intérêt légitime à partager un quota gratuit.

## Combien de temps

- sur ton téléphone : tant que tu ne les effaces pas, ou jusqu'à la désinstallation ;
- compteur du coach en ligne : deux jours au plus ;
- messages au coach, captures : pas conservés après la réponse ;
- journaux techniques de l'hébergeur et des services publics : selon leurs propres règles.

## Stockage sur ton appareil

L'appli range tes données et les zones gardées dans la mémoire du téléphone ou du navigateur. Ce stockage sert uniquement au fonctionnement de l'appli : il n'y a ni cookie publicitaire, ni mesure d'audience, ni traceur.

## Tes droits

Tes données étant sur ton téléphone, tu les gardes en main : Mon monde → Mon coureur → « Mes données » pour les sauvegarder dans un fichier ou tout effacer d'un geste (« Effacer toutes mes données », zones gardées comprises). Désinstaller l'appli supprime aussi tout. Tu peux désactiver le coach en ligne d'un geste et effacer sa conversation.

Tu as un droit d'accès, de rectification, d'effacement, d'opposition et de limitation sur les rares données qui passent par nos serveurs (RGPD, articles 15 à 21) : écris à [Adresse e-mail de contact]. Tu peux aussi saisir la CNIL (cnil.fr).

## Moins de 15 ans

Le coach en ligne et la lecture de capture demandent ton accord : avant 15 ans, il faut aussi celui d'un parent (loi Informatique et Libertés, article 45).

## Changements

Si l'appli envoie un jour autre chose (comptes, classements, signalements), cette page sera mise à jour avant, et l'appli te le dira. Les comptes resteront facultatifs.

## Mentions légales

- Éditeur : [Nom de l'éditeur ou de la société], [Adresse postale], [Adresse e-mail de contact]. Directeur de la publication : [nom].
- Hébergeur du site et des données : Cloudflare, Inc., 101 Townsend St, San Francisco, CA 94107, États-Unis (cloudflare.com).
- Données cartographiques : © IGN, Licence Ouverte Etalab 2.0. Points d'eau : © contributeurs OpenStreetMap (ODbL). Météo : Open-Meteo (CC BY 4.0). Sources détaillées dans l'appli : Mon monde → Mon coureur → « Mes données ».
