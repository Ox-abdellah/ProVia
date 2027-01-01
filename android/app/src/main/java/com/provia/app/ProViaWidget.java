package com.provia.app;

import android.app.PendingIntent;
import android.appwidget.*;
import android.content.*;
import android.graphics.*;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.*;
import org.json.JSONObject;

public class ProViaWidget extends AppWidgetProvider {
    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { update(c); }

    static int accent(Context c) {
        try {
            return Color.parseColor(new JSONObject(c.getSharedPreferences("widget", 0)
                    .getString("json", "{}")).optString("acc", "#C8734A"));
        } catch (Exception e) {
            return 0xFFC8734A;
        }
    }

    public static class Number extends ProViaWidget {}
    public static class Ring extends ProViaWidget {}
    public static class Bar extends ProViaWidget {}
    public static class Chart extends ProViaWidget {}

    static void save(Context c, String json) {
        c.getSharedPreferences("widget", 0).edit().putString("json", json).apply();
        TimerNotification.refresh(c); // met aussi à jour les widgets et la Now Bar
        update(c);
    }

    private static String dur(long ms) {
        return String.format(Locale.US, "%d h %02d", ms / 3600000, ms / 60000 % 60);
    }

    static void update(Context c) {
        try {
            AppWidgetManager m = AppWidgetManager.getInstance(c);
            int acc = accent(c), rgb = acc & 0xFFFFFF;
            JSONObject w = new JSONObject(c.getSharedPreferences("widget", 0).getString("json", "{}"));
            JSONObject days = w.optJSONObject("days");
            if (days == null) days = new JSONObject();
            JSONObject st = TimerNotification.peek(c);
            long goal = Math.max(60000, w.optLong("goalMs", 6 * 3600000L));
            long since = st.optLong("since", 0), now = System.currentTimeMillis();

            SimpleDateFormat key = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
            String today = key.format(new Date(now));
            long[] v = new long[7];
            String[] lab = new String[7];
            Calendar cal = Calendar.getInstance();
            cal.add(Calendar.DAY_OF_MONTH, -6);
            for (int i = 0; i < 7; i++) {
                v[i] = days.optLong(key.format(cal.getTime()), 0);
                lab[i] = "DLMMJVS".substring(cal.get(Calendar.DAY_OF_WEEK) - 1, cal.get(Calendar.DAY_OF_WEEK));
                cal.add(Calendar.DAY_OF_MONTH, 1);
            }
            if (today.equals(st.optString("dayKey", ""))) {
                Calendar mid = Calendar.getInstance();
                mid.set(Calendar.HOUR_OF_DAY, 0);
                mid.set(Calendar.MINUTE, 0);
                mid.set(Calendar.SECOND, 0);
                long t = st.optLong("acc", 0);
                if (since > 0) t += now - Math.max(since, mid.getTimeInMillis());
                v[6] = Math.max(v[6], t);
            }
            long sum = 0, max = goal;
            int hit = 0;
            for (long x : v) { sum += x; max = Math.max(max, x); if (x >= goal) hit++; }

            Bitmap bmp = Bitmap.createBitmap(630, 220, Bitmap.Config.ARGB_8888);
            Canvas g = new Canvas(bmp);
            Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            float[] xs = new float[7], ys = new float[7];
            for (int i = 0; i < 7; i++) {
                xs[i] = 30 + i * 95;
                ys[i] = 170 - 150f * v[i] / max;
            }
            Path line = new Path();
            line.moveTo(xs[0], ys[0]);
            for (int i = 1; i < 7; i++) {
                float mx = (xs[i - 1] + xs[i]) / 2;
                line.cubicTo(mx, ys[i - 1], mx, ys[i], xs[i], ys[i]);
            }
            Path area = new Path(line);
            area.lineTo(xs[6], 170);
            area.lineTo(xs[0], 170);
            area.close();
            p.setShader(new LinearGradient(0, 20, 0, 170, 0x66000000 | rgb, rgb, Shader.TileMode.CLAMP));
            g.drawPath(area, p);
            p.setShader(null);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(2);
            p.setColor(0xAA7FD19B);
            p.setPathEffect(new DashPathEffect(new float[]{10, 10}, 0));
            float gy = 170 - 150f * goal / max;
            g.drawLine(xs[0], gy, xs[6], gy, p);
            p.setPathEffect(null);
            p.setStrokeWidth(6);
            p.setStrokeCap(Paint.Cap.ROUND);
            p.setColor(acc);
            g.drawPath(line, p);
            p.setStyle(Paint.Style.FILL);
            p.setTextSize(24);
            p.setTextAlign(Paint.Align.CENTER);
            for (int i = 0; i < 7; i++) {
                p.setColor(i == 6 ? 0xFFFFFFFF : acc);
                g.drawCircle(xs[i], ys[i], i == 6 ? 10 : 6, p);
                p.setColor(i == 6 ? 0xFFFFFFFF : 0x99FFFFFF);
                g.drawText(lab[i], xs[i], 210, p);
            }

            Bitmap ring = Bitmap.createBitmap(200, 200, Bitmap.Config.ARGB_8888);
            Canvas rg = new Canvas(ring);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(20);
            p.setColor(0x22FFFFFF);
            rg.drawArc(14, 14, 186, 186, 0, 360, false, p);
            p.setColor(v[6] >= goal ? 0xFF7FD19B : acc);
            rg.drawArc(14, 14, 186, 186, -90, Math.min(360f, 360f * v[6] / goal), false, p);
            p.setStyle(Paint.Style.FILL);
            p.setColor(0xFFFFFFFF);
            p.setTextSize(48);
            p.setFakeBoldText(true);
            rg.drawText((v[6] * 100 / goal) + "%", 100, 117, p);

            Bitmap bar = Bitmap.createBitmap(600, 40, Bitmap.Config.ARGB_8888);
            Canvas bc = new Canvas(bar);
            p.setStyle(Paint.Style.FILL);
            p.setColor(0x22FFFFFF);
            bc.drawRoundRect(0, 0, 600, 40, 20, 20, p);
            p.setColor(v[6] >= goal ? 0xFF7FD19B : acc);
            if (v[6] > 0) bc.drawRoundRect(0, 0, Math.max(40, Math.min(600, 600f * v[6] / goal)), 40, 20, 20, p);

            boolean run = since > 0;
            Class<?>[] kinds = {ProViaWidget.class, Number.class, Ring.class, Bar.class, Chart.class};
            int[] layouts = {R.layout.widget_provia, R.layout.widget_number, R.layout.widget_ring,
                    R.layout.widget_bar, R.layout.widget_chart};
            for (int k = 0; k < kinds.length; k++) {
                int[] ids = m.getAppWidgetIds(new ComponentName(c, kinds[k]));
                if (ids.length == 0) continue;
                RemoteViews r = new RemoteViews(c.getPackageName(), layouts[k]);
                r.setViewVisibility(R.id.w_chrono, run ? View.VISIBLE : View.GONE);
                r.setViewVisibility(R.id.w_today, run ? View.GONE : View.VISIBLE);
                r.setChronometer(R.id.w_chrono, SystemClock.elapsedRealtime() - v[6], null, run);
                r.setTextViewText(R.id.w_today, dur(v[6]));
                r.setTextViewText(R.id.w_score, "7 j : " + dur(sum) + " · objectif " + (goal / 3600000) + " h");
                r.setImageViewBitmap(R.id.w_ring, ring);
                r.setImageViewBitmap(R.id.w_chart, bmp);
                r.setImageViewBitmap(R.id.w_bar, bar);
                r.setOnClickPendingIntent(R.id.w_root, PendingIntent.getActivity(c, 7200,
                        new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE));
                m.updateAppWidget(ids, r);
            }
        } catch (Exception ignored) { }
    }
}
