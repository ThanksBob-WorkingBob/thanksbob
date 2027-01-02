#!/bin/bash
# Comme sur un Mac déjà équipé : l'application installée porte encore l'ancien nom, l'image porte le nouveau.
# L'application installée doit se remplacer seule par une version 99.0, avec une clé faite pour cet essai. Une image mal signée doit être refusée.
NEUVE="/Applications/Working Bob.app"; APP="/Applications/Thanks Bob.app"; rm -rf "$APP"; cp -R "$NEUVE" "$APP"; T=$(mktemp -d); B=/usr/libexec/PlistBuddy; mkdir -p "$T/image" "$T/site"
node -e 'const j=require("crypto").generateKeyPairSync("ed25519").privateKey.export({format:"jwk"}),b=x=>Buffer.from(x,"base64url").toString("base64"),f=require("fs");f.writeFileSync(process.argv[1]+"/cle",b(j.d));f.writeFileSync(process.argv[1]+"/pub",b(j.x))' "$T"
marquer() { $B -c "Set :SUPublicEDKey $(cat "$T/pub")" -c "Set :CFBundleVersion $2" -c "Set :CFBundleShortVersionString $2" "$1/Contents/Info.plist"; codesign --force --sign - --preserve-metadata=entitlements,identifier "$1"; }
version() { $B -c "Print :CFBundleVersion" "$APP/Contents/Info.plist" 2>/dev/null; }
cp -R "$NEUVE" "$T/image/"; marquer "$T/image/Working Bob.app" 99.0; marquer "$APP" 0.1
hdiutil create -volname "Working Bob" -srcfolder "$T/image" -format UDZO "$T/site/neuve.dmg" > /dev/null
./flux.sh "$T/site/neuve.dmg" 99.0 http://localhost:8765/neuve.dmg "$T/cle" > "$T/bonne.xml" || { echo "::error::signature impossible"; exit 1; }
sed 's/edSignature="..../edSignature="AAAA/' "$T/bonne.xml" > "$T/site/appcast.xml"
# Une application changée n'a plus le droit de lire le trousseau sans que macOS le redemande : sa question ne doit ni figer l'application, ni retenir la mise à jour.
security find-generic-password -s app.thanksbob.cles -a coffre > /dev/null 2>&1 || security add-generic-password -s app.thanksbob.cles -a coffre -w '{"f":{},"laisse":{},"ici":{}}'
# Pas « python3 -m http.server » : il cherche au départ le nom de la machine sur le réseau, et reste parfois bloqué plus d'une minute sur les Mac de GitHub.
node -e 'const f=require("fs"),p=require("path");require("http").createServer((q,r)=>{const n=p.basename(q.url.split("?")[0]),c=p.join(process.argv[1],n);console.log(q.method,q.url);if(!f.existsSync(c)||!n){r.writeHead(404);return r.end()}r.writeHead(200,{"Content-Length":f.statSync(c).size,"Content-Type":n.endsWith(".xml")?"application/xml":"application/octet-stream"});q.method==="HEAD"?r.end():f.createReadStream(c).pipe(r)}).listen(8765)' "$T/site" > "$T/web.log" 2>&1 & W=$!
# Le serveur répond-il ? Une application qui ne trouve personne ne redemande pas tout de suite.
D=$SECONDS; until curl -sf http://localhost:8765/appcast.xml > /dev/null; do [ $((SECONDS - D)) -lt 60 ] || { echo "::error::le serveur de l'essai ne part pas"; cat "$T/web.log"; exit 1; }; sleep 0.5; done; echo "::notice::Mac : serveur de l'essai prêt en $((SECONDS - D)) s"; : > "$T/web.log"
lancer() { env THANKSBOB_ESSAI=maj THANKSBOB_FLUX=http://localhost:8765/appcast.xml "$APP/Contents/MacOS/ThanksBob" > "$T/$1.log" 2>&1 & P=$!; for _ in $(seq $2); do sleep 1; [ "$(version)" = 99.0 ] && break; done; }
# Une machine lente peut mettre plus de 30 s à télécharger l'image : on l'attend, puis on laisse le temps de l'installer à tort.
lancer mauvaise 30; for _ in $(seq 60); do grep -q neuve.dmg "$T/web.log" && break; sleep 1; done; sleep 10; screencapture -x sortie/photos/maj-refusee.png
[ "$(version)" = 0.1 ] && grep -q neuve.dmg "$T/web.log" && echo "::notice::Mac : ok mise à jour mal signée refusée" || { echo "::error::Mac : RATÉ signature, version $(version)"; echo "demandes reçues :"; cat "$T/web.log" "$T/mauvaise.log"; log show --last 3m --predicate 'process CONTAINS "Autoupdate" OR process CONTAINS "Updater" OR subsystem CONTAINS "sparkle"' 2>/dev/null | tail -40; sample $P 1 2>/dev/null | grep -A45 "Call graph" | cut -c1-170; R=1; }
kill $P 2>/dev/null; wait $P 2>/dev/null; pkill -x ThanksBob; sleep 2
cp "$T/bonne.xml" "$T/site/appcast.xml"; lancer bonne 90; sleep 6; screencapture -x sortie/photos/maj.png
if [ "$(version)" = 99.0 ] && pgrep -x ThanksBob > /dev/null && codesign --verify --deep --strict "$APP"; then echo "::notice::Mac : ok application remplacée et rouverte"
else echo "::error::Mac : RATÉ mise à jour, version $(version). $(tail -5 "$T/bonne.log" | tr '\n' ' ')"; cat "$T/web.log" "$T/bonne.log"; log show --last 3m --predicate 'process CONTAINS "Autoupdate" OR process CONTAINS "Updater" OR subsystem CONTAINS "sparkle"' 2>/dev/null | tail -40; R=1; fi
pkill -x ThanksBob; kill $W; exit ${R:-0}
