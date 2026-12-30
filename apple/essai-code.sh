#!/bin/bash
# Working Bob, dans l'application installée : un vrai projet, Git, un vrai terminal. Seule l'IA est jouée.
APP="/Applications/Working Bob.app/Contents/MacOS/ThanksBob"; mkdir -p sortie/photos; D="$HOME/boutique-essai"; rm -rf "$D"; mkdir -p "$D/src"
printf '# Boutique\n\nUn petit site.\n' > "$D/README.md"; printf '// Prix avec la TVA en France\nexport function prix(ht) {\n  return ht * 1.25;\n}\n' > "$D/src/prix.js"
printf '<!doctype html><meta charset="utf-8"><title>Boutique</title><h1>Boutique</h1><p>Bienvenue.</p>\n' > "$D/index.html"; printf 'CLE=secret\n' > "$D/.env"
git -C "$D" init -q -b main; git -C "$D" config user.name Essai; git -C "$D" config user.email essai@exemple.fr; git -C "$D" config commit.gpgsign false; git -C "$D" add -A; git -C "$D" commit -qm Début
# Un faux Claude Code : il répond comme le vrai, et n'écrit que s'il en a le droit.
cat > "$HOME/faux-claude" <<'F'
#!/bin/sh
case "$1" in --version) echo "1.0 (Claude Code)"; exit;; auth) echo '{"loggedIn": true}'; echo "Logged in"; exit;; esac
cat > /dev/null; echo '{"type":"system","subtype":"init","session_id":"s-1"}'
case "$*" in *acceptEdits*) echo un >> note.txt; echo '{"type":"assistant","message":{"content":[{"type":"tool_use","name":"Write","input":{"file_path":"note.txt"}}]}}';; esac
echo '{"type":"result","is_error":false,"result":"C’est fait.","session_id":"s-1","usage":{"input_tokens":5,"output_tokens":3}}'
F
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
rm -f "$HOME/faux-claude"
grep "ESSAI" sortie/code.log | grep -v 'PHOTO\|FENETRE' | sed "s/^ESSAI RATÉ/::error::Working Bob, RATÉ/;s/^ESSAI /::notice::Working Bob : /"
grep -q "ESSAI FIN" sortie/code.log || { echo "::error::Working Bob s'est arrêté : $(tail -5 sortie/code.log | tr '\n' ' ')"; exit 1; }
! grep -q "RATÉ" sortie/code.log
