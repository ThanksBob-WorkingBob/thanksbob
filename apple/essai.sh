#!/bin/bash
# Lance l'application installée deux fois : elle installe une IA, répond, puis doit retrouver son IA.
# D'abord avec la puce graphique. Les Mac virtuels de GitHub ne la prêtent pas toujours : le processeur prend alors le relais.
APP="/Applications/Working Bob.app/Contents/MacOS/ThanksBob"; mkdir -p sortie/photos
export THANKSBOB_PROJET="$HOME/boutique-ia"; mkdir -p "$THANKSBOB_PROJET"; printf '# Boutique\n\nUn petit site qui vend des fleurs.\n' > "$THANKSBOB_PROJET/README.md"
passe() { # nom, variables, langue
  env THANKSBOB_ESSAI=1 $2 "$APP" -AppleLanguages "($3)" > sortie/$1.log 2>&1 & P=$!
  for _ in $(seq 200); do sleep 2; grep -q "ESSAI FIN" sortie/$1.log && break; kill -0 $P 2>/dev/null || break; done
  screencapture -x sortie/photos/$1.png; kill $P 2>/dev/null; wait $P 2>/dev/null
  B=$(sed -n 's/^ESSAI photo de Bob : //p' sortie/$1.log | head -1); [ -f "$B" ] && cp "$B" sortie/photos/bob-$1.png
  grep "ESSAI" sortie/$1.log | sed "s/^ESSAI /::notice::Mac, $1 : /"
  grep -q "ESSAI FIN" sortie/$1.log && ! grep -q "RATÉ" sortie/$1.log
}
passe graphique "" ja && echo "::notice::Mac : la puce graphique marche ici" || { echo "::warning::Mac : essai avec la puce graphique raté : $(grep -iE 'error|assert|metal' sortie/graphique.log | tail -3 | tr '\n' ' ')"; }
passe processeur THANKSBOB_CPU=1 fr || { echo "::error::$(tail -5 sortie/processeur.log | tr '\n' ' ')"; exit 1; }
# Chaque langue s'ouvre sur sa page d'accueil.
for l in en es de ja ko fr; do
  env THANKSBOB_ESSAI=accueil "$APP" -AppleLanguages "($l)" > sortie/$l.log 2>&1 & P=$!
  sleep 6; screencapture -x sortie/photos/accueil-$l.png; kill $P 2>/dev/null; wait $P 2>/dev/null
  grep "ESSAI" sortie/$l.log | sed "s/^ESSAI /::notice::Mac, $l : /"
done
[ "$(cat sortie/{en,es,de,ja,ko,fr}.log | grep "ESSAI langue" | LC_ALL=C sort -u | wc -l)" -eq 6 ] || { echo "::error::Les langues ne changent pas."; exit 1; }
