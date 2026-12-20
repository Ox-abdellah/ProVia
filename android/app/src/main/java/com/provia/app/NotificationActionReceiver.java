package com.provia.app;

import android.app.AlarmManager;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

import org.json.JSONObject;

/** Actions des notifications : rappel reporté de 30 minutes ou ignoré. */
public class NotificationActionReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent intent) {
        try {
            if (intent == null) return;
            String action = intent.getAction();
            int id = intent.getIntExtra("id", 0);
            if (NotificationHelper.ACTION_DISMISS.equals(action)) {
                NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null) nm.cancel(id);
                return;
            }
            if (NotificationHelper.ACTION_SNOOZE.equals(action)) {
                NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null) nm.cancel(id);
                Intent fire = new Intent(ctx, NotificationActionReceiver.class);
                fire.setAction(NotificationHelper.ACTION_SNOOZE_FIRE);
                fire.putExtra("id", id);
                fire.putExtra("channel", intent.getStringExtra("channel"));
                fire.putExtra("title", intent.getStringExtra("title"));
                fire.putExtra("body", intent.getStringExtra("body"));
                fire.putExtra("cat", intent.getStringExtra("cat"));
                fire.putExtra("kind", intent.getStringExtra("kind"));
                PendingIntent pi = PendingIntent.getBroadcast(ctx, id + 700000, fire,
                        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                long at = System.currentTimeMillis() + 30L * 60L * 1000L;
                AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
                if (am != null) {
                    try {
                        if (android.os.Build.VERSION.SDK_INT >= 31 && am.canScheduleExactAlarms()) {
                            am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
                        } else {
                            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
                        }
                    } catch (Exception e) {
                        am.set(AlarmManager.RTC_WAKEUP, at, pi);
                    }
                }
                return;
            }
            if (NotificationHelper.ACTION_SNOOZE_FIRE.equals(action)) {
                NotificationHelper.createChannels(ctx);
                String channel = intent.getStringExtra("channel");
                if (channel == null) channel = "reminders";
                String title = intent.getStringExtra("title");
                if (title == null || title.isEmpty()) title = "7ane l-wa9t dyalek";
                String body = intent.getStringExtra("body");
                if (body == null) body = "";
                JSONObject opts = new JSONObject();
                try {
                    opts.put("force", true);
                    opts.put("cat", intent.getStringExtra("cat") == null ? "reminders" : intent.getStringExtra("cat"));
                    opts.put("kind", intent.getStringExtra("kind") == null ? "reminder" : intent.getStringExtra("kind"));
                    opts.put("group", "provia_reminders");
                } catch (Exception ignored) {}
                NotificationHelper.postOptions(ctx, id, channel, title, body, opts.toString());
            }
        } catch (Exception e) {
            // Ne jamais planter dans un receiver.
        }
    }
}
