package sk.party.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.*;
import java.io.*;
import org.json.JSONArray;
import org.json.JSONObject;

/** Párty hry: celá hra je v aplikácii, funguje aj bez internetu. */
public class MainActivity extends Activity {
    private static final String HRA = "https://simonek012.github.io/arduino/party/";
    private WebView web;
    private Server server;
    private byte[] stranka;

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
        try (InputStream in = getAssets().open("index.html")) {
            ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[65536];
            for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n);
            stranka = o.toByteArray();
        } catch (IOException e) { stranka = new byte[0]; }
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
    }

    @Override protected void onDestroy() { server.vypni(); web.destroy(); super.onDestroy(); }
    @Override public void onBackPressed() { moveTaskToBack(true); }
}
