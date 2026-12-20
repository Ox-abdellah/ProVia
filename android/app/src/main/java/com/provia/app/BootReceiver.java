package com.provia.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Réenregistre les rappels après un redémarrage du téléphone, une mise à jour ou un changement d'heure. */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent intent) {
        try {
            NotificationHelper.createChannels(ctx);
        } catch (Exception e) {
            // ignore
        }
        try {
            NotificationHelper.rescheduleAll(ctx);
        } catch (Exception e) {
            // ignore
        }
        try {
            // Restauration complète : TimerNotification.restore() normalise le miroir puis appelle
            // exactement le même refresh()/buildNotification() qu'un démarrage normal.
            TimerNotification.restore(ctx);
        } catch (Exception e) {
            // ignore
        }
        try {
            BackupScheduler.rescheduleIfConfigured(ctx);
        } catch (Exception e) {
            // ignore
        }
    }
}
