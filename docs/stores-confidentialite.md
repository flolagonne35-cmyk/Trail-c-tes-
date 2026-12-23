# Formulaires de confidentialité des stores — réponses préparées (23/12/2026)

À recopier quand tu créeras les fiches (comptes développeur Google et Apple). Réponses tirées de la
politique (`app/src/calcul/confidentialite.ts`, page publique https://trail-cotes.pages.dev/confidentialite).
À relire : les formulaires changent, et c'est toi qui déclares.

## Google Play — « Sécurité des données »

Référence : https://support.google.com/googleplay/android-developer/answer/10787469

- **Adresse de la politique de confidentialité** : https://trail-cotes.pages.dev/confidentialite
- **L'appli collecte ou partage-t-elle des données ?** Oui (des données quittent le téléphone pour
  faire fonctionner certaines fonctions), toutes **chiffrées en transit** (HTTPS).
- **Suppression** : pas de compte ; rien n'est gardé sur nos serveurs ; « Effacer toutes mes
  données » dans l'appli (Mon monde → Mon coureur → Mes données).

| Type de données (Google) | Collectée ? | Pourquoi | Facultatif ? | Traitement éphémère ? |
|---|---|---|---|---|
| Position approximative | Oui (météo ≈ 5 km, recherche d'adresse ≈ 1 km) | Fonctionnalités de l'appli | Oui (on peut refuser la position) | Oui |
| Position exacte | Oui (point de départ envoyé au calcul d'itinéraire IGN) | Fonctionnalités de l'appli | Oui | Oui |
| Photos | Oui, si tu fais lire une capture | Fonctionnalités de l'appli | Oui | Oui |
| Autres messages dans l'appli | Oui, si tu actives le coach en ligne | Fonctionnalités de l'appli | Oui | Oui |
| Santé et activité physique | **Non** (fréquence cardiaque, sorties : restent sur le téléphone) | — | — | — |
| Infos personnelles, contacts, identifiants | **Non** | — | — | — |

Partage avec des tiers : les services appelés (IGN, Open-Meteo, Cloudflare) traitent la demande
pour fournir la fonction ; à déclarer « non partagé » si Google les considère comme prestataires,
sinon « partagé, fonctionnalités de l'appli ». Pas de publicité, pas d'analyse d'audience.

## App Store — « Confidentialité de l'app »

Référence : https://developer.apple.com/app-store/app-privacy-details/

- **Suivi (tracking)** : Non.
- **Données collectées, non associées à ton identité** : Position (approximative et exacte),
  Photos (capture lue), Autre contenu utilisateur (messages au coach en ligne). Usage :
  fonctionnalités de l'appli. Aucune n'est associée à une identité (pas de compte).
- **Santé et forme** : non collectées.
- **Politique de confidentialité** : https://trail-cotes.pages.dev/confidentialite

## Ce qu'il te reste à faire

1. Compléter l'éditeur dans `app/src/calcul/confidentialite.ts` (`EDITEUR` : nom ou société,
   adresse postale, e-mail de contact) et le directeur de la publication (mentions légales), puis
   `cd app && node --experimental-strip-types scripts/confidentialite.mjs`. Tant que ce n'est pas
   fait, les crochets restent visibles : ne pas soumettre aux stores ainsi.
2. Le faire relire si possible (juriste, ou un modèle CNIL) avant l'offre payante.
3. Recopier les réponses ci-dessus dans les formulaires des stores.
