# Retours du 01/12 — Ma course et le plan d'entraînement

| # | Retour de Florian | Ce qui est fait |
|---|---|---|
| 1 | « Je dois trouver ma course avant de faire mon plan, alors que je l'ai déjà en tête » | Bouton « J'ai déjà ma course en tête » en haut de Trouver, et formulaire direct dans Mon plan et Jour J quand aucune course n'est choisie : nom (facultatif), date, distance, D+. On arrive sur Mon plan. |
| 2 | « Quand » : chiffres en vert, plus d'aération, raccourcis plus serrés | Dates affichées comme les autres champs (« 1 déc. 2026 », même encre), le calendrier s'ouvre d'un appui ; « Du » et « Au » en deux colonnes ; un filet et plus d'espace entre les questions ; raccourcis plus serrés. |
| 3 | « Ne me fais pas chier pour le format de la date » | Toutes les dates à écrire acceptent tout : 15/06/2027, 15-06-27, 15.6.2027, 15062027, 2027-06-15, « 15 juin 2027 », « 15 juin ». La date comprise s'affiche en toutes lettres dessous. Testé hors réseau (`calendrier.test.ts`). |
| 4 | Valider une course (Mes courses, UTMB…) envoie au Jour J au lieu de Mon plan | « Préparer » (Mes courses, fiche course, accueil « Ma prochaine course », course écrite) ouvre **Mon plan**. Une course de « Mes courses » devient bien la course du plan. |
| 5 | « Je veux créer un plan en combien de temps ? 8, 10, 12, 16 semaines » | Question « Ton plan en combien de semaines ? » : durée conseillée (et pourquoi), 8/10/12/16/20/24 semaines, ou ton nombre. Si la course est plus proche, le plan prend ce qui reste et le dit. |
| 6 | Pas moyen de supprimer ou réinitialiser sa course | « Changer ou supprimer » sur l'en-tête de la course, avec confirmation : course, plan et réponses effacés (Mes courses reste). |
| 7 | « Si je veux faire 100 km par semaine, il faut m'aiguiller » | Champ « km par semaine à atteindre » : l'appli dit si c'est cohérent, trop haut pour la course, ou trop rapide depuis ton volume actuel (+ 10 %/semaine), et ce qu'elle conseille. Si tes séances ne suffisent pas pour ce volume, elle le dit (« ajoute une séance »). |
| 8 | « Pourquoi 6 mois ? Pourquoi beaucoup de semaines à 100 km et pas une semaine plus importante ? » | Durée expliquée (repères Pfitzinger/Douglas, Koop ; temps de montée du volume). Le volume monte désormais par paliers jusqu'à **une semaine la plus chargée**, juste avant l'affûtage (badge « ▲ la plus chargée »), au lieu de plafonner des semaines durant. En ultra, une 2e sortie longue la veille de la grande (enchaînement). |

Sources ajoutées dans « Comment ce plan est construit » : Pfitzinger et Douglas, *Advanced Marathoning* ; Koop, *Training Essentials for Ultrarunning* ; Bompa et Haff, *Periodization*.
