#!/usr/bin/env bash
# Vérifie le serveur de l'extérieur : il refuse sans clé, et répond avec.
set -euo pipefail
cd "$(dirname "$0")"; . ./.env
U="https://$DOMAINE/v1"
c=$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$U/models")
[ "$c" = 401 ] && echo "ok    sans clé : refusé" || { echo "ECHEC sans clé : code $c (attendu 401)"; exit 1; }
c=$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "https://$DOMAINE/metrics")
[ "$c" = 404 ] && echo "ok    le reste est fermé" || { echo "ECHEC /metrics : code $c (attendu 404)"; exit 1; }
r=$(curl -fsS --max-time 120 "$U/chat/completions" -H "Authorization: Bearer $CLE" -H 'Content-Type: application/json' \
  -d "{\"model\":\"$NOM\",\"max_tokens\":300,\"messages\":[{\"role\":\"user\",\"content\":\"Dis bonjour en une phrase.\"}]}")
echo "$r" | grep '"content"' >/dev/null && echo "ok    réponse : $(echo "$r" | sed -E 's/.*"content":"([^"]{0,120}).*/\1/')" || { echo "ECHEC pas de réponse : $r"; exit 1; }
