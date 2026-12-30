#!/bin/bash
# Signe un .dmg et écrit la fiche que Sparkle lit pour se mettre à jour : flux.sh image.dmg version adresse clé.txt > appcast.xml
set -e
S=$("$(dirname "$0")/build/SourcePackages/artifacts/sparkle/Sparkle/bin/sign_update" --ed-key-file "$4" "$1")
[[ "$S" == *edSignature* ]]
cat <<X
<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0" xmlns:sparkle="http://www.andymatuschak.org/xml-namespaces/sparkle"><channel><title>Working Bob</title><item>
<title>$2</title><sparkle:version>$2</sparkle:version><sparkle:shortVersionString>$2</sparkle:shortVersionString><sparkle:minimumSystemVersion>26.0</sparkle:minimumSystemVersion>
<enclosure url="$3" type="application/octet-stream" $S/>
</item></channel></rss>
X
