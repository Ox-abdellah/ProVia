# ProVia (v1.7.1)

Application Android de productivité pensée pour aider les élèves, les étudiants et toute personne qui veut structurer son temps d’étude ou de travail sans complication.

> **Développé par 0x.abdellah** — [GitHub](https://github.com/Ox-abdellah)

---

## Quel problème résout ProVia ?

Beaucoup d’élèves et d’étudiants rencontrent les mêmes blocages au quotidien :
- **Difficile d’estimer son vrai temps de révision :** on a l’impression d’avoir « passé la journée à travailler », alors que le temps effectif de concentration est souvent plus court.
- **Manque de régularité :** sans repère visuel ni objectif personnel clair, il est facile de reporter les séances.
- **Évaluation trompeuse :** un jour blanc après une bonne journée passe souvent inaperçu dans les outils classiques.
- **Peur de perdre son historique :** changer de téléphone ou réinstaller une application peut faire disparaître des semaines de suivi.

**ProVia** répond à cela avec un chronomètre natif, un suivi visuel clair et des sauvegardes maîtrisées par l’utilisateur.

---

## Fonctionnalités principales

- **Chronomètre natif & suivi des sessions :** démarre, mets en pause et cumule tes séances d’étude ou de travail tout au long de la journée.
- **Live Updates (compatibilité Android / Samsung Now Bar) :** garde un œil sur ta session en cours sans rouvrir l’application à chaque fois.
- **Parcours d’entrée & accueil personnalisé :** choix au premier lancement entre nouveau profil ou restauration de données existantes, avec prénom, objectif quotidien initial et écran d’accueil / guide réouvrable.
- **« Mon évolution » :**
  - Modification de l’objectif quotidien directement depuis la section.
  - Comparaison de la journée en cours avec l’historique et l’objectif pour un retour plus réaliste et motivant.
  - Graphiques et indicateurs pour visualiser la régularité et les records.
- **Thèmes & palettes de couleurs :** passage fluide entre modes clair et sombre avec plusieurs palettes harmonieuses.
- **Sauvegarde & restauration :**
  - **Bot Telegram (configuré par l’utilisateur) :** envoi et récupération de la dernière sauvegarde dans la discussion configurée.
  - **Dossier local :** export/import d’un fichier de sauvegarde dans un dossier choisi sur l’appareil.
  - **Planification quotidienne indépendante :** mise à jour automatique une fois par jour (à minuit ou à l’heure choisie) lorsqu’au moins un mode est actif.
  - **Réinitialisation d’usine :** remise à zéro complète avec écran d’avertissement avant confirmation.

---

## Installation (APK)

1. Télécharge l’APK de la version **1.7.1** depuis l’onglet **Releases** du dépôt.
2. Autorise l’installation depuis cette source sur ton appareil Android si nécessaire.
3. Installe l’application (la conservation des données locales dépend du maintien du même package `com.provia.app` et de la même clé de signature).

> Note : la publication du code source complet peut suivre dans une mise à jour ultérieure.

---

## Confidentialité & données

- Les données de progression sont stockées localement sur l’appareil.
- Pour Telegram, le jeton du bot et l’identifiant de discussion restent sous la responsabilité de l’utilisateur ; les sauvegardes exportées n’embarquent pas ces identifiants sensibles.
