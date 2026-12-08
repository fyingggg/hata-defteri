#!/usr/bin/env node
/*
  Hata Defteri — Mac sunucusu
  ---------------------------
  Sorulari ve fotograflari Mac'te tutar; telefon ayni Wi-Fi'dayken buraya baglanir.
  Hicbir dis paket kullanmaz: sadece Node.js'in kendi modulleri.

  Veriler:  ~/HataDefteri/
      sorular.json          -> tekrar programi (kucuk metin dosyasi)
      foto/<id>.jpg         -> tam boy fotograflar
      kucuk/<id>.jpg        -> kucuk onizlemeler
      yedek/                -> gunluk otomatik yedekler
      cop/                  -> silinen fotograflar (guvenlik icin saklanir)
      anahtar.txt           -> telefonun eslesme anahtari
      sertifika/            -> https sertifikasi (varsa)
*/

import http from "node:http";
import https from "node:https";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP_DIR = path.resolve(HERE, "..");                 // index.html'in durdugu klasor
const DATA = process.env.HATA_DATA || path.join(os.homedir(), "HataDefteri");
const PORT = parseInt(process.env.HATA_PORT || "8787", 10);
const PORT_TLS = parseInt(process.env.HATA_PORT_TLS || "8788", 10);
// UZAK: sunucu internete acik (Tailscale Funnel). Bu durumda "ayni makineden geliyor"
// muafiyeti KALKAR — istek nereden gelirse gelsin anahtar sart. Funnel trafigi de
// Mac'e 127.0.0.1 uzerinden dustugu icin IP'ye guvenmek yanlis olurdu.
const UZAK = process.env.HATA_UZAK === "1";
const UZAK_URL = process.env.HATA_UZAK_URL || "";

const F = {
  index:   path.join(DATA, "sorular.json"),
  onceki:  path.join(DATA, "sorular-onceki.json"),
  foto:    path.join(DATA, "foto"),
  kucuk:   path.join(DATA, "kucuk"),
  yedek:   path.join(DATA, "yedek"),
  cop:     path.join(DATA, "cop"),
  anahtar: path.join(DATA, "anahtar.txt"),
  sertifika: path.join(DATA, "sertifika")
};

for (const d of [DATA, F.foto, F.kucuk, F.yedek, F.cop, F.sertifika]) {
  fs.mkdirSync(d, { recursive: true });
}

function log(...a) {
  const t = new Date().toTimeString().slice(0, 8);
  console.log("[" + t + "]", ...a);
}

// ---------- eslesme anahtari ----------
function anahtarOku() {
  try {
    const v = fs.readFileSync(F.anahtar, "utf8").trim();
    if (v) return v;
  } catch (e) {}
  const abc = "abcdefghjkmnpqrstuvwxyz23456789";     // karistirilan harfler yok
  let v = "";
  for (let i = 0; i < 14; i++) v += abc[crypto.randomInt(abc.length)];
  fs.writeFileSync(F.anahtar, v + "\n", { mode: 0o600 });
  return v;
}
const ANAHTAR = anahtarOku();

// ---------- sorular.json ----------
function bugun() {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

let STORE = { app: "hata-defteri-sunucu", version: 1, rev: 0, updatedAt: null, index: [] };

function sonYedekler() {
  try {
    return fs.readdirSync(F.yedek).filter(n => n.endsWith(".json")).sort().reverse().map(n => path.join(F.yedek, n));
  } catch (e) { return []; }
}

function storeYukle() {
  let ham = null;
  try { ham = fs.readFileSync(F.index, "utf8"); }
  catch (e) {
    // ana dosya yoksa bir onceki surumu, o da yoksa gunluk yedeklerin en yenisini dene
    for (const yol of [F.onceki, ...sonYedekler()]) {
      try {
        ham = fs.readFileSync(yol, "utf8");
        if (ham) { log("! sorular.json yok — " + path.basename(yol) + " dosyasindan devam ediliyor"); break; }
      } catch (e2) {}
    }
  }
  if (!ham) { storeYaz(); return; }
  try {
    const j = JSON.parse(ham);
    if (Array.isArray(j)) STORE.index = j;                      // duz liste formatindan gecis
    else if (j && Array.isArray(j.index)) STORE = Object.assign(STORE, j);
    else throw new Error("bicim");
  } catch (e) {
    // BOZUK DOSYA: ustune yazma, kenara koy ve yedekten don
    const kacir = F.index + ".bozuk-" + Date.now();
    try { fs.copyFileSync(F.index, kacir); } catch (e2) {}
    log("!! sorular.json okunamadi, kopyasi: " + kacir);
    for (const yol of [F.onceki, ...sonYedekler()]) {
      try {
        const j = JSON.parse(fs.readFileSync(yol, "utf8"));
        const liste = Array.isArray(j) ? j : (j && j.index);
        if (Array.isArray(liste) && liste.length) {
          STORE.index = liste;
          log("   " + liste.length + " kayit " + path.basename(yol) + " dosyasindan kurtarildi");
          break;
        }
      } catch (e3) {}
    }
  }
  if (!Array.isArray(STORE.index)) STORE.index = [];
}

function yedekleriBudama() {
  try {
    const hepsi = fs.readdirSync(F.yedek).filter(n => /^sorular-\d{4}-\d{2}-\d{2}\.json$/.test(n)).sort();
    while (hepsi.length > 30) { const n = hepsi.shift(); fs.unlinkSync(path.join(F.yedek, n)); }
  } catch (e) {}
}

function storeYaz() {
  STORE.rev = (STORE.rev || 0) + 1;
  STORE.updatedAt = new Date().toISOString();
  const metin = JSON.stringify(STORE);
  // gunun ilk yazmasinda o gunun yedegini al
  const gunlukYedek = path.join(F.yedek, "sorular-" + bugun() + ".json");
  try {
    if (fs.existsSync(F.index)) {
      if (!fs.existsSync(gunlukYedek)) fs.copyFileSync(F.index, gunlukYedek);
      fs.copyFileSync(F.index, F.onceki);
    }
  } catch (e) {}
  const tmp = F.index + ".tmp";
  fs.writeFileSync(tmp, metin);
  fs.renameSync(tmp, F.index);           // atomik: yarim dosya olusmaz
  yedekleriBudama();
}

storeYukle();

// ---------- fotograf dosyalari ----------
function guvenliId(id) { return String(id).replace(/[^A-Za-z0-9_-]/g, ""); }
function fotoYol(klasor, id, uzanti) { return path.join(klasor, guvenliId(id) + (uzanti || ".jpg")); }

function fotoBul(klasor, id) {
  for (const u of [".jpg", ".png", ".webp"]) {
    const y = fotoYol(klasor, id, u);
    if (fs.existsSync(y)) return y;
  }
  return null;
}

function dataUrlAyristir(dataUrl) {
  const m = /^data:([^;,]+);base64,([\s\S]*)$/.exec(String(dataUrl || ""));
  if (!m) return null;
  const tur = m[1].toLowerCase();
  const uzanti = tur.indexOf("png") >= 0 ? ".png" : (tur.indexOf("webp") >= 0 ? ".webp" : ".jpg");
  return { tur: tur, uzanti: uzanti, veri: Buffer.from(m[2], "base64") };
}

function fotoYaz(klasor, id, buf, uzanti) {
  const y = fotoYol(klasor, id, uzanti || ".jpg");
  const tmp = y + ".tmp";
  fs.writeFileSync(tmp, buf);
  fs.renameSync(tmp, y);
  // ayni id baska uzantiyla duruyorsa temizle
  for (const u of [".jpg", ".png", ".webp"]) {
    const d = fotoYol(klasor, id, u);
    if (d !== y && fs.existsSync(d)) { try { fs.unlinkSync(d); } catch (e) {} }
  }
  return y;
}

function fotoCopeAt(id) {
  for (const klasor of [F.foto, F.kucuk]) {
    const y = fotoBul(klasor, id);
    if (!y) continue;
    const hedef = path.join(F.cop, path.basename(klasor) + "-" + path.basename(y));
    try { fs.renameSync(y, hedef); } catch (e) { try { fs.unlinkSync(y); } catch (e2) {} }
  }
}

// sorunun cevap (cozum) fotografi: kayittaki "cevap" alani o fotografin kimligidir
function cevapIdOf(e) {
  const c = e && e.cevap;
  return (typeof c === "string" && /^[A-Za-z0-9_-]+$/.test(c)) ? c : null;
}

// ---------- islemler (ops) ----------
function girisBirlestir(eski, yeni) {
  if (!eski) return yeni;
  const s = Object.assign({}, eski, yeni);
  // tamamlanmis bir tekrar asla geri alinmaz — iki taraftan dolu olan kazanir
  s.done = Object.assign({}, eski.done || {});
  const yd = yeni.done || {};
  for (const k of ["d1", "d7", "d30"]) {
    if (yd[k]) s.done[k] = yd[k];
    else if (!s.done[k]) s.done[k] = false;
  }
  s.due = Object.assign({}, eski.due || {}, yeni.due || {});
  return s;
}

function islemUygula(op) {
  if (!op || !op.op) return { ok: false, hata: "bos islem" };
  if (op.op === "put") {
    const e = op.entry;
    if (!e || !e.id || !e.due || !e.done) return { ok: false, hata: "eksik kayit" };
    const i = STORE.index.findIndex(x => x.id === e.id);
    if (i >= 0) STORE.index[i] = girisBirlestir(STORE.index[i], e);
    else STORE.index.push(e);
    return { ok: true };
  }
  if (op.op === "del") {
    if (!op.id) return { ok: false, hata: "id yok" };
    const silinen = STORE.index.find(x => x.id === op.id);
    STORE.index = STORE.index.filter(x => x.id !== op.id);
    if (silinen) {
      fotoCopeAt(op.id);
      const c = cevapIdOf(silinen);           // soruya bagli cevap fotografi da gitsin
      if (c) fotoCopeAt(c);
    }
    return { ok: true };
  }
  return { ok: false, hata: "bilinmeyen islem: " + op.op };
}

// ---------- http yardimcilari ----------
const TURLER = {
  ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8", ".png": "image/png",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml",
  ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8", ".pem": "application/x-pem-file",
  ".crt": "application/x-x509-ca-cert"
};

function json(res, kod, obj) {
  const g = Buffer.from(JSON.stringify(obj));
  res.writeHead(kod, { "Content-Type": "application/json; charset=utf-8", "Content-Length": g.length, "Cache-Control": "no-store" });
  res.end(g);
}

function govdeOku(req, limitMB) {
  const limit = (limitMB || 80) * 1024 * 1024;
  return new Promise((resolve, reject) => {
    const parca = []; let n = 0;
    req.on("data", c => {
      n += c.length;
      if (n > limit) { reject(new Error("cok buyuk")); req.destroy(); return; }
      parca.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(parca)));
    req.on("error", reject);
  });
}

function yerelMi(req) {
  const a = (req.socket.remoteAddress || "").replace("::ffff:", "");
  return a === "127.0.0.1" || a === "::1" || a === "localhost";
}
// "anahtarsiz gecebilir" muafiyeti: sadece kapali kurulumda (internete acik degilken)
function yerelGuvenli(req) { return !UZAK && yerelMi(req); }

// --- kaba kuvvet denemesini yavaslatma ---
// Funnel'da tum istekler 127.0.0.1'den gorunur, IP bazli sayim ise yaramaz;
// bu yuzden global bir pencere tutup her hatali denemeyi biraz geciktiriyoruz.
let hataliDenemeler = [];
function hataliDenemeEkle() {
  const simdi = Date.now();
  hataliDenemeler = hataliDenemeler.filter(t => simdi - t < 600000);   // 10 dakikalik pencere
  hataliDenemeler.push(simdi);
  return hataliDenemeler.length;
}
function denemeleriSifirla() { hataliDenemeler = []; }
async function yanlisAnahtar(res) {
  const n = hataliDenemeEkle();
  if (n > 400) { return json(res, 429, { hata: "cok fazla deneme, biraz bekle" }); }
  await new Promise(r => setTimeout(r, Math.min(3000, 150 * n)));
  return json(res, 401, { hata: "anahtar gerekli" });
}

function anahtarTamam(req, url) {
  if (yerelGuvenli(req)) return true;
  const k = req.headers["x-hata-key"] || url.searchParams.get("k");
  if (k === ANAHTAR) { denemeleriSifirla(); return true; }
  return false;
}

// ---------- adresler ----------
function ipler() {
  const cikan = [];
  const a = os.networkInterfaces();
  for (const ad of Object.keys(a)) {
    for (const n of a[ad] || []) {
      if (n.family === "IPv4" && !n.internal) cikan.push(n.address);
    }
  }
  return cikan;
}
function mdnsAd() {
  return os.hostname().replace(/\.local\.?$/i, "") + ".local";
}
function adresler() {
  const tls = fs.existsSync(path.join(F.sertifika, "sunucu.pem"));
  const liste = [{ tur: "mac", url: "http://localhost:" + PORT + "/" + (UZAK ? "?k=" + ANAHTAR : "") }];
  if (UZAK && UZAK_URL) liste.push({ tur: "telefon-uzak", url: UZAK_URL.replace(/\/+$/, "") + "/?k=" + ANAHTAR });
  liste.push({ tur: "telefon", url: "http://" + mdnsAd() + ":" + PORT + "/?k=" + ANAHTAR });
  for (const ip of ipler()) liste.push({ tur: "telefon-ip", url: "http://" + ip + ":" + PORT + "/?k=" + ANAHTAR });
  if (tls) liste.push({ tur: "telefon-guvenli", url: "https://" + mdnsAd() + ":" + PORT_TLS + "/?k=" + ANAHTAR });
  return liste;
}

// ---------- yedek disa aktarma (akis halinde) ----------
function yedegiAkit(res) {
  res.writeHead(200, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Disposition": 'attachment; filename="hata-defteri-yedek-' + bugun() + '.json"',
    "Cache-Control": "no-store"
  });
  res.write('{"app":"hata-defteri","version":1,"exportedAt":' + JSON.stringify(new Date().toISOString()) +
    ',"count":' + STORE.index.length + ',"index":' + JSON.stringify(STORE.index) + ',"photos":{');
  let ilk = true;
  for (const e of STORE.index) {
    for (const id of [e.id, cevapIdOf(e)]) {   // soru + (varsa) cevap fotografi
      if (!id) continue;
      const y = fotoBul(F.foto, id);
      if (!y) continue;
      let b;
      try { b = fs.readFileSync(y); } catch (err) { continue; }
      const tur = y.endsWith(".png") ? "image/png" : (y.endsWith(".webp") ? "image/webp" : "image/jpeg");
      res.write((ilk ? "" : ",") + JSON.stringify(id) + ':"data:' + tur + ';base64,' + b.toString("base64") + '"');
      ilk = false;
    }
  }
  res.end("}}");
}

function sertifikaSayfasi(req, res) {
  const varMi = fs.existsSync(path.join(F.sertifika, "ca.pem"));
  const indirme = varMi
    ? '<a class="btn" href="/hata-defteri-ca.crt">1) Sertifikayı indir</a>'
    : '<p><b>Sertifika henüz üretilmemiş.</b> Mac\'te <code>kur.command</code> dosyasını çalıştır.</p>';
  const g = Buffer.from(
    '<!doctype html><html lang="tr"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1"><title>Hata Defteri — Sertifika</title>' +
    '<style>body{font-family:-apple-system,system-ui,sans-serif;background:#FFE7F0;color:#4A2C3A;margin:0;padding:28px 20px;line-height:1.6}' +
    'h1{font-size:22px;margin:0 0 6px}a.btn{display:block;background:#E75BA0;color:#fff;text-decoration:none;padding:16px;border-radius:14px;text-align:center;font-weight:700;margin:18px 0}' +
    'ol{padding-left:22px}li{margin:8px 0}code{background:#fff;padding:2px 6px;border-radius:6px}</style></head><body>' +
    '<h1>📜 Sertifikayı kur</h1>' +
    '<p>Bu tek seferlik adımdan sonra uygulama telefonda <b>çevrimdışı</b> da açılır ve <b>hızlı kamera</b> çalışır.</p>' +
    indirme +
    '<ol>' +
    '<li>Yukarı basınca “Profil indirildi” çıkar → <b>Kapat</b>.</li>' +
    '<li><b>Ayarlar</b> uygulamasını aç → en üstte <b>Profil İndirildi</b> → <b>Yükle</b> (şifreni girer, iki kez daha <b>Yükle</b>).</li>' +
    '<li><b>Ayarlar → Genel → Hakkında → Sertifika Güven Ayarları</b> → <b>Hata Defteri</b> anahtarını <b>aç</b>.</li>' +
    '<li>Bitti. Artık uygulamayı <code>https://</code> adresinden aç.</li>' +
    '</ol></body></html>');
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Content-Length": g.length });
  res.end(g);
}

function statik(req, res, yol) {
  let rel = yol === "/" ? "/index.html" : yol;
  if (rel.endsWith("/")) rel += "index.html";
  const hedef = path.normalize(path.join(APP_DIR, rel));
  if (!hedef.startsWith(APP_DIR)) { res.writeHead(403); return res.end("olmaz"); }
  if (!fs.existsSync(hedef) || fs.statSync(hedef).isDirectory()) {
    res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
    return res.end("<h1>Bulunamadi</h1><p>Hata Defteri sunucusu calisiyor ama bu adres yok.</p>");
  }
  let govde = fs.readFileSync(hedef);
  const uzanti = path.extname(hedef).toLowerCase();
  // Mac'in kendisi acinca anahtari otomatik ver — telefon linkteki ?k= ile alir
  if (uzanti === ".html" && yerelGuvenli(req)) {
    govde = Buffer.from(govde.toString("utf8").replace("</head>",
      "<script>window.HATA_KEY=" + JSON.stringify(ANAHTAR) + ";</script>\n</head>"));
  }
  res.writeHead(200, {
    "Content-Type": TURLER[uzanti] || "application/octet-stream",
    "Content-Length": govde.length,
    "Cache-Control": uzanti === ".html" ? "no-cache" : "public, max-age=3600"
  });
  res.end(govde);
}

// ---------- istek yonlendirme ----------
async function istek(req, res) {
  const url = new URL(req.url, "http://x");
  const yol = decodeURIComponent(url.pathname);

  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Hata-Key");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }

  // --- kimlik gerektirmeyenler ---
  if (yol === "/api/ping") {
    // anahtar gonderildiyse dogrulanir: yanlis anahtarla eslesme kurulmasin.
    // hic gonderilmezse yanit verilir — uygulama "burada sunucu var mi" diye boyle bakar.
    const k = req.headers["x-hata-key"] || url.searchParams.get("k");
    const gecerli = yerelGuvenli(req) || (!!k && k === ANAHTAR);
    if (k && !gecerli) return await yanlisAnahtar(res);
    // internete acikken anahtari olmayana sadece "burada bir sunucu var" denir
    if (UZAK && !gecerli) return json(res, 200, { app: "hata-sunucu", version: 1 });
    return json(res, 200, {
      app: "hata-sunucu", version: 1, mac: os.hostname(),
      anahtarGerekli: !yerelGuvenli(req),
      anahtar: yerelGuvenli(req) ? ANAHTAR : undefined,
      uzak: UZAK,
      rev: STORE.rev, sayi: STORE.index.length
    });
  }
  if (yol === "/sertifika" || yol === "/sertifika/") return sertifikaSayfasi(req, res);
  if (yol === "/hata-defteri-ca.pem" || yol === "/hata-defteri-ca.crt") {
    const p = path.join(F.sertifika, "ca.pem");
    if (!fs.existsSync(p)) { res.writeHead(404); return res.end("sertifika yok"); }
    const b = fs.readFileSync(p);
    res.writeHead(200, {
      "Content-Type": "application/x-x509-ca-cert", "Content-Length": b.length,
      "Content-Disposition": 'attachment; filename="hata-defteri-ca.crt"'
    });
    return res.end(b);
  }

  // --- kimlik gerektirenler ---
  if (yol.startsWith("/api/") || yol.startsWith("/foto/") || yol.startsWith("/kucuk/")) {
    if (!anahtarTamam(req, url)) return await yanlisAnahtar(res);
  }

  if (yol === "/api/index" && req.method === "GET") {
    return json(res, 200, { rev: STORE.rev, index: STORE.index, updatedAt: STORE.updatedAt });
  }

  if (yol === "/api/durum" && req.method === "GET") {
    let bayt = 0, adet = 0;
    try {
      for (const n of fs.readdirSync(F.foto)) { bayt += fs.statSync(path.join(F.foto, n)).size; adet++; }
    } catch (e) {}
    return json(res, 200, {
      rev: STORE.rev, sayi: STORE.index.length, fotoSayisi: adet, fotoBayt: bayt,
      klasor: DATA, mac: os.hostname(), anahtar: ANAHTAR, uzak: UZAK, uzakUrl: UZAK_URL,
      adresler: adresler(), sonYedek: sonYedekler()[0] ? path.basename(sonYedekler()[0]) : null
    });
  }

  if (yol === "/api/ops" && req.method === "POST") {
    let govde;
    try { govde = JSON.parse((await govdeOku(req, 8)).toString("utf8")); }
    catch (e) { return json(res, 400, { hata: "govde okunamadi" }); }
    const ops = Array.isArray(govde && govde.ops) ? govde.ops : [];
    const olan = [], hatalar = [];
    for (const op of ops) {
      const s = islemUygula(op);
      if (s.ok) olan.push(op.opId || null); else hatalar.push({ opId: op.opId || null, hata: s.hata });
    }
    if (olan.length) storeYaz();
    if (ops.length) log(ops.length + " islem alindi (" + olan.length + " tamam" + (hatalar.length ? ", " + hatalar.length + " hatali" : "") + ")");
    return json(res, 200, { rev: STORE.rev, index: STORE.index, uygulanan: olan, hatalar: hatalar });
  }

  // fotograf yukleme:  PUT /api/foto/<id>?tip=tam|kucuk   (govde: ham resim)
  if (yol.startsWith("/api/foto/") && (req.method === "PUT" || req.method === "POST")) {
    const id = guvenliId(yol.slice("/api/foto/".length));
    if (!id) return json(res, 400, { hata: "id yok" });
    let buf;
    try { buf = await govdeOku(req, 25); } catch (e) { return json(res, 413, { hata: "dosya cok buyuk" }); }
    if (!buf.length) return json(res, 400, { hata: "bos dosya" });
    const tur = String(req.headers["content-type"] || "image/jpeg");
    const uzanti = tur.indexOf("png") >= 0 ? ".png" : (tur.indexOf("webp") >= 0 ? ".webp" : ".jpg");
    const klasor = url.searchParams.get("tip") === "kucuk" ? F.kucuk : F.foto;
    fotoYaz(klasor, id, buf, uzanti);
    return json(res, 200, { ok: true, id: id, bayt: buf.length });
  }

  // sunucuda hangi fotograflar var:  GET /api/var?ids=a,b,c
  if (yol === "/api/var" && req.method === "GET") {
    const ids = (url.searchParams.get("ids") || "").split(",").filter(Boolean);
    const tam = [], kucuk = [];
    for (const id of ids) {
      if (fotoBul(F.foto, id)) tam.push(id);
      if (fotoBul(F.kucuk, id)) kucuk.push(id);
    }
    return json(res, 200, { tam: tam, kucuk: kucuk });
  }

  // fotografi sunucuda olmayan kayitlar (telefon bunlari yeniden yukler)
  if (yol === "/api/eksik" && req.method === "GET") {
    return json(res, 200, { eksik: STORE.index.filter(e => !fotoBul(F.foto, e.id)).map(e => e.id) });
  }

  if (yol.startsWith("/foto/") || yol.startsWith("/kucuk/")) {
    const kucukMu = yol.startsWith("/kucuk/");
    const id = guvenliId(yol.slice(kucukMu ? 7 : 6).replace(/\.(jpg|jpeg|png|webp)$/i, ""));
    let dosya = fotoBul(kucukMu ? F.kucuk : F.foto, id);
    if (!dosya && kucukMu) dosya = fotoBul(F.foto, id);       // kucugu yoksa tam boyu ver
    if (!dosya) return json(res, 404, { hata: "fotograf yok" });
    const b = fs.readFileSync(dosya);
    res.writeHead(200, {
      "Content-Type": TURLER[path.extname(dosya)] || "image/jpeg",
      "Content-Length": b.length,
      "Cache-Control": "public, max-age=31536000, immutable"   // fotograf hic degismez
    });
    return res.end(b);
  }

  // eski yedek dosyasini ice aktar (parca parca gelir)
  if (yol === "/api/import" && req.method === "POST") {
    let govde;
    try { govde = JSON.parse((await govdeOku(req, 80)).toString("utf8")); }
    catch (e) { return json(res, 400, { hata: "govde okunamadi (parcayi kucult)" }); }
    const gelen = Array.isArray(govde && govde.index) ? govde.index : [];
    const fotolar = (govde && govde.photos) || {};
    let kayit = 0, foto = 0;
    for (const e of gelen) {
      if (!e || !e.id || !e.due || !e.done) continue;
      const i = STORE.index.findIndex(x => x.id === e.id);
      if (i >= 0) STORE.index[i] = girisBirlestir(STORE.index[i], e); else STORE.index.push(e);
      kayit++;
    }
    for (const id of Object.keys(fotolar)) {
      const p = dataUrlAyristir(fotolar[id]);
      if (!p) continue;
      fotoYaz(F.foto, id, p.veri, p.uzanti);
      foto++;
    }
    if (kayit || foto) storeYaz();
    log("ice aktarma: " + kayit + " kayit, " + foto + " fotograf");
    return json(res, 200, { ok: true, kayit: kayit, foto: foto, rev: STORE.rev, toplam: STORE.index.length });
  }

  if (yol === "/api/export" && req.method === "GET") return yedegiAkit(res);

  // --- uygulama dosyalari ---
  return statik(req, res, yol);
}

// ---------- baslat ----------
const sunucu = http.createServer((req, res) => {
  istek(req, res).catch(err => {
    log("hata:", err && err.message);
    try { json(res, 500, { hata: String((err && err.message) || err) }); } catch (e) {}
  });
});

sunucu.listen(PORT, "0.0.0.0", () => {
  console.log("");
  console.log("  💗  Hata Defteri sunucusu çalışıyor");
  console.log("  ─────────────────────────────────────────────");
  console.log("  Veriler:      " + DATA);
  console.log("  Kayıtlı soru: " + STORE.index.length);
  console.log("");
  console.log("  Mac'te aç:    http://localhost:" + PORT + "/" + (UZAK ? "?k=" + ANAHTAR : ""));
  if (UZAK && UZAK_URL) {
    console.log("");
    console.log("  🌍 UZAKTAN ERİŞİM AÇIK — telefon her yerden bu adresle bağlanır:");
    console.log("     " + UZAK_URL.replace(/\/+$/, "") + "/?k=" + ANAHTAR);
    console.log("");
    console.log("  Ev ağı adresleri (aynı Wi-Fi'dayken de çalışır):");
  } else {
    console.log("  Telefonda aç: http://" + mdnsAd() + ":" + PORT + "/?k=" + ANAHTAR);
  }
  if (UZAK && UZAK_URL) console.log("                http://" + mdnsAd() + ":" + PORT + "/?k=" + ANAHTAR);
  for (const ip of ipler()) console.log("                http://" + ip + ":" + PORT + "/?k=" + ANAHTAR);
  console.log("");
  console.log("  (Bu pencereyi kapatma — kapanırsa telefon Mac'e ulaşamaz.)");
  console.log("");
});

sunucu.on("error", e => {
  if (e.code === "EADDRINUSE") {
    console.error("\n  ⚠️  " + PORT + " portu dolu — sunucu zaten açık olabilir.\n");
    process.exit(1);
  }
  throw e;
});

// https (sertifika varsa)
try {
  const key = path.join(F.sertifika, "sunucu.key"), crt = path.join(F.sertifika, "sunucu.pem");
  if (fs.existsSync(key) && fs.existsSync(crt)) {
    https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(crt) }, (req, res) => {
      istek(req, res).catch(err => { try { json(res, 500, { hata: String(err && err.message) }); } catch (e) {} });
    }).listen(PORT_TLS, "0.0.0.0", () => {
      console.log("  Güvenli adres: https://" + mdnsAd() + ":" + PORT_TLS + "/?k=" + ANAHTAR);
      console.log("");
    });
  }
} catch (e) { log("https acilamadi:", e.message); }

process.on("uncaughtException", e => { log("beklenmedik hata:", (e && e.stack) || e); });
