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
    @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, android.os.Bundle o) { update(c); }

    static int accent(Context c) {
        try {
            return Color.parseColor(new JSONObject(c.getSharedPreferences("widget", 0)
                    .getString("json", "{}")).optString("acc", "#C8734A"));
        } catch (Exception e) {
            return 0xFFC8734A;
        }
    }

    public static class Combo extends ProViaWidget {}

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

            JSONObject sd = StudyWidget.data(c), col = sd.optJSONObject("c");
            boolean light = false;
            int ink = 0xFFFFFFFF;
            try {
                if (Color.luminance(Color.parseColor(col.getString("bg"))) > 0.5f) {
                    light = true;
                    ink = Color.parseColor(col.getString("ink"));
                }
            } catch (Exception ignored) { }
            Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            Bitmap ring = Bitmap.createBitmap(200, 200, Bitmap.Config.ARGB_8888);
            Canvas rg = new Canvas(ring);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeCap(Paint.Cap.ROUND);
            p.setStrokeWidth(20);
            p.setColor((0x22000000 | (ink & 0xFFFFFF)));
            rg.drawArc(14, 14, 186, 186, 0, 360, false, p);
            p.setColor(v[6] >= goal ? 0xFF7FD19B : acc);
            rg.drawArc(14, 14, 186, 186, -90, Math.min(360f, 360f * v[6] / goal), false, p);
            p.setStyle(Paint.Style.FILL);
            p.setColor(ink);
            p.setTextSize(48);
            p.setFakeBoldText(true);
            rg.drawText((v[6] * 100 / goal) + "%", 100, 117, p);

            boolean run = since > 0;
            for (int id : m.getAppWidgetIds(new ComponentName(c, Combo.class))) {
                android.os.Bundle o = m.getAppWidgetOptions(id);
                int wd = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH), ht = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT);
                if (wd <= 0) wd = 320;
                if (ht <= 0) ht = 390;
                int rows = ht < 270 || sd.optBoolean("off") ? 0 : Math.max(1, Math.min(8, (ht - 222) / 62));
                int listH = rows * 62 + (rows > 0 ? 10 : 0);
                int chartH = ht - 80 - (rows > 0 ? 32 + listH : 0);
                int h = Math.max(170, Math.min(800, 630 * chartH / Math.max(1, wd - 28)));
                float base = h - 50, amp = base - 20;
                RemoteViews r = new RemoteViews(c.getPackageName(), R.layout.widget_combo);
                r.setImageViewBitmap(R.id.w_chart, chart(h, base, amp, ink, acc, v, lab, goal, max));
                r.setInt(R.id.w_root, "setBackgroundResource", light ? R.drawable.widget_bg_light : R.drawable.widget_bg);
                for (int t : new int[]{R.id.w_chrono, R.id.w_today, R.id.sw_sub, R.id.sw_empty}) r.setTextColor(t, ink);
                r.setViewVisibility(R.id.w_chrono, run ? View.VISIBLE : View.GONE);
                r.setViewVisibility(R.id.w_today, run ? View.GONE : View.VISIBLE);
                r.setChronometer(R.id.w_chrono, SystemClock.elapsedRealtime() - v[6], null, run);
                r.setTextViewText(R.id.w_today, dur(v[6]));
                r.setImageViewBitmap(R.id.w_ring, ring);
                r.setViewVisibility(R.id.sw_sub, rows > 0 ? View.VISIBLE : View.GONE);
                r.setViewVisibility(R.id.sw_frame, rows > 0 ? View.VISIBLE : View.GONE);
                if (android.os.Build.VERSION.SDK_INT >= 31 && rows > 0)
                    r.setViewLayoutHeight(R.id.sw_frame, listH, android.util.TypedValue.COMPLEX_UNIT_DIP);
                r.setTextViewText(R.id.sw_sub, StudyWidget.weekInfo(sd));
                StudyWidget.bindList(c, r);
                r.setOnClickPendingIntent(R.id.w_root, PendingIntent.getActivity(c, 7200,
                        new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE));
                m.updateAppWidget(id, r);
                m.notifyAppWidgetViewDataChanged(id, R.id.sw_list);
            }
        } catch (Exception ignored) { }
    }

    private static Bitmap chart(int h, float base, float amp, int ink, int acc, long[] v, String[] lab, long goal, long max) {
        int rgb = acc & 0xFFFFFF;
            Bitmap bmp = Bitmap.createBitmap(630, h, Bitmap.Config.ARGB_8888);
            Canvas g = new Canvas(bmp);
            Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            float[] xs = new float[7], ys = new float[7];
            for (int i = 0; i < 7; i++) {
                xs[i] = 30 + i * 95;
                ys[i] = base - amp * v[i] / max;
            }
            Path line = new Path();
            line.moveTo(xs[0], ys[0]);
            for (int i = 1; i < 7; i++) {
                float mx = (xs[i - 1] + xs[i]) / 2;
                line.cubicTo(mx, ys[i - 1], mx, ys[i], xs[i], ys[i]);
            }
            Path area = new Path(line);
            area.lineTo(xs[6], base);
            area.lineTo(xs[0], base);
            area.close();
            p.setShader(new LinearGradient(0, 20, 0, base, 0x66000000 | rgb, rgb, Shader.TileMode.CLAMP));
            g.drawPath(area, p);
            p.setShader(null);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(2);
            p.setColor(0xAA7FD19B);
            p.setPathEffect(new DashPathEffect(new float[]{10, 10}, 0));
            float gy = base - amp * goal / max;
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
                p.setColor(i == 6 ? ink : acc);
                g.drawCircle(xs[i], ys[i], i == 6 ? 10 : 6, p);
                p.setColor(i == 6 ? ink : (0x99000000 | (ink & 0xFFFFFF)));
                g.drawText(lab[i], xs[i], h - 10, p);
            }

        return bmp;
    }
}
