#!/bin/bash
# Hata Defteri — uzaktan erisimi kapat. Sunucu yine ev agindan calisir.
set -u
PORT=8787
PLIST="$HOME/Library/LaunchAgents/com.hatadefteri.sunucu.plist"
PB=/usr/libexec/PlistBuddy

TS=""
for C in /usr/local/bin/tailscale /opt/homebrew/bin/tailscale "/Applications/Tailscale.app/Contents/MacOS/Tailscale"; do
  [ -x "$C" ] && TS="$C" && break
done
[ -z "$TS" ] && TS="$(command -v tailscale 2>/dev/null || true)"

if [ -n "$TS" ]; then
  "$TS" funnel off >/dev/null 2>&1 || "$TS" funnel --bg off >/dev/null 2>&1 || "$TS" serve reset >/dev/null 2>&1 || true
  echo "  ✓ Internete acik adres kapatildi"
fi

if [ -f "$PLIST" ]; then
  $PB -c "Delete :EnvironmentVariables:HATA_UZAK" "$PLIST" >/dev/null 2>&1 || true
  $PB -c "Delete :EnvironmentVariables:HATA_UZAK_URL" "$PLIST" >/dev/null 2>&1 || true
  launchctl unload "$PLIST" >/dev/null 2>&1
  launchctl load "$PLIST" >/dev/null 2>&1
  sleep 2
  if curl -fsS "http://127.0.0.1:$PORT/api/ping" >/dev/null 2>&1; then
    echo "  ✓ Sunucu ev aginda calismaya devam ediyor — http://localhost:$PORT/"
  else
    echo "  ! Sunucu acilmadi, kur.command calistir."
  fi
fi
echo ""
echo "  Telefon artik sadece ayni Wi-Fi'dayken baglanabilir."
echo "  Ev agi adresini gormek icin: adresler.command"
echo ""
