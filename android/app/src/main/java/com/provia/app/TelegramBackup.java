package com.provia.app;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.net.URLEncoder;
import java.net.UnknownHostException;
import java.nio.charset.StandardCharsets;

/** Envoi d'une sauvegarde JSON vers une discussion Telegram via l'API Bot (sendDocument). */
public final class TelegramBackup {
    private TelegramBackup() {}

    public static final class Result {
        public final boolean ok;
        public final String error;
        public final String fileId;
        public final long messageId;

        Result(boolean ok, String error, String fileId, long messageId) {
            this.ok = ok;
            this.error = error == null ? "" : error;
            this.fileId = fileId == null ? "" : fileId;
            this.messageId = messageId;
        }
    }

    public static Result sendDocument(String token, String chatId, String json, String dateLabel) {
        String tk = token == null ? "" : token.trim();
        String chat = chatId == null ? "" : chatId.trim();
        if (tk.isEmpty()) return new Result(false, "Jeton du bot Telegram manquant.", "", 0);
        if (chat.isEmpty()) return new Result(false, "Chat ID Telegram manquant.", "", 0);
        if (json == null) json = "{}";
        String day = dateLabel == null || dateLabel.trim().isEmpty() ? "sauvegarde" : dateLabel.trim();
        String boundary = "----ProViaBoundary" + System.currentTimeMillis();
        HttpURLConnection conn = null;
        try {
            URL url = new URL("https://api.telegram.org/bot" + tk + "/sendDocument");
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("POST");
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(35000);
            conn.setDoOutput(true);
            conn.setRequestProperty("Content-Type", "multipart/form-data; boundary=" + boundary);
            conn.setRequestProperty("Accept", "application/json");

            ByteArrayOutputStream body = new ByteArrayOutputStream();
            writeField(body, boundary, "chat_id", chat, null);
            writeField(body, boundary, "caption", "ProVia — sauvegarde du " + day, null);
            String filename = "ProVia-sauvegarde-" + day + ".json";
            writeFileField(body, boundary, "document", filename, json.getBytes(StandardCharsets.UTF_8));
            body.write(("--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));

            byte[] bytes = body.toByteArray();
            conn.setFixedLengthStreamingMode(bytes.length);
            OutputStream os = conn.getOutputStream();
            try {
                os.write(bytes);
                os.flush();
            } finally {
                try { os.close(); } catch (IOException ignored) {}
            }

            int code = conn.getResponseCode();
            InputStream is = code >= 200 && code < 300 ? conn.getInputStream() : conn.getErrorStream();
            String text = readAll(is);
            JSONObject res = null;
            try { res = new JSONObject(text); } catch (Exception ignored) {}
            if (code >= 200 && code < 300 && res != null && res.optBoolean("ok", false)) {
                JSONObject msg = res.optJSONObject("result");
                JSONObject doc = msg == null ? null : msg.optJSONObject("document");
                String fid = doc == null ? "" : doc.optString("file_id", "");
                long mid = msg == null ? 0 : msg.optLong("message_id", 0);
                if (mid > 0) pinMessage(tk, chat, mid);
                return new Result(true, "", fid, mid);
            }
            String desc = res != null ? res.optString("description", "") : "";
            if (desc == null || desc.trim().isEmpty()) desc = "Telegram a refusé la sauvegarde (HTTP " + code + ").";
            return new Result(false, desc, "", 0);
        } catch (UnknownHostException e) {
            return new Result(false, "Connexion Internet indisponible pour Telegram.", "", 0);
        } catch (SocketTimeoutException e) {
            return new Result(false, "Telegram ne répond pas (délai dépassé).", "", 0);
        } catch (Exception e) {
            String m = e.getMessage();
            return new Result(false, "Envoi Telegram impossible" + (m == null || m.trim().isEmpty() ? "." : " : " + m), "", 0);
        } finally {
            if (conn != null) {
                try { conn.disconnect(); } catch (Exception ignored) {}
            }
        }
    }

    /**
     * Télécharge le contenu texte d'un fichier Telegram (URL /file/bot…).
     * Contourne les restrictions CORS de la WebView et renvoie un JSON
     * {ok, status, text, error} afin que l'interface puisse afficher le détail réel.
     */
    public static String downloadText(String token, String filePath) {
        JSONObject out = new JSONObject();
        HttpURLConnection conn = null;
        try {
            String tk = token == null ? "" : token.trim();
            String fp = filePath == null ? "" : filePath.trim();
            while (fp.startsWith("/")) fp = fp.substring(1);
            out.put("status", 0);
            if (tk.isEmpty()) {
                out.put("ok", false);
                out.put("error", "Jeton du bot Telegram manquant.");
                return out.toString();
            }
            fp = encodePath(fp);
            if (fp.isEmpty()) {
                out.put("ok", false);
                out.put("error", "Chemin du fichier Telegram manquant.");
                return out.toString();
            }
            URL url = new URL("https://api.telegram.org/file/bot" + tk + "/" + fp);
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(35000);
            conn.setRequestProperty("Accept", "application/json, text/plain, */*");
            int code = conn.getResponseCode();
            out.put("status", code);
            InputStream is = code >= 200 && code < 300 ? conn.getInputStream() : conn.getErrorStream();
            String text = readAll(is);
            if (code >= 200 && code < 300) {
                out.put("ok", true);
                out.put("text", text);
                out.put("error", "");
            } else {
                String detail = "";
                try {
                    JSONObject j = new JSONObject(text);
                    detail = j.optString("description", "");
                } catch (Exception ignored) {
                    detail = text.length() > 180 ? text.substring(0, 180) : text;
                }
                String reason = conn.getResponseMessage();
                String msg = "HTTP " + code + (reason != null && !reason.trim().isEmpty() ? " " + reason : "");
                if (detail != null && !detail.trim().isEmpty()) msg += " : " + detail.trim();
                out.put("ok", false);
                out.put("text", "");
                out.put("error", msg);
            }
        } catch (UnknownHostException e) {
            return failOut(out, "Connexion Internet indisponible pour Telegram (hôte introuvable).");
        } catch (SocketTimeoutException e) {
            return failOut(out, "Téléchargement Telegram impossible : délai dépassé.");
        } catch (Exception e) {
            String m = e.getMessage();
            return failOut(out, "Téléchargement Telegram impossible" + (m == null || m.trim().isEmpty() ? "." : " : " + m));
        } finally {
            if (conn != null) {
                try { conn.disconnect(); } catch (Exception ignored) {}
            }
        }
        return out.toString();
    }

    private static String failOut(JSONObject out, String error) {
        try {
            out.put("ok", false);
            out.put("text", "");
            out.put("error", error);
        } catch (Exception ignored) {}
        return out.toString();
    }

    private static String encodePath(String path) {
        String[] segs = path.split("/", -1);
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < segs.length; i++) {
            if (i > 0) sb.append('/');
            try {
                sb.append(URLEncoder.encode(segs[i], StandardCharsets.UTF_8.name()).replace("+", "%20"));
            } catch (Exception e) {
                sb.append(segs[i]);
            }
        }
        return sb.toString();
    }

    private static void pinMessage(String token, String chat, long messageId) {
        HttpURLConnection conn = null;
        try {
            String url = "https://api.telegram.org/bot" + token + "/pinChatMessage?chat_id="
                    + URLEncoder.encode(chat, StandardCharsets.UTF_8.name())
                    + "&message_id=" + messageId + "&disable_notification=true";
            conn = (HttpURLConnection) new URL(url).openConnection();
            conn.setRequestMethod("POST");
            conn.setConnectTimeout(8000);
            conn.setReadTimeout(8000);
            int code = conn.getResponseCode();
            InputStream is = code >= 200 && code < 300 ? conn.getInputStream() : conn.getErrorStream();
            readAll(is);
        } catch (Exception ignored) {
            // L'épinglage est une optimisation : il peut être refusé selon le type de discussion.
        } finally {
            if (conn != null) {
                try { conn.disconnect(); } catch (Exception ignored) {}
            }
        }
    }

    private static void writeField(ByteArrayOutputStream out, String boundary, String name, String value, String contentType) throws IOException {
        StringBuilder h = new StringBuilder();
        h.append("--").append(boundary).append("\r\n");
        h.append("Content-Disposition: form-data; name=\"").append(name).append("\"\r\n");
        if (contentType != null) h.append("Content-Type: ").append(contentType).append("\r\n");
        h.append("\r\n");
        out.write(h.toString().getBytes(StandardCharsets.UTF_8));
        out.write((value == null ? "" : value).getBytes(StandardCharsets.UTF_8));
        out.write("\r\n".getBytes(StandardCharsets.UTF_8));
    }

    private static void writeFileField(ByteArrayOutputStream out, String boundary, String name, String filename, byte[] data) throws IOException {
        StringBuilder h = new StringBuilder();
        h.append("--").append(boundary).append("\r\n");
        h.append("Content-Disposition: form-data; name=\"").append(name).append("\"; filename=\"").append(filename).append("\"\r\n");
        h.append("Content-Type: application/json\r\n\r\n");
        out.write(h.toString().getBytes(StandardCharsets.UTF_8));
        out.write(data);
        out.write("\r\n".getBytes(StandardCharsets.UTF_8));
    }

    private static String readAll(InputStream is) throws IOException {
        if (is == null) return "";
        try {
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n, total = 0;
            while ((n = is.read(buf)) != -1) {
                total += n;
                if (total > 1024 * 1024) break;
                bos.write(buf, 0, n);
            }
            return new String(bos.toByteArray(), StandardCharsets.UTF_8);
        } finally {
            try { is.close(); } catch (IOException ignored) {}
        }
    }
}
