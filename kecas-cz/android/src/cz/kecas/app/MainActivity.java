package cz.kecas.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Kecáš? XL ako aplikácia: otvorí hru z webu (vždy najnovšia verzia), bez signálu uloženú v mobile. */
public class MainActivity extends Activity {
    private static final String HRA = "https://simonek012.github.io/arduino/kecas-cz/";
    private WebView web;

    /** tlačidlo Poslať odkaz kamarátom otvorí bežné zdieľanie Androidu */
    public class Most {
        @JavascriptInterface
        public void zdielaj(String text) {
            Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
            startActivity(Intent.createChooser(i, null));
        }
    }

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);   // displej počas hry nezhasne
        web = new WebView(this);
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
            public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) v.loadDataWithBaseURL(null,
                    "<meta name=viewport content='width=device-width'><body style='background:#4c29a6;color:#fff;font:20px sans-serif;text-align:center;padding:35vh 24px'>"
                    + "Při prvním spuštění je potřeba internet.<br><br><a style='color:#ffda3d' href='" + HRA + "?app=1'>Zkusit znovu</a>", "text/html", "utf-8", null);
            }
        });
        setContentView(web);
        if (saved == null || web.restoreState(saved) == null) web.loadUrl(HRA + "?app=1");
    }

    @Override
    protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }

    @Override
    public void onBackPressed() { moveTaskToBack(true); }   // hra ostane bežať, dotyk Späť ju nezruší
}
