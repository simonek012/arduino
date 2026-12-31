package sk.kecas.app;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;
import java.util.zip.GZIPOutputStream;

/** Malý server v mobile hostiteľa: ostatní na jeho hotspote otvoria hru v prehliadači, internet netreba.
 *  GET / stránka, GET /g?id=&po= čaká na správy pre hráča, POST /s?do= pošle správu. */
class Server {
    interface Posluchac { void sprava(String json); }
    static final int PORT = 8091;
    private static final int CAKAJ = 7000, NAJVIAC = 60;

    private static class Schranka {
        final ArrayDeque<String> m = new ArrayDeque<>();
        long n, videna = System.currentTimeMillis();   // n = číslo poslednej správy
    }

    private final byte[] stranka;
    private final Posluchac p;
    private final Map<String, Schranka> schranky = new ConcurrentHashMap<>();
    private volatile String kod = "", host = "";
    private ServerSocket ss;
    private ExecutorService pool;

    Server(byte[] html, Posluchac p) throws IOException {
        this.p = p;
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        try (GZIPOutputStream g = new GZIPOutputStream(o)) { g.write(html); }
        stranka = o.toByteArray();
    }

    synchronized void zapni(String kod, String host) throws IOException {
        this.kod = kod; this.host = host; schranky.clear();
        if (ss != null) return;
        ServerSocket s = new ServerSocket();
        s.setReuseAddress(true);
        s.bind(new InetSocketAddress(PORT), 64);
        ss = s;
        final ExecutorService ex = pool = new ThreadPoolExecutor(4, 64, 20, TimeUnit.SECONDS, new SynchronousQueue<>(),
            (r, e) -> { if (r instanceof Spoj) ((Spoj) r).zavri(); });
        new Thread(() -> {
            while (!s.isClosed()) try { ex.execute(new Spoj(s.accept())); } catch (IOException e) { if (s.isClosed()) return; }
        }, "kecas-server").start();
    }

    synchronized void vypni() {
        if (ss == null) return;
        try { ss.close(); } catch (IOException e) { }
        pool.shutdownNow(); ss = null; schranky.clear();
    }

    /** správa od hostiteľa alebo hráča do schránky; kto sa neozval, ten ju nedostane */
    void posli(String komu, String json) {
        Schranka b = schranky.get(komu);
        if (b == null) return;
        synchronized (b) {
            b.m.add(json); b.n++;
            if (b.m.size() > NAJVIAC) b.m.poll();
            b.notifyAll();
        }
    }

    private String cakaj(String id, long po) throws InterruptedException {
        long teraz = System.currentTimeMillis();
        for (Iterator<Schranka> i = schranky.values().iterator(); i.hasNext(); ) if (teraz - i.next().videna > 90000) i.remove();
        Schranka nova = new Schranka(), b = schranky.putIfAbsent(id, nova);
        if (b == null) b = nova;
        synchronized (b) {
            b.videna = teraz;
            if (po > b.n) po = -1;
            long koniec = teraz + CAKAJ;
            while (po >= 0 && b.n == po) {
                long z = koniec - System.currentTimeMillis();
                if (z <= 0) break;
                b.wait(z);
            }
            StringBuilder s = new StringBuilder("{\"n\":").append(b.n).append(",\"m\":[");
            long c = b.n - b.m.size();
            boolean prva = true;
            for (String j : b.m) if (++c > po) { if (!prva) s.append(','); prva = false; s.append(j); }
            return s.append("]}").toString();
        }
    }

    private static String param(String q, String k) {
        for (String x : q.split("&")) if (x.startsWith(k + "=")) return x.substring(k.length() + 1);
        return "";
    }

    private class Spoj implements Runnable {
        final Socket s;
        Spoj(Socket s) { this.s = s; }
        void zavri() { try { s.close(); } catch (IOException e) { } }
        public void run() {
            try {
                s.setSoTimeout(6000);
                s.setTcpNoDelay(true);
                InputStream in = new BufferedInputStream(s.getInputStream());
                String prvy = riadok(in);
                int dlzka = 0;
                for (String h; !(h = riadok(in)).isEmpty(); )
                    if (h.toLowerCase(Locale.ROOT).startsWith("content-length:")) dlzka = Integer.parseInt(h.substring(15).trim());
                String[] c = prvy.split(" ");
                if (c.length < 2 || dlzka < 0 || dlzka > 8192) { odpoved("400 Bad Request", "Content-Type: text/plain", new byte[0]); return; }
                byte[] telo = new byte[dlzka];
                new DataInputStream(in).readFully(telo);
                int i = c[1].indexOf('?');
                String cesta = i < 0 ? c[1] : c[1].substring(0, i), q = i < 0 ? "" : c[1].substring(i + 1), id = param(q, "id");
                final String JSON = "Content-Type: application/json; charset=utf-8";
                if (cesta.equals("/g") && id.matches("[A-Za-z0-9-]{4,60}")) {
                    long po = -1;
                    try { po = Long.parseLong(param(q, "po")); } catch (NumberFormatException e) { }
                    odpoved("200 OK", JSON, cakaj(id, po).getBytes(StandardCharsets.UTF_8));
                } else if (cesta.equals("/s") && c[0].equals("POST")) {
                    if (param(q, "do").equals(host)) p.sprava(new String(telo, StandardCharsets.UTF_8));   // hráči píšu len hostiteľovi
                    odpoved("200 OK", JSON, "{}".getBytes(StandardCharsets.UTF_8));
                } else if (cesta.equals("/") && param(q, "r").isEmpty()) odpoved("302 Found", "Location: /?r=" + kod, new byte[0]);
                else if (cesta.equals("/")) odpoved("200 OK", "Content-Type: text/html; charset=utf-8\r\nContent-Encoding: gzip", stranka);
                else odpoved("404 Not Found", "Content-Type: text/plain", new byte[0]);
            } catch (Exception e) { /* mobil sa odpojil */ } finally { zavri(); }
        }
        private String riadok(InputStream in) throws IOException {
            StringBuilder b = new StringBuilder();
            for (int x; (x = in.read()) != '\n'; ) {
                if (x < 0 || b.length() > 8000) throw new EOFException();
                if (x != '\r') b.append((char) x);
            }
            return b.toString();
        }
        private void odpoved(String kod, String hlavicka, byte[] d) throws IOException {
            OutputStream o = s.getOutputStream();
            o.write(("HTTP/1.1 " + kod + "\r\n" + hlavicka + "\r\nContent-Length: " + d.length + "\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
            o.write(d); o.flush();
        }
    }

    /** adresy tohto mobilu v miestnej sieti, hotspot prvý, mobilné dáta vynechané */
    static List<String> adresy() {
        List<String> hot = new ArrayList<>(), ine = new ArrayList<>();
        try {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                String m = n.getName();
                if (!n.isUp() || n.isLoopback() || m.matches("(rmnet|ccmni|pdp|ppp|tun|v4-|clat|dummy|seth).*")) continue;
                for (InetAddress a : Collections.list(n.getInetAddresses()))
                    if (a instanceof Inet4Address && a.isSiteLocalAddress())
                        (m.matches("(ap|swlan|softap|wlan[1-9]|bridge).*") || a.getHostAddress().startsWith("192.168.43.") ? hot : ine).add(a.getHostAddress());
            }
        } catch (Exception e) { }
        hot.addAll(ine);
        return hot;
    }
}
