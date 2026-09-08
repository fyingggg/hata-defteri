#!/bin/bash
# Telefon icin baglanti adreslerini yeniden gosterir.
P=8787; PT=8788
AD="$(hostname -s 2>/dev/null || hostname)"
IP="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)"
J="$(curl -fsS http://127.0.0.1:$P/api/ping 2>/dev/null)"
if [ -z "$J" ]; then echo "  ✗ Sunucu kapali. baslat.command dosyasini calistir."; echo ""; exit 1; fi
K="$(printf "%s" "$J" | sed -n 's/.*"anahtar":"\([^"]*\)".*/\1/p')"
echo ""
echo "  📱 Telefonda ac (ayni Wi-Fi):"
echo "     https://$AD.local:$PT/?k=$K      (sertifika kurulduysa)"
echo "     http://$AD.local:$P/?k=$K"
[ -n "$IP" ] && echo "     http://$IP:$P/?k=$K"
echo ""
echo "  Anahtar: $K"
echo ""
