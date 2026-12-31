package sk.kecas.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import org.json.JSONArray;
import org.json.JSONObject;

/** Kecáš? XL ako aplikácia: otvorí hru z webu (vždy najnovšia verzia), bez signálu uloženú v mobile alebo pribalenú v aplikácii.
 *  Vie robiť aj server na hotspote, aby sa dalo hrať na viacerých mobiloch bez internetu. */
public class MainActivity extends Activity {
    private static final String HRA = "https://simonek012.github.io/arduino/kecas/";
    private WebView web;
    private Server server;
    private byte[] pribalena = new byte[0];
    private volatile boolean bezSiete;   // pri ďalšom načítaní daj pribalenú stránku
    private boolean zobrazena;

    /** tlačidlo Poslať odkaz kamarátom otvorí bežné zdieľanie Androidu */
    public class Most {
        @JavascriptInterface
        public void zdielaj(String text) {
            Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
            startActivity(Intent.createChooser(i, null));
        }

        @JavascriptInterface
        public boolean lanZapni(String kod, String host) {
            try { server.zapni(kod, host); return true; } catch (Exception e) { return false; }
        }

        @JavascriptInterface
        public void lanVypni() { server.vypni(); }

        @JavascriptInterface
        public void lanPosli(String komu, String json) { server.posli(komu, json); }

        @JavascriptInterface
        public String lanAdresy() { return new JSONArray(Server.adresy()).toString(); }

        @JavascriptInterface
        public void hotspot() {
            for (String a : new String[]{"android.settings.TETHER_SETTINGS", "android.settings.WIRELESS_SETTINGS", "android.settings.SETTINGS"})
                try { startActivity(new Intent(a)); return; } catch (Exception e) { }
        }
    }

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);   // displej počas hry nezhasne
        web = new WebView(this);
        try (InputStream in = getAssets().open("index.html")) {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] b = new byte[65536];
            for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n);
            pribalena = o.toByteArray();
            server = new Server(pribalena, j -> runOnUiThread(() ->
                web.evaluateJavascript("window.kecasLan&&kecasLan(" + JSONObject.quote(j) + ")", null)));
        } catch (IOException e) { throw new RuntimeException(e); }
        web.setBackgroundColor(Color.rgb(76, 41, 166));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setTextZoom(100);
        s.setUserAgentString(s.getUserAgentString() + " KecasApp");
        web.addJavascriptInterface(new Most(), "KecasAndroid");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (r.getUrl().toString().startsWith(HRA)) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (Exception e) { }
                return true;
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                if (!bezSiete || !r.isForMainFrame() || !r.getUrl().toString().startsWith(HRA)) return null;
                bezSiete = false;
                return new WebResourceResponse("text/html", "utf-8", new ByteArrayInputStream(pribalena));
            }

            @Override
            public void onPageCommitVisible(WebView v, String url) { zobrazena = true; }

            @Override
            public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) nacitajPribalenu();
            }
        });
        setContentView(web);
        if (saved == null || web.restoreState(saved) == null) web.loadUrl(HRA + "?app=1");
        web.postDelayed(() -> { if (!zobrazena) nacitajPribalenu(); }, 9000);   // Wi-Fi bez internetu vie čakať aj minútu
    }

    private void nacitajPribalenu() {
        if (bezSiete) return;
        zobrazena = true;
        bezSiete = true;
        web.stopLoading();
        web.loadUrl(HRA + "?app=1");
    }

    @Override
    protected void onDestroy() { server.vypni(); web.destroy(); super.onDestroy(); }

    @Override
    protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }

    @Override
    public void onBackPressed() { moveTaskToBack(true); }   // hra ostane bežať, dotyk Späť ju nezruší
}
