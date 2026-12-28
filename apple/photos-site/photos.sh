#!/bin/bash
# Les photos du site, dans chaque langue, avec l'application fabriquée par Xcode. À lancer depuis apple/.
I="$PWD/photos-site"; S="$PWD/sortie/photos"; mkdir -p "$S" sortie/outils
defaults write com.apple.dock autohide -bool true; defaults write com.apple.finder CreateDesktop -bool false; defaults write com.apple.WindowManager StandardHideWidgets -bool true; defaults write com.apple.WindowManager StandardHideDesktopIcons -bool true
defaults write -g AppleShowScrollBars -string WhenScrolling
defaults write com.apple.menuextra.clock Show24Hour -bool true; defaults write com.apple.menuextra.clock ShowDate -int 2; defaults write com.apple.menuextra.clock ShowDayOfWeek -bool false; defaults write com.apple.menuextra.clock ShowAMPM -bool false
echo "avant : $(defaults read com.apple.universalaccess reduceTransparency 2>&1) $(defaults read com.apple.Accessibility EnhancedBackgroundContrastEnabled 2>&1)"
defaults write com.apple.universalaccess reduceTransparency -bool false || sudo defaults write "$HOME/Library/Preferences/com.apple.universalaccess" reduceTransparency -bool false; defaults write com.apple.Accessibility EnhancedBackgroundContrastEnabled -bool false
killall Dock Finder NotificationCenter ControlCenter SystemUIServer 2>/dev/null
A="/Applications/Thanks Bob.app"; codesign -d --entitlements sortie/droits --xml "$A" 2>/dev/null; plutil -replace CFBundleName -string "Thanks Bob" "$A/Contents/Info.plist"; codesign --force -s - --entitlements sortie/droits "$A"
clang -fobjc-arc -framework Cocoa -framework Metal "$I/ecran.m" -o sortie/outils/ecran && swiftc "$I/fond.swift" -o sortie/outils/fond
sortie/outils/ecran "$I/fond.png" > sortie/ecran.log 2>&1 & E=$!
for _ in $(seq 20); do grep -q PRÊT sortie/ecran.log && break; sleep 1; done; cat sortie/ecran.log
if grep -q PRÊT sortie/ecran.log; then sortie/outils/fond "$I/fond.png"; else sortie/outils/fond "$I/fond.png" grand; fi
sleep 3; screencapture -x -D 1 "$S/_vide.png"
for l in ${LANGUES:-fr en es de ja ko}; do
  case $l in en) r=en_US;; ja) r=ja_JP;; ko) r=ko_KR;; *) r=${l}_$(echo $l | tr a-z A-Z);; esac
  D="$HOME/photo/$l/boutique"; N=prix; T="Prix de la boutique"
  case $l in en) D="$HOME/photo/$l/shop"; N=price; T="Shop prices";; es) D="$HOME/photo/$l/tienda"; N=precio; T="Precios de la tienda";; de) D="$HOME/photo/$l/laden"; N=preis; T="Preise im Laden";; ja) D="$HOME/photo/$l/shop"; N=price; T="お店の価格";; ko) D="$HOME/photo/$l/shop"; N=price; T="가게 가격";; esac
  rm -rf "$D"; mkdir -p "$D/src"; printf '# %s\n' "$(basename "$D")" > "$D/README.md"
  printf '// %s\n\nexport function %s(ht) {\n  return ht * 1.2;\n}\n\nexport function total(l) {\n  return l.reduce((s, x) => s + %s(x.ht), 0);\n}\n' "$T" $N $N > "$D/src/$N.js"
  printf 'body { margin: 0; }\n' > "$D/src/style.css"; printf '<!doctype html>\n<title>%s</title>\n' "$T" > "$D/index.html"
  printf '{\n  "scripts": { "test": "node test.js" },\n  "type": "module"\n}\n' > "$D/package.json"
  printf 'import { total } from "./src/%s.js";\nif (total([{ ht: 10 }]) !== 12) process.exit(1);\nconsole.log("  ✓ total 12.00");\n' $N > "$D/test.js"
  git -C "$D" init -q -b main; git -C "$D" config user.name Photo; git -C "$D" config user.email photo@exemple.fr; git -C "$D" add -A; git -C "$D" commit -qm 1
  log="$PWD/sortie/$l.log"; : > "$log"
  open -n -a "/Applications/Thanks Bob.app" --stdout "$log" --stderr "$log" --env THANKSBOB_ESSAI=site --env THANKSBOB_PROJET="$D" --args -AppleLanguages "($l)" -AppleLocale "$r" -ApplePersistenceIgnoreState YES
  vues=" "
  for _ in $(seq 400); do
    sleep 0.3; for n in $(sed -n 's/^ESSAI PHOTO //p' "$log"); do [[ "$vues" == *" $n "* ]] || { screencapture -x -D 1 "$S/$n-$l.png"; vues="$vues$n "; }; done
    grep -q "ESSAI FIN" "$log" && break
  done
  grep "ESSAI" "$log" | sed "s/^ESSAI RATÉ/::warning::$l RATÉ/;s/^ESSAI /$l : /"; grep -q "ESSAI FIN" "$log" || { echo "::warning::$l arrêté"; tail -5 "$log"; screencapture -x -D 1 "$S/_panne-$l.png"; }
  pkill -x ThanksBob; sleep 1.5
done
kill $E 2>/dev/null; sips -g pixelWidth -g pixelHeight "$S"/*-fr.png; ls "$S"
