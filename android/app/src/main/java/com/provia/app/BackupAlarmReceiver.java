package com.provia.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Reçoit l'alarme quotidienne de sauvegarde et l'exécute hors thread principal. */
public class BackupAlarmReceiver extends BroadcastReceiver {
    private static volatile Runnable configListener;

    public static void notifyConfigChanged() {
        Runnable r = configListener;
        if (r != null) {
            try { r.run(); } catch (Exception ignored) {}
        }
    }

    /** Permet à MainActivity de relire la config quand elle est modifiée (sans dépendance). */
    public static void setConfigListener(Runnable r) {
        configListener = r;
    }

    @Override
    public void onReceive(Context ctx, Intent intent) {
        if (ctx == null) return;
        final PendingResult pr = goAsync();
        final Context app = ctx.getApplicationContext();
        new Thread(new Runnable() {
            @Override public void run() {
                try {
                    BackupScheduler.runScheduled(app);
                } finally {
                    try { pr.finish(); } catch (Exception ignored) {}
                }
            }
        }, "ProViaBackup").start();
    }
}
