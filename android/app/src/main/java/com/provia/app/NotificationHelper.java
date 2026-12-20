package com.provia.app;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.provider.Settings;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;

/** Canaux, notifications et alarmes intelligentes (fonctionnent app fermée + après redémarrage). */
public final class NotificationHelper {
    public static final String PREFS = "provia_native";
    public static final String ACTION_REMINDER = "com.provia.app.ACTION_REMINDER";
    public static final String ACTION_SNOOZE = "com.provia.app.ACTION_SNOOZE";
    public static final String ACTION_SNOOZE_FIRE = "com.provia.app.ACTION_SNOOZE_FIRE";
    public static final String ACTION_DISMISS = "com.provia.app.ACTION_DISMISS";
    public static final String CH_REMINDERS = "provia_reminders";
    public static final String CH_PROGRESS = "provia_progress";
    public static final String CH_SUMMARIES = "provia_summaries";

    private NotificationHelper() {}

    public static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public static void createChannels(Context ctx) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        SharedPreferences sp = prefs(ctx);
        android.net.Uri snd = Settings.System.DEFAULT_NOTIFICATION_URI;
        boolean sRem = sp.getBoolean("cfg_sound_reminders", true), vRem = sp.getBoolean("cfg_vib_reminders", true);
        boolean sPro = sp.getBoolean("cfg_sound_progress", true), vPro = sp.getBoolean("cfg_vib_progress", true);
        boolean sSum = sp.getBoolean("cfg_sound_summaries", true), vSum = sp.getBoolean("cfg_vib_summaries", true);

        NotificationChannel r = new NotificationChannel(CH_REMINDERS, ctx.getString(R.string.channel_reminders_name), NotificationManager.IMPORTANCE_HIGH);
        r.setDescription(ctx.getString(R.string.channel_reminders_desc));
        r.setSound(sRem ? snd : null, null);
        r.enableVibration(vRem);
        r.setShowBadge(true);

        NotificationChannel p = new NotificationChannel(CH_PROGRESS, ctx.getString(R.string.channel_progress_name), NotificationManager.IMPORTANCE_DEFAULT);
        p.setDescription(ctx.getString(R.string.channel_progress_desc));
        p.setSound(sPro ? snd : null, null);
        p.enableVibration(vPro);
        p.setShowBadge(true);

        NotificationChannel s = new NotificationChannel(CH_SUMMARIES, ctx.getString(R.string.channel_summaries_name), NotificationManager.IMPORTANCE_DEFAULT);
        s.setDescription(ctx.getString(R.string.channel_summaries_desc));
        s.setSound(sSum ? snd : null, null);
        s.enableVibration(vSum);
        s.setShowBadge(true);

        nm.createNotificationChannel(r);
        nm.createNotificationChannel(p);
        nm.createNotificationChannel(s);
        TimerNotification.createChannel(ctx);
    }

    public static String channelId(String key) {
        if ("reminders".equals(key)) return CH_REMINDERS;
        if ("summaries".equals(key)) return CH_SUMMARIES;
        return CH_PROGRESS;
    }

    public static boolean canNotify(Context ctx) {
        try {
            if (Build.VERSION.SDK_INT >= 33 && ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                return false;
            }
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            return nm != null && nm.areNotificationsEnabled();
        } catch (Exception e) {
            return false;
        }
    }

    public static boolean post(Context ctx, int id, String channelKey, String title, String body) {
        return postOptions(ctx, id, channelKey, title, body, null);
    }

    /** Synchronise la configuration de notifications (heures calmes, bilans, son/vibration). */
    public static void syncConfig(Context ctx, String json) {
        try {
            JSONObject o = new JSONObject(json == null ? "{}" : json);
            SharedPreferences.Editor ed = prefs(ctx).edit();
            ed.putBoolean("cfg_quietEnabled", o.optBoolean("quietEnabled", false));
            ed.putInt("cfg_quietStart", parseHHMM(o.optString("quietStart", "23:00"), 23 * 60));
            ed.putInt("cfg_quietEnd", parseHHMM(o.optString("quietEnd", "07:00"), 7 * 60));
            ed.putString("cfg_nightlyTime", o.optString("nightlyTime", "22:45"));
            ed.putString("cfg_weeklyTime", o.optString("weeklyTime", "20:30"));
            JSONObject snd = o.optJSONObject("sound");
            JSONObject vib = o.optJSONObject("vibration");
            if (snd != null) {
                ed.putBoolean("cfg_sound_reminders", snd.optBoolean("reminders", true));
                ed.putBoolean("cfg_sound_progress", snd.optBoolean("progress", true));
                ed.putBoolean("cfg_sound_summaries", snd.optBoolean("summaries", true));
            }
            if (vib != null) {
                ed.putBoolean("cfg_vib_reminders", vib.optBoolean("reminders", true));
                ed.putBoolean("cfg_vib_progress", vib.optBoolean("progress", true));
                ed.putBoolean("cfg_vib_summaries", vib.optBoolean("summaries", true));
            }
            ed.apply();
            createChannels(ctx);
        } catch (Exception e) {
            // Configuration invalide : on conserve les valeurs précédentes.
        }
    }

    private static int parseHHMM(String v, int def) {
        try {
            String[] p = String.valueOf(v).trim().split(":");
            if (p.length < 2) return def;
            int h = Math.max(0, Math.min(23, Integer.parseInt(p[0].trim())));
            int m = Math.max(0, Math.min(59, Integer.parseInt(p[1].trim())));
            return h * 60 + m;
        } catch (Exception e) {
            return def;
        }
    }

    public static boolean inQuietHours(Context ctx, Calendar now) {
        try {
            SharedPreferences sp = prefs(ctx);
            if (!sp.getBoolean("cfg_quietEnabled", false)) return false;
            int a = sp.getInt("cfg_quietStart", 23 * 60);
            int b = sp.getInt("cfg_quietEnd", 7 * 60);
            if (a == b) return false;
            int m = now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE);
            return a < b ? (m >= a && m < b) : (m >= a || m < b);
        } catch (Exception e) {
            return false;
        }
    }

    public static boolean inQuietHours(Context ctx) {
        return inQuietHours(ctx, Calendar.getInstance());
    }

    private static int channelColor(String channelKey, String cat, String kind) {
        if ("summaries".equals(channelKey) || "summaries".equals(cat) || "summary".equals(kind)) return 0xFF3E5285;
        if ("reminders".equals(channelKey) || "reminders".equals(cat) || "reminder".equals(kind)) return 0xFFE58A3A;
        if ("record".equals(kind)) return 0xFFD99D2C;
        if ("success".equals(kind)) return 0xFF5C8A5E;
        return 0xFFC8734A;
    }

    private static int summaryId(String channelKey) {
        if ("reminders".equals(channelKey)) return 9101;
        if ("summaries".equals(channelKey)) return 9102;
        return 9103;
    }

    public static boolean postOptions(Context ctx, int id, String channelKey, String title, String body, String optionsJson) {
        try {
            if (!canNotify(ctx)) return false;
            JSONObject o = new JSONObject(optionsJson == null ? "{}" : optionsJson);
            if (!o.optBoolean("force", false) && inQuietHours(ctx)) return false;
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return false;
            if (title == null || title.isEmpty()) title = "ProVia";
            if (body == null) body = "";
            if (channelKey == null || channelKey.isEmpty()) channelKey = "progress";
            String cat = o.optString("cat", channelKey);
            String kind = o.optString("kind", "");
            boolean summary = "summaries".equals(channelKey) || "summaries".equals(cat) || "summary".equals(kind);
            boolean reminder = "reminders".equals(channelKey) || "reminders".equals(cat) || "reminder".equals(kind);
            boolean sound = o.optBoolean("sound", true);
            boolean vib = o.optBoolean("vibration", true);
            int progress = o.optInt("progress", -1);
            String group = o.optString("group", "");
            if (group == null || group.trim().isEmpty()) group = "provia_" + channelKey;
            int color = channelColor(channelKey, cat, kind);

            Intent open = new Intent(ctx, MainActivity.class);
            open.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            open.putExtra("open_notifications", true);
            PendingIntent pi = PendingIntent.getActivity(ctx, id, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            String category = reminder ? Notification.CATEGORY_REMINDER : Notification.CATEGORY_STATUS;
            Notification.Builder b = new Notification.Builder(ctx, channelId(channelKey))
                    .setSmallIcon(R.drawable.ic_stat_provia)
                    .setColor(color)
                    .setContentTitle(title)
                    .setContentText(body)
                    .setStyle(new Notification.BigTextStyle().bigText(body))
                    .setAutoCancel(true)
                    .setContentIntent(pi)
                    .setCategory(category)
                    .setGroup(group)
                    .setVisibility(Notification.VISIBILITY_PRIVATE)
                    .setShowWhen(true)
                    .setWhen(System.currentTimeMillis());
            if (progress >= 0 && progress <= 100) {
                b.setProgress(100, progress, false);
                b.setSubText(progress + " %");
            }
            if (!sound) {
                b.setSound(null);
                b.setVibrate(null);
            }
            if (!vib) b.setVibrate(new long[]{0, 1});

            if (reminder) {
                Intent start = new Intent(ctx, MainActivity.class);
                start.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                start.putExtra("start_timer", true);
                PendingIntent startPi = PendingIntent.getActivity(ctx, id + 100000, start, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                Intent snooze = new Intent(ctx, NotificationActionReceiver.class);
                snooze.setAction(ACTION_SNOOZE);
                snooze.putExtra("id", id);
                snooze.putExtra("channel", channelKey);
                snooze.putExtra("title", title);
                snooze.putExtra("body", body);
                snooze.putExtra("cat", cat);
                snooze.putExtra("kind", kind);
                PendingIntent snoozePi = PendingIntent.getBroadcast(ctx, id + 200000, snooze, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                Intent ignore = new Intent(ctx, NotificationActionReceiver.class);
                ignore.setAction(ACTION_DISMISS);
                ignore.putExtra("id", id);
                PendingIntent ignorePi = PendingIntent.getBroadcast(ctx, id + 300000, ignore, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                b.addAction(new Notification.Action.Builder(R.drawable.ic_stat_provia, "Lance chrono", startPi).build());
                b.addAction(new Notification.Action.Builder(R.drawable.ic_stat_provia, "Men b3d (30 min)", snoozePi).build());
                b.addAction(new Notification.Action.Builder(R.drawable.ic_stat_provia, "Ignori", ignorePi).build());
                b.setOngoing(false);
            } else if (summary) {
                Intent view = new Intent(ctx, MainActivity.class);
                view.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                view.putExtra("open_notifications", true);
                PendingIntent viewPi = PendingIntent.getActivity(ctx, id + 100000, view, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                b.addAction(new Notification.Action.Builder(R.drawable.ic_stat_provia, "Voir le bilan", viewPi).build());
            }
            nm.notify(id, b.build());

            // Regroupement anti-spam : un résumé de groupe unique par canal.
            if (!o.optBoolean("noGroupSummary", false)) {
                Notification.Builder sb = new Notification.Builder(ctx, channelId(channelKey))
                        .setSmallIcon(R.drawable.ic_stat_provia)
                        .setColor(color)
                        .setContentTitle("ProVia")
                        .setContentText("Rappels dkiyin, bilans w records")
                        .setStyle(new Notification.BigTextStyle().bigText("Rappels dkiyin, bilans w records"))
                        .setContentIntent(pi)
                        .setGroup(group)
                        .setGroupSummary(true)
                        .setAutoCancel(true)
                        .setCategory(Notification.CATEGORY_STATUS);
                nm.notify(summaryId(channelKey), sb.build());
            }
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private static PendingIntent alarmIntent(Context ctx, int id, String channelKey, String title, String body, long at, String kind) {
        Intent i = new Intent(ctx, ReminderReceiver.class);
        i.setAction(ACTION_REMINDER);
        i.putExtra("id", id);
        i.putExtra("channel", channelKey);
        i.putExtra("title", title);
        i.putExtra("body", body);
        i.putExtra("at", at);
        i.putExtra("kind", kind);
        return PendingIntent.getBroadcast(ctx, id, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    public static void scheduleAlarm(Context ctx, int id, String channelKey, String title, String body, long at, String kind, boolean persist) {
        try {
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            PendingIntent pi = alarmIntent(ctx, id, channelKey, title, body, at, kind);
            am.cancel(pi);
            if (at <= System.currentTimeMillis() + 1000) return;
            if (Build.VERSION.SDK_INT >= 31 && am.canScheduleExactAlarms()) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            } else {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            }
            if (persist) saveAlarm(ctx, id, channelKey, title, body, at, kind);
        } catch (Exception e) {
            // ignore
        }
    }

    public static void cancelAlarm(Context ctx, int id) {
        try {
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            Intent i = new Intent(ctx, ReminderReceiver.class);
            i.setAction(ACTION_REMINDER);
            PendingIntent pi = PendingIntent.getBroadcast(ctx, id, i, PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
            if (pi != null && am != null) {
                am.cancel(pi);
                pi.cancel();
            }
            removeAlarm(ctx, id);
        } catch (Exception e) {
            // ignore
        }
    }

    public static void cancelAll(Context ctx) {
        for (Integer id : getAlarmIds(ctx)) cancelAlarm(ctx, id);
    }

    private static JSONObject readAlarms(Context ctx) {
        try {
            return new JSONObject(prefs(ctx).getString("alarms", "{}"));
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    private static void writeAlarms(Context ctx, JSONObject o) {
        prefs(ctx).edit().putString("alarms", o.toString()).apply();
    }

    public static void saveAlarm(Context ctx, int id, String channelKey, String title, String body, long at, String kind) {
        JSONObject o = readAlarms(ctx);
        try {
            JSONObject a = new JSONObject();
            a.put("id", id);
            a.put("channel", channelKey);
            a.put("title", title);
            a.put("body", body);
            a.put("at", at);
            a.put("kind", kind);
            o.put(String.valueOf(id), a);
            writeAlarms(ctx, o);
        } catch (Exception e) {
            // ignore
        }
    }

    public static void removeAlarm(Context ctx, int id) {
        JSONObject o = readAlarms(ctx);
        if (o.has(String.valueOf(id))) {
            o.remove(String.valueOf(id));
            writeAlarms(ctx, o);
        }
    }

    public static JSONObject getAlarm(Context ctx, int id) {
        return readAlarms(ctx).optJSONObject(String.valueOf(id));
    }

    public static List<Integer> getAlarmIds(Context ctx) {
        List<Integer> ids = new ArrayList<>();
        Iterator<String> it = readAlarms(ctx).keys();
        while (it.hasNext()) {
            try {
                ids.add(Integer.parseInt(it.next()));
            } catch (Exception e) {
                // ignore
            }
        }
        return ids;
    }

    public static String getPendingJson(Context ctx) {
        JSONArray arr = new JSONArray();
        JSONObject o = readAlarms(ctx);
        Iterator<String> it = o.keys();
        while (it.hasNext()) {
            JSONObject a = o.optJSONObject(it.next());
            if (a != null) arr.put(a);
        }
        return arr.toString();
    }

    /** Prochaine occurrence d'une alarme récurrente (quotidienne ou hebdomadaire) à la même heure locale. */
    public static long nextOccurrence(long from, long now, String kind) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(from > 0 ? from : now);
        int step = "weekly".equals(kind) ? 7 : 1;
        int guard = 0;
        while (c.getTimeInMillis() <= now + 60000 && guard++ < 4000) {
            c.add(Calendar.DAY_OF_YEAR, step);
        }
        return c.getTimeInMillis();
    }

    /** Réenregistre toutes les alarmes après redémarrage / mise à jour / changement d'heure. */
    public static void rescheduleAll(Context ctx) {
        createChannels(ctx);
        JSONObject o = readAlarms(ctx);
        long now = System.currentTimeMillis();
        Iterator<String> it = o.keys();
        List<String> keys = new ArrayList<>();
        while (it.hasNext()) keys.add(it.next());
        for (String key : keys) {
            JSONObject a = o.optJSONObject(key);
            if (a == null) continue;
            long at = a.optLong("at", 0);
            String kind = a.optString("kind", "reminder");
            if (at <= now + 1000) {
                at = nextOccurrence(at, now, kind);
                try {
                    a.put("at", at);
                } catch (Exception e) {
                    // ignore
                }
            }
            scheduleAlarm(ctx, a.optInt("id"), a.optString("channel"), a.optString("title"), a.optString("body"), at, kind, false);
        }
        writeAlarms(ctx, o);
    }

    /** Formate une durée en français : "45 min", "2 h", "2,5 h". */
    public static String fmtDur(long ms) {
        if (ms < 0) ms = 0;
        long mins = Math.round(ms / 60000.0);
        if (mins < 60) return mins + " min";
        double h = Math.round(ms / 3600000.0 * 10.0) / 10.0;
        if (Math.abs(h - Math.rint(h)) < 0.05) return ((long) Math.rint(h)) + " h";
        return String.format(Locale.FRANCE, "%.1f h", h);
    }

    /** Prénom enregistré par l'application web (ou repris du dernier état synchronisé). */
    public static String firstName(Context ctx) {
        String n = "";
        try {
            n = prefs(ctx).getString("first_name", "");
        } catch (Exception e) {
            n = "";
        }
        if (n == null) n = "";
        n = n.replaceAll("\\s+", " ").trim();
        if (n.length() > 30) n = n.substring(0, 30);
        if (n.isEmpty()) {
            try {
                JSONObject st = new JSONObject(prefs(ctx).getString("state", "{}"));
                n = st.optString("name", "").replaceAll("\\s+", " ").trim();
                if (n.length() > 30) n = n.substring(0, 30);
            } catch (Exception e) {
                // ignore
            }
        }
        return n;
    }

    /** Remplace les jetons {done}, {left}, {goal}, {pct}, {name} par les valeurs en direct. */
    public static String fill(String tpl, long todayMs, long goalMs) {
        return fill(tpl, todayMs, goalMs, "");
    }

    public static String fill(String tpl, long todayMs, long goalMs, String name) {
        if (tpl == null) return "";
        long done = Math.max(0, todayMs);
        long left = Math.max(0, goalMs - done);
        int pct = goalMs > 0 ? (int) Math.round(Math.min(1.0, (double) done / (double) goalMs) * 100.0) : 0;
        String out = tpl.replace("{done}", fmtDur(done))
                .replace("{left}", fmtDur(left))
                .replace("{goal}", fmtDur(goalMs))
                .replace("{pct}", String.valueOf(pct))
                .replace("{name}", name == null ? "" : name);
        return out.replaceAll("[ \\t]{2,}", " ").replaceAll("^[,:;]\\s*", "").trim();
    }
}
