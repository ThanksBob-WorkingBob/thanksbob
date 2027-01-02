#!/bin/bash
# Working Bob, dans l'application installée : un vrai projet, Git, un vrai terminal. Seule l'IA est jouée.
APP="/Applications/Working Bob.app/Contents/MacOS/ThanksBob"; mkdir -p sortie/photos; D="$HOME/boutique-essai"; rm -rf "$D"; mkdir -p "$D/src"
printf '# Boutique\n\nUn petit site.\n' > "$D/README.md"; printf '// Prix avec la TVA en France\nexport function prix(ht) {\n  return ht * 1.25;\n}\n' > "$D/src/prix.js"
printf '<!doctype html><meta charset="utf-8"><title>Boutique</title><h1>Boutique</h1><p>Bienvenue.</p>\n' > "$D/index.html"; printf 'CLE=secret\n' > "$D/.env"
git -C "$D" init -q -b main; git -C "$D" config user.name Essai; git -C "$D" config user.email essai@exemple.fr; git -C "$D" config commit.gpgsign false; git -C "$D" add -A; git -C "$D" commit -qm Début
# Un faux Claude Code : il répond comme le vrai, et demande avant de lire, d'écrire ou de lancer. Une réponse inattendue se lit dans son texte.
cat > "$HOME/faux-claude" <<'F'
#!/bin/sh
case "$1" in --version) echo "1.0 (Claude Code)"; exit;; auth) echo '{"loggedIn": true}'; echo "Logged in"; exit;; esac
# La réponse proposée : une courte demande à part, sans outil.
case "$*" in *" --tools "*) IFS= read -r m; case "$m" in *"Here is the end of a discussion"*) t="Lance les essais";; *) t="Autre chose";; esac; echo '{"type":"result","is_error":false,"result":"'"$t"'","session_id":"s-2","usage":{"input_tokens":5,"output_tokens":3}}'; cat > /dev/null; exit;; esac
case "$*" in *--no-session-persistence*) read a; read b; echo '{"type":"control_response","response":{"request_id":"bob-2","response":{"subscription_type":"max","rate_limits":{"five_hour":{"utilization":13,"resets_at":"2099-01-01T10:00:00Z"},"seven_day":{"utilization":92,"resets_at":"2099-01-04T10:00:00Z"}}}}}'; cat > /dev/null; exit;; esac
IFS= read -r m; echo '{"type":"system","subtype":"init","session_id":"s-1"}'; rate=
demander() { printf '%s\n' '{"type":"control_request","request_id":"'"$1"'","request":{"subtype":"can_use_tool","tool_name":"'"$2"'","input":'"$3"',"tool_use_id":"'"$1"'"}}'; IFS= read -r r; case "$r" in *"$4"*) ;; *) rate="$rate $1 : $r";; esac; }
case "$m" in *"Ajoute une ligne"*)
  demander p1 Read '{"file_path":".env"}' '"deny"'; demander p2 Bash '{"command":"cat .env"}' '"deny"'; demander p3 Bash '{"command":"npm test"}' '"allow"'
  demander p4 Write '{"file_path":"note.txt","content":"un\n"}' 'Recorded in Working Bob'; demander p5 Edit '{"file_path":"note.txt","old_string":"un","new_string":"deux"}' 'Recorded in Working Bob';; esac
case "$m" in *"Sans demander"*) echo '{"type":"assistant","message":{"content":[{"type":"tool_use","id":"z1","name":"Bash","input":{"command":"ls"}}]}}'; echo '{"type":"user","message":{"content":[{"type":"tool_result","tool_use_id":"z1"}]}}'; sleep 20;; esac
t="C’est fait."; [ -z "$rate" ] || t="Raté $(echo "$rate" | tr -d '"\\')"; case "$m" in *"Résume notre discussion"*) t="Résumé : une ligne ajoutée.";; *"Résumé : une ligne"*) t="Repris.";; esac
for n in 136000 163600; do echo '{"type":"assistant","message":{"model":"claude-x","content":[],"usage":{"input_tokens":100,"cache_read_input_tokens":'$n',"output_tokens":300}}}'; done
echo '{"type":"result","is_error":false,"result":"'"$t"'","session_id":"s-1","usage":{"input_tokens":5,"output_tokens":3},"modelUsage":{"claude-x":{"contextWindow":200000}}}'
cat > /dev/null
F
# Ce qu'il aurait fait hors de Working Bob.
mkdir -p "$HOME/claude-essai/projects/ailleurs"; echo '{"type":"assistant","timestamp":"'"$(date -u +%Y-%m-%dT%H:%M:%SZ)"'","requestId":"r","message":{"id":"m","model":"claude-opus-5-6","usage":{"input_tokens":1000,"cache_read_input_tokens":2400000,"output_tokens":9000}}}' > "$HOME/claude-essai/projects/ailleurs/s.jsonl"
# Le verre se voit seulement si la transparence n'est pas réduite.
defaults write com.apple.universalaccess reduceTransparency -bool false 2>/dev/null || sudo defaults write com.apple.universalaccess reduceTransparency -bool false 2>/dev/null; echo "Réduire la transparence : $(defaults read com.apple.universalaccess reduceTransparency 2>&1 | tail -1)"
env THANKSBOB_ESSAI=workingbob THANKSBOB_PROJET="$D" "$APP" -AppleLanguages "(fr)" > sortie/code.log 2>&1 & P=$!
vues=""; bouge=$(date +%s); taille=0
for _ in $(seq 2400); do
  # Rien de neuf depuis trois minutes : on note où elle attend, puis on arrête.
  t=$(stat -f %z sortie/code.log); [ "$t" != "$taille" ] && { taille=$t; bouge=$(date +%s); }; [ $(( $(date +%s) - bouge )) -gt 180 ] && { sample $P 3 -file sortie/attente.log > /dev/null 2>&1; echo "Rien depuis trois minutes" >> sortie/code.log; break; }
  sleep 0.5; for n in $(sed -n 's/^ESSAI PHOTO //p' sortie/code.log); do [[ "$vues" == *" $n "* ]] || { W=$(sed -n 's/^ESSAI FENETRE //p' sortie/code.log | head -1); screencapture -x -o -l"$W" "sortie/photos/code-$n.png" 2>/dev/null || screencapture -x "sortie/photos/code-$n.png"; vues="$vues $n "; }; done
  grep -q "ESSAI FIN" sortie/code.log && break; kill -0 $P 2>/dev/null || break
done
screencapture -x sortie/photos/code-fin.png; kill $P 2>/dev/null; wait $P 2>/dev/null
rm -rf "$HOME/faux-claude" "$HOME/claude-essai"
grep "ESSAI" sortie/code.log | grep -v 'PHOTO\|FENETRE' | sed "s/^ESSAI RATÉ/::error::Working Bob, RATÉ/;s/^ESSAI /::notice::Working Bob : /"
grep -q "ESSAI FIN" sortie/code.log || { echo "::error::Working Bob s'est arrêté : $(tail -5 sortie/code.log | tr '\n' ' ')"; exit 1; }
! grep -q "RATÉ" sortie/code.log
