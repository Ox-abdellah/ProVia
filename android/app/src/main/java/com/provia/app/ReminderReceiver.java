package com.provia.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

/**
 * Reçoit les alarmes intelligentes. Recalcule la progression en direct (même si l'app est fermée
 * et que le chrono tourne encore), adapte le message en darija, puis replanifie l'occurrence suivante.
 */
public class ReminderReceiver extends BroadcastReceiver {
    private static void deliver(Context ctx, int id, String channel, String kind, String title, String body) {
        boolean reminder = "reminder".equals(kind);
        boolean summary = "nightly".equals(kind) || "weekly".equals(kind);
        try {
            JSONObject o = new JSONObject();
            o.put("cat", reminder ? "reminders" : (summary ? "summaries" : "progress"));
            o.put("type", reminder ? "reminder" : (summary ? "summary" : "success"));
            o.put("kind", reminder ? "reminder" : (summary ? "summary" : kind));
            o.put("group", reminder ? "provia_reminders" : (summary ? "provia_summaries" : "provia_progress"));
            o.put("fullText", summary);
            NotificationHelper.postOptions(ctx, id, channel, title, body, o.toString());
        } catch (Exception e) {
            NotificationHelper.post(ctx, id, channel, title, body);
        }
    }

    @Override
    public void onReceive(Context ctx, Intent intent) {
        try {
            NotificationHelper.createChannels(ctx);
            int id = intent.getIntExtra("id", 0);
            String channel = intent.getStringExtra("channel");
            if (channel == null || channel.isEmpty()) channel = "reminders";
            String title = intent.getStringExtra("title");
            String body = intent.getStringExtra("body");
            String kind = intent.getStringExtra("kind");
            long at = intent.getLongExtra("at", System.currentTimeMillis());
            if (title == null || title.isEmpty()) title = "ProVia";
            if (body == null) body = "";
            if (kind == null) kind = "reminder";

            SharedPreferences sp = NotificationHelper.prefs(ctx);
            boolean fg = sp.getBoolean("fg", false);
            long now = System.currentTimeMillis();
            String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date(now));

            JSONObject st;
            try {
                st = new JSONObject(sp.getString("state", "{}"));
            } catch (Exception e) {
                st = new JSONObject();
            }
            long goal = st.optLong("goalMs", 6 * 3600000L);
            if (goal <= 0) goal = 6 * 3600000L;
            String stDay = st.optString("dayKey", "");
            long since = st.optLong("since", 0);
            boolean isToday = today.equals(stDay);

            // Progression d'aujourd'hui, en direct.
            long todayMs = 0;
            if (isToday) {
                todayMs = st.optLong("todayMs", 0);
                if (since > 0) todayMs += Math.max(0, now - since);
            } else if (since > 0) {
                Calendar c = Calendar.getInstance();
                c.set(Calendar.HOUR_OF_DAY, 0);
                c.set(Calendar.MINUTE, 0);
                c.set(Calendar.SECOND, 0);
                c.set(Calendar.MILLISECOND, 0);
                todayMs = Math.max(0, now - Math.max(since, c.getTimeInMillis()));
            }

            String nm = NotificationHelper.firstName(ctx);
            boolean hasNm = !nm.isEmpty();

            if (!fg && !NotificationHelper.inQuietHours(ctx)) {
                if ("reminder".equals(kind)) {
                    if (isToday && todayMs >= goal) {
                        String gd = sp.getString("goal_notified_day", "");
                        if (!today.equals(gd)) {
                            sp.edit().putString("goal_notified_day", today).apply();
                            deliver(ctx, id, channel, kind, "L-objectif tkemmel 🎉",
                                    (hasNm ? "Bravo " + nm + " ! " : "Bravo ! ")
                                            + "Kemmelti " + NotificationHelper.fmtDur(goal) + " lyoum. Fkhr b rassek.");
                        }
                    } else if ((!isToday && !stDay.isEmpty()) || todayMs <= 0) {
                        deliver(ctx, id, channel, kind, "Nhar jdid, bdaya jdida",
                                "L-objectif dyal lyoum howa " + NotificationHelper.fmtDur(goal)
                                        + ". Lance l-chrono mnin tkon jahez.");
                    } else {
                        deliver(ctx, id, channel, kind,
                                NotificationHelper.fill(title, todayMs, goal, nm),
                                NotificationHelper.fill(body, todayMs, goal, nm));
                    }
                } else if ("nightly".equals(kind)) {
                    String t2, b2;
                    if (isToday) {
                        if (todayMs >= goal) {
                            t2 = "Bilan dyal lyoum · Kemmelti 🎉";
                            b2 = (hasNm ? "Mzyan a " + nm + " ! " : "Mzyan ! ")
                                    + NotificationHelper.fmtDur(todayMs) + " men " + NotificationHelper.fmtDur(goal)
                                    + ". Rtte7 w nssa 3la rassek.";
                        } else if (todayMs <= 0) {
                            t2 = "Bilan dyal lyoum";
                            b2 = "Ma tsjjlat ta session lyoum. Ghedda nhar jdid, bda mn lwl.";
                        } else {
                            t2 = "Bilan dyal lyoum";
                            b2 = (hasNm ? nm + ", jme3ti " : "Jme3ti ")
                                    + NotificationHelper.fmtDur(todayMs) + " men " + NotificationHelper.fmtDur(goal)
                                    + ". Bqa lik " + NotificationHelper.fmtDur(Math.max(0, goal - todayMs))
                                    + " 9bel ma yfut nhar.";
                        }
                    } else {
                        t2 = "Bilan dyal lyoum";
                        b2 = "Ma tsjjlat ta session lyoum. Ghedda nhar jdid, bda mn lwl.";
                    }
                    deliver(ctx, id, channel, kind, t2, b2);
                    sp.edit().putString("last_nightly_day", today).apply();
                } else if ("weekly".equals(kind)) {
                    String t2 = title == null || title.isEmpty() ? "Bilan dyal simana" : NotificationHelper.fill(title, todayMs, goal, nm);
                    String b2 = (hasNm ? nm + ", " : "") + "simana tsalat. Chouf chno dert w wejjed l-simana jaya.";
                    deliver(ctx, id, channel, kind, t2, b2);
                    sp.edit().putString("last_weekly_day", today).apply();
                } else {
                    deliver(ctx, id, channel, kind,
                            NotificationHelper.fill(title, todayMs, goal, nm),
                            NotificationHelper.fill(body, todayMs, goal, nm));
                }
            }

            // Replanifie l'occurrence suivante (quotidienne ou hebdomadaire) à la même heure locale.
            long nextAt = NotificationHelper.nextOccurrence(at, now, kind);
            NotificationHelper.scheduleAlarm(ctx, id, channel, title, body, nextAt, kind, true);
        } catch (Exception e) {
            // Ne jamais planter dans un receiver.
        }
    }
}
