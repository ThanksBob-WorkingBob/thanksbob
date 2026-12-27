#!/bin/bash
# Lance l'application installée deux fois : elle installe une IA, répond, puis doit retrouver son IA.
# D'abord avec la puce graphique. Les Mac virtuels de GitHub ne la prêtent pas toujours : le processeur prend alors le relais.
APP="/Applications/Thanks Bob.app/Contents/MacOS/ThanksBob"; mkdir -p sortie/photos
passe() { # nom, variables
  env THANKSBOB_ESSAI=1 $2 "$APP" > sortie/$1.log 2>&1 & P=$!
  for _ in $(seq 200); do sleep 2; grep -q "ESSAI FIN" sortie/$1.log && break; kill -0 $P 2>/dev/null || break; done
  screencapture -x sortie/photos/$1.png; kill $P 2>/dev/null; wait $P 2>/dev/null
  B=$(sed -n 's/^ESSAI photo de Bob : //p' sortie/$1.log | head -1); [ -f "$B" ] && cp "$B" sortie/photos/bob-$1.png
  grep "ESSAI" sortie/$1.log | sed "s/^ESSAI /::notice::Mac, $1 : /"
  grep -q "ESSAI FIN" sortie/$1.log && ! grep -q "RATÉ" sortie/$1.log
}
passe graphique "" && echo "::notice::Mac : la puce graphique marche ici" || { echo "::warning::Mac : essai avec la puce graphique raté : $(grep -iE 'error|assert|metal' sortie/graphique.log | tail -3 | tr '\n' ' ')"; }
passe processeur THANKSBOB_CPU=1 || { echo "::error::$(tail -5 sortie/processeur.log | tr '\n' ' ')"; exit 1; }
