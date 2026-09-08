#!/bin/bash
# Hata Defteri — Mac kurulumu
# Tek satirla calistirmak icin:
#   curl -fsSL https://raw.githubusercontent.com/fyingggg/hata-defteri/main/mac/kur.sh | bash
# ya da indirilen klasordeki kur.command dosyasina cift tikla.

set -u

DEPO="https://github.com/fyingggg/hata-defteri/archive/refs/heads/main.tar.gz"
UYGULAMA="$HOME/HataDefteriUygulama"
VERI="$HOME/HataDefteri"
PORT=8787
PORT_TLS=8788
ETIKET="com.hatadefteri.sunucu"
PLIST="$HOME/Library/LaunchAgents/$ETIKET.plist"

yaz(){ printf "%s\n" "$*"; }
baslik(){ yaz ""; yaz "  $*"; yaz "  ------------------------------------------------"; }

baslik "💗 Hata Defteri — Mac kurulumu"

# ---------------------------------------------------------------- 1) uygulama dosyalari
KAYNAK=""
BETIK_DIZIN="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" 2>/dev/null && pwd)"
if [ -n "$BETIK_DIZIN" ] && [ -f "$BETIK_DIZIN/../index.html" ]; then
  KAYNAK="$(cd "$BETIK_DIZIN/.." && pwd)"
fi

if [ -z "$KAYNAK" ]; then
  yaz "  Uygulama dosyalari indiriliyor..."
  GECICI="$(mktemp -d)"
  if ! curl -fsSL "$DEPO" | tar xz -C "$GECICI"; then
    yaz "  ✗ Indirilemedi. Internet baglantisini kontrol et."
    exit 1
  fi
  ICERIK="$(find "$GECICI" -maxdepth 1 -type d -name 'hata-defteri-*' | head -1)"
  mkdir -p "$UYGULAMA"
  # eski dosyalarin ustune yaz, kullanicinin verisine dokunma (veriler $VERI icinde)
  cp -R "$ICERIK"/. "$UYGULAMA"/
  rm -rf "$GECICI"
  KAYNAK="$UYGULAMA"
  yaz "  ✓ Uygulama: $KAYNAK"
else
  yaz "  ✓ Uygulama bu klasorden calisacak: $KAYNAK"
fi

SUNUCU="$KAYNAK/mac/hata-sunucu.mjs"
if [ ! -f "$SUNUCU" ]; then
  yaz "  ✗ hata-sunucu.mjs bulunamadi: $SUNUCU"
  exit 1
fi

# ---------------------------------------------------------------- 2) Node.js
NODE="$(command -v node 2>/dev/null || true)"
for D in /usr/local/bin/node /opt/homebrew/bin/node; do
  [ -z "$NODE" ] && [ -x "$D" ] && NODE="$D"
done
if [ -z "$NODE" ]; then
  baslik "⚠️  Once Node.js kurulmali"
  yaz "  Acilan sayfadan 'LTS' surumunu indir (.pkg), kur, sonra bu betigi tekrar calistir."
  yaz "  Adres: https://nodejs.org/tr/download"
  open "https://nodejs.org/tr/download" 2>/dev/null || true
  exit 1
fi
yaz "  ✓ Node.js: $NODE ($("$NODE" --version))"

mkdir -p "$VERI"

# ---------------------------------------------------------------- 3) https sertifikasi
SERT="$VERI/sertifika"
mkdir -p "$SERT"
AD="$(hostname -s 2>/dev/null || hostname)"
MDNS="$AD.local"
IP="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)"

sertifika_uret(){
  yaz "  Sertifika uretiliyor ($MDNS)..."
  CFG="$(mktemp)"; LCFG="$(mktemp)"
  cat > "$CFG" <<EOF
[req]
distinguished_name = dn
x509_extensions = ca_ext
prompt = no
[dn]
CN = Hata Defteri
O = Hata Defteri
[ca_ext]
basicConstraints = critical,CA:TRUE,pathlen:0
keyUsage = critical,keyCertSign,cRLSign
subjectKeyIdentifier = hash
EOF
  if [ ! -f "$SERT/ca.pem" ] || [ ! -f "$SERT/ca.key" ]; then
    openssl req -x509 -newkey rsa:2048 -sha256 -days 3650 -nodes \
      -config "$CFG" -keyout "$SERT/ca.key" -out "$SERT/ca.pem" >/dev/null 2>&1 || return 1
  fi
  {
    echo "[req]"
    echo "distinguished_name = dn"
    echo "req_extensions = srv"
    echo "prompt = no"
    echo "[dn]"
    echo "CN = $MDNS"
    echo "[srv]"
    echo "basicConstraints = critical,CA:FALSE"
    echo "keyUsage = critical,digitalSignature,keyEncipherment"
    echo "extendedKeyUsage = serverAuth"
    echo "subjectAltName = @alt"
    echo "[alt]"
    echo "DNS.1 = $MDNS"
    echo "DNS.2 = $AD"
    echo "DNS.3 = localhost"
    echo "IP.1 = 127.0.0.1"
    [ -n "$IP" ] && echo "IP.2 = $IP"
  } > "$LCFG"
  openssl req -new -newkey rsa:2048 -nodes -config "$LCFG" \
    -keyout "$SERT/sunucu.key" -out "$SERT/sunucu.csr" >/dev/null 2>&1 || return 1
  openssl x509 -req -in "$SERT/sunucu.csr" -CA "$SERT/ca.pem" -CAkey "$SERT/ca.key" \
    -CAcreateserial -out "$SERT/sunucu.pem" -days 800 -sha256 \
    -extfile "$LCFG" -extensions srv >/dev/null 2>&1 || return 1
  echo "$MDNS|$IP" > "$SERT/kimlik.txt"
  rm -f "$CFG" "$LCFG" "$SERT/sunucu.csr"
  return 0
}

YENILE=0
[ ! -f "$SERT/sunucu.pem" ] && YENILE=1
# Mac'in adi ya da IP'si degistiyse sertifikayi yenile
[ -f "$SERT/kimlik.txt" ] && [ "$(cat "$SERT/kimlik.txt")" != "$MDNS|$IP" ] && YENILE=1
# 60 gunden az omru kaldiysa yenile
if [ -f "$SERT/sunucu.pem" ] && ! openssl x509 -checkend 5184000 -noout -in "$SERT/sunucu.pem" >/dev/null 2>&1; then
  YENILE=1
fi
if [ "$YENILE" = "1" ]; then
  if sertifika_uret; then yaz "  ✓ Sertifika hazir"; else yaz "  ! Sertifika uretilemedi — sorun degil, http adresi yine calisir"; fi
else
  yaz "  ✓ Sertifika zaten var"
fi

# ---------------------------------------------------------------- 4) acilista otomatik baslasin
mkdir -p "$HOME/Library/LaunchAgents"
# uzaktan erisim daha once acildiysa ayari kaybetme
ESKI_UZAK="$(/usr/libexec/PlistBuddy -c 'Print :EnvironmentVariables:HATA_UZAK' "$PLIST" 2>/dev/null || true)"
ESKI_UZAK_URL="$(/usr/libexec/PlistBuddy -c 'Print :EnvironmentVariables:HATA_UZAK_URL' "$PLIST" 2>/dev/null || true)"
launchctl unload "$PLIST" >/dev/null 2>&1 || true
cat > "$PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$ETIKET</string>
  <key>ProgramArguments</key>
  <array>
    <string>$NODE</string>
    <string>$SUNUCU</string>
  </array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>HATA_DATA</key><string>$VERI</string>
    <key>HATA_PORT</key><string>$PORT</string>
    <key>HATA_PORT_TLS</key><string>$PORT_TLS</string>
  </dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>$VERI/sunucu.log</string>
  <key>StandardErrorPath</key><string>$VERI/sunucu.log</string>
</dict>
</plist>
EOF
if [ -n "$ESKI_UZAK" ]; then
  /usr/libexec/PlistBuddy -c "Add :EnvironmentVariables:HATA_UZAK string $ESKI_UZAK" "$PLIST" >/dev/null 2>&1
  [ -n "$ESKI_UZAK_URL" ] && /usr/libexec/PlistBuddy -c "Add :EnvironmentVariables:HATA_UZAK_URL string $ESKI_UZAK_URL" "$PLIST" >/dev/null 2>&1
fi
launchctl load "$PLIST" >/dev/null 2>&1
yaz "  ✓ Sunucu kuruldu (Mac her acildiginda kendisi baslar)"

# ---------------------------------------------------------------- 5) hazir mi
HAZIR=0
for i in $(seq 1 40); do
  if curl -fsS "http://127.0.0.1:$PORT/api/ping" >/dev/null 2>&1; then HAZIR=1; break; fi
  sleep 0.5
done
if [ "$HAZIR" != "1" ]; then
  yaz ""
  yaz "  ✗ Sunucu baslamadi. Gunluge bak: $VERI/sunucu.log"
  exit 1
fi

ANAHTAR="$(tr -d '[:space:]' < "$VERI/anahtar.txt" 2>/dev/null)"
SORU="$(curl -fsS "http://127.0.0.1:$PORT/api/ping" | sed -n 's/.*"sayi":\([0-9]*\).*/\1/p')"

baslik "✅ Hazir!"
yaz "  Veriler:  $VERI"
yaz "  Kayitli soru: ${SORU:-0}"
yaz ""
yaz "  💻 Mac'te:      http://localhost:$PORT/"
yaz ""
yaz "  📱 Telefonda (ayni Wi-Fi'da) sirasiyla:"
yaz "     1) Sertifika:  http://$MDNS:$PORT/sertifika"
yaz "     2) Uygulama:   https://$MDNS:$PORT_TLS/?k=$ANAHTAR"
yaz ""
yaz "     Sertifikayi kurmak istemezsen (bazi ozellikler eksilir):"
yaz "                    http://$MDNS:$PORT/?k=$ANAHTAR"
[ -n "$IP" ] && yaz "     .local calismazsa: http://$IP:$PORT/?k=$ANAHTAR"
yaz ""
yaz "  Anahtar: $ANAHTAR"
yaz ""
if [ -n "$ESKI_UZAK_URL" ]; then
  yaz "  🌍 Uzaktan erisim ACIK — telefon her yerden su adresle baglanir:"
  yaz "     $ESKI_UZAK_URL/?k=$ANAHTAR"
else
  yaz "  🌍 Telefon evden uzaktayken de (mobil veriyle) baglansin istersen:"
  yaz "     mac/uzak-ac.command dosyasini calistir."
fi
yaz ""

open "http://localhost:$PORT/$([ -n "$ESKI_UZAK" ] && printf '?k=%s' "$ANAHTAR")" 2>/dev/null || true
