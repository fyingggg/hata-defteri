#!/bin/bash
# Telefon icin baglanti adreslerini ve anahtari gosterir.
P=8787; PT=8788
VERI="$HOME/HataDefteri"
PLIST="$HOME/Library/LaunchAgents/com.hatadefteri.sunucu.plist"
AD="$(hostname -s 2>/dev/null || hostname)"
IP="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)"

if ! curl -fsS "http://127.0.0.1:$P/api/ping" >/dev/null 2>&1; then
  echo ""; echo "  ✗ Sunucu kapali. baslat.command dosyasini calistir."; echo ""; exit 1
fi
K="$(tr -d '[:space:]' < "$VERI/anahtar.txt" 2>/dev/null)"
UZAK="$(/usr/libexec/PlistBuddy -c 'Print :EnvironmentVariables:HATA_UZAK_URL' "$PLIST" 2>/dev/null)"

echo ""
if [ -n "$UZAK" ]; then
  echo "  🌍 Her yerden (mobil veriyle de):"
  echo "     $UZAK/?k=$K"
  echo ""
  echo "  Ev aginda da su adresler calisir:"
else
  echo "  📱 Telefonda ac (Mac ile ayni Wi-Fi'da):"
fi
echo "     http://$AD.local:$P/?k=$K"
[ -f "$VERI/sertifika/sunucu.pem" ] && echo "     https://$AD.local:$PT/?k=$K      (sertifika kurulduysa)"
[ -n "$IP" ] && echo "     http://$IP:$P/?k=$K"
echo ""
echo "  Anahtar: $K"
[ -z "$UZAK" ] && echo "  (Her yerden erisim icin: uzak-ac.command)"
echo ""
