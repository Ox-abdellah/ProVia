package com.provia.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;

import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

/**
 * Planification quotidienne indépendante des modes de sauvegarde actifs (Telegram et/ou dossier SAF).
 * La configuration complète et le dernier instantané de sauvegarde sont fournis par le pont JS.
 */
public final class BackupScheduler {
    public static final String ACTION_BACKUP = "com.provia.app.ACTION_BACKUP";
    private static final String KEY_CONFIG = "backup_config";
    private static final String KEY_NEXT_AT = "backup_next_at";
    private static final String KEY_LAST_TS = "backup_last_ts";
    private static final String KEY_LAST_AUTO_DAY = "backup_last_auto_day";
    private static final String KEY_STATUS = "backup_status";
    private static final String KEY_STATUS_TS = "backup_status_ts";
    private static final String KEY_LAST_KIND = "backup_last_kind";
    private static final int REQ_BACKUP = 7101;

    private BackupScheduler() {}

    public static void saveConfig(Context ctx, String json) {
        if (ctx == null) return;
        try {
            JSONObject cfg = new JSONObject(json == null || json.trim().isEmpty() ? "{}" : json);
            NotificationHelper.prefs(ctx).edit().putString(KEY_CONFIG, cfg.toString()).apply();
            applySchedule(ctx, cfg);
            BackupAlarmReceiver.notifyConfigChanged();
        } catch (Exception ignored) {
        }
    }

    private static JSONObject readConfig(Context ctx) {
        try {
            return new JSONObject(NotificationHelper.prefs(ctx).getString(KEY_CONFIG, "{}"));
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    public static boolean telegramActive(JSONObject cfg) {
        JSONObject t = cfg.optJSONObject("telegram");
        return t != null && t.optBoolean("enabled", false)
                && !t.optString("token", "").trim().isEmpty()
                && !t.optString("chatId", "").trim().isEmpty();
    }

    public static boolean folderActive(JSONObject cfg) {
        JSONObject f = cfg.optJSONObject("folder");
        return f != null && f.optBoolean("enabled", false)
                && !f.optString("uri", "").trim().isEmpty();
    }

    public static boolean scheduleEnabled(JSONObject cfg) {
        JSONObject s = cfg.optJSONObject("schedule");
        return s != null && s.optBoolean("enabled", false)
                && (telegramActive(cfg) || folderActive(cfg));
    }

    public static void applySchedule(Context ctx, JSONObject cfg) {
        try {
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            PendingIntent pi = alarmIntent(ctx);
            am.cancel(pi);
            if (!scheduleEnabled(cfg)) {
                NotificationHelper.prefs(ctx).edit().putLong(KEY_NEXT_AT, 0).apply();
                return;
            }
            JSONObject sc = cfg.optJSONObject("schedule");
            String time = sc == null ? "00:00" : sc.optString("time", "00:00");
            if (sc != null && "midnight".equals(sc.optString("mode", "midnight"))) time = "00:00";
            int[] hm = parseTime(time);
            long now = System.currentTimeMillis();
            long at = nextTrigger(now, hm[0], hm[1]);
            try {
                if (android.os.Build.VERSION.SDK_INT >= 31 && am.canScheduleExactAlarms()) {
                    am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
                } else {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
                }
            } catch (SecurityException se) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            }
            NotificationHelper.prefs(ctx).edit().putLong(KEY_NEXT_AT, at).apply();
        } catch (Exception ignored) {
        }
    }

    private static int[] parseTime(String s) {
        try {
            if (s != null && s.matches("\\d{1,2}:\\d{2}")) {
                String[] p = s.split(":");
                int h = Math.max(0, Math.min(23, Integer.parseInt(p[0])));
                int m = Math.max(0, Math.min(59, Integer.parseInt(p[1])));
                return new int[]{h, m};
            }
        } catch (Exception ignored) {}
        return new int[]{0, 0};
    }

    private static long nextTrigger(long now, int hour, int minute) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(now);
        c.set(Calendar.HOUR_OF_DAY, hour);
        c.set(Calendar.MINUTE, minute);
        c.set(Calendar.SECOND, 0);
        c.set(Calendar.MILLISECOND, 0);
        if (c.getTimeInMillis() <= now + 3000) c.add(Calendar.DAY_OF_YEAR, 1);
        return c.getTimeInMillis();
    }

    private static PendingIntent alarmIntent(Context ctx) {
        Intent i = new Intent(ctx, BackupAlarmReceiver.class);
        i.setAction(ACTION_BACKUP);
        return PendingIntent.getBroadcast(ctx, REQ_BACKUP, i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    public static void cancel(Context ctx) {
        try {
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            PendingIntent pi = alarmIntent(ctx);
            am.cancel(pi);
            pi.cancel();
            NotificationHelper.prefs(ctx).edit().putLong(KEY_NEXT_AT, 0).apply();
        } catch (Exception ignored) {
        }
    }

    public static void rescheduleIfConfigured(Context ctx) {
        try {
            JSONObject cfg = readConfig(ctx);
            applySchedule(ctx, cfg);
        } catch (Exception ignored) {
        }
    }

    /** Rejoue les actions de la notification pas encore vues par le web : l'instantané reste à jour. */
    private static void refreshPayload(Context ctx, JSONObject payload) {
        try {
            JSONObject state = payload.optJSONObject("state");
            if (state == null) return;
            JSONObject data = state.optJSONObject("data");
            if (data == null) return;
            long since = state.optLong("since", 0);
            long last = state.optLong("timerOp", 0);
            org.json.JSONArray ops = new org.json.JSONArray(TimerNotification.getOpsJson(ctx));
            for (int i = 0; i < ops.length(); i++) {
                JSONObject op = ops.getJSONObject(i);
                if (op.optLong("id", 0) <= last) continue;
                String type = op.optString("type", "");
                long at = op.optLong("at", 0);
                if ("resume".equals(type)) {
                    if (since <= 0) since = at;
                } else {
                    while (since > 0 && since < at) {
                        java.util.Calendar c = java.util.Calendar.getInstance();
                        c.setTimeInMillis(since);
                        String day = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(c.getTime());
                        c.set(java.util.Calendar.HOUR_OF_DAY, 0);
                        c.set(java.util.Calendar.MINUTE, 0);
                        c.set(java.util.Calendar.SECOND, 0);
                        c.set(java.util.Calendar.MILLISECOND, 0);
                        c.add(java.util.Calendar.DAY_OF_MONTH, 1);
                        long end = Math.min(at, c.getTimeInMillis());
                        data.put(day, data.optLong(day, 0) + end - since);
                        since = end;
                    }
                    since = 0;
                }
                state.put("timerOp", op.optLong("id", 0));
            }
            state.put("since", since);
            SimpleDateFormat iso = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US);
            iso.setTimeZone(java.util.TimeZone.getTimeZone("UTC"));
            payload.put("exportedAt", iso.format(new Date()));
        } catch (Exception ignored) {
        }
    }

    /** Exécuté par l'alarme (thread séparé via goAsync) ou lors du rattrapage. */
    public static void runScheduled(Context ctx) {
        if (ctx == null) return;
        SharedPreferences sp = NotificationHelper.prefs(ctx);
        try {
            JSONObject cfg = readConfig(ctx);
            if (!scheduleEnabled(cfg)) {
                applySchedule(ctx, cfg);
                return;
            }
            JSONObject payload = cfg.optJSONObject("payload");
            if (payload != null) refreshPayload(ctx, payload);
            String json = payload == null ? "{}" : payload.toString();
            long now = System.currentTimeMillis();
            String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date(now));
            boolean wasAny = false, anyOk = false;
            StringBuilder okKinds = new StringBuilder();
            StringBuilder errs = new StringBuilder();

            if (telegramActive(cfg)) {
                wasAny = true;
                JSONObject t = cfg.optJSONObject("telegram");
                TelegramBackup.Result r = TelegramBackup.sendDocument(
                        t.optString("token", ""), t.optString("chatId", ""), json, today);
                if (r.ok) {
                    anyOk = true;
                    if (okKinds.length() > 0) okKinds.append("+");
                    okKinds.append("telegram");
                    sp.edit().putString("backup_tg_file_id", r.fileId)
                            .putLong("backup_tg_message_id", r.messageId).apply();
                } else if (!r.error.isEmpty()) {
                    errs.append("Telegram : ").append(r.error);
                }
            }
            if (folderActive(cfg)) {
                wasAny = true;
                JSONObject f = cfg.optJSONObject("folder");
                Uri uri;
                try { uri = Uri.parse(f.optString("uri", "")); } catch (Exception e) { uri = null; }
                String err = FolderBackup.writeBackup(ctx, uri, json);
                if (err == null) {
                    anyOk = true;
                    if (okKinds.length() > 0) okKinds.append("+");
                    okKinds.append("folder");
                } else {
                    if (errs.length() > 0) errs.append(" · ");
                    errs.append("Dossier : ").append(err);
                }
            }
            SharedPreferences.Editor ed = sp.edit();
            if (anyOk) {
                ed.putLong(KEY_LAST_TS, now)
                        .putString(KEY_LAST_AUTO_DAY, today)
                        .putString(KEY_LAST_KIND, okKinds.toString())
                        .putString(KEY_STATUS, "")
                        .putLong(KEY_STATUS_TS, now);
            } else if (wasAny) {
                ed.putString(KEY_STATUS, errs.length() > 0 ? errs.toString() : "Sauvegarde automatique impossible.")
                        .putLong(KEY_STATUS_TS, now);
            }
            ed.apply();
        } catch (Exception e) {
            NotificationHelper.prefs(ctx).edit()
                    .putString(KEY_STATUS, "Sauvegarde automatique impossible.")
                    .putLong(KEY_STATUS_TS, System.currentTimeMillis()).apply();
        } finally {
            try { applySchedule(ctx, readConfig(ctx)); } catch (Exception ignored) {}
        }
    }

    /** Efface toute la configuration et les traces de planification (réinitialisation d'usine). */
    public static void wipe(Context ctx) {
        cancel(ctx);
        try {
            NotificationHelper.prefs(ctx).edit()
                    .remove(KEY_CONFIG).remove(KEY_NEXT_AT).remove(KEY_LAST_TS)
                    .remove(KEY_LAST_AUTO_DAY).remove(KEY_STATUS).remove(KEY_STATUS_TS)
                    .remove(KEY_LAST_KIND).remove("backup_tg_file_id").remove("backup_tg_message_id").apply();
        } catch (Exception ignored) {
        }
    }
}
