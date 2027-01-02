# ProVia

[English](README.md) | [العربية](README.ar.md) | **Français**

> Application Android de productivité pensée pour les étudiants — en particulier les **candidats au baccalauréat au Maroc** (طلاب الباكالوريا بالمغرب) : chronomètre circulaire, objectif quotidien, programme de révision, suivi honnête de la progression, notifications intelligentes, widgets d'écran d'accueil et sauvegardes que vous maîtrisez.

[Télécharger l'APK](https://github.com/Ox-abdellah/ProVia/releases/download/v2.0.1/ProVia-2.0.1.apk) · [Version v2.0.1](https://github.com/Ox-abdellah/ProVia/releases/tag/v2.0.1) · [GitHub @Ox-abdellah](https://github.com/Ox-abdellah)

---

## Introduction

**ProVia** est une application Android de productivité conçue en priorité pour les **candidats au baccalauréat au Maroc (طلاب الباكالوريا بالمغرب)**. Elle les aide à organiser leurs révisions, à mesurer leur temps réel de concentration au lieu de l'estimer et à rester sur la bonne voie jusqu'à l'examen national. Elle convient aussi aux autres étudiants et apprenants autonomes : un chronomètre circulaire natif, un objectif quotidien personnel, un programme de révision adaptatif avec assistant de configuration en darija, des graphiques clairs par semaine et par mois et un retour direct montrent ce qui a réellement été accompli — et ce qu'il reste possible de faire aujourd'hui.

L'application se compose d'une **interface web locale** (`www/index.html`, avec des fichiers modulaires `www/css/` et `www/js/`) intégrée dans une **coque Android native en Java**. Les données d'étude restent sur l'appareil. Les seules requêtes externes sont les sauvegardes et restaurations facultatives vers un bot Telegram ou un dossier local choisi par l'utilisateur.

- **Version actuelle :** `2.0.1` (`versionCode` 25)
- **Package :** `com.provia.app`
- **Langues de l'interface :** français et darija marocaine
- **Plateforme :** Android 8.0+ (API 26+)

---

## Fonctionnalités principales

- **Chronomètre d'étude natif** — chronomètre circulaire avec démarrer, pause/reprendre et arrêter ; le temps écoulé reste visible dans une notification persistante (titre vivant à la seconde tant que l'écran est allumé, repli sur le chronomètre natif du système et Now Bar en pause) et est restauré après un redémarrage. Compatible avec les **Live Updates** et la Now Bar sur Android 16+ / Samsung lorsque l'appareil le prend en charge.
- **Widget d'écran d'accueil** — un seul widget adaptatif et redimensionnable **ProVia complet** réunissant le temps du jour/chronomètre vivant, l'anneau d'objectif, la courbe 7 jours et la liste interactive des leçons de la semaine (**Compris** / **Exos**). Sa hauteur contrôle la mise en page : le graphique s'adapte et la liste affiche de 0 à 8 lignes (masquée quand le widget est court ou tant que Mon programme n'est pas configuré). Il suit votre historique d'étude, votre objectif quotidien, votre palette clair/sombre active et votre programme de révision, reprend les libellés **Leçon** ou **Unité** du programme, passe au chronomètre vivant pendant une session et ouvre ProVia au toucher. Il remplace les anciens widgets séparés **ProVia** et **Mes leçons**.
- **Mon programme — programme de révision pour le baccalauréat marocain** — un plan adaptatif qui va de la semaine en cours à la date de fin choisie et décompte les jours avant l'examen national (par défaut le 1er juin 2027, modifiable). Il couvre **PC, Maths, SVT, Anglais et Philo** avec une **configuration compacte en darija** intégrée au formulaire de premier lancement (leçons/unités déjà connues par matière, puis dates de fin prédéfinies ou personnalisée ; possibilité de passer et compléter plus tard depuis la carte Mon programme). Les semaines sont générées automatiquement, les semaines de Ramadan sont allégées de moitié et les libellés sont **Leçon** ou **Unité** selon la matière. Objectifs hebdomadaires, report des leçons en retard, cases **Compris** / **Exercices**, anneaux de progression par matière, vues semaine et mois, sélecteur de date de fin et rééquilibrage automatique sont inclus ; les programmes 1.12 existants conservent leur progression. Le programme est enregistré localement, inclus dans les sauvegardes et synchronisé avec le widget.
- **Objectif quotidien** — réglable de 30 minutes à 16 heures, avec anneau de progression, rappels d'objectif et état de fin de journée explicite.
- **Mode concentration (Android)** — « Ne pas déranger » automatique en option : après avoir accordé l'accès « Ne pas déranger » d'Android, le démarrage du chronomètre coupe le son multimédia et active le mode Ne pas déranger, puis restaure vos réglages précédents à la pause ou à l'arrêt. L'interrupteur se trouve dans le menu principal.
- **Historique hebdomadaire et mensuel** — navigation entre les mois, sélecteur de semaines S1–S5 déplaçable avec indicateur Liquid Glass permanent, barres hebdomadaires animées (repères rouges pour les jours sans étude), moyenne mensuelle, projection et retour fluide à aujourd'hui. Les jours du mois voisin dans les semaines à cheval apparaissent en transparence avec leur date et leur valeur réelles, hors des totaux du mois affiché.
- **Mon évolution** — évalue **la journée en cours** par rapport à la progression attendue à l'heure actuelle (fenêtre d'étude 08:00–23:00) et la compare à hier, à la moyenne des 7 jours précédents et à l'objectif. Le retour est direct et réaliste, accompagné d'un comparatif visuel, d'une courbe SVG lissée, d'un sélecteur en verre déplaçable **7 jours / 30 jours / Tout**, du détail d'un point au toucher, de statistiques globales et d'un score 50/50 expliqué.
- **Notifications intelligentes** — rappels personnalisés, paliers 50 % / 75 %, objectif atteint, records et séries en option, bilan quotidien facultatif (par défaut `22:45`) et bilan hebdomadaire (dimanche, par défaut `20:30`), plus les **Alertes du programme** le lundi et le jeudi uniquement en cas de retard. Heure de rappel, heure adaptative, heures calmes, son/vibration par canal, bouton de test et centre de notifications avec groupes, filtres et annulation.
- **Sauvegarde et restauration** — trois moyens choisis par l'utilisateur : un bot Telegram (le jeton et la discussion restent sur l'appareil), un dossier local via le sélecteur SAF d'Android, ou un export/import JSON ponctuel. Les restaurations fusionnent les jours sauvegardés avec ceux de l'appareil (valeur la plus élevée par jour) pour le dossier local, l'import JSON et tous les fichiers Telegram lisibles ; une session en cours est comptée jusqu'à l'heure d'export et la session actuelle est préservée. Le programme de révision est inclus dans les sauvegardes et restauré avec les données d'étude. Les sauvegardes n'incluent jamais le jeton Telegram ni l'URI du dossier.
- **Sauvegarde quotidienne automatique** — à minuit ou à une heure choisie, exécutée par l'alarme native Android même application fermée (sous réserve de l'autorisation système des alarmes exactes).
- **Personnalisation** — thème clair/sombre avec transitions douces, huit palettes (Terracotta par défaut, Forêt, Océan, Prune, Sauge, Sable, Lavande, Ardoise) mélangées en continu avec un curseur, plus un interrupteur **Auto** (change de palette automatiquement à chaque lancement).
- **Identité visuelle renouvelée** — nouvelle icône bleu nuit avec anneau orange et R stylisé, appliquée aux icônes Android adaptatives/classiques et aux icônes web.
- **Premier lancement guidé** — choix entre un nouveau départ et la restauration de données existantes ; la création de profil demande le prénom, l'objectif quotidien, les leçons/unités déjà connues par matière en darija puis la date de fin, avec une option **Skip** pour configurer **Mon programme** plus tard ; le prénom reste modifiable depuis le menu.
- **Maîtrise des données** — stockage local uniquement, aucun compte, aucune publicité, aucun outil d'analyse ; une réinitialisation d'usine protégée efface les données locales, arrête le chronomètre et annule les alarmes (les fichiers déjà envoyés sur Telegram ou enregistrés dans le dossier choisi ne sont pas supprimés).

### Nouveautés de la 2.0.1

- **Mon programme — configuration guidée plus rapide** — le questionnaire de premier lancement est désormais intégré au formulaire de nouveau profil (prénom, objectif quotidien, leçons déjà connues par matière et date de fin dans un flux compact en darija ; possibilité de passer et configurer plus tard). Tant que la configuration n'est pas terminée, la carte du programme affiche une invitation au lieu des anneaux/compte à rebours, le widget masque les lignes de leçons et les alertes du programme restent désactivées. Les programmes 1.12 existants conservent leur progression. L'échéancier est désormais généré de la semaine en cours jusqu'à votre date de fin, les semaines de Ramadan sont automatiquement allégées de moitié, **Anglais** et **Philo** utilisent le libellé **Unité** tandis que les autres matières utilisent **Leçon**, et le panneau d'ajustement ajoute un sélecteur de date de fin et un bouton pour relancer l'assistant.
- **Alertes et sauvegarde du programme** — les **Alertes du programme** préviennent le lundi et le jeudi uniquement en cas de retard ; le programme est enregistré localement et inclus dans les sauvegardes/restaurations JSON, Telegram et dossier local.
- **Un widget adaptatif « ProVia complet »** — les widgets séparés sont regroupés en un seul widget redimensionnable réunissant le temps du jour/chronomètre vivant, l'anneau d'objectif, la courbe 7 jours et la liste interactive des leçons de la semaine. Sa hauteur contrôle le nombre de lignes (0–8 ; masquées tant que Mon programme n'est pas configuré), le graphique se redimensionne et le fond/texte s'adapte à la palette clair/sombre active. Libellés **Leçon** / **Unité**, jusqu'à 60 semaines. Réajoutez le widget après la mise à jour si un ancien widget était sur votre écran d'accueil.
- **Identité visuelle et finitions** — icône bleu nuit avec anneau orange et R stylisé, icônes adaptatives d'avant-plan affinées, panneau de notifications ouvert directement sur les réglages et historique existant marqué comme lu à l'affichage de la cloche.
- **Détails de version** — version 2.0.1 (versionCode 25), signée avec le même certificat officiel afin de s'installer par-dessus les versions précédentes.

---

## Captures d'écran

Captures de l'interface web ProVia 2.0.0 réalisées dans Chromium headless en 412×915 CSS / 2× DPR et réutilisées pour la 2.0.1 (données de démonstration fictives uniquement, aucune information personnelle). Les widgets Android natifs, la Now Bar et la nouvelle interface d'accueil 2.0.1 ne sont pas affichés.

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/01-home.png" width="270" alt="Accueil ProVia 2.0.1 avec la nouvelle icône, le chronomètre circulaire, la carte Mon programme, le compte à rebours et les anneaux par matière"><br><sub><b>Accueil, chronomètre et carte du programme</b></sub></td>
    <td align="center"><img src="docs/screenshots/08-programme.png" width="270" alt="Mon programme, vue semaine avec compte à rebours, anneaux par matière, libellés Leçon/Unité et boutons Compris/Exercices"><br><sub><b>Mon programme — vue semaine</b></sub></td>
    <td align="center"><img src="docs/screenshots/09-programme-mois.png" width="270" alt="Mon programme, vue mois avec barres de progression par mois"><br><sub><b>Mon programme — vue mois</b></sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/10-programme-wizard.png" width="270" alt="Assistant de configuration Mon programme au premier lancement en darija demandant combien de leçons de physique-chimie l'élève connaît déjà"><br><sub><b>Mon programme — configuration guidée en darija</b></sub></td>
    <td align="center"><img src="docs/screenshots/02-evolution.png" width="270" alt="Écran Mon évolution avec l'évaluation selon l'heure, les statistiques, la courbe lissée, le choix de plage et le détail d'un point"><br><sub><b>Mon évolution</b></sub></td>
    <td align="center"><img src="docs/screenshots/03-backup.png" width="270" alt="Écran Sauvegarde avec vue d'ensemble, Telegram et dossier local"><br><sub><b>Sauvegarde et automatisation</b></sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/04-notifications.png" width="270" alt="Centre de notifications avec rappels groupés et cartes de bilan"><br><sub><b>Centre de notifications</b></sub></td>
    <td align="center"><img src="docs/screenshots/05-notification-settings.png" width="270" alt="Réglages des notifications : alertes du programme, rappels, bilans et heures calmes"><br><sub><b>Réglages des notifications</b></sub></td>
    <td align="center"><img src="docs/screenshots/06-guide.png" width="270" alt="Guide de bienvenue illustré en darija issu du jeu de captures 2.0.0"><br><sub><b>Guide de bienvenue illustré</b></sub></td>
  </tr>
  <tr>
    <td align="center" colspan="3"><img src="docs/screenshots/07-about.png" width="270" alt="Écran À propos de ProVia issu du jeu de captures 2.0.0"><br><sub><b>À propos</b></sub></td>
  </tr>
</table>

---

## Technologies utilisées

- **Interface web :** HTML, CSS et JavaScript natifs en modules (`www/index.html`, `www/css/`, `www/js/`, dont `goals.js` / `goals.css` pour **Mon programme** et son assistant en darija) ; aucun framework ni étape de build web. Polices locales Poppins et Outfit (WOFF2), graphiques SVG et `localStorage` pour les données, y compris le programme de révision.
- **Coque Android :** Java natif (`android/app/src/main/java/com/provia/app/`), `WebView` servie depuis l'origine locale sécurisée `https://app.provia.local/`, `NotificationManager`, `AlarmManager`, `AppWidgetManager` / `RemoteViews`, `BroadcastReceiver`, SAF (`DocumentFile`) et `HttpURLConnection`.
- **Intégrations natives :** notification chronomètre persistante avec titre vivant à la seconde et extras Now Bar / Live Updates, service de premier plan `TickService` (actif lorsqu'un chronomètre tourne et que l'écran est allumé), un widget d'écran d'accueil adaptatif **ProVia complet** (`AppWidgetProvider` + `RemoteViews` avec gestion du redimensionnement via `onAppWidgetOptionsChanged` et un `RemoteViewsService` pour la liste interactive des leçons), synchronisation du programme de révision et des cases cochées dans le widget, opérations du chronomètre en arrière-plan, mode concentration automatique Ne pas déranger (`NotificationManager` + `AudioManager`), alarmes de rappels intelligents, d'alertes du programme et de bilan hebdomadaire, sauvegarde planifiée exacte ou approximative, replanification au démarrage, sauvegarde dans un dossier, envoi/téléchargement Telegram Bot API et notifications promues Android 16+ optionnelles (appelées par réflexion pour la compatibilité).
- **Système de build :** script Node.js (`android/build.mjs`) avec Android build-tools 35.0.1 (`aapt2`, `d8`, `zipalign`, `apksigner`), la plateforme `android-35` et JDK 17. **Aucun Gradle ni Android Studio nécessaire.** L'APK est signé avec les schémas v2 + v3.
- **Niveaux SDK :** `minSdk 26`, `targetSdk 34`, `compileSdk 35`.

---

## Installation

### Sur un téléphone Android

1. Téléchargez [`ProVia-2.0.1.apk`](https://github.com/Ox-abdellah/ProVia/releases/download/v2.0.1/ProVia-2.0.1.apk) depuis la page de version.
2. Ouvrez l'APK sur le téléphone. Si Android le demande, autorisez l'application utilisée (Fichiers, navigateur, messagerie…) à **installer des applications inconnues**.
3. Installez puis ouvrez **ProVia**.
4. Au premier lancement : choisissez **Je suis nouveau** (prénom, objectif quotidien, leçons déjà connues par matière et date de fin dans la configuration intégrée de **Mon programme**, ou **Skip** pour le configurer plus tard) ou **J'ai déjà des données** (restauration depuis Telegram ou un fichier local).
5. Autorisez les notifications sur Android 13+ et, pour une sauvegarde automatique à heure exacte, autorisez les alarmes exactes dans les réglages système lorsqu'Android le propose. Si vous activez le **Mode concentration**, autorisez l'accès « Ne pas déranger » quand Android ouvre l'écran de réglages dédié.
6. Facultatif : appuyez longuement sur un espace vide de l'écran d'accueil → **Widgets** → **ProVia**, puis ajoutez **ProVia complet**.

**Mise à jour :** installez le nouvel APK par-dessus la version précédente. Le package et le certificat de signature sont inchangés : les données locales sont conservées. Un nouveau téléphone démarre vide — restaurez une sauvegarde ou conservez-en une avant de changer d'appareil.

### Installation USB facultative (débogage USB activé)

Avec la chaîne d'outils du projet installée et un appareil connecté :

```powershell
node android/build.mjs --install
```

---

## Télécharger l'APK

- **Fichier :** [`ProVia-2.0.1.apk`](https://github.com/Ox-abdellah/ProVia/releases/download/v2.0.1/ProVia-2.0.1.apk) sur les [GitHub Releases](https://github.com/Ox-abdellah/ProVia/releases/tag/v2.0.1)
- **Taille :** 763 506 octets (≈ 0,73 Mo)
- **SHA-256 :** `AAF9BDB896AD90D654F6EA1C7114F462478A4F30F622FB49129532CD0801CBBF`
- **Version :** `2.0.1` · **versionCode :** `25` · **Package :** `com.provia.app`
- **Empreinte SHA-256 du certificat :** `07034e87543ec06583a92e55f1804cc1968be40d36bf4fc286d7732b66bae2e8`
- **Signature :** APK Signature Scheme v2 + v3, vérifiée avec `apksigner`

La release GitHub fournit également les archives **Source code (zip / tar.gz)** générées automatiquement. Aucun keystore, aucune sauvegarde, aucune chaîne d'outils et aucun ancien APK ne sont inclus dans le dépôt ou dans les fichiers de la release.

---

## Comment compiler

### Prérequis

- **Windows avec PowerShell** (l'assistant de chaîne d'outils et le script de build ciblent Windows).
- **Node.js 18+** et **Git**.
- Accès Internet au premier lancement pour télécharger la chaîne d'outils portable.
- **Python 3 + Pillow** (`pip install pillow`) uniquement pour régénérer les icônes avec `android/make-icons.py`.

### 1. Cloner le code et installer la chaîne d'outils portable

```powershell
git clone https://github.com/Ox-abdellah/ProVia.git
cd ProVia
powershell -ExecutionPolicy Bypass -File android/setup-toolchain.ps1
```

`setup-toolchain.ps1` télécharge un **JDK 17** portable, les **Android build-tools 35.0.1**, la **plateforme Android 35** et `adb` dans le dossier ignoré `android/.toolchain/`. Aucun Android Studio ni droit administrateur n'est requis.

### 2. Définir les variables de signature et compiler

Définissez les deux variables d'environnement dans votre terminal. **N'écrivez jamais leurs valeurs dans le dépôt.** Le script s'arrête avec un message clair si l'une des deux manque.

```powershell
$env:PROVIA_KS_PASS = "<mot-de-passe-du-keystore>"
$env:PROVIA_KEY_PASS = "<mot-de-passe-de-la-clé>"
node android/build.mjs
```

- `PROVIA_KS_PASS` déverrouille le keystore (`-storepass` / `--ks-pass`).
- `PROVIA_KEY_PASS` déverrouille la clé privée (`-keypass` / `--key-pass`).
- Sorties : `dist/ProVia.apk` et `dist/ProVia-2.0.1.apk` (ignorés par Git).
- Le script copie `www/` dans les assets Android, compile les ressources et le Java, convertit en DEX, aligne, signe et vérifie l'APK.

> **Clé de signature :** le keystore officiel `android/keystore/provia-release.jks` est **privé et non inclus** dans ce dépôt. S'il est absent, le script génère une nouvelle clé locale dans le dossier ignoré `android/keystore/`. Un APK signé avec une autre clé ne peut pas être installé comme mise à jour par-dessus l'application officielle — conservez votre keystore et sauvegardez-le en privé.

### Autres commandes utiles

```powershell
# Compiler et installer sur un appareil Android connecté (débogage USB)
node android/build.mjs --install

# Régénérer les icônes Android et web depuis le PNG d'origine (Python + Pillow)
python android/make-icons.py
```

### Aperçu dans le navigateur

Ouvrez directement `www/index.html` dans un navigateur moderne pour tester l'interface. Les notifications et la planification ne fonctionnent alors que page ouverte ; l'APK Android les exécute en arrière-plan. Les widgets d'écran d'accueil, la notification vivante du chronomètre / Now Bar et le **Mode concentration** sont réservés à Android : les widgets ne sont pas enregistrés et le mode concentration reste masqué dans l'aperçu navigateur.

### Changer de version

Modifiez `VERSION_NAME` et `VERSION_CODE` dans `android/build.mjs`, `APP_VERSION` dans `www/js/state.js`, la version native renvoyée par `NativeBridge.java` et le texte de version dans `www/index.html`, puis recompilez. Version actuelle : **2.0.1** (`versionCode` 25).

---

## Autorisations

ProVia ne demande que les autorisations nécessaires à ses fonctionnalités. Aucun compte, aucune publicité, aucun outil d'analyse.

| Autorisation | Utilité |
| --- | --- |
| `INTERNET` | Requêtes vers l'API Telegram Bot, uniquement pour les sauvegardes/restaurations configurées et déclenchées par l'utilisateur (manuellement ou par la planification quotidienne activée). |
| `POST_NOTIFICATIONS` | Rappels, alertes d'objectif et de record, bilans quotidien et hebdomadaire, notification continue du chronomètre sur Android 13+. |
| `POST_PROMOTED_NOTIFICATIONS` | Live Updates facultatifs sur Android 16+ ; ignorée sur les versions antérieures. |
| `RECEIVE_BOOT_COMPLETED` | Restaurer la notification du chronomètre et replanifier les alarmes de rappels et de sauvegarde après un redémarrage, une mise à jour ou un changement d'heure/fuseau. |
| `SCHEDULE_EXACT_ALARM` | Exécuter la sauvegarde quotidienne automatique et les rappels à l'heure choisie ; sans cet accès spécial, Android utilise une alarme approximative. |
| `ACCESS_NOTIFICATION_POLICY` | Mode concentration facultatif : accède aux réglages « Ne pas déranger » d'Android pour couper les interruptions et le son multimédia pendant un chronomètre actif, puis restaurer vos réglages précédents. Demandé uniquement lorsque vous activez le Mode concentration dans le menu. |
| `FOREGROUND_SERVICE` | Maintenir la notification visible du chronomètre / Now Bar et le rafraîchissement des widgets pendant une session d'étude ; le service s'arrête lorsque le chronomètre est en pause ou arrêté. |
| `FOREGROUND_SERVICE_SPECIAL_USE` | Requise sur Android 14+ pour le service de premier plan du chronomètre visible (sous-type `specialUse` `chrono visible`) ; déclarée uniquement pour la notification du chronomètre. |

- **Aucune autorisation de stockage externe :** le dossier de sauvegarde local est choisi via le sélecteur système Android (SAF), qui n'accorde l'accès qu'à ce dossier.
- **Aucune autorisation de localisation, contacts, caméra ou microphone.**
- Le jeton du bot Telegram, l'identifiant de discussion et l'URI du dossier local sont stockés uniquement dans les données locales de l'application sur l'appareil et sont retirés de toute sauvegarde.
- **La réinitialisation d'usine** efface les données locales, le thème, le chronomètre et les alarmes. Les fichiers déjà envoyés sur Telegram ou enregistrés dans le dossier choisi ne sont pas supprimés.

---

## Structure du projet

```text
ProVia/
├─ README.md                    Documentation anglaise (principale)
├─ README.ar.md                 Documentation arabe
├─ README.fr.md                 Documentation française
├─ LICENSE                      Licence MIT
├─ .gitignore                   Exclut secrets, keystore, sauvegardes, sorties de build et chaîne d'outils
├─ docs/
│  └─ screenshots/              Captures réelles utilisées dans les README
├─ www/
│  ├─ index.html                Coquille HTML principale de l'interface web
│  ├─ css/                      Styles modulaires (thème, mise en page, composants et programme de révision)
│  ├─ js/                       Logique modulaire (état, chronomètre, semaines, évolution, programme de révision, sauvegarde, thème, widgets, dragseg…)
│  ├─ icon.png, icon-512.png    Icônes de l'application
│  └─ fonts/                    Polices locales Poppins + Outfit (WOFF2)
├─ android/
│  ├─ build.mjs                 Compilation, alignement, signature (v2/v3), vérification et installation USB
│  ├─ setup-toolchain.ps1       Télécharge JDK 17 + build-tools et plateforme Android portables
│  ├─ make-icons.py             Régénère les icônes depuis le PNG d'origine
│  └─ app/src/main/
│     ├─ AndroidManifest.xml    Package, autorisations, service, fournisseurs de widgets, activités et receivers
│     ├─ java/com/provia/app/   Coque Java native, chronomètre, widgets, notifications et sauvegardes
│     └─ res/                   Icônes, icônes de notification, layouts/métadonnées des widgets, thème et textes
└─ b3f1b7d9-dbb1-4709-9758-e02bbdff7505.png   Image source utilisée par make-icons.py
```

**Généré localement et ignoré par Git :** `android/keystore/` (clé de signature), `android/.toolchain/`, `android/build/`, `android/app/src/main/assets/www/` (copie de `www/` pendant le build), `dist/` et `*.apk`.

**Non inclus :** clés de signature, mots de passe, chaîne d'outils portable, fichiers de build temporaires, sauvegardes locales et anciennes versions de l'APK.

---

## Licence

Ce projet est distribué sous **licence MIT**. Voir [LICENSE](LICENSE) pour le texte complet.

```text
MIT License — Copyright (c) 2026 Ox-abdellah
```

---

## Développeur / Auteur

**0x.abdellah**

- GitHub : [@Ox-abdellah](https://github.com/Ox-abdellah)
- Dépôt : [Ox-abdellah/ProVia](https://github.com/Ox-abdellah/ProVia)
- Tickets et suggestions : [GitHub Issues](https://github.com/Ox-abdellah/ProVia/issues)

Développé avec soin pour les **candidats au baccalauréat au Maroc** — et pour tout étudiant qui veut travailler plus intelligemment, pas seulement plus longtemps.
