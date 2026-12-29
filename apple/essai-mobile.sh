#!/bin/bash
# Ouvre Working Bob pour iPhone dans le simulateur, sur ses projets d'exemple, et photographie chaque écran.
# bash essai-mobile.sh chemin/vers/ThanksBob.app
APP="$1"; ID=app.thanksbob.ThanksBob; mkdir -p sortie/mobile
SIM=$(xcrun simctl list devices available | grep -E "^ +iPhone [0-9]+ Pro \(" | head -1 | grep -oE "[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}")
[ -n "$SIM" ] || SIM=$(xcrun simctl list devices available | grep -E "^ +iPhone" | head -1 | grep -oE "[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}")
[ -n "$SIM" ] || { echo "::error::Pas de simulateur d'iPhone ici."; exit 1; }
xcrun simctl boot "$SIM"; xcrun simctl bootstatus "$SIM" -b > /dev/null & B=$!
# Sur une machine lente, le simulateur met plusieurs minutes à démarrer. Au-delà de dix, on renonce.
for _ in $(seq 120); do kill -0 $B 2> /dev/null || break; sleep 5; done
kill -0 $B 2> /dev/null && { kill $B; echo "::error::Le simulateur d'iPhone ne démarre pas."; exit 1; }
echo "Simulateur prêt : $(xcrun simctl list devices booted | grep -E "^ +iPhone" | head -1)"
xcrun simctl install "$SIM" "$APP" || { echo "::error::L'application ne s'installe pas dans le simulateur."; exit 1; }
RATE=0
photo() { # écran, langue, secondes
  SIMCTL_CHILD_THANKSBOB_ESSAI=mobile SIMCTL_CHILD_THANKSBOB_ECRAN=$1 xcrun simctl launch --console-pty "$SIM" $ID -AppleLanguages "($2)" > sortie/mobile/$1-$2.log 2>&1 & P=$!
  # L'essai dit quand l'écran est prêt. Le premier démarrage est lent.
  for _ in $(seq "${3:-90}"); do sleep 1; grep -aq "ESSAI mobile, écran" sortie/mobile/$1-$2.log && break; kill -0 $P 2> /dev/null || break; done
  # L'écran n'est pas venu : un relevé du fil principal dit ce que l'application attend.
  grep -aq "ESSAI mobile, écran" sortie/mobile/$1-$2.log || { N=$(sed -n "s/^$ID: \([0-9]*\).*/\1/p" sortie/mobile/$1-$2.log | head -1); [ -n "$N" ] && sample "$N" 2 2> /dev/null | grep -A45 "com.apple.main-thread" | head -60 > sortie/mobile/$1-$2.attente; }
  # Sur une machine lente, l'écran reste blanc quelques secondes de plus : une photo blanche (très légère) se reprend.
  for _ in 1 2 3 4 5 6 7 8; do
    sleep 6; xcrun simctl io "$SIM" screenshot sortie/mobile/$1-$2.png > /dev/null 2>&1
    sips -Z 1100 -s format jpeg -s formatOptions 55 sortie/mobile/$1-$2.png --out sortie/mobile/$1-$2.jpg > /dev/null 2>&1
    [ "$(stat -f%z sortie/mobile/$1-$2.jpg 2> /dev/null || echo 0)" -ge 20000 ] && break
  done
  [ "$(stat -f%z sortie/mobile/$1-$2.jpg 2> /dev/null || echo 0)" -ge 20000 ] || { echo "::error::iPhone, $1 ($2) : l'écran est resté blanc."; RATE=1; }
  # Une application tombée ne se laisse pas arrêter.
  xcrun simctl terminate "$SIM" $ID 2> /dev/null || { echo "::error::iPhone, $1 ($2) : l'application s'est fermée seule."; RATE=1; }
  sleep 1; kill $P 2> /dev/null; wait $P 2> /dev/null
  grep -a "ESSAI" sortie/mobile/$1-$2.log | sed "s/^ESSAI /::notice::iPhone, $1 ($2) : /"
  grep -aq "ESSAI mobile, écran" sortie/mobile/$1-$2.log || { echo "::error::iPhone, $1 ($2) : l'essai n'a pas démarré. $(tail -3 sortie/mobile/$1-$2.log | tr '\n' ' ')"; cat sortie/mobile/$1-$2.attente 2> /dev/null; RATE=1; }
  grep -aq "RATÉ" sortie/mobile/$1-$2.log && RATE=1
}
photo travaux fr 240
for e in detail projets reglages relier accueil; do photo $e fr; done
for l in en es de ja ko; do photo travaux $l; done
[ "$(grep -ah "ESSAI mobile :" sortie/mobile/travaux-*.log | wc -l)" -eq 6 ] || { echo "::error::iPhone : les travaux d'exemple ne se rangent pas dans toutes les langues."; RATE=1; }
xcrun simctl shutdown "$SIM"
# Les photos, en petit, dans le journal : elles se relisent sans télécharger l'archive.
for f in sortie/mobile/*.png; do
  [ -s "${f%.png}.jpg" ] || continue
  echo "PHOTO DEBUT $(basename "${f%.png}")"; base64 -i "${f%.png}.jpg" | fold -w 160; echo "PHOTO FIN"
done
exit $RATE
