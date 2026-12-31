package sk.party.app;

import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/** Načítanie a stiahnutie stránky s hrou. */
class Stranka {
    static byte[] citaj(InputStream in) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[65536];
        for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n);
        return o.toByteArray();
    }
    /** chráni pred nedokončeným stiahnutím a prihlasovacou stránkou cudzej Wi-Fi */
    static boolean cela(byte[] d) {
        String s = new String(d, StandardCharsets.UTF_8);
        return d.length > 100000 && s.contains("window.PartyAndroid") && s.trim().endsWith("</html>");
    }
    static byte[] stiahni(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(6000); c.setReadTimeout(10000); c.setUseCaches(false);
        try {
            if (c.getResponseCode() != 200) return null;
            byte[] d; try (InputStream in = c.getInputStream()) { d = citaj(in); }
            return cela(d) ? d : null;
        } finally { c.disconnect(); }
    }
}
