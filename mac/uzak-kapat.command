#!/bin/bash
# Cift tikla: uzaktan erisimi kapatir (ev agi calismaya devam eder).
cd "$(dirname "$0")" || exit 1
bash ./uzak-kapat.sh
echo ""
echo "  Bu pencereyi kapatabilirsin."
echo ""
