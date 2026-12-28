package com.provia.app;

import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioManager;
import android.provider.Settings;

import org.json.JSONObject;

/**
 * Mode concentration automatique : pendant un chrono actif, coupe le mode Ne pas déranger
 * et le son multimédia, puis restaure les réglages d'origine à la pause / l'arrêt.
 *
 * L'état est persistant dans les mêmes préférences que le miroir natif du chrono afin que
 * les actions de notification fonctionnent app fermée, sans dépendre de la permission de
 * notification. {@link #sync(Context)} est idempotent et peut être appelé sans risque.
 */
public final class FocusMode {
    static final String KEY_TIMER = "timer";

    private static final String KEY_ENABLED = "focus_enabled";
    private static final String KEY_PENDING = "focus_pending";
    private static final String KEY_APPLIED = "focus_applied";
    private static final String KEY_FILTER = "focus_saved_filter";
    private static final String KEY_VOLUME = "focus_saved_volume";

    private static final Object LOCK = new Object();

    private FocusMode() {}

    private static SharedPreferences prefs(Context ctx) {
        return NotificationHelper.prefs(ctx);
    }

    /** Vrai si l'utilisateur a activé le mode concentration (la permission peut manquer). */
    public static boolean isEnabled(Context ctx) {
        return prefs(ctx).getBoolean(KEY_ENABLED, false);
    }

    /** Vrai si le mode concentration a déjà appliqué ses réglages et doit les restaurer. */
    public static boolean isApplied(Context ctx) {
        return prefs(ctx).getBoolean(KEY_APPLIED, false);
    }

    /** Vrai si ProVia a l'autorisation Android « Accès au mode Ne pas déranger ». */
    public static boolean hasAccess(Context ctx) {
        try {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            return nm != null && nm.isNotificationPolicyAccessGranted();
        } catch (Exception e) {
            return false;
        }
    }

    /** Active / désactive le mode concentration (réglage persistant). */
    public static void setEnabled(Context ctx, boolean enabled) {
        prefs(ctx).edit()
                .putBoolean(KEY_ENABLED, enabled)
                .putBoolean(KEY_PENDING, false)
                .commit();
    }

    public static boolean isPendingEnable(Context ctx) {
        return prefs(ctx).getBoolean(KEY_PENDING, false);
    }

    /** Mémorise qu'une activation attend l'autorisation Android puis l'ouverture des réglages. */
    public static void setPendingEnable(Context ctx, boolean pending) {
        prefs(ctx).edit().putBoolean(KEY_PENDING, pending).commit();
    }

    public static void clearPendingEnable(Context ctx) {
        prefs(ctx).edit().putBoolean(KEY_PENDING, false).commit();
    }

    /** Ouvre l'écran système permettant d'accorder l'accès au mode Ne pas déranger. */
    public static void openAccessSettings(Context ctx) {
        if (ctx == null) return;
        try {
            Intent i = new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(i);
        } catch (Exception e) {
            try {
                Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                i.setData(android.net.Uri.fromParts("package", ctx.getPackageName(), null));
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(i);
            } catch (Exception ignored) {
                // Aucun écran disponible : le mode reste simplement inactif.
            }
        }
    }

    /** Vrai si le miroir natif du chrono indique une session en cours (active + since > 0). */
    private static boolean timerRunning(Context ctx) {
        try {
            JSONObject st = new JSONObject(prefs(ctx).getString(KEY_TIMER, "{}"));
            return st.optBoolean("active", false) && st.optLong("since", 0) > 0;
        } catch (Exception e) {
            return false;
        }
    }

    /**
     * Applique ou restaure le mode concentration selon l'état courant.
     * Idempotent : si le drapeau « applied » est déjà posé, aucune nouvelle sauvegarde n'est faite.
     */
    public static void sync(Context ctx) {
        if (ctx == null) return;
        synchronized (LOCK) {
            try {
                SharedPreferences sp = prefs(ctx);

                // L'utilisateur a demandé l'activation puis est allé accorder l'accès dans les réglages.
                if (sp.getBoolean(KEY_PENDING, false) && hasAccess(ctx)) {
                    sp.edit()
                            .putBoolean(KEY_ENABLED, true)
                            .putBoolean(KEY_PENDING, false)
                            .commit();
                }

                boolean shouldMute = sp.getBoolean(KEY_ENABLED, false) && timerRunning(ctx);
                boolean applied = sp.getBoolean(KEY_APPLIED, false);

                if (shouldMute) {
                    if (!applied) enter(ctx, sp);
                } else if (applied) {
                    leave(ctx, sp);
                }
            } catch (Exception e) {
                // Ne jamais faire planter un receiver, une activité ou la synchronisation web.
            }
        }
    }

    /** Coupe le mode Ne pas déranger et le son multimédia, après avoir mémorisé les valeurs d'origine. */
    private static void enter(Context ctx, SharedPreferences sp) {
        if (!hasAccess(ctx)) return; // filtre DND impossible sans autorisation spéciale
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        AudioManager am = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);

        int savedFilter;
        try {
            savedFilter = nm.getCurrentInterruptionFilter();
        } catch (Exception e) {
            savedFilter = NotificationManager.INTERRUPTION_FILTER_ALL;
        }
        int savedVolume = -1;
        if (am != null) {
            try {
                savedVolume = am.getStreamVolume(AudioManager.STREAM_MUSIC);
            } catch (Exception e) {
                savedVolume = -1;
            }
        }

        // Persister avant d'agir : même en cas de mort du processus, les valeurs à restaurer restent connues.
        sp.edit()
                .putInt(KEY_FILTER, savedFilter)
                .putInt(KEY_VOLUME, savedVolume)
                .putBoolean(KEY_APPLIED, true)
                .commit();

        try {
            nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_NONE);
        } catch (Exception e) {
            // Le drapeau applied reste posé : la sortie tentera de restaurer sans écraser un changement manuel.
        }
        if (am != null) {
            try {
                am.setStreamVolume(AudioManager.STREAM_MUSIC, 0, 0);
            } catch (Exception e) {
                // Volume verrouillé par le système / un autre mode : on n'empêche pas le reste.
            }
        }
    }

    /**
     * Restaure les valeurs mémorisées uniquement si l'utilisateur ne les a pas modifiées entre-temps.
     * Comme nous avons forcé le filtre à NONE et le volume à 0, toute autre valeur courante est
     * considérée comme un changement manuel (ou système) à ne pas écraser.
     */
    private static void leave(Context ctx, SharedPreferences sp) {
        int savedFilter = sp.getInt(KEY_FILTER, NotificationManager.INTERRUPTION_FILTER_ALL);
        int savedVolume = sp.getInt(KEY_VOLUME, -1);
        boolean filterRestored = true;

        try {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                int curFilter = nm.getCurrentInterruptionFilter();
                if (curFilter == NotificationManager.INTERRUPTION_FILTER_NONE) {
                    if (!hasAccess(ctx)) {
                        filterRestored = false; // nouvel essai au prochain sync si l'accès revient
                    } else if (savedFilter > 0 && savedFilter != curFilter) {
                        try {
                            nm.setInterruptionFilter(savedFilter);
                        } catch (Exception e) {
                            filterRestored = false;
                        }
                    }
                }
                // Sinon : filtre changé manuellement / par une autre app -> on ne le touche pas.
            }
        } catch (Exception e) {
            filterRestored = false;
        }

        if (savedVolume >= 0) {
            try {
                AudioManager am = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
                if (am != null) {
                    int curVolume = am.getStreamVolume(AudioManager.STREAM_MUSIC);
                    if (curVolume == 0) {
                        am.setStreamVolume(AudioManager.STREAM_MUSIC, savedVolume, 0);
                    }
                    // Sinon : l'utilisateur a remonté le volume -> ne pas l'écraser.
                }
            } catch (Exception e) {
                // ignore
            }
        }

        if (filterRestored) {
            sp.edit()
                    .putBoolean(KEY_APPLIED, false)
                    .remove(KEY_FILTER)
                    .remove(KEY_VOLUME)
                    .commit();
        }
    }
}
