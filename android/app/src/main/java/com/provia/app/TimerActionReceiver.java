package com.provia.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Reçoit les actions de la notification du chrono (Pause / Reprendre / Arrêter) et le rafraîchissement de minuit. */
public class TimerActionReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent intent) {
        try {
            NotificationHelper.createChannels(ctx);
            String a = intent != null ? intent.getAction() : null;
            if (a == null) return;
            if (TimerNotification.ACTION_REFRESH.equals(a)) {
                TimerNotification.restore(ctx);
            } else if (TimerNotification.ACTION_PAUSE.equals(a)
                    || TimerNotification.ACTION_RESUME.equals(a)
                    || TimerNotification.ACTION_STOP.equals(a)) {
                TimerNotification.onAction(ctx, a);
            }
        } catch (Exception e) {
            // Ne jamais planter dans un receiver
        }
    }
}
