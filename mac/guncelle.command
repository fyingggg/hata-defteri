#!/bin/bash
# Uygulamayi GitHub uzerinden gunceller (sorulara dokunmaz).
set -u
D="$(cd "$(dirname "$0")/.." && pwd)"
echo "  Guncelleme indiriliyor..."
T="$(mktemp -d)"
if ! curl -fsSL https://github.com/fyingggg/hata-defteri/archive/refs/heads/main.tar.gz | tar xz -C "$T"; then
  echo "  ✗ Indirilemedi."; exit 1
fi
I="$(find "$T" -maxdepth 1 -type d -name "hata-defteri-*" | head -1)"
cp -R "$I"/. "$D"/
rm -rf "$T"
launchctl unload "$HOME/Library/LaunchAgents/com.hatadefteri.sunucu.plist" 2>/dev/null
launchctl load "$HOME/Library/LaunchAgents/com.hatadefteri.sunucu.plist" 2>/dev/null
sleep 2
if curl -fsS http://127.0.0.1:8787/api/ping >/dev/null 2>&1; then
  echo "  ✓ Guncellendi ve sunucu yeniden basladi."
else
  echo "  ! Guncellendi ama sunucu acilmadi — kur.command calistir."
fi
echo ""
