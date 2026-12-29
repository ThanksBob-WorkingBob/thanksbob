#!/bin/bash
# Ouvre la maquette dans un simulateur d'iPhone et range une capture de chaque écran dans captures/.
# GitHub le lance après avoir compilé (.github/workflows/maquette.yml). Sur un Mac : compiler dans build/, puis ./captures.sh.
set -e
APP=build/Build/Products/Debug-iphonesimulator/WorkingBobMobile.app; ID=app.thanksbob.maquette.WorkingBob
T=$(xcrun simctl list devices available -j | python3 -c '
import json, sys
d = json.load(sys.stdin)["devices"]
l = sorted(((x["name"] != "iPhone 17 Pro", k, x["udid"]) for k in d if "iOS-26" in k for x in d[k] if x["name"].startswith("iPhone")))
print(l[0][2] if l else "")')
[ -n "$T" ] || { echo "::error::Aucun simulateur d'iPhone avec iOS 26 : $(xcrun simctl list devices available | grep -E '^--|iPhone' | head -8 | tr '\n' ' ')"; exit 1; }
xcrun simctl boot "$T"; xcrun simctl bootstatus "$T" -b > /dev/null
xcrun simctl ui "$T" appearance dark
xcrun simctl status_bar "$T" override --time "9:41" --batteryState charged --batteryLevel 100 --cellularBars 4 --wifiBars 3
xcrun simctl install "$T" "$APP"
rm -rf captures; mkdir -p captures
# Le premier lancement d'un simulateur tout neuf est lent : une ouverture pour rien d'abord.
xcrun simctl launch "$T" $ID > /dev/null; sleep 45; xcrun simctl terminate "$T" $ID
for e in sessions finies accord relire diff suivi prs pr nouveau usage reglages; do
  xcrun simctl launch "$T" $ID -ecran $e -AppleLanguages "(fr)" -AppleLocale fr_FR > /dev/null
  # Sur un Mac lent, l'écran peut rester noir un moment : on attend qu'il soit dessiné (une image noire pèse moins de 100 Ko), puis qu'il se pose.
  for n in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do
    sleep 4; xcrun simctl io "$T" screenshot captures/$e.png > /dev/null 2>&1
    [ "$(stat -f%z captures/$e.png 2> /dev/null || echo 0)" -gt 120000 ] && break
  done
  sleep 3; xcrun simctl io "$T" screenshot captures/$e.png > /dev/null 2>&1
  [ "$(stat -f%z captures/$e.png)" -gt 120000 ] || echo "::warning::L'écran $e est resté noir"
  xcrun simctl terminate "$T" $ID
done
ls -l captures
