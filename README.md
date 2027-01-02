# ProVia

**English** | [العربية](README.ar.md) | [Français](README.fr.md)

> An Android productivity app built for students — especially **Moroccan baccalaureate students** (طلاب الباكالوريا بالمغرب): a circular study timer, a daily target, a revision planner, honest progress feedback, smart notifications, home-screen widgets and backups you control.

[Download APK](https://github.com/Ox-abdellah/ProVia/releases/download/v2.0.1/ProVia-2.0.1.apk) · [Release v2.0.1](https://github.com/Ox-abdellah/ProVia/releases/tag/v2.0.1) · [GitHub @Ox-abdellah](https://github.com/Ox-abdellah)

---

## Introduction

**ProVia** is an Android productivity app designed primarily for **Moroccan baccalaureate students (طلاب الباكالوريا بالمغرب)**. It helps them plan their revision, measure real focused study time instead of guessing it, and stay on track for the national exam. Other students and self-learners can use it too: a native circular timer, a personal daily target, an adaptive revision planner with a Darija setup wizard, clear weekly/monthly charts and direct feedback show what was actually done — and what can still be done today.

The app is built as a **local web interface** (`www/index.html`, with modular `www/css/` and `www/js/` files) wrapped in a **native Android Java shell**. Study data stays on the device. The only external requests are optional backup and restore operations to a Telegram bot or a local folder chosen by the user.

- **Current version:** `2.0.1` (`versionCode` 25)
- **Package:** `com.provia.app`
- **Interface languages:** French and Moroccan Darija
- **Platform:** Android 8.0+ (API 26+)

---

## Main Features

- **Native study timer** — a circular timer with start, pause/resume and stop; the elapsed time remains visible in a persistent notification (live seconds title while the screen is on, native system chronometer fallback and a paused Now Bar) and is restored after a reboot. Compatible with **Live Updates** and the Now Bar on Android 16+ / Samsung where supported by the device.
- **Home-screen widget** — one adaptive, resizable **ProVia complet** widget combining today’s time/live chronometer, the goal ring, the 7-day curve and this week’s interactive lesson list (**Compris** / **Exos**). Its height controls the layout: the chart resizes and the lesson list grows from 0 to 8 rows (hidden when the widget is short or while Mon programme is not configured). It follows your study history, daily target, active light/dark palette and revision plan, uses **Leçon** or **Unité** labels from the planner, switches to a live chronometer during an active session, and opens ProVia when tapped. It replaces the previous separate **ProVia** and **Mes leçons** home-screen widgets.
- **Mon programme — revision planner for the Moroccan baccalaureate** — an adaptive plan that runs from the current week to your chosen finish date and counts down to the national exam (default 1 June 2027, adjustable). It covers **PC, Maths, SVT, Anglais and Philo** with a compact first-launch **Darija setup** built into the new-profile form (how many lessons/units you already know per subject, then finish-date presets or a custom date; you can skip and configure it later from the Mon programme card). Weeks are generated automatically, Ramadan weeks are lightened by half, and lessons use **Leçon** or **Unité** labels by subject. Weekly targets, carried-over overdue lessons, per-lesson **Compris** / **Exercices** check-offs, per-subject progress rings, week and month views, a finish-date picker and automatic rebalancing are included; existing 1.12 plans keep their progress. The plan is saved locally, included in backups and synced with the widget.
- **Daily study target** — adjustable from 30 minutes to 16 hours, with a progress ring, goal reminders and a clear end-of-day state.
- **Focus mode (Android)** — optional automatic Do Not Disturb: after granting Android's Do Not Disturb access, starting the timer mutes media sound and switches the phone to Do Not Disturb, then restores your previous settings when you pause or stop. The switch lives in the main menu.
- **Weekly and monthly history** — month pager, draggable S1–S5 week selector with a permanent Liquid Glass indicator, animated weekly bars (red markers for zero-study days), monthly average and projection, and a smooth “back to today” shortcut. Days from a neighbouring month in edge weeks appear dimmed with their real date and value, outside the displayed month’s totals.
- **Mon évolution** — evaluates **today** against the progress expected at the current time (08:00–23:00 study window) and compares it with yesterday, the previous 7-day average and the daily target. Feedback is direct and realistic, with visual comparisons, a smooth monotone SVG curve, a draggable glass **7-day / 30-day / all-time** selector, tap-to-show point details, global statistics and an explained 50/50 score.
- **Smart notifications** — personalised reminders, optional 50 % / 75 % / goal / record / streak milestones, an optional daily summary (default `22:45`) and a weekly summary (Sunday, default `20:30`), plus **Alertes du programme** on Monday and Thursday when lessons fall behind. Configurable reminder time, smart timing, quiet hours, channel sound/vibration, a test button and a notification centre with groups, filters and undo.
- **Backup and restore** — three user-controlled options: a Telegram bot (token and chat stay on the device), a local folder chosen through Android's SAF picker, or a one-off JSON export/import. Restores merge saved days with the device's days (highest value per day) across local, folder and all readable Telegram backup files; an active session is counted up to the export time and the current session is preserved. The revision plan is included in backups and restored with the study data. Backups never include the Telegram token or folder URI.
- **Scheduled daily backup** — automatic backup at midnight or a chosen time, executed by the native Android alarm even when the app is closed (subject to the system's exact-alarm permission).
- **Customisation** — light/dark themes with smooth transitions, eight colour palettes (Terracotta default, Forêt, Océan, Prune, Sauge, Sable, Lavande, Ardoise) blended continuously with a slider, plus an **Auto** switch (varies the palette automatically on each launch).
- **Refreshed app identity** — a new dark-navy launcher icon with an orange ring and stylised R, applied to Android adaptive/legacy launcher icons and the web icons.
- **Guided first launch** — a choice between starting fresh or restoring existing data; new-profile setup asks for your first name, daily target, already-known lesson/unit counts per subject in Darija and then your finish date, with a **Skip** option to configure **Mon programme** later; the profile name stays editable later from the menu.
- **Data control** — local storage only, no account, no ads, no analytics; a protected factory reset clears local data, stops the timer and cancels alarms (files already sent to Telegram or saved in the chosen folder are not deleted).

### What's new in 2.0.1

- **Mon programme — faster guided setup** — the first-launch questionnaire is now built directly into the new-profile form (first name, daily target, lessons already known per subject and finish date in a compact Darija/Latin-script flow; skip and configure later if you prefer). Until setup is complete, the planner card shows a setup prompt instead of rings/countdown, the widget hides lesson rows, and planner alerts stay off. Existing 1.12 plans keep their progress. The schedule is now generated from the current week to your finish date, Ramadan weeks are automatically lightened by half, **Anglais** and **Philo** use the **Unité** label while the other subjects use **Leçon**, and the adjustment panel adds a finish-date picker and a rerun-wizard button.
- **Planner alerts and backup** — **Alertes du programme** notify you on Monday and Thursday only when lessons are behind; the revision plan is saved locally and included in JSON, Telegram and local-folder backups and restores.
- **One adaptive “ProVia complet” widget** — the separate home-screen widgets are consolidated into a single resizable widget combining today’s time/live chronometer, goal ring, 7-day curve and this week’s interactive lesson list. Its height controls the number of lesson rows (0–8; hidden while Mon programme is not configured), the chart resizes with the widget, and it switches between the light and dark backgrounds (with matching ink colours) to follow your active palette. It uses **Leçon** / **Unité** labels at the current week limit of up to 60 weeks. Re-add the widget after updating if an old widget was on your home screen.
- **Visual polish and refresh** — dark-navy launcher icon with an orange ring and stylised R, refined adaptive launcher foregrounds, a notification panel that opens directly on settings, and existing notification history marked as read when the bell renders.
- **Version details** — version 2.0.1 (versionCode 25), signed with the same official certificate so it installs over previous releases.

---

## Screenshots

Screenshots captured from the ProVia 2.0.0 web interface in headless Chromium at 412×915 CSS / 2× DPR and reused for 2.0.1 (fictional sample data only, no personal information). Native Android widgets, the Now Bar and the updated 2.0.1 onboarding UI are not shown.

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/01-home.png" width="270" alt="ProVia 2.0.1 home screen with new icon, circular study timer, Mon programme revision planner card, exam countdown and subject progress rings"><br><sub><b>Home, timer &amp; revision planner card</b></sub></td>
    <td align="center"><img src="docs/screenshots/08-programme.png" width="270" alt="Mon programme revision planner week view with exam countdown, subject rings, Leçon/Unité labels and Compris/Exercices buttons"><br><sub><b>Mon programme — week view</b></sub></td>
    <td align="center"><img src="docs/screenshots/09-programme-mois.png" width="270" alt="Mon programme revision planner month overview with progress bars per month"><br><sub><b>Mon programme — month overview</b></sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/10-programme-wizard.png" width="270" alt="Mon programme first-launch setup wizard in Darija asking how many physics and chemistry lessons the student already knows"><br><sub><b>Mon programme — guided setup in Darija</b></sub></td>
    <td align="center"><img src="docs/screenshots/02-evolution.png" width="270" alt="Mon évolution screen with time-aware evaluation, statistics, smooth progress curve, range selector and point details"><br><sub><b>Mon évolution</b></sub></td>
    <td align="center"><img src="docs/screenshots/03-backup.png" width="270" alt="Backup screen with overview, Telegram settings and local folder options"><br><sub><b>Backup &amp; automation</b></sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/04-notifications.png" width="270" alt="Notification centre with grouped reminders and summary cards"><br><sub><b>Notification centre</b></sub></td>
    <td align="center"><img src="docs/screenshots/05-notification-settings.png" width="270" alt="Smart notification settings with programme alerts, reminders, summaries and quiet-hour options"><br><sub><b>Smart notification settings</b></sub></td>
    <td align="center"><img src="docs/screenshots/06-guide.png" width="270" alt="Illustrated welcome guide in Darija from the 2.0.0 screenshot set"><br><sub><b>Illustrated welcome guide</b></sub></td>
  </tr>
  <tr>
    <td align="center" colspan="3"><img src="docs/screenshots/07-about.png" width="270" alt="ProVia About screen from the 2.0.0 screenshot set"><br><sub><b>About</b></sub></td>
  </tr>
</table>

---

## Technology Stack

- **Web interface:** vanilla HTML, CSS and JavaScript modules (`www/index.html`, `www/css/`, `www/js/`, including `goals.js` / `goals.css` for **Mon programme** and its Darija setup wizard); no framework and no web build step. Local Poppins and Outfit fonts (WOFF2), inline Lucide SVG icons, SVG charts and `localStorage` for app data including the revision plan.
- **Android shell:** native Java (`android/app/src/main/java/com/provia/app/`), Android `WebView` served from the local secure origin `https://app.provia.local/`, `NotificationManager`, `AlarmManager`, `AppWidgetManager` / `RemoteViews`, `BroadcastReceiver`s, SAF (`DocumentFile`) and `HttpURLConnection`.
- **Native integrations:** persistent chronometer notification with live seconds title and Now Bar / Live Updates extras, foreground `TickService` (runs while a timer is active and the screen is on), one adaptive **ProVia complet** home-screen widget (`AppWidgetProvider` + `RemoteViews` with `onAppWidgetOptionsChanged` resize handling and a `RemoteViewsService` for the interactive lesson list), revision-planner sync with widget check-offs, background timer operations, automatic Do Not Disturb focus mode (`NotificationManager` interruption filter + `AudioManager`), smart reminder, programme-alert and weekly-summary alarms, exact-or-inexact scheduled backup, boot rescheduling, folder backup, Telegram Bot API upload/download and optional Android 16+ promoted notifications (called through reflection for backward compatibility).
- **Build system:** Node.js script (`android/build.mjs`) using Android build-tools 35.0.1 (`aapt2`, `d8`, `zipalign`, `apksigner`), platform `android-35` and JDK 17. **No Gradle and no Android Studio required.** The APK is signed with APK Signature Scheme v2 + v3.
- **SDK levels:** `minSdk 26`, `targetSdk 34`, `compileSdk 35`.

---

## Installation

### On an Android phone

1. Download [`ProVia-2.0.1.apk`](https://github.com/Ox-abdellah/ProVia/releases/download/v2.0.1/ProVia-2.0.1.apk) from the release page.
2. Open the APK on the phone. If Android asks, allow the app you are using (Files, browser, messaging app…) to **install unknown apps**.
3. Install and open **ProVia**.
4. First launch: choose **I am new** (first name, daily target, lessons already known per subject and finish date in the built-in **Mon programme** setup, or **Skip** to configure it later) or **I already have data** (restore from Telegram or a local file).
5. Allow notifications on Android 13+ and, if you want automatic backup at an exact time, allow exact alarms in the system settings when prompted. If you enable **Mode concentration**, allow Do Not Disturb access when Android opens the dedicated settings screen.
6. Optional: long-press an empty area of your home screen → **Widgets** → **ProVia**, then add **ProVia complet**.

**Updating:** install the new APK over the previous version. The package name and release signing certificate are unchanged, so local data is preserved. A new phone starts empty — restore from a backup or keep one before switching devices.

### Optional USB install (USB debugging enabled)

With the project toolchain installed and a device connected:

```powershell
node android/build.mjs --install
```

---

## Download APK

- **File:** [`ProVia-2.0.1.apk`](https://github.com/Ox-abdellah/ProVia/releases/download/v2.0.1/ProVia-2.0.1.apk) on [GitHub Releases](https://github.com/Ox-abdellah/ProVia/releases/tag/v2.0.1)
- **Size:** 763,506 bytes (≈ 0.73 MB)
- **SHA-256:** `AAF9BDB896AD90D654F6EA1C7114F462478A4F30F622FB49129532CD0801CBBF`
- **Version:** `2.0.1` · **versionCode:** `25` · **Package:** `com.provia.app`
- **Signing certificate SHA-256:** `07034e87543ec06583a92e55f1804cc1968be40d36bf4fc286d7732b66bae2e8`
- **Signature:** APK Signature Scheme v2 + v3, verified with `apksigner`

The GitHub release also provides GitHub's automatically generated **Source code (zip / tar.gz)** archives. No keystore, backups, toolchain or old APK versions are included in the repository or the release assets.

---

## How to Build

### Prerequisites

- **Windows with PowerShell** (the bundled toolchain helper and build script target Windows).
- **Node.js 18+** and **Git**.
- Internet access on the first run to download the portable toolchain.
- **Python 3 + Pillow** (`pip install pillow`) only if you want to regenerate launcher icons with `android/make-icons.py`.

### 1. Clone the source and install the portable toolchain

```powershell
git clone https://github.com/Ox-abdellah/ProVia.git
cd ProVia
powershell -ExecutionPolicy Bypass -File android/setup-toolchain.ps1
```

`setup-toolchain.ps1` downloads a portable **JDK 17**, **Android build-tools 35.0.1**, the **Android 35 platform** and `adb` into the ignored `android/.toolchain/` folder. No Android Studio and no administrator rights are required.

### 2. Set signing variables and build

Set the two environment variables in your terminal. **Never write their values into the repository.** The build script stops with a clear message if either variable is missing.

```powershell
$env:PROVIA_KS_PASS = "<keystore-password>"
$env:PROVIA_KEY_PASS = "<key-password>"
node android/build.mjs
```

- `PROVIA_KS_PASS` unlocks the keystore (`-storepass` / `--ks-pass`).
- `PROVIA_KEY_PASS` unlocks the private key (`-keypass` / `--key-pass`).
- Outputs: `dist/ProVia.apk` and `dist/ProVia-2.0.1.apk` (both ignored by Git).
- The script copies `www/` into the Android assets, compiles resources and Java, converts to DEX, aligns, signs and verifies the APK.

> **Signing key:** the official release keystore `android/keystore/provia-release.jks` is **private and not included** in this repository. If it is absent, the script generates a new local key in the ignored `android/keystore/` folder. A build signed with a different key cannot be installed as an update over the official app — keep your keystore safe and backed up privately.

### Other useful commands

```powershell
# Build and install on a connected Android device (USB debugging)
node android/build.mjs --install

# Regenerate all Android and web icons from the original PNG (Python + Pillow)
python android/make-icons.py
```

### Browser preview

Open `www/index.html` directly in a modern browser to test the interface. Notifications and scheduling then work only while the page is open; the Android APK runs them in the background. Home-screen widgets, the live timer notification / Now Bar and **Mode concentration** are Android-only: widgets are not registered and Focus mode is hidden in the browser preview.

### Bumping the version

Update `VERSION_NAME` and `VERSION_CODE` in `android/build.mjs`, the `APP_VERSION` value in `www/js/state.js`, the native version reported by `NativeBridge.java`, and the version text in `www/index.html`, then rebuild. Current version: **2.0.1** (`versionCode` 25).

---

## Permissions

ProVia requests only the permissions needed for its features. There are no accounts, no advertising and no analytics.

| Permission | Why it is used |
| --- | --- |
| `INTERNET` | Telegram Bot API requests, only for backup/restore configured and triggered by the user (manually or by the enabled daily schedule). |
| `POST_NOTIFICATIONS` | Reminders, goal/record alerts, daily and weekly summaries, and the ongoing timer notification on Android 13+. |
| `POST_PROMOTED_NOTIFICATIONS` | Optional Live Updates on Android 16+; ignored on older Android versions. |
| `RECEIVE_BOOT_COMPLETED` | Restore the timer notification and reschedule reminders/backup alarms after a reboot, app update or clock/time-zone change. |
| `SCHEDULE_EXACT_ALARM` | Run the daily automatic backup and timed reminders at the chosen time; if the special access is not granted, Android falls back to an inexact alarm. |
| `ACCESS_NOTIFICATION_POLICY` | Optional Focus mode: grants access to Android's Do Not Disturb settings so ProVia can silence interruptions and media sound during an active timer, then restore your previous settings. Requested only when you enable Mode concentration in the menu. |
| `FOREGROUND_SERVICE` | Keep the visible timer notification / Now Bar and widget refreshes alive while a study session is running; the service stops when the timer is paused or stopped. |
| `FOREGROUND_SERVICE_SPECIAL_USE` | Required on Android 14+ for the visible timer foreground service (`specialUse` subtype `chrono visible`); declared only for the live timer notification. |

- **No external storage permission:** the local backup folder is chosen through Android's system picker (SAF), which grants access to that folder only.
- **No location, contacts, camera or microphone permissions.**
- The Telegram bot token, chat ID and local folder URI are stored only in the app's local data on the device and are stripped from every backup.
- **Factory reset** clears local data, theme, timer and alarms. Backup files already sent to Telegram or written to the chosen folder are not deleted.

---

## Project Structure

```text
ProVia/
├─ README.md                    English documentation (primary)
├─ README.ar.md                 Arabic documentation
├─ README.fr.md                 French documentation
├─ LICENSE                      MIT License
├─ .gitignore                   Excludes secrets, keystore, backups, build output and toolchain
├─ docs/
│  └─ screenshots/              Real UI screenshots used in the READMEs
├─ www/
│  ├─ index.html                Main HTML shell for the web interface
│  ├─ css/                      Modular theme, layout, component and revision-planner styles
│  ├─ js/                       Modular app logic (state, timer, weeks, evolution, goals planner, backup, theme, widgets, dragseg…)
│  ├─ icon.png, icon-512.png    App icons
│  └─ fonts/                    Local Poppins + Outfit fonts (WOFF2)
├─ android/
│  ├─ build.mjs                 Build, align, sign (v2/v3), verify and optional USB install
│  ├─ setup-toolchain.ps1       Downloads portable JDK 17 + Android build-tools/platform
│  ├─ make-icons.py             Regenerates icons from the original PNG
│  └─ app/src/main/
│     ├─ AndroidManifest.xml    Package, permissions, service, widget providers, activities and receivers
│     ├─ java/com/provia/app/   Native Java shell, timer, widgets, notifications and backups
│     └─ res/                   Launcher icons, notification icons, widget layouts/metadata, theme and strings
└─ b3f1b7d9-dbb1-4709-9758-e02bbdff7505.png   Source artwork used by make-icons.py
```

**Generated locally and ignored by Git:** `android/keystore/` (signing key), `android/.toolchain/`, `android/build/`, `android/app/src/main/assets/www/` (copied from `www/` during build), `dist/` and `*.apk`.

**Not included:** signing keys, passwords, portable toolchain, temporary build files, local backups and previous APK versions.

---

## License

This project is licensed under the **MIT License**. See [LICENSE](LICENSE) for the full text.

```text
MIT License — Copyright (c) 2026 Ox-abdellah
```

---

## Developer / Author

**0x.abdellah**

- GitHub: [@Ox-abdellah](https://github.com/Ox-abdellah)
- Repository: [Ox-abdellah/ProVia](https://github.com/Ox-abdellah/ProVia)
- Issues and feature requests: [GitHub Issues](https://github.com/Ox-abdellah/ProVia/issues)

Developed with care for **Moroccan baccalaureate students** — and every student who wants to study smarter, not just longer.
