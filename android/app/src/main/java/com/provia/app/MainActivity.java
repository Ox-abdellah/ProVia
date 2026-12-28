package com.provia.app;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.view.Window;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;

/**
 * Coque Android native de ProVia : WebView sécurisée (origine https locale interceptée),
 * pont de notifications, sauvegarde Telegram / dossier SAF / planification, barres système synchronisées.
 */
public class MainActivity extends Activity {
    private static final String HOST = "app.provia.local";
    private static final int REQ_NOTIF = 7001;
    private static final int REQ_EXPORT = 7002;
    private static final int REQ_IMPORT = 7003;
    private static final int REQ_FOLDER = 7004;
    private static final int MAX_IMPORT_BYTES = 4 * 1024 * 1024;
    private static final int BG_LIGHT = Color.parseColor("#FBF6EE");
    private static final int BG_DARK = Color.parseColor("#1F1915");

    private WebView web;
    private boolean pendingOpenNotif = false;
    private boolean pendingStartTimer = false;
    private String pendingExportJson = null;
    private BroadcastReceiver timerReceiver = null;
    private boolean timerReceiverOn = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        NotificationHelper.createChannels(this);
        BackupScheduler.rescheduleIfConfigured(this);
        web = new WebView(this);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setTextZoom(100);
        s.setMediaPlaybackRequiresUserGesture(true);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (u != null && HOST.equals(u.getHost())) {
                    String path = u.getPath();
                    if (path == null || path.isEmpty() || path.equals("/")) path = "/index.html";
                    if (path.contains("..")) return notFound();
                    try {
                        byte[] data = readAsset(path);
                        String m = mime(path);
                        boolean textual = m.startsWith("text/") || m.contains("javascript")
                                || m.contains("json") || m.equals("image/svg+xml");
                        HashMap<String, String> headers = new HashMap<String, String>();
                        headers.put("Content-Length", String.valueOf(data.length));
                        headers.put("Cache-Control", "no-cache");
                        // Statut 200 + raison explicites : la WebView exige un statut fiable.
                        return new WebResourceResponse(m, textual ? "utf-8" : null, 200, "OK",
                                headers, new ByteArrayInputStream(data));
                    } catch (IOException e) {
                        return notFound();
                    }
                }
                return null;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (u != null && HOST.equals(u.getHost())) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, u));
                } catch (Exception e) {
                    // ignore
                }
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (pendingOpenNotif) {
                    pendingOpenNotif = false;
                    view.evaluateJavascript("window.__openNotifCenter&&window.__openNotifCenter()", null);
                }
                if (pendingStartTimer) {
                    pendingStartTimer = false;
                    view.evaluateJavascript("window.__startTimerFromNotif&&window.__startTimerFromNotif()", null);
                }
            }
        });
        web.setWebChromeClient(new WebChromeClient());
        web.addJavascriptInterface(new NativeBridge(this), "ProViaNative");
        setContentView(web);

        boolean dark = NotificationHelper.prefs(this).getBoolean("theme_dark", false);
        web.setBackgroundColor(dark ? BG_DARK : BG_LIGHT);
        applySystemBars(dark, false);
        handleIntent(getIntent(), false);
        web.loadUrl("https://" + HOST + "/index.html");
    }

    /** Lit un fichier de assets/www ; tolère un APK dont les entrées utiliseraient « \ ». */
    private byte[] readAsset(String path) throws IOException {
        String rel = path.startsWith("/") ? path.substring(1) : path;
        try {
            return readAll(getAssets().open("www/" + rel));
        } catch (IOException first) {
            try {
                return readAll(getAssets().open("www\\" + rel.replace('/', '\\')));
            } catch (IOException ignored) {
                throw first;
            }
        }
    }

    private static byte[] readAll(InputStream is) throws IOException {
        try {
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = is.read(buf)) != -1) bos.write(buf, 0, n);
            return bos.toByteArray();
        } finally {
            try { is.close(); } catch (IOException ignored) {}
        }
    }

    private static WebResourceResponse notFound() {
        byte[] body;
        try { body = "Not Found".getBytes("UTF-8"); } catch (Exception e) { body = new byte[0]; }
        HashMap<String, String> h = new HashMap<String, String>();
        h.put("Content-Length", String.valueOf(body.length));
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", h,
                new ByteArrayInputStream(body));
    }

    private static String mime(String path) {
        String p = path.toLowerCase();
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".js")) return "application/javascript";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".json")) return "application/json";
        return "application/octet-stream";
    }

    public void requestNotifPermission() {
        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIF);
        } else {
            if (!NotificationHelper.canNotify(this)) openNotificationSettings();
            else evalJs("window.__onNativePermission&&window.__onNativePermission(true)");
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_NOTIF) {
            boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            boolean ok = granted && NotificationHelper.canNotify(this);
            evalJs("window.__onNativePermission&&window.__onNativePermission(" + (ok ? "true" : "false") + ")");
        }
    }

    /** Réglages Android des Live Updates (API 36+) ; repli sur les réglages de notifications. */
    public void openLiveUpdateSettings() {
        runOnUiThread(new Runnable() {
            @Override public void run() {
                if (Build.VERSION.SDK_INT >= 36) {
                    try {
                        Intent i = new Intent("android.settings.APP_NOTIFICATION_PROMOTION_SETTINGS");
                        i.putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
                        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(i);
                        return;
                    } catch (Exception e) {
                        // Activité absente sur certains appareils/OEM : repli ci-dessous.
                    }
                }
                openNotificationSettings();
            }
        });
    }

    public void openExactAlarmSettings() {
        runOnUiThread(new Runnable() {
            @Override public void run() {
                try {
                    Intent i = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM);
                    i.setData(Uri.fromParts("package", getPackageName(), null));
                    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(i);
                } catch (Exception e) {
                    try {
                        Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                        i.setData(Uri.fromParts("package", getPackageName(), null));
                        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(i);
                    } catch (Exception ignored) {}
                }
            }
        });
    }

    public void openNotificationSettings() {
        runOnUiThread(new Runnable() {
            @Override public void run() {
                try {
                    Intent i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                    i.putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
                    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(i);
                } catch (Exception e) {
                    try {
                        Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                        i.setData(Uri.fromParts("package", getPackageName(), null));
                        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(i);
                    } catch (Exception e2) {
                        // ignore
                    }
                }
            }
        });
    }

    /** Ouvre directement l'écran système d'accès au mode Ne pas déranger. */
    public void openFocusAccessSettings() {
        runOnUiThread(new Runnable() {
            @Override public void run() {
                FocusMode.openAccessSettings(MainActivity.this);
            }
        });
    }

    private void notifyFocusChanged() {
        evalJs("window.__nativeFocusChanged&&window.__nativeFocusChanged()");
    }

    /**
     * Active / désactive le mode concentration. Si l'accès « Ne pas déranger » manque, explique
     * pourquoi puis ouvre les réglages Android ; l'activation se termine au retour si l'accès est accordé.
     */
    public void setFocusMode(final boolean enable) {
        runOnUiThread(new Runnable() {
            @Override public void run() {
                if (!enable) {
                    FocusMode.setEnabled(MainActivity.this, false);
                    FocusMode.clearPendingEnable(MainActivity.this);
                    FocusMode.sync(MainActivity.this);
                    notifyFocusChanged();
                    return;
                }
                if (FocusMode.hasAccess(MainActivity.this)) {
                    FocusMode.setEnabled(MainActivity.this, true);
                    FocusMode.clearPendingEnable(MainActivity.this);
                    FocusMode.sync(MainActivity.this);
                    notifyFocusChanged();
                    return;
                }

                FocusMode.setPendingEnable(MainActivity.this, true);
                try {
                    new AlertDialog.Builder(MainActivity.this)
                            .setTitle("Mode concentration")
                            .setMessage("Pour couper automatiquement le mode Ne pas déranger et le son pendant ton chrono, ProVia a besoin de l'accès « Ne pas déranger ».\n\n"
                                    + "Tu vas être envoyé vers les réglages Android : active « Accès au mode Ne pas déranger » pour ProVia, puis reviens dans l'application. Le mode concentration s'activera tout seul.")
                            .setPositiveButton("Ouvrir les réglages", new DialogInterface.OnClickListener() {
                                @Override public void onClick(DialogInterface dialog, int which) {
                                    FocusMode.openAccessSettings(MainActivity.this);
                                }
                            })
                            .setNegativeButton("Annuler", new DialogInterface.OnClickListener() {
                                @Override public void onClick(DialogInterface dialog, int which) {
                                    FocusMode.clearPendingEnable(MainActivity.this);
                                    notifyFocusChanged();
                                }
                            })
                            .setOnCancelListener(new DialogInterface.OnCancelListener() {
                                @Override public void onCancel(DialogInterface dialog) {
                                    FocusMode.clearPendingEnable(MainActivity.this);
                                    notifyFocusChanged();
                                }
                            })
                            .show();
                } catch (Exception e) {
                    FocusMode.openAccessSettings(MainActivity.this);
                }
            }
        });
    }

    private void evalJs(final String js) {
        if (web == null) return;
        web.post(new Runnable() {
            @Override public void run() {
                try {
                    if (web != null) web.evaluateJavascript(js, null);
                } catch (Exception e) {
                    // ignore
                }
            }
        });
    }

    @SuppressWarnings("deprecation")
    public void applySystemBars(boolean dark, boolean persist) {
        Window w = getWindow();
        int bg = dark ? BG_DARK : BG_LIGHT;
        w.setStatusBarColor(bg);
        w.setNavigationBarColor(bg);
        View d = w.getDecorView();
        int flags = d.getSystemUiVisibility();
        if (dark) {
            flags &= ~(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        } else {
            flags |= (View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        }
        d.setSystemUiVisibility(flags);
        if (web != null) web.setBackgroundColor(bg);
        if (persist) NotificationHelper.prefs(this).edit().putBoolean("theme_dark", dark).apply();
    }

    private void handleIntent(Intent intent, boolean fromNew) {
        if (intent != null && intent.getBooleanExtra("open_notifications", false)) {
            intent.removeExtra("open_notifications");
            if (fromNew) evalJs("window.__openNotifCenter&&window.__openNotifCenter()");
            else pendingOpenNotif = true;
        }
        if (intent != null && intent.getBooleanExtra("start_timer", false)) {
            intent.removeExtra("start_timer");
            if (fromNew) evalJs("window.__startTimerFromNotif&&window.__startTimerFromNotif()");
            else pendingStartTimer = true;
        }
        if (intent != null) handleIntentBackgroundDeliver(intent);
    }

    /** Permet au receiver d'actions de réutiliser l'ouverture d'un rappel reporté. */
    private void handleIntentBackgroundDeliver(Intent intent) {
        // Réservé aux extras éventuels de livraison ; aucun traitement requis ici.
    }

    /** Ouvre une URL externe (navigateur) depuis le pont JavaScript. */
    public boolean openExternalUrl(Uri uri) {
        try {
            if (uri == null) return false;
            Intent i = new Intent(Intent.ACTION_VIEW, uri);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIntent(intent, true);
    }

    private void registerTimerEvents() {
        if (timerReceiverOn) return;
        try {
            if (timerReceiver == null) {
                timerReceiver = new BroadcastReceiver() {
                    @Override
                    public void onReceive(Context context, Intent intent) {
                        evalJs("window.__nativeTimerChanged&&window.__nativeTimerChanged()");
                    }
                };
            }
            IntentFilter f = new IntentFilter(TimerNotification.ACTION_EVENT);
            if (Build.VERSION.SDK_INT >= 33) {
                registerReceiver(timerReceiver, f, Context.RECEIVER_NOT_EXPORTED);
            } else {
                registerReceiver(timerReceiver, f);
            }
            timerReceiverOn = true;
        } catch (Exception e) {
            timerReceiverOn = false;
        }
    }

    private void unregisterTimerEvents() {
        if (!timerReceiverOn || timerReceiver == null) return;
        try {
            unregisterReceiver(timerReceiver);
        } catch (Exception e) {
            // ignore
        }
        timerReceiverOn = false;
    }

    @Override
    protected void onResume() {
        super.onResume();
        NotificationHelper.prefs(this).edit().putBoolean("fg", true).apply();
        try { FocusMode.sync(this); } catch (Exception ignored) {}
        registerTimerEvents();
        if (web != null) {
            web.onResume();
            evalJs("window.__setForeground&&window.__setForeground(true)");
        }
    }

    @Override
    protected void onPause() {
        unregisterTimerEvents();
        NotificationHelper.prefs(this).edit().putBoolean("fg", false).apply();
        evalJs("window.__setForeground&&window.__setForeground(false)");
        super.onPause();
    }

    @Override
    protected void onStop() {
        if (web != null) web.onPause();
        super.onStop();
    }

    @Override
    protected void onDestroy() {
        NotificationHelper.prefs(this).edit().putBoolean("fg", false).apply();
        if (web != null) {
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    private static String safeMsg(Throwable t) {
        String m = t != null && t.getMessage() != null ? t.getMessage() : "";
        if (m.trim().isEmpty()) m = "Opération impossible.";
        return m.length() > 200 ? m.substring(0, 200) : m;
    }

    /* ---- Dossier local SAF (sauvegarde dans un dossier choisi, persistant) ---- */

    public void startChooseBackupFolder() {
        runOnUiThread(new Runnable() {
            @Override public void run() {
                try {
                    Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
                    i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION
                            | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                            | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION
                            | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION);
                    startActivityForResult(i, REQ_FOLDER);
                } catch (Exception e) {
                    evalJs("window.__onBackupFolder&&window.__onBackupFolder(null,\"\","
                            + JSONObject.quote(safeMsg(e)) + ")");
                }
            }
        });
    }

    public void writeFolderBackup(final String uriStr, final String json) {
        new Thread(new Runnable() {
            @Override public void run() {
                String err = "Dossier local indisponible.";
                try {
                    if (uriStr != null && !uriStr.trim().isEmpty()) {
                        err = FolderBackup.writeBackup(MainActivity.this, Uri.parse(uriStr.trim()), json);
                    }
                } catch (Exception e) {
                    err = safeMsg(e);
                }
                boolean ok = err == null;
                evalJs("window.__onFolderBackupWritten&&window.__onFolderBackupWritten("
                        + (ok ? "true" : "false") + "," + JSONObject.quote(ok ? "" : err) + ")");
            }
        }, "ProViaFolderWrite").start();
    }

    public void readFolderBackup(final String uriStr) {
        new Thread(new Runnable() {
            @Override public void run() {
                try {
                    if (uriStr == null || uriStr.trim().isEmpty()) throw new Exception("Dossier local manquant.");
                    String text = FolderBackup.readBackup(MainActivity.this, Uri.parse(uriStr.trim()));
                    evalJs("window.__onFolderBackupRead&&window.__onFolderBackupRead("
                            + JSONObject.quote(text) + ",\"\")");
                } catch (Exception e) {
                    evalJs("window.__onFolderBackupRead&&window.__onFolderBackupRead(null,"
                            + JSONObject.quote(safeMsg(e)) + ")");
                }
            }
        }, "ProViaFolderRead").start();
    }

    /* ---- Export / import ponctuel via SAF ---- */

    /** Ouvre le sélecteur Android pour exporter la sauvegarde JSON (SAF, aucun stockage externe requis). */
    public void startExportBackup(final String json) {
        runOnUiThread(new Runnable() {
            @Override public void run() {
                if (json == null || json.isEmpty()) {
                    evalJs("window.__onBackupExported&&window.__onBackupExported(false," + JSONObject.quote("Sauvegarde vide.") + ")");
                    return;
                }
                pendingExportJson = json;
                try {
                    Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    i.setType("application/json");
                    String date = new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US).format(new java.util.Date());
                    i.putExtra(Intent.EXTRA_TITLE, "ProVia-sauvegarde-" + date + ".json");
                    startActivityForResult(i, REQ_EXPORT);
                } catch (Exception e) {
                    pendingExportJson = null;
                    evalJs("window.__onBackupExported&&window.__onBackupExported(false," + JSONObject.quote(safeMsg(e)) + ")");
                }
            }
        });
    }

    /** Ouvre le sélecteur Android pour importer une sauvegarde JSON, puis renvoie le texte à la WebView. */
    public void startImportBackup() {
        runOnUiThread(new Runnable() {
            @Override public void run() {
                try {
                    Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    i.setType("*/*");
                    startActivityForResult(i, REQ_IMPORT);
                } catch (Exception e) {
                    evalJs("window.__onBackupImported&&window.__onBackupImported(null," + JSONObject.quote(safeMsg(e)) + ")");
                }
            }
        });
    }

    /* ---- Réinitialisation d'usine native ---- */

    public void factoryReset(final String folderUri) {
        runOnUiThread(new Runnable() {
            @Override public void run() {
                try { NotificationHelper.cancelAll(MainActivity.this); } catch (Exception ignored) {}
                try { TimerNotification.reset(MainActivity.this); } catch (Exception ignored) {}
                try { BackupScheduler.wipe(MainActivity.this); } catch (Exception ignored) {}
                try {
                    if (folderUri != null && !folderUri.trim().isEmpty()) {
                        getContentResolver().releasePersistableUriPermission(Uri.parse(folderUri.trim()),
                                Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                    }
                } catch (Exception ignored) {}
                try {
                    NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                    if (nm != null) nm.cancelAll();
                } catch (Exception ignored) {}
                try { NotificationHelper.prefs(MainActivity.this).edit().clear().apply(); } catch (Exception ignored) {}
            }
        });
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_FOLDER) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                Uri uri = data.getData();
                try {
                    int take = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
                    getContentResolver().takePersistableUriPermission(uri, take);
                } catch (Exception e) {
                    try {
                        int flags = data.getFlags() & (Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                        if (flags != 0) getContentResolver().takePersistableUriPermission(uri, flags);
                    } catch (Exception ignored) {}
                }
                String name = FolderBackup.displayName(this, uri);
                evalJs("window.__onBackupFolder&&window.__onBackupFolder("
                        + JSONObject.quote(uri.toString()) + "," + JSONObject.quote(name) + ",\"\")");
            } else if (resultCode == RESULT_CANCELED) {
                evalJs("window.__onBackupFolder&&window.__onBackupFolder(null,\"\",\"cancel\")");
            } else {
                evalJs("window.__onBackupFolder&&window.__onBackupFolder(null,\"\","
                        + JSONObject.quote("Sélection du dossier annulée.") + ")");
            }
        } else if (requestCode == REQ_EXPORT) {
            String json = pendingExportJson;
            pendingExportJson = null;
            if (resultCode == RESULT_OK && data != null && data.getData() != null && json != null) {
                OutputStream os = null;
                try {
                    Uri uri = data.getData();
                    os = getContentResolver().openOutputStream(uri, "wt");
                    if (os == null) throw new IOException("Flux d'écriture indisponible.");
                    os.write(json.getBytes("UTF-8"));
                    os.flush();
                    evalJs("window.__onBackupExported&&window.__onBackupExported(true,\"\")");
                } catch (Exception e) {
                    evalJs("window.__onBackupExported&&window.__onBackupExported(false," + JSONObject.quote(safeMsg(e)) + ")");
                } finally {
                    try { if (os != null) os.close(); } catch (Exception ignored) {}
                }
            } else if (resultCode == RESULT_CANCELED) {
                evalJs("window.__onBackupExported&&window.__onBackupExported(false,\"cancel\")");
            } else {
                evalJs("window.__onBackupExported&&window.__onBackupExported(false," + JSONObject.quote("Export annulé.") + ")");
            }
        } else if (requestCode == REQ_IMPORT) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                InputStream is = null;
                try {
                    is = getContentResolver().openInputStream(data.getData());
                    if (is == null) throw new IOException("Fichier illisible.");
                    ByteArrayOutputStream bos = new ByteArrayOutputStream();
                    byte[] buf = new byte[8192];
                    int n, total = 0;
                    while ((n = is.read(buf)) != -1) {
                        total += n;
                        if (total > MAX_IMPORT_BYTES) throw new IOException("Fichier trop volumineux (max 4 Mo).");
                        bos.write(buf, 0, n);
                    }
                    String text = new String(bos.toByteArray(), "UTF-8");
                    evalJs("window.__onBackupImported&&window.__onBackupImported(" + JSONObject.quote(text) + ",\"\")");
                } catch (Exception e) {
                    evalJs("window.__onBackupImported&&window.__onBackupImported(null," + JSONObject.quote(safeMsg(e)) + ")");
                } finally {
                    try { if (is != null) is.close(); } catch (Exception ignored) {}
                }
            } else if (resultCode == RESULT_CANCELED) {
                evalJs("window.__onBackupImported&&window.__onBackupImported(null,\"cancel\")");
            } else {
                evalJs("window.__onBackupImported&&window.__onBackupImported(null," + JSONObject.quote("Import annulé.") + ")");
            }
        }
    }

    @Override
    public void onBackPressed() {
        if (web == null) {
            super.onBackPressed();
            return;
        }
        web.evaluateJavascript("(window.__onAndroidBack&&window.__onAndroidBack())||false", new android.webkit.ValueCallback<String>() {
            @Override public void onReceiveValue(String value) {
                if (!"true".equals(value)) finish();
            }
        });
    }
}
