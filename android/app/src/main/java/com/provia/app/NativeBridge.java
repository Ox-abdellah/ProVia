package com.provia.app;

import android.app.AlarmManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.webkit.JavascriptInterface;

import org.json.JSONObject;

/** Pont JavaScript ↔ Android (exposé sous window.ProViaNative). */
public class NativeBridge {
    private final MainActivity activity;

    @android.webkit.JavascriptInterface
    public void setStudy(String json) { StudyWidget.setData(activity.getApplicationContext(), json); }

    @android.webkit.JavascriptInterface
    public String takeStudyOps() { return StudyWidget.takeOps(activity.getApplicationContext()); }

    public NativeBridge(MainActivity activity) {
        this.activity = activity;
    }

    @JavascriptInterface
    public String getInfo() {
        JSONObject o = new JSONObject();
        try {
            o.put("version", "1.12.0");
            o.put("sdk", Build.VERSION.SDK_INT);
            o.put("firstName", NotificationHelper.firstName(activity));
            o.put("notificationsEnabled", NotificationHelper.canNotify(activity));
            // Android 16 Live Updates : API 36 minimum, 36.1+ pour l'API typée de promotion.
            // Les champs ci-dessous reflètent l'état réellement observable, pas seulement la demande.
            JSONObject lu = TimerNotification.liveUpdateDiagnostics(activity);
            o.put("liveUpdatesSupported", lu.optBoolean("supported", false));
            o.put("liveUpdatesApiLevel", lu.optInt("apiLevel", 36));
            o.put("liveUpdatesAllowed", lu.optBoolean("allowed", false));
            o.put("liveUpdatesRequested", lu.optBoolean("requested", false));
            o.put("liveUpdatesEligible", lu.optBoolean("eligible", false));
            o.put("liveUpdatesPromoted", lu.optBoolean("promoted", false));
            o.put("liveUpdatesChecks", lu);
            String perm;
            if (Build.VERSION.SDK_INT >= 33) {
                perm = activity.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) == android.content.pm.PackageManager.PERMISSION_GRANTED ? "granted" : "denied";
            } else {
                perm = NotificationHelper.canNotify(activity) ? "granted" : "denied";
            }
            o.put("permission", perm);
            SharedPreferences sp = NotificationHelper.prefs(activity);
            o.put("lastNightly", sp.getString("last_nightly_day", ""));
            o.put("lastWeekly", sp.getString("last_weekly_day", ""));
            // État de la sauvegarde planifiée exécutée en arrière-plan.
            o.put("backupLastTs", sp.getLong("backup_last_ts", 0));
            o.put("backupLastAutoDay", sp.getString("backup_last_auto_day", ""));
            o.put("backupStatus", sp.getString("backup_status", ""));
            o.put("backupStatusTs", sp.getLong("backup_status_ts", 0));
            o.put("backupNextAt", sp.getLong("backup_next_at", 0));
            o.put("backupTgFileId", sp.getString("backup_tg_file_id", ""));
            o.put("backupTgMessageId", sp.getLong("backup_tg_message_id", 0));
            boolean exact = true;
            if (Build.VERSION.SDK_INT >= 31) {
                try {
                    AlarmManager am = (AlarmManager) activity.getSystemService(Context.ALARM_SERVICE);
                    exact = am != null && am.canScheduleExactAlarms();
                } catch (Exception e) {
                    exact = false;
                }
            }
            o.put("exactAlarmsAllowed", exact);
            // Mode concentration (DND automatique) : le switch n'est affiché actif que si l'accès est accordé.
            o.put("focusEnabled", FocusMode.isEnabled(activity));
            o.put("focusAccessGranted", FocusMode.hasAccess(activity));
            o.put("focusApplied", FocusMode.isApplied(activity));
            o.put("focusPending", FocusMode.isPendingEnable(activity));
        } catch (Exception e) {
            // ignore
        }
        return o.toString();
    }

    @JavascriptInterface
    public String getFocusMode() {
        JSONObject o = new JSONObject();
        try {
            o.put("enabled", FocusMode.isEnabled(activity));
            o.put("accessGranted", FocusMode.hasAccess(activity));
            o.put("applied", FocusMode.isApplied(activity));
            o.put("pending", FocusMode.isPendingEnable(activity));
        } catch (Exception e) {
            // ignore
        }
        return o.toString();
    }

    @JavascriptInterface
    public void setFocusMode(boolean enabled) {
        activity.setFocusMode(enabled);
    }

    @JavascriptInterface
    public void openFocusAccessSettings() {
        activity.openFocusAccessSettings();
    }

    @JavascriptInterface
    public void requestNotificationPermission() {
        activity.runOnUiThread(new Runnable() {
            @Override public void run() {
                activity.requestNotifPermission();
            }
        });
    }

    @JavascriptInterface
    public void openNotificationSettings() {
        activity.openNotificationSettings();
    }

    @JavascriptInterface
    public void openLiveUpdateSettings() {
        activity.openLiveUpdateSettings();
    }

    @JavascriptInterface
    public void post(int id, String channel, String title, String body) {
        NotificationHelper.post(activity, id, channel, title, body);
    }

    /** Notification riche : options JSON (catégorie, son, vibration, progression, groupe, plein texte). */
    @JavascriptInterface
    public void postWithOptions(int id, String channel, String title, String body, String optionsJson) {
        NotificationHelper.postOptions(activity, id, channel, title, body, optionsJson);
    }

    /** Synchronise heures calmes, heures de bilan et préférences son/vibration des canaux. */
    @JavascriptInterface
    public void syncNotifConfig(String json) {
        NotificationHelper.syncConfig(activity, json);
    }

    /** Téléchargement Telegram côté natif (contourne CORS) ; renvoie {ok,status,text,error}. */
    @JavascriptInterface
    public String telegramDownloadFile(String token, String filePath) {
        return TelegramBackup.downloadText(token, filePath);
    }

    /** Ouvre uniquement le profil GitHub officiel dans le navigateur externe. */
    @JavascriptInterface
    public boolean openExternal(String url) {
        try {
            Uri uri = Uri.parse(url == null ? "" : url.trim());
            if (!"https".equalsIgnoreCase(uri.getScheme())) return false;
            if (!"github.com".equalsIgnoreCase(uri.getHost())) return false;
            String path = uri.getPath() == null ? "" : uri.getPath();
            if (!"/Ox-abdellah".equals(path) && !"/Ox-abdellah/".equals(path)) return false;
            final Intent i = new Intent(Intent.ACTION_VIEW, uri);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            activity.runOnUiThread(new Runnable() {
                @Override public void run() {
                    try { activity.startActivity(i); } catch (Exception ignored) {}
                }
            });
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    @JavascriptInterface
    public void schedule(int id, String channel, String title, String body, long triggerAt, String kind) {
        NotificationHelper.scheduleAlarm(activity, id, channel, title, body, triggerAt, kind, true);
    }

    @JavascriptInterface
    public void cancel(int id) {
        NotificationHelper.cancelAlarm(activity, id);
    }

    @JavascriptInterface
    public void cancelAll() {
        NotificationHelper.cancelAll(activity);
    }

    @JavascriptInterface
    public String getPending() {
        return NotificationHelper.getPendingJson(activity);
    }

    @JavascriptInterface
    public void syncState(String json) {
        NotificationHelper.prefs(activity).edit().putString("state", json == null ? "{}" : json).apply();
    }

    /* ---- Chrono natif (notification continue) ---- */
    @JavascriptInterface
    public void syncTimer(String json) {
        TimerNotification.syncFromJs(activity, json);
    }

    @JavascriptInterface
    public String getTimerOps() {
        return TimerNotification.getOpsJson(activity);
    }

    @JavascriptInterface
    public void ackTimerOps(int upToId) {
        TimerNotification.ackOps(activity, upToId);
    }

    @JavascriptInterface
    public void markGoalNotified(String dayKey) {
        if (dayKey != null) {
            NotificationHelper.prefs(activity).edit().putString("goal_notified_day", dayKey).apply();
        }
    }

    @JavascriptInterface
    public void setTheme(final boolean dark) {
        activity.runOnUiThread(new Runnable() {
            @Override public void run() {
                activity.applySystemBars(dark, true);
            }
        });
    }

    @JavascriptInterface
    public void setWidget(String json) {
        ProViaWidget.save(activity, json);
    }

    @JavascriptInterface
    public void vibrate(int ms) {
        try {
            Vibrator v = (Vibrator) activity.getSystemService(Context.VIBRATOR_SERVICE);
            if (v != null && v.hasVibrator()) {
                int d = Math.max(1, Math.min(60, ms));
                if (Build.VERSION.SDK_INT >= 26) {
                    v.vibrate(VibrationEffect.createOneShot(d, VibrationEffect.DEFAULT_AMPLITUDE));
                } else {
                    v.vibrate(d);
                }
            }
        } catch (Exception e) {
            // ignore
        }
    }

    /** Enregistre le prénom pour que les notifications natives (app fermée) restent personnalisées. */
    @JavascriptInterface
    public void setName(String name) {
        try {
            String n = name == null ? "" : name.replaceAll("\\s+", " ").trim();
            if (n.length() > 30) n = n.substring(0, 30);
            NotificationHelper.prefs(activity).edit().putString("first_name", n).apply();
        } catch (Exception e) {
            // ignore
        }
    }

    /** Export local via Storage Access Framework (l'activité écrit le JSON choisi par l'utilisateur). */
    @JavascriptInterface
    public void exportBackup(String json) {
        activity.startExportBackup(json);
    }

    /** Import local via Storage Access Framework (l'activité renvoie le contenu via __onBackupImported). */
    @JavascriptInterface
    public void importBackup() {
        activity.startImportBackup();
    }

    /** Persiste la configuration de sauvegarde (modes, planification, dernier instantané) et arme l'alarme quotidienne. */
    @JavascriptInterface
    public void saveBackupConfig(String json) {
        BackupScheduler.saveConfig(activity, json);
    }

    /** Ouvre le sélecteur de dossier Android (SAF) ; résultat via __onBackupFolder. */
    @JavascriptInterface
    public void chooseBackupFolder() {
        activity.startChooseBackupFolder();
    }

    /** Écrit provia-backup.json dans le dossier choisi ; résultat via __onFolderBackupWritten. */
    @JavascriptInterface
    public void writeFolderBackup(String uri, String json) {
        activity.writeFolderBackup(uri, json);
    }

    /** Lit provia-backup.json dans le dossier choisi ; résultat via __onFolderBackupRead. */
    @JavascriptInterface
    public void readFolderBackup(String uri) {
        activity.readFolderBackup(uri);
    }

    @JavascriptInterface
    public void openExactAlarmSettings() {
        activity.openExactAlarmSettings();
    }

    /** Réinitialisation complète côté natif (alarmes, chrono, préférences, permission du dossier). */
    @JavascriptInterface
    public void factoryReset(String folderUri) {
        activity.factoryReset(folderUri);
    }
}
