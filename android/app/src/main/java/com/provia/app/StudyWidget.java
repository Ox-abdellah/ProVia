package com.provia.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.*;
import android.graphics.Color;
import android.os.Build;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import java.util.ArrayList;
import org.json.*;

public class StudyWidget extends AppWidgetProvider {
    static final String TOGGLE = "com.provia.app.STUDY_TOGGLE";
    static final long WEEK = 7L * 86400000L;

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("study_widget", 0); }
    static JSONObject data(Context c) {
        try { return new JSONObject(prefs(c).getString("data", "{}")); } catch (JSONException e) { return new JSONObject(); }
    }
    static int color(JSONObject d, String key, String def) {
        JSONObject o = d.optJSONObject("c");
        try { return Color.parseColor(o.getString(key)); } catch (Exception e) { return Color.parseColor(def); }
    }
    static int mix(int a, int b, float t) {
        return Color.rgb((int) (Color.red(a) + (Color.red(b) - Color.red(a)) * t),
                (int) (Color.green(a) + (Color.green(b) - Color.green(a)) * t),
                (int) (Color.blue(a) + (Color.blue(b) - Color.blue(a)) * t));
    }
    static String weekInfo(JSONObject d) {
        if (!d.has("exam")) return "Ouvre ProVia une fois";
        ArrayList<JSONObject> l = visible(d);
        int done = 0;
        for (JSONObject o : l) if (o.optInt("u") == 1 && o.optInt("e") == 1) done++;
        long n = (long) Math.ceil((d.optLong("exam") - System.currentTimeMillis()) / 86400000.0);
        return "Cette semaine : " + done + "/" + l.size() + " leçons  ·  J-" + Math.max(0, n);
    }
    static void bindList(Context c, RemoteViews v) {
        v.setRemoteAdapter(R.id.sw_list, new Intent(c, Rows.class));
        v.setEmptyView(R.id.sw_list, R.id.sw_empty);
        int mutable = Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0;
        v.setPendingIntentTemplate(R.id.sw_list, PendingIntent.getBroadcast(c, 7,
                new Intent(c, StudyWidget.class).setAction(TOGGLE), PendingIntent.FLAG_UPDATE_CURRENT | mutable));
    }
    static int week(JSONObject d) {
        long n = (System.currentTimeMillis() - d.optLong("start")) / WEEK;
        return (int) Math.max(0, Math.min(60, n));
    }
    static ArrayList<JSONObject> visible(JSONObject d) {
        ArrayList<JSONObject> out = new ArrayList<>();
        JSONArray a = d.optJSONArray("items");
        int now = week(d);
        long from = d.optLong("start") + now * WEEK;
        for (int i = 0; a != null && i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            boolean done = o.optInt("u") == 1 && o.optInt("e") == 1;
            int w = o.optInt("w");
            if (w == now || (w < now && (!done || o.optLong("ts") >= from))) out.add(o);
        }
        return out;
    }

    static synchronized void setData(Context c, String json) {
        prefs(c).edit().putString("data", json).commit();
        refresh(c);
    }
    static synchronized String takeOps(Context c) {
        String ops = prefs(c).getString("ops", "[]");
        prefs(c).edit().remove("ops").commit();
        return ops;
    }
    static synchronized void toggle(Context c, int s, int i, int k) {
        try {
            JSONObject d = data(c);
            JSONArray a = d.getJSONArray("items");
            for (int n = 0; n < a.length(); n++) {
                JSONObject o = a.getJSONObject(n);
                if (o.getInt("s") != s || o.getInt("i") != i) continue;
                String key = k == 0 ? "u" : "e";
                int v = o.optInt(key) == 1 ? 0 : 1;
                long t = System.currentTimeMillis();
                o.put(key, v);
                o.put("ts", o.optInt("u") == 1 && o.optInt("e") == 1 ? t : 0);
                JSONArray ops = new JSONArray(prefs(c).getString("ops", "[]"));
                ops.put(new JSONObject().put("s", s).put("i", i).put("k", k).put("v", v).put("t", t));
                prefs(c).edit().putString("data", d.toString()).putString("ops", ops.toString()).commit();
            }
        } catch (JSONException ignored) { }
    }

    static void refresh(Context c) {
        ProViaWidget.update(c); // widget combiné
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, StudyWidget.class));
        if (ids.length == 0) return;
        draw(c, m, ids);
        m.notifyAppWidgetViewDataChanged(ids, R.id.sw_list);
    }
    static void draw(Context c, AppWidgetManager m, int[] ids) {
        JSONObject d = data(c);
        int ink = color(d, "ink", "#3B2F2A"), mute = color(d, "mute", "#8A7A6D");
        long days = (long) Math.ceil((d.optLong("exam") - System.currentTimeMillis()) / 86400000.0);
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.study_widget);
        v.setInt(R.id.sw_bg, "setColorFilter", color(d, "bg", "#FBF6EE"));
        v.setTextViewText(R.id.sw_days, d.has("exam") ? String.valueOf(Math.max(0, days)) : "–");
        v.setTextColor(R.id.sw_days, color(d, "acc", "#C8734A"));
        v.setTextViewText(R.id.sw_title, "jours avant le national");
        v.setTextColor(R.id.sw_title, ink);
        v.setTextViewText(R.id.sw_sub, d.has("items") ? "Semaine " + (week(d) + 1) : "Ouvre ProVia une fois");
        v.setTextColor(R.id.sw_sub, mute);
        v.setTextColor(R.id.sw_empty, mute);
        bindList(c, v);
        v.setOnClickPendingIntent(R.id.sw_head, PendingIntent.getActivity(c, 8,
                new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE));
        m.updateAppWidget(ids, v);
    }

    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        draw(c, m, ids);
        m.notifyAppWidgetViewDataChanged(ids, R.id.sw_list);
    }
    @Override public void onReceive(Context c, Intent in) {
        if (TOGGLE.equals(in.getAction())) {
            toggle(c, in.getIntExtra("s", -1), in.getIntExtra("i", -1), in.getIntExtra("k", 0));
            refresh(c);
        } else super.onReceive(c, in);
    }

    public static class Rows extends RemoteViewsService {
        @Override public RemoteViewsFactory onGetViewFactory(Intent intent) {
            final Context c = getApplicationContext();
            return new RemoteViewsFactory() {
                JSONObject d = new JSONObject();
                ArrayList<JSONObject> rows = new ArrayList<>();
                public void onCreate() { onDataSetChanged(); }
                public void onDataSetChanged() { d = data(c); rows = visible(d); }
                public void onDestroy() { rows.clear(); }
                public int getCount() { return rows.size(); }
                public RemoteViews getViewAt(int pos) {
                    RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.study_row);
                    if (pos >= rows.size()) return v;
                    JSONObject o = rows.get(pos);
                    int card = color(d, "card", "#F3EBDD"), ink = color(d, "ink", "#3B2F2A");
                    int col = Color.parseColor(o.optString("col", "#C8734A"));
                    v.setInt(R.id.row, "setColorFilter", card);
                    v.setInt(R.id.dot, "setColorFilter", col);
                    v.setTextViewText(R.id.name, o.optString("n"));
                    v.setTextColor(R.id.name, ink);
                    v.setTextViewText(R.id.sub, o.optString("t", "Leçon") + " " + o.optInt("num") + (o.optInt("w") < week(d) ? ", reportée" : ""));
                    v.setTextColor(R.id.sub, color(d, "mute", "#8A7A6D"));
                    int[] box = {R.id.b0, R.id.b1}, bg = {R.id.bg0, R.id.bg1}, tx = {R.id.t0, R.id.t1};
                    for (int k = 0; k < 2; k++) {
                        boolean on = o.optInt(k == 0 ? "u" : "e") == 1;
                        v.setInt(bg[k], "setColorFilter", on ? col : mix(card, col, 0.28f));
                        v.setTextViewText(tx[k], (on ? "✓ " : "") + (k == 0 ? "Compris" : "Exos"));
                        v.setTextColor(tx[k], on ? Color.WHITE : ink);
                        v.setOnClickFillInIntent(box[k], new Intent()
                                .putExtra("s", o.optInt("s")).putExtra("i", o.optInt("i")).putExtra("k", k));
                    }
                    return v;
                }
                public RemoteViews getLoadingView() { return null; }
                public int getViewTypeCount() { return 1; }
                public long getItemId(int pos) { return pos; }
                public boolean hasStableIds() { return false; }
            };
        }
    }
}
