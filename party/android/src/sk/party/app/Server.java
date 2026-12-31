package sk.party.app;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;

/** Malý server v mobile hostiteľa: ostatní na jeho hotspote otvoria hru v prehliadači, internet netreba. */
class Server {
    interface Posluchac { void sprava(String id, String json); }
    static final int PORT = 8090;
    private final byte[] stranka;
    private final Posluchac p;
    private final Map<String, String> stavy = new ConcurrentHashMap<>();
    private final Map<String, Long> videne = new ConcurrentHashMap<>();
    private ServerSocket ss;
    private ExecutorService pool;

    Server(byte[] stranka, Posluchac p) { this.stranka = stranka; this.p = p; }

    synchronized void zapni() throws IOException {
        if (ss != null) return;
        ServerSocket s = new ServerSocket();
        s.setReuseAddress(true);
        s.bind(new InetSocketAddress(PORT), 64);
        ss = s;
        final ExecutorService ex = pool = new ThreadPoolExecutor(4, 48, 20, TimeUnit.SECONDS, new SynchronousQueue<>(), new ThreadPoolExecutor.DiscardPolicy() {
            @Override public void rejectedExecution(Runnable r, ThreadPoolExecutor e) { if (r instanceof Spoj) ((Spoj) r).zavri(); }
        });
        new Thread(() -> {
            while (!s.isClosed()) try { ex.execute(new Spoj(s.accept())); } catch (IOException e) { if (s.isClosed()) return; }
        }, "party-server").start();
    }

    synchronized void vypni() {
        if (ss == null) return;
        try { ss.close(); } catch (IOException e) { }
        pool.shutdownNow(); ss = null; stavy.clear(); videne.clear();
    }

    void stav(String id, String json) { stavy.put(id, json); }

    private class Spoj implements Runnable {
        final Socket s;
        Spoj(Socket s) { this.s = s; }
        void zavri() { try { s.close(); } catch (IOException e) { } }
        public void run() {
            try {
                s.setSoTimeout(6000);
                InputStream in = new BufferedInputStream(s.getInputStream());
                String prvy = riadok(in);
                int dlzka = 0;
                for (String h; !(h = riadok(in)).isEmpty(); )
                    if (h.toLowerCase(Locale.ROOT).startsWith("content-length:")) dlzka = Integer.parseInt(h.substring(15).trim());
                String[] c = prvy.split(" ");
                if (c.length < 2 || dlzka < 0 || dlzka > 8192) { odpoved("400 Bad Request", "text/plain", new byte[0]); return; }
                byte[] telo = new byte[dlzka];
                new DataInputStream(in).readFully(telo);
                String cesta = c[1], id = "";
                int q = cesta.indexOf('?');
                if (q >= 0) { if (cesta.startsWith("id=", q + 1)) id = cesta.substring(q + 4); cesta = cesta.substring(0, q); }
                boolean ok = id.matches("[a-z0-9]{6,20}");
                if (cesta.equals("/s") && ok) {
                    String j = stavy.get(id);
                    long t = System.currentTimeMillis();
                    Long v = videne.get(id);
                    if (j != null && (v == null || t - v > 3000)) { videne.put(id, t); p.sprava(id, "{\"t\":\"tu\"}"); }
                    odpoved("200 OK", "application/json; charset=utf-8", (j == null ? "{}" : j).getBytes(StandardCharsets.UTF_8));
                } else if (cesta.equals("/p") && ok && c[0].equals("POST")) {
                    String m = new String(telo, StandardCharsets.UTF_8);
                    if (m.contains("\"znova\"")) stavy.remove(id);
                    p.sprava(id, m);
                    odpoved("200 OK", "application/json", "{}".getBytes(StandardCharsets.UTF_8));
                } else if (cesta.equals("/")) odpoved("200 OK", "text/html; charset=utf-8", stranka);
                else odpoved("404 Not Found", "text/plain", new byte[0]);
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
        private void odpoved(String kod, String typ, byte[] d) throws IOException {
            OutputStream o = s.getOutputStream();
            o.write(("HTTP/1.1 " + kod + "\r\nContent-Type: " + typ + "\r\nContent-Length: " + d.length + "\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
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
