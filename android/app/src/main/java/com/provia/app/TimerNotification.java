package com.provia.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.Bundle;
import android.service.notification.StatusBarNotification;

import org.json.JSONArray;
import org.json.JSONObject;

import java.lang.reflect.Method;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

/**
 * Minuteur natif continu du chrono ProVia.
 *
 * Le web reste la source de vérité (localStorage prod_v1) et pousse ici un miroir persistant
 * {active, since, acc, dayKey, goalMs}. La notification utilise le chronomètre système
 * (setUsesChronometer + setWhen) : SystemUI l'affiche et le fait avancer seul, sans setInterval,
 * sans service de premier plan et même si le processus de l'application est tué.
 *
 * Les actions Pause / Reprendre / Arrêter sont reçues par TimerActionReceiver : elles mettent à
 * jour le miroir natif immédiatement puis ajoutent une opération horodatée idempotente dans
 * timer_ops. L'application web rejoue ces opérations (addSpan / since / timerOn) à la reprise,
 * ce qui évite tout doublon de statistiques et garde un seul état cohérent.
 */
public final class TimerNotification {
    public static final String CH_TIMER = "provia_timer";
    public static final int NOTIF_ID = 7002;
    /** Android 16 Live Updates (API 36 / 36.1) : demande de promotion et drapeau système. */
    public static final String EXTRA_REQUEST_PROMOTED_ONGOING = "android.requestPromotedOngoing";
    public static final int FLAG_PROMOTED_ONGOING = 0x00040000; // 262144, fixé par le système (API 36+)
    private static final long DEFAULT_GOAL = 6 * 3600000L;
    private static final int PROMOTION_API = 36;
    private static final int REQ_CONTENT = 7100, REQ_PAUSE = 7101, REQ_RESUME = 7102, REQ_STOP = 7103, REQ_REFRESH = 7104;
    public static final String ACTION_PAUSE = "com.provia.app.TIMER_PAUSE";
    public static final String ACTION_RESUME = "com.provia.app.TIMER_RESUME";
    public static final String ACTION_STOP = "com.provia.app.TIMER_STOP";
    public static final String ACTION_REFRESH = "com.provia.app.TIMER_REFRESH";
    public static final String ACTION_EVENT = "com.provia.app.TIMER_EVENT";

    private static final String KEY_STATE = "timer";
    private static final String KEY_OPS = "timer_ops";
    private static final String KEY_SEQ = "timer_op_seq";
    private static final Object LOCK = new Object();

    private TimerNotification() {}

    public static void createChannel(Context ctx) {
        if (Build.VERSION.SDK_INT < 26) return;
        try {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            NotificationChannel ch = new NotificationChannel(CH_TIMER, ctx.getString(R.string.channel_timer_name), NotificationManager.IMPORTANCE_LOW);
            ch.setDescription(ctx.getString(R.string.channel_timer_desc));
            ch.setShowBadge(false);
            ch.enableVibration(false);
            ch.enableLights(false);
            ch.setSound(null, null);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(ch);
        } catch (Exception e) {
            // ignore
        }
    }

    private static SharedPreferences sp(Context c) {
        return NotificationHelper.prefs(c);
    }

    private static JSONObject readState(Context ctx) {
        try {
            return new JSONObject(sp(ctx).getString(KEY_STATE, "{}"));
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    private static void writeState(Context ctx, JSONObject o) {
        sp(ctx).edit().putString(KEY_STATE, o.toString()).commit();
    }

    private static JSONArray readOps(Context ctx) {
        try {
            return new JSONArray(sp(ctx).getString(KEY_OPS, "[]"));
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    private static void writeOps(Context ctx, JSONArray a) {
        sp(ctx).edit().putString(KEY_OPS, a.toString()).commit();
    }

    private static String todayKey(long now) {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date(now));
    }

    static long startOfToday(long now) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(now);
        c.set(Calendar.HOUR_OF_DAY, 0);
        c.set(Calendar.MINUTE, 0);
        c.set(Calendar.SECOND, 0);
        c.set(Calendar.MILLISECOND, 0);
        return c.getTimeInMillis();
    }

    private static long nextMidnight(long now) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(now);
        c.set(Calendar.HOUR_OF_DAY, 0);
        c.set(Calendar.MINUTE, 0);
        c.set(Calendar.SECOND, 0);
        c.set(Calendar.MILLISECOND, 0);
        c.add(Calendar.DAY_OF_YEAR, 1);
        return c.getTimeInMillis();
    }

    /** Total « aujourd'hui » cohérent avec dayTotal() côté web, même si le chrono a traversé minuit. */
    private static long todayTotal(JSONObject st, long now) {
        String today = todayKey(now);
        long total = today.equals(st.optString("dayKey", "")) ? Math.max(0, st.optLong("acc", 0)) : 0;
        long since = st.optLong("since", 0);
        if (since > 0) total += Math.max(0, now - Math.max(since, startOfToday(now)));
        return total;
    }

    /** Timestamp de base pour que (now - when) == total du jour affiché par l'application. */
    private static long chronoBase(JSONObject st, long now) {
        long since = st.optLong("since", 0);
        if (since <= 0) return now;
        long sot = startOfToday(now);
        String today = todayKey(now);
        if (since >= sot) {
            long acc = today.equals(st.optString("dayKey", "")) ? Math.max(0, st.optLong("acc", 0)) : 0;
            return since - acc;
        }
        return sot; // session commencée avant minuit : le chrono affiche le total depuis minuit
    }

    private static void appendOp(Context ctx, String type, long at, long since) {
        long seq = sp(ctx).getLong(KEY_SEQ, 0) + 1;
        JSONArray ops = readOps(ctx);
        try {
            JSONObject o = new JSONObject();
            o.put("id", seq);
            o.put("type", type);
            o.put("at", at);
            o.put("since", since);
            ops.put(o);
            if (ops.length() > 60) {
                JSONArray trimmed = new JSONArray();
                for (int i = ops.length() - 60; i < ops.length(); i++) trimmed.put(ops.get(i));
                ops = trimmed;
            }
        } catch (Exception e) {
            // ignore
        }
        sp(ctx).edit().putLong(KEY_SEQ, seq).putString(KEY_OPS, ops.toString()).commit();
    }

    /* ================= Pont JS → natif ================= */

    /** Synchronisation JS → natif : le web envoie l'état courant du chrono. */
    public static void syncFromJs(Context ctx, String json) {
        if (json == null) return;
        synchronized (LOCK) {
            try {
                JSONObject in = new JSONObject(json);
                JSONObject st = readState(ctx);
                st.put("since", Math.max(0, in.optLong("since", 0)));
                st.put("dayKey", in.optString("dayKey", todayKey(System.currentTimeMillis())));
                st.put("acc", Math.max(0, in.optLong("acc", 0)));
                st.put("goalMs", Math.max(0, in.optLong("goalMs", 6 * 3600000L)));
                st.put("active", in.optBoolean("active", false));
                writeState(ctx, st);
            } catch (Exception e) {
                return;
            }
        }
        try { FocusMode.sync(ctx); } catch (Exception ignored) {}
        refresh(ctx);
    }

    public static String getOpsJson(Context ctx) {
        synchronized (LOCK) {
            return readOps(ctx).toString();
        }
    }

    public static void ackOps(Context ctx, int upToId) {
        synchronized (LOCK) {
            JSONArray ops = readOps(ctx);
            JSONArray out = new JSONArray();
            for (int i = 0; i < ops.length(); i++) {
                JSONObject o = ops.optJSONObject(i);
                if (o != null && o.optLong("id", 0) > upToId) out.put(o);
            }
            writeOps(ctx, out);
        }
    }

    /* ================= Actions de la notification ================= */

    public static void onAction(Context ctx, String action) {
        long now = System.currentTimeMillis();
        boolean event = false, cancelled = false;
        synchronized (LOCK) {
            JSONObject st = readState(ctx);
            boolean active = st.optBoolean("active", false);
            if (active) {
                if (ACTION_PAUSE.equals(action)) {
                    long since = st.optLong("since", 0);
                    if (since > 0) {
                        appendOp(ctx, "pause", now, since);
                        long total = todayTotal(st, now);
                        try {
                            st.put("since", 0);
                            st.put("acc", total);
                            st.put("dayKey", todayKey(now));
                            st.put("active", true);
                            writeState(ctx, st);
                        } catch (Exception e) {
                            // ignore
                        }
                    }
                } else if (ACTION_RESUME.equals(action)) {
                    long since = st.optLong("since", 0);
                    if (since <= 0) {
                        appendOp(ctx, "resume", now, now);
                        try {
                            String today = todayKey(now);
                            if (!today.equals(st.optString("dayKey", ""))) {
                                st.put("acc", 0);
                                st.put("dayKey", today);
                            }
                            st.put("since", now);
                            st.put("active", true);
                            writeState(ctx, st);
                        } catch (Exception e) {
                            // ignore
                        }
                    }
                } else if (ACTION_STOP.equals(action)) {
                    long since = st.optLong("since", 0);
                    appendOp(ctx, "stop", now, since);
                    try {
                        long total = todayTotal(st, now);
                        st.put("since", 0);
                        st.put("acc", total);
                        st.put("dayKey", todayKey(now));
                        st.put("active", false);
                        writeState(ctx, st);
                    } catch (Exception e) {
                        // ignore
                    }
                    cancelled = true;
                }
                event = true;
            }
        }
        try { FocusMode.sync(ctx); } catch (Exception ignored) {}
        if (cancelled) {
            cancelNotification(ctx);
            cancelMidnight(ctx);
        } else {
            refresh(ctx);
        }
        if (event) broadcastEvent(ctx);
    }

    /**
     * Après redémarrage / mise à jour / changement d'heure : restaure la notification si le chrono
     * est actif. Le miroir natif est d'abord normalisé (objectif, compteur, dayKey) puis on repasse
     * par {@link #refresh(Context)}, exactement comme au démarrage normal. Il n'existe donc aucune
     * construction de notification spécifique au boot.
     */
    public static void restore(Context ctx) {
        createChannel(ctx);
        boolean active;
        synchronized (LOCK) {
            JSONObject st = readState(ctx);
            normalizeState(st, System.currentTimeMillis());
            active = st.optBoolean("active", false);
            // On persiste les valeurs réparées (notamment après une mise à jour / un redémarrage)
            // pour que les actions de notification et l'application web repartent du même état.
            if (active) writeState(ctx, st);
        }
        try { FocusMode.sync(ctx); } catch (Exception ignored) {}
        if (!active) {
            cancelNotification(ctx);
            cancelMidnight(ctx);
            return;
        }
        refresh(ctx);
    }

    /**
     * Chemin unique de mise à jour : démarrage, synchronisation web, action de notification,
     * minuit, redémarrage. {@link #restore(Context)} ne construit jamais de notification lui-même.
     */
    static JSONObject peek(Context ctx) {
        synchronized (LOCK) {
            JSONObject st = readState(ctx);
            normalizeState(st, System.currentTimeMillis());
            return st;
        }
    }

    public static void refresh(Context ctx) {
        JSONObject st;
        long now = System.currentTimeMillis();
        synchronized (LOCK) {
            st = readState(ctx);
            normalizeState(st, now);
        }
        ProViaWidget.update(ctx);
        if (!st.optBoolean("active", false)) {
            TickService.sync(ctx, false);
            cancelNotification(ctx);
            cancelMidnight(ctx);
            return;
        }
        createChannel(ctx);
        scheduleMidnight(ctx);
        if (!NotificationHelper.canNotify(ctx)) return; // permission refusée : le chrono web reste intact

        try {
            Notification n = buildNotification(ctx, st, now);
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            // Même ID à chaque fois : une restauration répétée met à jour la notification au lieu
            // d'en créer une deuxième.
            if (nm != null) nm.notify(NOTIF_ID, n);
            TickService.sync(ctx, st.optLong("since", 0) > 0);
        } catch (Exception e) {
            // ignore
        }
    }

    /**
     * Construit la notification complète. Utilisée par le démarrage normal ET la restauration au
     * boot : titre, texte du jour, objectif, chronomètre natif, style étendu, actions et demande
     * Live Update sont donc toujours identiques.
     */
    static Notification buildNotification(Context ctx, JSONObject st, long now) {
        boolean running = st.optLong("since", 0) > 0;
        long goal = Math.max(60000L, st.optLong("goalMs", DEFAULT_GOAL));
        long total = todayTotal(st, now);
        String goalTxt = NotificationHelper.fmtDur(goal);
        String totalTxt = NotificationHelper.fmtDur(total);
        String text = running
                ? ctx.getString(R.string.timer_text_running, totalTxt, goalTxt)
                : ctx.getString(R.string.timer_text_paused, totalTxt, goalTxt);

        Intent open = new Intent(ctx, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent content = PendingIntent.getActivity(ctx, REQ_CONTENT, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Notification.Builder b = new Notification.Builder(ctx, CH_TIMER)
                .setSmallIcon(R.drawable.ic_stat_provia)
                .setColor(0xFFC8734A)
                .setColorized(false) // une Live Update ne doit pas être colorisée
                .setContentIntent(content)
                .setOngoing(true)
                .setAutoCancel(false)
                .setOnlyAlertOnce(true)
                .setCategory(Notification.CATEGORY_STOPWATCH)
                .setVisibility(Notification.VISIBILITY_PUBLIC) // visible sur l'écran de verrouillage
                .setContentTitle(ctx.getString(running ? R.string.timer_title_running : R.string.timer_title_paused))
;

        // En marche : aucun texte figé, seulement le chrono natif qui avance tout seul.
        if (!running) b.setContentText(text);

        long ms = running ? Math.max(0, now - Math.min(chronoBase(st, now), now)) : total;
        String clock = String.format(java.util.Locale.US, "%d:%02d:%02d",
                ms / 3600000, ms / 60000 % 60, ms / 1000 % 60);
        int acc = ProViaWidget.accent(ctx);
        android.os.Bundle x = new android.os.Bundle();
        x.putInt("android.ongoingActivityNoti.style", 1);
        x.putCharSequence("android.ongoingActivityNoti.primaryInfo", clock);
        x.putCharSequence("android.ongoingActivityNoti.nowbarPrimaryInfo", clock);
        x.putInt("android.ongoingActivityNoti.chipBgColor", acc);
        x.putInt("android.ongoingActivityNoti.actionType", 1);
        x.putInt("android.ongoingActivityNoti.actionPrimarySet", 0);
        b.addExtras(x);
        b.setColor(acc);

        if (running) {
            // setWhen + setUsesChronometer : SystemUI anime HH:MM:SS tout seul, même processus tué.
            // On borne la base à maintenant pour éviter un compteur négatif si l'horloge système a
            // été remise en arrière après le redémarrage.
            long base = Math.min(chronoBase(st, now), now);
            boolean live = TickService.alive; // titre = temps exact, sinon chrono natif
            if (live) {
                long sec = (now - base) / 1000;
                b.setContentTitle(String.format(java.util.Locale.US, "%d:%02d:%02d",
                        sec / 3600, sec / 60 % 60, sec % 60));
            }
            b.setWhen(base)
                    .setShowWhen(!live)
                    .setUsesChronometer(!live)
                    .setChronometerCountDown(false);
            // Demande envoyée uniquement quand le chrono avance réellement. En pause, la
            // notification reste continue/visible mais ne demande pas de chip Live Update.
            requestPromotedOngoing(b);
            b.addAction(new Notification.Action.Builder(
                    Icon.createWithResource(ctx, R.drawable.ic_timer_pause),
                    ctx.getString(R.string.timer_action_pause),
                    actionIntent(ctx, ACTION_PAUSE, REQ_PAUSE)).build());
        } else {
            b.setWhen(now)
                    .setShowWhen(false)
                    .setUsesChronometer(false)
                    .setChronometerCountDown(false);
            // En pause la Now Bar reste affichée ; la balayer termine la session.
            b.setContentTitle(clock).setContentText("En pause")
                    .setDeleteIntent(actionIntent(ctx, ACTION_STOP, REQ_STOP));
            requestPromotedOngoing(b);
            b.addAction(new Notification.Action.Builder(
                    Icon.createWithResource(ctx, R.drawable.ic_timer_play),
                    ctx.getString(R.string.timer_action_resume),
                    actionIntent(ctx, ACTION_RESUME, REQ_RESUME)).build());
        }
        if (!running) {
            b.addAction(new Notification.Action.Builder(
                    Icon.createWithResource(ctx, R.drawable.ic_timer_stop),
                    ctx.getString(R.string.timer_action_stop),
                    actionIntent(ctx, ACTION_STOP, REQ_STOP)).build());
        }

        return b.build();
    }

    /** Répare uniquement les champs indispensables, sans jamais remettre le chrono à zéro. */
    private static void normalizeState(JSONObject st, long now) {
        try {
            st.put("active", st.optBoolean("active", false));
            st.put("acc", Math.max(0, st.optLong("acc", 0)));
            st.put("since", Math.max(0, st.optLong("since", 0)));
            long goal = st.optLong("goalMs", 0);
            if (goal <= 0) st.put("goalMs", DEFAULT_GOAL);
            if (st.optString("dayKey", "").isEmpty()) {
                st.put("dayKey", todayKey(now));
            }
        } catch (Exception e) {
            // ignore
        }
    }

    /**
     * Demande la promotion Live Update (Android 16 / API 36+). Sur API 36.1+, utilise l'API typée
     * {@code Builder.setRequestPromotedOngoing(true)} par réflexion (compilation compatible SDK 35) ;
     * sur API 36.0, la clé d'extras documentée {@code android.requestPromotedOngoing} transmet la
     * même demande. Les appareils antérieurs à Android 16 ignorent simplement l'extrait : la
     * notification continue standard avec chronomètre reste inchangée.
     */
    private static void requestPromotedOngoing(Notification.Builder b) {
        if (Build.VERSION.SDK_INT < 36) return;
        try {
            Method m = Notification.Builder.class.getMethod("setRequestPromotedOngoing", boolean.class);
            m.invoke(b, true);
        } catch (Throwable ignored) {
            // API 36.0 : méthode absente, l'extrait ci-dessous suffit.
        }
        try {
            Bundle ex = b.getExtras();
            Bundle out = ex == null ? new Bundle() : new Bundle(ex);
            out.putBoolean(EXTRA_REQUEST_PROMOTED_ONGOING, true);
            b.addExtras(out);
        } catch (Throwable ignored) {
            // ignore
        }
    }

    /** Vrai si Android 16+ accepte les Live Updates et que l'utilisateur les a autorisées pour ProVia. */
    @SuppressWarnings("JavaReflectionMemberAccess")
    public static boolean canPostPromoted(Context ctx) {
        if (Build.VERSION.SDK_INT < PROMOTION_API) return false;
        try {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return false;
            Method m = NotificationManager.class.getMethod("canPostPromotedNotifications");
            return Boolean.TRUE.equals(m.invoke(nm));
        } catch (Throwable e) {
            return false; // API/OEM sans promotion : repli silencieux sur la notification continue
        }
    }

    /** Notification active du chrono, ou null si elle n'est pas actuellement affichée. */
    private static Notification activeTimerNotification(Context ctx) {
        try {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return null;
            StatusBarNotification[] active = nm.getActiveNotifications();
            if (active == null) return null;
            String pkg = ctx.getPackageName();
            for (StatusBarNotification sbn : active) {
                if (sbn == null || sbn.getId() != NOTIF_ID || !pkg.equals(sbn.getPackageName())) continue;
                return sbn.getNotification();
            }
        } catch (Throwable e) {
            // ignore
        }
        return null;
    }

    /** Vrai si la notification du chrono est actuellement promue par le système (drapeau API 36+). */
    public static boolean isPromoted(Context ctx) {
        if (Build.VERSION.SDK_INT < PROMOTION_API) return false;
        Notification n = activeTimerNotification(ctx);
        return n != null && (n.flags & FLAG_PROMOTED_ONGOING) != 0;
    }

    /**
     * Diagnostics Live Updates réellement observables. Ne jamais déduire « promu » du simple fait
     * qu'une demande a été envoyée : `promoted` vient uniquement du drapeau système sur la
     * notification active, `eligible` de Notification.hasPromotableCharacteristics().
     */
    public static JSONObject liveUpdateDiagnostics(Context ctx) {
        JSONObject d = new JSONObject();
        try {
            boolean supported = Build.VERSION.SDK_INT >= PROMOTION_API;
            d.put("supported", supported);
            d.put("apiLevel", PROMOTION_API);
            d.put("permissionDeclared", isPromotionPermissionDeclared(ctx));
            d.put("allowed", canPostPromoted(ctx));

            Notification n = activeTimerNotification(ctx);
            boolean posted = n != null;
            d.put("posted", posted);
            boolean ongoing = posted && (n.flags & Notification.FLAG_ONGOING_EVENT) != 0;
            d.put("ongoing", ongoing);
            boolean requested = posted && isRequestPromotedOngoing(n);
            d.put("requested", requested);
            boolean eligible = posted && hasPromotableCharacteristics(n);
            d.put("eligible", eligible);
            boolean promoted = posted && (n.flags & FLAG_PROMOTED_ONGOING) != 0;
            d.put("promoted", promoted);

            int importance = -1;
            try {
                NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null) {
                    NotificationChannel ch = nm.getNotificationChannel(CH_TIMER);
                    if (ch != null) importance = ch.getImportance();
                }
            } catch (Throwable ignored) {
                // ignore
            }
            d.put("channelImportance", importance);
            d.put("channelEligible", importance > NotificationManager.IMPORTANCE_MIN);
            d.put("titlePresent", posted && hasTitle(n));
            d.put("customRemoteViews", posted && (n.contentView != null || n.bigContentView != null || n.headsUpContentView != null));
            d.put("colorized", posted && n.extras != null && n.extras.getBoolean(Notification.EXTRA_COLORIZED, false));
            d.put("groupSummary", posted && (n.flags & Notification.FLAG_GROUP_SUMMARY) != 0);
            String template = "";
            if (posted && n.extras != null) {
                String t = n.extras.getString(Notification.EXTRA_TEMPLATE);
                if (t != null) template = t;
            }
            d.put("template", template);
        } catch (Throwable e) {
            // JSONObject.put ne devrait pas échouer ; on renvoie quand même un diagnostic partiel.
        }
        return d;
    }

    private static boolean isPromotionPermissionDeclared(Context ctx) {
        try {
            PackageInfo pi = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), PackageManager.GET_PERMISSIONS);
            if (pi.requestedPermissions == null) return false;
            for (String p : pi.requestedPermissions) {
                if ("android.permission.POST_PROMOTED_NOTIFICATIONS".equals(p)) return true;
            }
        } catch (Throwable e) {
            // ignore
        }
        return false;
    }

    private static boolean hasTitle(Notification n) {
        if (n == null || n.extras == null) return false;
        CharSequence title = n.extras.getCharSequence(Notification.EXTRA_TITLE);
        return title != null && title.toString().trim().length() > 0;
    }

    /** Vrai si la notification active demande explicitement une promotion (API 36+). */
    private static boolean isRequestPromotedOngoing(Notification n) {
        if (n == null || Build.VERSION.SDK_INT < PROMOTION_API) return false;
        try {
            Method m = Notification.class.getMethod("isRequestPromotedOngoing");
            if (Boolean.TRUE.equals(m.invoke(n))) return true;
        } catch (Throwable ignored) {
            // API 36.0 : méthode absente, on lit l'extrait documenté.
        }
        return n.extras != null && n.extras.getBoolean(EXTRA_REQUEST_PROMOTED_ONGOING, false);
    }

    /** Vrai si la structure de la notification satisfait les critères Android de promotion. */
    private static boolean hasPromotableCharacteristics(Notification n) {
        if (n == null || Build.VERSION.SDK_INT < PROMOTION_API) return false;
        try {
            Method m = Notification.class.getMethod("hasPromotableCharacteristics");
            return Boolean.TRUE.equals(m.invoke(n));
        } catch (Throwable e) {
            return false;
        }
    }

    private static PendingIntent actionIntent(Context ctx, String action, int req) {
        Intent i = new Intent(ctx, TimerActionReceiver.class);
        i.setAction(action);
        i.setPackage(ctx.getPackageName());
        return PendingIntent.getBroadcast(ctx, req, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static PendingIntent midnightIntent(Context ctx) {
        Intent i = new Intent(ctx, TimerActionReceiver.class);
        i.setAction(ACTION_REFRESH);
        i.setPackage(ctx.getPackageName());
        return PendingIntent.getBroadcast(ctx, REQ_REFRESH, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    public static void scheduleMidnight(Context ctx) {
        try {
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            long at = nextMidnight(System.currentTimeMillis());
            PendingIntent pi = midnightIntent(ctx);
            if (Build.VERSION.SDK_INT >= 31 && am.canScheduleExactAlarms()) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            } else {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            }
        } catch (Exception e) {
            // ignore
        }
    }

    public static void cancelMidnight(Context ctx) {
        try {
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            PendingIntent pi = midnightIntent(ctx);
            am.cancel(pi);
            pi.cancel();
        } catch (Exception e) {
            // ignore
        }
    }

    /** Réinitialisation d'usine : retire la notification, l'alarme de minuit et l'état du chrono natif. */
    public static void reset(Context ctx) {
        cancelNotification(ctx);
        cancelMidnight(ctx);
        synchronized (LOCK) {
            try {
                sp(ctx).edit().remove(KEY_STATE).remove(KEY_OPS).remove(KEY_SEQ).commit();
            } catch (Exception ignored) {}
        }
        // Le chrono n'existe plus : FocusMode.sync restaure le mode concentration avant que
        // MainActivity.factoryReset() ne vide les préférences natives.
        try { FocusMode.sync(ctx); } catch (Exception ignored) {}
    }

    private static void cancelNotification(Context ctx) {
        try {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.cancel(NOTIF_ID);
        } catch (Exception e) {
            // ignore
        }
    }

    private static void broadcastEvent(Context ctx) {
        try {
            Intent i = new Intent(ACTION_EVENT);
            i.setPackage(ctx.getPackageName());
            ctx.sendBroadcast(i);
        } catch (Exception e) {
            // ignore
        }
    }
}
