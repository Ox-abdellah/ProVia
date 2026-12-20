package com.provia.app;

import android.content.ContentResolver;
import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Lecture / écriture de la sauvegarde dans un dossier choisi via Storage Access Framework. */
public final class FolderBackup {
    public static final String FILE_NAME = "provia-backup.json";
    private static final int MAX_BYTES = 4 * 1024 * 1024;

    private FolderBackup() {}

    /** Écrit (ou remplace) provia-backup.json dans l'arborescence SAF. Renvoie null si succès, sinon le message d'erreur. */
    public static String writeBackup(Context ctx, Uri treeUri, String json) {
        if (ctx == null || treeUri == null) return "Dossier local manquant.";
        if (json == null) json = "{}";
        OutputStream os = null;
        try {
            ContentResolver cr = ctx.getContentResolver();
            String treeId = DocumentsContract.getTreeDocumentId(treeUri);
            Uri docUri = findChild(cr, treeUri, treeId, FILE_NAME);
            if (docUri == null) {
                Uri parent = DocumentsContract.buildDocumentUriUsingTree(treeUri, treeId);
                docUri = DocumentsContract.createDocument(cr, parent, "application/json", FILE_NAME);
            }
            if (docUri == null) return "Impossible de créer le fichier dans ce dossier.";
            os = cr.openOutputStream(docUri, "wt");
            if (os == null) return "Écriture impossible dans ce dossier.";
            os.write(json.getBytes(StandardCharsets.UTF_8));
            os.flush();
            return null;
        } catch (SecurityException e) {
            return "Accès au dossier refusé. Choisis à nouveau le dossier.";
        } catch (Exception e) {
            String m = e.getMessage();
            return "Écriture dans le dossier impossible" + (m == null || m.trim().isEmpty() ? "." : " : " + m);
        } finally {
            if (os != null) {
                try { os.close(); } catch (Exception ignored) {}
            }
        }
    }

    /** Lit provia-backup.json dans le dossier choisi. Renvoie le contenu ou lève une erreur lisible. */
    public static String readBackup(Context ctx, Uri treeUri) throws Exception {
        if (ctx == null || treeUri == null) throw new Exception("Dossier local manquant.");
        ContentResolver cr = ctx.getContentResolver();
        String treeId = DocumentsContract.getTreeDocumentId(treeUri);
        Uri docUri = findChild(cr, treeUri, treeId, FILE_NAME);
        if (docUri == null) throw new Exception("Aucune sauvegarde trouvée dans ce dossier.");
        InputStream is = null;
        try {
            is = cr.openInputStream(docUri);
            if (is == null) throw new Exception("Lecture du fichier impossible.");
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n, total = 0;
            while ((n = is.read(buf)) != -1) {
                total += n;
                if (total > MAX_BYTES) throw new Exception("Sauvegarde trop volumineuse (max 4 Mo).");
                bos.write(buf, 0, n);
            }
            return new String(bos.toByteArray(), StandardCharsets.UTF_8);
        } catch (SecurityException e) {
            throw new Exception("Accès au dossier refusé. Choisis à nouveau le dossier.");
        } finally {
            if (is != null) {
                try { is.close(); } catch (Exception ignored) {}
            }
        }
    }

    private static Uri findChild(ContentResolver cr, Uri treeUri, String treeId, String name) {
        Cursor c = null;
        try {
            Uri children = DocumentsContract.buildChildDocumentsUriUsingTree(treeUri, treeId);
            c = cr.query(children, new String[]{
                    DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                    DocumentsContract.Document.COLUMN_DISPLAY_NAME
            }, null, null, null);
            if (c == null) return null;
            while (c.moveToNext()) {
                String docId = c.getString(0);
                String display = c.getString(1);
                if (name.equals(display) && docId != null) {
                    return DocumentsContract.buildDocumentUriUsingTree(treeUri, docId);
                }
            }
        } catch (Exception ignored) {
        } finally {
            if (c != null) {
                try { c.close(); } catch (Exception ignored) {}
            }
        }
        return null;
    }

    /** Nom lisible du dossier choisi, sans exposer toute l'URI content://. */
    public static String displayName(Context ctx, Uri treeUri) {
        if (ctx == null || treeUri == null) return "Dossier choisi";
        Cursor c = null;
        try {
            String treeId = DocumentsContract.getTreeDocumentId(treeUri);
            Uri docUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, treeId);
            c = ctx.getContentResolver().query(docUri,
                    new String[]{DocumentsContract.Document.COLUMN_DISPLAY_NAME}, null, null, null);
            if (c != null && c.moveToFirst()) {
                String n = c.getString(0);
                if (n != null && !n.trim().isEmpty()) return n.trim();
            }
            if (treeId != null) {
                int idx = treeId.lastIndexOf(':');
                String part = idx >= 0 ? treeId.substring(idx + 1) : treeId;
                part = part.replace('/', '/').trim();
                if (!part.isEmpty()) return part.length() > 60 ? part.substring(part.length() - 60) : part;
            }
        } catch (Exception ignored) {
        } finally {
            if (c != null) {
                try { c.close(); } catch (Exception ignored) {}
            }
        }
        return "Dossier choisi";
    }
}
