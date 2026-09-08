#!/bin/bash
# Sunucuyu baslatir (kapatilmissa).
launchctl load "$HOME/Library/LaunchAgents/com.hatadefteri.sunucu.plist" 2>/dev/null
sleep 2
if curl -fsS http://127.0.0.1:8787/api/ping >/dev/null 2>&1; then
  echo "  ✓ Hata Defteri sunucusu calisiyor — http://localhost:8787/"
  open "http://localhost:8787/" 2>/dev/null
else
  echo "  ✗ Baslatilamadi. Once kur.command dosyasini calistir."
fi
echo ""
