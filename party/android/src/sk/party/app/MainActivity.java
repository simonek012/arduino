package sk.party.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.*;
import java.io.*;
import java.util.Arrays;
import org.json.JSONArray;
import org.json.JSONObject;

/** Párty hry: celá hra je v aplikácii, funguje aj bez internetu. */
public class MainActivity extends Activity {
    private static final String HRA = "https://simonek012.github.io/arduino/party/";
    private WebView web;
    private Server server;
    private volatile byte[] stranka;

    public class Most {
        @JavascriptInterface public void zdielaj(String t) {
            startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, t), null));
        }
        @JavascriptInterface public void server(boolean ano) {
            try { if (ano) server.zapni(); else server.vypni(); } catch (IOException e) { }
        }
        @JavascriptInterface public void stav(String id, String json) { server.stav(id, json); }
        @JavascriptInterface public String adresy() { return new JSONArray(Server.adresy()).toString(); }
        @JavascriptInterface public void hotspot() {
            for (String a : new String[]{"android.settings.TETHER_SETTINGS", "android.settings.WIRELESS_SETTINGS", "android.settings.SETTINGS"})
                try { startActivity(new Intent(a)); return; } catch (Exception e) { }
        }
    }

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        try (InputStream in = getAssets().open("index.html")) { stranka = Stranka.citaj(in); } catch (IOException e) { stranka = new byte[0]; }
        File ulozena = subor();   // novšia verzia stiahnutá pri niektorom predošlom spustení
        if (ulozena.exists()) try (InputStream in = new FileInputStream(ulozena)) {
            byte[] d = Stranka.citaj(in); if (Stranka.cela(d)) stranka = d;
        } catch (IOException e) { }
        web = new WebView(this);
        server = new Server(stranka, (id, j) -> runOnUiThread(() ->
            web.evaluateJavascript("window.lanMsg&&lanMsg(" + JSONObject.quote(id) + "," + JSONObject.quote(j) + ")", null)));
        web.setBackgroundColor(Color.rgb(16, 35, 59));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setTextZoom(100);
        web.addJavascriptInterface(new Most(), "PartyAndroid");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String u = r.getUrl().toString();
                if (!u.startsWith("https://simonek012.github.io/")) return null;
                boolean hra = r.isForMainFrame() && u.startsWith(HRA);
                return new WebResourceResponse("text/html", "utf-8", new ByteArrayInputStream(hra ? stranka : new byte[0]));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (r.getUrl().toString().startsWith(HRA)) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (Exception e) { }
                return true;
            }
        });
        setContentView(web);
        web.loadUrl(HRA);
        new Thread(this::aktualizuj, "party-aktualizacia").start();
    }

    /** názov obsahuje číslo appky, aby po inštalácii novšej appky neostala staršia stránka */
    private File subor() {
        long v = 0;
        try { v = getPackageManager().getPackageInfo(getPackageName(), 0).versionCode; } catch (Exception e) { }
        return new File(getFilesDir(), "hra-" + v + ".html");
    }

    /** s internetom si potichu stiahne najnovšiu hru z webu; rozohranú hru nepreruší */
    private void aktualizuj() {
        try {
            byte[] d = Stranka.stiahni(HRA + "?t=" + System.currentTimeMillis());
            if (d == null || Arrays.equals(d, stranka)) return;
            File f = subor(), t = new File(f.getPath() + ".tmp");
            try (OutputStream o = new FileOutputStream(t)) { o.write(d); }
            if (!t.renameTo(f)) return;
            runOnUiThread(() -> { if (!isDestroyed()) web.evaluateJavascript("rezim===null&&obr==='domov'", x -> {
                if ("true".equals(x)) { stranka = d; server.stranka = d; web.loadUrl(HRA); }
            }); });
        } catch (Exception e) { /* bez internetu ostane uložená verzia */ }
    }

    @Override protected void onDestroy() { server.vypni(); web.destroy(); super.onDestroy(); }
    @Override public void onBackPressed() { moveTaskToBack(true); }
}
