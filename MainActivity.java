package ir.myschool.planner;

import android.app.Activity;
import android.app.DownloadManager;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import org.json.JSONObject;
import java.io.File;
import java.io.OutputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends Activity {
    private static final int PICK = 1;
    private static final int SAVE = 2;
    private static final int EXPORT_MODEL = 3;
    private static final int IMPORT_MODEL = 4;
    private static final String MODEL_FILE = "qwen3-1.7b-q4_k_m.gguf";
    private static final String MODEL_URL = "https://huggingface.co/QuantFactory/Qwen3-1.7B-GGUF/resolve/main/Qwen3-1.7B.Q4_K_M.gguf";
    private static final String PREFS = "amoozesh_ai";
    private WebView web;
    private ValueCallback<Uri[]> picker;
    private String pending;
    private volatile boolean modelFileOperation = false;
    private DownloadManager downloads;
    private final ExecutorService aiExecutor = Executors.newSingleThreadExecutor();
    private static boolean nativeReady = false;

    static { try { System.loadLibrary("amoozesh_ai"); nativeReady = true; } catch (Throwable ignored) { nativeReady = false; } }
    private native String nativeGenerate(String modelPath, String prompt, int maxTokens);
    private native void nativeRelease();

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        downloads = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
        web = new WebView(this);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(true); s.setTextZoom(100);
        web.setWebViewClient(new WebViewClient());
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (picker != null) picker.onReceiveValue(null); picker = cb;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT); i.addCategory(Intent.CATEGORY_OPENABLE); i.setType("*/*");
                try { startActivityForResult(i, PICK); } catch (Exception e) { picker = null; return false; }
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "Android");
        web.loadUrl("file:///android_asset/index.html");
    }

    private File modelFile() {
        File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        if (dir == null) dir = new File(getFilesDir(), "Download");
        if (!dir.exists()) dir.mkdirs();
        return new File(dir, MODEL_FILE);
    }

    private String readableSize(long bytes) {
        if (bytes <= 0) return "۰ بایت";
        double gb = bytes / (1024.0 * 1024.0 * 1024.0);
        return String.format(java.util.Locale.US, "%.2f GB", gb);
    }

    private void chooseModelExport() {
        File f = modelFile();
        if (!f.exists() || f.length() < 700L * 1024L * 1024L) {
            web.evaluateJavascript("window.onModelFileAction(" + JSONObject.quote("مدل کامل و معتبری برای انتقال پیدا نشد") + ")", null);
            return;
        }
        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("application/octet-stream");
        i.putExtra(Intent.EXTRA_TITLE, MODEL_FILE);
        try { startActivityForResult(i, EXPORT_MODEL); }
        catch (Exception e) { web.evaluateJavascript("window.onModelFileAction(" + JSONObject.quote("بازکردن محل ذخیره ممکن نشد") + ")", null); }
    }

    private void chooseModelImport() {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("*/*");
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try { startActivityForResult(i, IMPORT_MODEL); }
        catch (Exception e) { web.evaluateJavascript("window.onModelFileAction(" + JSONObject.quote("بازکردن فایل‌منیجر ممکن نشد") + ")", null); }
    }

    private void copyModelOut(Uri destination) {
        if (modelFileOperation) return;
        modelFileOperation = true;
        new Thread(() -> {
            boolean ok = false; String message;
            File f = modelFile();
            try (java.io.InputStream in = new java.io.BufferedInputStream(new java.io.FileInputStream(f));
                 OutputStream out = new java.io.BufferedOutputStream(getContentResolver().openOutputStream(destination, "w"))) {
                if (out == null) throw new java.io.IOException("امکان نوشتن در مقصد وجود ندارد");
                byte[] buffer = new byte[1024 * 1024]; int n;
                while ((n = in.read(buffer)) != -1) out.write(buffer, 0, n);
                out.flush(); ok = true;
                message = "نسخه پشتیبان مدل ذخیره شد؛ اکنون می‌توانی آن را از فایل‌منیجر ارسال یا به دستگاه دیگری منتقل کنی.";
            } catch (Exception e) { message = "انتقال مدل ناموفق بود: " + (e.getMessage() == null ? "خطای فایل" : e.getMessage()); }
            final boolean success = ok; final String msg = message; modelFileOperation = false;
            runOnUiThread(() -> { web.evaluateJavascript("window.onModelFileAction(" + JSONObject.quote(msg) + ")", null); refreshModelStatus(); });
        }).start();
    }

    private void copyModelIn(Uri source) {
        if (modelFileOperation) return;
        modelFileOperation = true;
        new Thread(() -> {
            String message; boolean ok = false;
            File target = modelFile(); File temp = new File(target.getParentFile(), MODEL_FILE + ".importing");
            try (java.io.InputStream in = new java.io.BufferedInputStream(getContentResolver().openInputStream(source));
                 java.io.OutputStream out = new java.io.BufferedOutputStream(new java.io.FileOutputStream(temp))) {
                if (in == null) throw new java.io.IOException("فایل انتخاب‌شده قابل خواندن نیست");
                byte[] buffer = new byte[1024 * 1024]; int n;
                while ((n = in.read(buffer)) != -1) out.write(buffer, 0, n);
                out.flush();
                if (temp.length() < 700L * 1024L * 1024L) throw new java.io.IOException("حجم فایل کمتر از حد مورد انتظار مدل است؛ فایل ناقص یا اشتباه است");
                File backup = new File(target.getParentFile(), MODEL_FILE + ".previous");
                if (backup.exists()) backup.delete();
                boolean hadOld = target.exists();
                if (hadOld && !target.renameTo(backup)) throw new java.io.IOException("امکان نگهداری نسخه قبلی مدل وجود ندارد؛ فایل قبلی دست‌نخورده باقی ماند");
                if (!temp.renameTo(target)) {
                    if (hadOld) backup.renameTo(target);
                    throw new java.io.IOException("ذخیره مدل در پوشه برنامه ناموفق بود؛ نسخه قبلی حفظ شد");
                }
                if (backup.exists()) backup.delete();
                getSharedPreferences(PREFS, MODE_PRIVATE).edit().remove("download_id").apply();
                ok = true; message = "مدل بازیابی شد. اکنون وضعیت مدل را بررسی کن.";
            } catch (Exception e) { temp.delete(); message = "بازیابی مدل ناموفق بود: " + (e.getMessage() == null ? "خطای فایل" : e.getMessage()); }
            final String msg = message; modelFileOperation = false;
            runOnUiThread(() -> { web.evaluateJavascript("window.onModelFileAction(" + JSONObject.quote(msg) + ")", null); refreshModelStatus(); });
        }).start();
    }

    private void refreshModelStatus() {
        if (web != null) web.evaluateJavascript("if(window.refreshLocalAIStatus)window.refreshLocalAIStatus()", null);
    }

    public class Bridge {
        @JavascriptInterface public void saveFile(final String name, final String content) {
            runOnUiThread(() -> { pending = content; Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT); i.addCategory(Intent.CATEGORY_OPENABLE); i.setType("application/json"); i.putExtra(Intent.EXTRA_TITLE, name); try { startActivityForResult(i, SAVE); } catch (Exception e) { done(false); } });
        }
        @JavascriptInterface public String modelStatus() {
            try {
                File f = modelFile();
                long id = getSharedPreferences(PREFS, MODE_PRIVATE).getLong("download_id", -1L);
                boolean downloading = false; int progress = 0;
                if (id > 0 && downloads != null) {
                    DownloadManager.Query q = new DownloadManager.Query().setFilterById(id);
                    try (Cursor c = downloads.query(q)) {
                        if (c != null && c.moveToFirst()) {
                            int status = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                            long total = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));
                            long sofar = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR));
                            downloading = status == DownloadManager.STATUS_RUNNING || status == DownloadManager.STATUS_PENDING || status == DownloadManager.STATUS_PAUSED;
                            if (total > 0) progress = (int)Math.min(100, sofar * 100 / total);
                        }
                    }
                }
                long size = f.exists() ? f.length() : 0;
                boolean installed = f.isFile() && size > 700L * 1024L * 1024L;
                JSONObject o = new JSONObject();
                o.put("available", nativeReady); o.put("installed", installed && nativeReady);
                o.put("exists", f.exists()); o.put("downloading", downloading); o.put("progress", progress);
                o.put("size", size); o.put("sizeText", readableSize(size)); o.put("path", f.getAbsolutePath());
                o.put("fileName", MODEL_FILE); o.put("busy", modelFileOperation);
                return o.toString();
            } catch (Exception e) { return "{\"available\":false,\"installed\":false,\"exists\":false,\"downloading\":false,\"progress\":0,\"size\":0}"; }
        }
        @JavascriptInterface public void exportModel() { runOnUiThread(() -> chooseModelExport()); }
        @JavascriptInterface public void importModel() { runOnUiThread(() -> chooseModelImport()); }
        @JavascriptInterface public String downloadModel() {
            try {
                File f = modelFile();
                if (f.isFile() && f.length() > 700L * 1024L * 1024L) return "installed";
                long old = getSharedPreferences(PREFS, MODE_PRIVATE).getLong("download_id", -1L);
                if (old > 0 && downloads != null) {
                    DownloadManager.Query q = new DownloadManager.Query().setFilterById(old);
                    try (Cursor c = downloads.query(q)) { if (c != null && c.moveToFirst()) { int st = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS)); if (st == DownloadManager.STATUS_RUNNING || st == DownloadManager.STATUS_PENDING || st == DownloadManager.STATUS_PAUSED) return "downloading"; } }
                }
                if (f.exists()) f.delete();
                DownloadManager.Request req = new DownloadManager.Request(Uri.parse(MODEL_URL));
                req.setTitle("مدل هوش مصنوعی آموزش"); req.setDescription("دریافت مدل زبانی برای استفاده آفلاین");
                req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                req.setAllowedOverMetered(true); req.setAllowedOverRoaming(false);
                req.setDestinationInExternalFilesDir(MainActivity.this, Environment.DIRECTORY_DOWNLOADS, MODEL_FILE);
                long id = downloads.enqueue(req); getSharedPreferences(PREFS, MODE_PRIVATE).edit().putLong("download_id", id).apply(); return "started";
            } catch (Exception e) { return "شروع دانلود ناموفق بود: " + e.getMessage(); }
        }
        @JavascriptInterface public void generate(String question, String bookContext, String requestId, String sourceHtml) {
            final String q = question == null ? "" : question;
            final String ctx = bookContext == null ? "" : bookContext;
            aiExecutor.execute(() -> {
                String answer; boolean used = ctx.contains("[");
                try {
                    File f = modelFile();
                    if (!nativeReady || !f.exists() || f.length() < 700L * 1024L * 1024L) throw new Exception("مدل هنوز آماده نیست");
                    String system = "تو آموزگار فارسی دانش‌آموز هستی. پاسخ را مستقیم، دقیق و متناسب با سن دانش‌آموز بده. ابتدا متن‌های بازیابی‌شده از همه کتاب‌ها و PDFها را بررسی کن؛ اگر پاسخ در آن‌ها هست، بر همان اساس توضیح بده و منبع را جعل نکن. اگر در منابع نیست، با دانش عمومی درست پاسخ بده و روشن بگو که پاسخ از دانش عمومی است. برای آموزش مفاهیم، از صفر و مرحله‌به‌مرحله توضیح بده، مثال حل‌شده و تمرین کوتاه ارائه کن. از پاسخ کلی و نامرتبط خودداری کن. /no_think";
                    String prompt = "<|im_start|>system\n" + system + "<|im_end|>\n<|im_start|>user\n" + ctx + "\n\nپرسش دانش‌آموز: " + q + "<|im_end|>\n<|im_start|>assistant\n";
                    answer = nativeGenerate(f.getAbsolutePath(), prompt, 160);
                    if (answer == null || answer.trim().isEmpty()) throw new Exception("مدل پاسخ قابل استفاده تولید نکرد");
                    int thinkStart = answer.indexOf("<think>");
                    if (thinkStart >= 0) {
                        int thinkEnd = answer.indexOf("</think>", thinkStart);
                        answer = thinkEnd >= 0 ? answer.substring(thinkEnd + 8) : "";
                    }
                    answer = answer.replace("<|im_end|>", "").replace("<|endoftext|>", "").trim();
                    if (answer.isEmpty()) answer = "مدل پاسخ نهایی تولید نکرد. یک‌بار دیگر بپرس؛ اگر تکرار شد، وضعیت حافظه و فایل مدل را بررسی می‌کنیم.";
                } catch (Throwable e) { answer = "اجرای هوش مصنوعی با مشکل روبه‌رو شد: " + (e.getMessage() == null ? "خطای ناشناخته" : e.getMessage()); }
                final String result = answer; final boolean hasBooks = used;
                runOnUiThread(() -> {
                    try {
                        JSONObject o = new JSONObject(); o.put("ok", true); o.put("text", result); o.put("usedBooks", hasBooks); o.put("sources", sourceHtml == null ? "" : sourceHtml);
                        web.evaluateJavascript("window.onLocalAIResult(" + JSONObject.quote(requestId) + "," + JSONObject.quote(o.toString()) + ")", null);
                    } catch (Exception ignored) {}
                });
            });
        }
    }

    private void done(boolean ok) { web.evaluateJavascript("window.onSaved(" + ok + ")", null); }
    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data); Uri uri = (result == RESULT_OK && data != null) ? data.getData() : null;
        if (code == PICK && picker != null) { picker.onReceiveValue(uri == null ? null : new Uri[]{uri}); picker = null; }
        else if (code == EXPORT_MODEL && uri != null) { copyModelOut(uri); }
        else if (code == IMPORT_MODEL && uri != null) { copyModelIn(uri); }
        else if (code == SAVE && uri != null && pending != null) {
            try (OutputStream out = getContentResolver().openOutputStream(uri)) { out.write(pending.getBytes("UTF-8")); done(true); }
            catch (Exception e) { done(false); } pending = null;
        }
    }
    @Override public void onBackPressed() { web.evaluateJavascript("window.goBack()", value -> { if (!"true".equals(value)) finish(); }); }
    @Override protected void onDestroy() { super.onDestroy(); aiExecutor.shutdownNow(); try { nativeRelease(); } catch (Throwable ignored) {} }
}
