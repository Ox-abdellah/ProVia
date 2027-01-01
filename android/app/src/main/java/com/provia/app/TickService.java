package com.provia.app;

import android.app.*;
import android.content.*;
import android.os.*;
import org.json.JSONObject;

/** Rafraîchit le titre de la notification chaque seconde, seulement quand l'écran est allumé. */
public class TickService extends Service {
    static volatile boolean alive;
    private final Handler h = new Handler(Looper.getMainLooper());
    private final Runnable tick = new Runnable() {
        @Override public void run() {
            JSONObject st = TimerNotification.peek(TickService.this);
            if (st.optLong("since", 0) <= 0) { stopSelf(); return; }
            getSystemService(NotificationManager.class).notify(TimerNotification.NOTIF_ID,
                    TimerNotification.buildNotification(TickService.this, st, System.currentTimeMillis()));
            if (System.currentTimeMillis() / 1000 % 60 == 0) ProViaWidget.update(TickService.this);
            h.postDelayed(this, 1000);
        }
    };
    private final BroadcastReceiver screen = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            h.removeCallbacks(tick);
            if (Intent.ACTION_SCREEN_ON.equals(i.getAction())) h.post(tick);
        }
    };

    static void sync(Context c, boolean running) {
        try {
            Intent i = new Intent(c, TickService.class);
            if (!running) c.stopService(i);
            else if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i);
        } catch (Exception ignored) { } // refus système : le chrono natif reste affiché
    }

    @Override public void onCreate() {
        super.onCreate();
        IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_ON);
        f.addAction(Intent.ACTION_SCREEN_OFF);
        registerReceiver(screen, f);
    }

    @Override public int onStartCommand(Intent i, int flags, int id) {
        alive = true;
        startForeground(TimerNotification.NOTIF_ID, TimerNotification.buildNotification(
                this, TimerNotification.peek(this), System.currentTimeMillis()));
        h.removeCallbacks(tick);
        h.post(tick);
        return START_STICKY;
    }

    @Override public void onDestroy() {
        alive = false;
        h.removeCallbacks(tick);
        unregisterReceiver(screen);
        stopForeground(TimerNotification.peek(this).optBoolean("active", false)
                ? STOP_FOREGROUND_DETACH : STOP_FOREGROUND_REMOVE);
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent i) { return null; }
}
