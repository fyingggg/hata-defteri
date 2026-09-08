#!/bin/bash
# Sunucuyu durdurur. (Durunca telefon Mac defterine ulasamaz.)
launchctl unload "$HOME/Library/LaunchAgents/com.hatadefteri.sunucu.plist" 2>/dev/null
echo "  Hata Defteri sunucusu durduruldu. Yeniden acmak icin: baslat.command"
echo "  (Sorularin ve fotograflarin $HOME/HataDefteri klasorunde duruyor.)"
echo ""
