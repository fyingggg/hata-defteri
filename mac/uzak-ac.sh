#!/bin/bash
# Hata Defteri — uzaktan erisimi ac (Tailscale Funnel)
# Telefon mobil veriyle, baska bir Wi-Fi'dan, her yerden Mac defterine baglanabilir.
# Telefona hicbir uygulama kurulmaz; sabit bir https adresi olusur.

set -u

PORT=8787
VERI="$HOME/HataDefteri"
ETIKET="com.hatadefteri.sunucu"
PLIST="$HOME/Library/LaunchAgents/$ETIKET.plist"
PB=/usr/libexec/PlistBuddy

yaz(){ printf "%s\n" "$*"; }
baslik(){ yaz ""; yaz "  $*"; yaz "  ------------------------------------------------"; }

baslik "🌍 Hata Defteri — uzaktan erisim"

if [ ! -f "$PLIST" ]; then
  yaz "  ✗ Once sunucuyu kur: kur.command"
  yaz ""
  exit 1
fi

# ---------------------------------------------------------------- 1) Tailscale
TS=""
for C in /usr/local/bin/tailscale /opt/homebrew/bin/tailscale "/Applications/Tailscale.app/Contents/MacOS/Tailscale"; do
  [ -x "$C" ] && TS="$C" && break
done
[ -z "$TS" ] && TS="$(command -v tailscale 2>/dev/null || true)"

if [ -z "$TS" ]; then
  baslik "⚠️  Once Tailscale kurulmali"
  yaz "  Acilan sayfadan Tailscale'i indir ve kur, uygulamayi acip"
  yaz "  bir hesapla (Google/GitHub olur) giris yap."
  yaz "  Sonra bu dosyayi tekrar calistir."
  yaz ""
  open "https://tailscale.com/download/mac" 2>/dev/null || true
  exit 1
fi
yaz "  ✓ Tailscale: $TS"

if ! "$TS" status >/dev/null 2>&1; then
  yaz "  Tailscale'e giris yapiliyor — acilan pencerede hesabinla giris yap..."
  "$TS" up || { yaz "  ✗ Giris yapilamadi."; exit 1; }
fi
yaz "  ✓ Tailscale'e girisli"

# ---------------------------------------------------------------- 2) Funnel'i ac
yaz "  Uzaktan erisim aciliyor..."
CIKTI="$("$TS" funnel --bg "$PORT" 2>&1)" || CIKTI="$("$TS" funnel --bg "http://127.0.0.1:$PORT" 2>&1)"
if printf "%s" "$CIKTI" | grep -qi "https://login.tailscale.com"; then
  IZIN="$(printf "%s" "$CIKTI" | grep -o 'https://login\.tailscale\.com[^ ]*' | head -1)"
  baslik "⚠️  Tailscale hesabinda tek bir onay gerekiyor"
  yaz "  Acilan sayfada 'Funnel' iznini ver, sonra bu dosyayi tekrar calistir."
  yaz "  $IZIN"
  yaz ""
  open "$IZIN" 2>/dev/null || true
  exit 1
fi

ADRES="$("$TS" funnel status 2>/dev/null | grep -o 'https://[A-Za-z0-9.-]*\.ts\.net' | head -1)"
if [ -z "$ADRES" ]; then
  ADRES="$("$TS" status --json 2>/dev/null | sed -n 's/.*"DNSName" *: *"\([^"]*\)\..*/https:\/\/\1/p' | head -1)"
fi
if [ -z "$ADRES" ]; then
  yaz "  ✗ Adres alinamadi. Tailscale ciktisi:"
  yaz "$CIKTI"
  exit 1
fi
yaz "  ✓ Adres: $ADRES"

# ---------------------------------------------------------------- 3) anahtari guclendir
# Sunucu artik internete acik; kisa anahtar kalmasin.
if [ -f "$VERI/anahtar.txt" ]; then
  ESKI="$(tr -d '[:space:]' < "$VERI/anahtar.txt")"
  if [ "${#ESKI}" -lt 12 ]; then
    rm -f "$VERI/anahtar.txt"
    yaz "  ✓ Guvenlik icin anahtar yenilendi (telefonu yeni baglantiyla tekrar ac)"
  fi
fi

# ---------------------------------------------------------------- 4) sunucuyu uzak moda al
$PB -c "Set :EnvironmentVariables:HATA_UZAK 1" "$PLIST" 2>/dev/null || \
  $PB -c "Add :EnvironmentVariables:HATA_UZAK string 1" "$PLIST"
$PB -c "Set :EnvironmentVariables:HATA_UZAK_URL $ADRES" "$PLIST" 2>/dev/null || \
  $PB -c "Add :EnvironmentVariables:HATA_UZAK_URL string $ADRES" "$PLIST"

launchctl unload "$PLIST" >/dev/null 2>&1
launchctl load "$PLIST" >/dev/null 2>&1

HAZIR=0
for i in $(seq 1 40); do
  curl -fsS "http://127.0.0.1:$PORT/api/ping" >/dev/null 2>&1 && HAZIR=1 && break
  sleep 0.5
done
[ "$HAZIR" != "1" ] && { yaz "  ✗ Sunucu baslamadi — $VERI/sunucu.log dosyasina bak"; exit 1; }

ANAHTAR="$(tr -d '[:space:]' < "$VERI/anahtar.txt")"

baslik "✅ Uzaktan erisim acik"
yaz "  Telefonda bu adresi ac (her yerde, mobil veride de calisir):"
yaz ""
yaz "     $ADRES/?k=$ANAHTAR"
yaz ""
yaz "  Telefonda Safari'de acip 'Ana Ekrana Ekle' yap. Eski adresle eklediysen"
yaz "  once eski simgeyi sil — artik bu adres hem evde hem disarida calisiyor."
yaz ""
yaz "  Anahtar: $ANAHTAR"
yaz "  (Bu baglantiyi kimseyle paylasma; sorularina erisim bu anahtarla korunuyor.)"
yaz ""
yaz "  Kapatmak icin: uzak-kapat.command"
yaz ""

open "http://localhost:$PORT/?k=$ANAHTAR" 2>/dev/null || true
