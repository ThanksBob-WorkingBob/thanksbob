#!/bin/bash
# Les visuels Mac du site, dans chaque langue, avec l'application fabriquée par Xcode : quatre photos et un film. À lancer depuis apple/.
I="$PWD/photos-site"; S="$PWD/sortie/photos"; mkdir -p "$S" sortie/outils
defaults write com.apple.dock autohide -bool true; defaults write com.apple.finder CreateDesktop -bool false; defaults write com.apple.WindowManager StandardHideWidgets -bool true; defaults write com.apple.WindowManager StandardHideDesktopIcons -bool true
defaults write -g AppleShowScrollBars -string WhenScrolling
defaults write com.apple.menuextra.clock Show24Hour -bool true; defaults write com.apple.menuextra.clock ShowDate -int 2; defaults write com.apple.menuextra.clock ShowDayOfWeek -bool false; defaults write com.apple.menuextra.clock ShowAMPM -bool false
defaults write com.apple.universalaccess reduceTransparency -bool false || sudo defaults write "$HOME/Library/Preferences/com.apple.universalaccess" reduceTransparency -bool false; defaults write com.apple.Accessibility EnhancedBackgroundContrastEnabled -bool false
# L'horloge de la barre des menus montre une heure de bureau.
H=$(( 10 - $(date -u +%-H) )); [ $H -lt -12 ] && H=$((H + 24)); sudo systemsetup -settimezone "Etc/GMT$([ $H -ge 0 ] && echo -$H || echo +$((-H)))" >/dev/null 2>&1; date
killall Dock Finder NotificationCenter ControlCenter SystemUIServer 2>/dev/null
A="/Applications/Working Bob.app"
clang -fobjc-arc -framework Cocoa -framework Metal "$I/ecran.m" -o sortie/outils/ecran && swiftc "$I/fond.swift" -o sortie/outils/fond
sortie/outils/ecran "$I/fond.png" > sortie/ecran.log 2>&1 & E=$!
for _ in $(seq 20); do grep -q PRÊT sortie/ecran.log && break; sleep 1; done; cat sortie/ecran.log
if grep -q PRÊT sortie/ecran.log; then sortie/outils/fond "$I/fond.png"; else sortie/outils/fond "$I/fond.png" grand; fi
sleep 3; screencapture -x -D 1 "$S/_vide.png"
for l in ${LANGUES:-fr en es de ja ko}; do for scene in photos film; do
  case $l in en) r=en_US;; ja) r=ja_JP;; ko) r=ko_KR;; *) r=${l}_$(echo $l | tr a-z A-Z);; esac
  D="$HOME/photo/$l-$scene/checkout-api"; rm -rf "$D"; T=$(node "$I/scene.mjs" $l "$D")
  git -C "$D" init -q -b main; git -C "$D" config user.name Photo; git -C "$D" config user.email photo@exemple.fr; git -C "$D" add -A; git -C "$D" commit -qm 1
  log="$PWD/sortie/$l-$scene.log"; : > "$log"
  open -n -a "$A" --stdout "$log" --stderr "$log" --env THANKSBOB_ESSAI=site --env THANKSBOB_SCENE=$scene --env THANKSBOB_PROJET="$D" --env THANKSBOB_TEXTES="$T" --args -AppleLanguages "($l)" -AppleLocale "$r" -ApplePersistenceIgnoreState YES
  vues=" "; filme=
  for _ in $(seq 600); do
    sleep 0.2; for n in $(sed -n 's/^ESSAI PHOTO //p' "$log"); do [[ "$vues" == *" $n "* ]] || { screencapture -x -D 1 "$S/$n-$l.png"; vues="$vues$n "; }; done
    if [ -z "$filme" ] && grep -q "^ESSAI FILM" "$log"; then filme=1; screencapture -x -v -C -V 44 -D 1 "$S/film-$l.mov" > sortie/film.log 2>&1 & F=$!; fi
    grep -q "ESSAI FIN" "$log" && break
  done
  [ -n "$filme" ] && { wait $F; cat sortie/film.log; }
  grep "ESSAI" "$log" | sed "s/^ESSAI RATÉ/::warning::$l RATÉ/;s/^ESSAI /$l : /"; grep "ESSAI TEMPS" "$log" > "$S/temps-$l.txt"; grep -q "ESSAI FIN" "$log" || { echo "::warning::$l $scene arrêté"; tail -5 "$log"; screencapture -x -D 1 "$S/_panne-$l-$scene.png"; }
  pkill -x ThanksBob; sleep 1.5
done; done
kill $E 2>/dev/null; ls -la "$S"
