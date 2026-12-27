#!/usr/bin/env bash
# Installe votre serveur d'IA sur une machine Linux louée avec carte graphique NVIDIA.
#   ./installer.sh profils/1-carte-80go.env ia.votre-site.fr
set -euo pipefail
cd "$(dirname "$0")"
PROFIL=${1:-}; DOMAINE=${2:-}
if [ ! -f "$PROFIL" ] || [ -z "$DOMAINE" ]; then echo "Usage : ./installer.sh profils/1-carte-80go.env ia.votre-site.fr"; exit 1; fi
dire() { printf '\n== %s\n' "$1"; }

dire "Vérifications"
command -v nvidia-smi >/dev/null || { echo "Aucune carte NVIDIA trouvée. Louez une machine « GPU » dont l'image contient déjà les pilotes NVIDIA."; exit 1; }
nvidia-smi --query-gpu=name,memory.total --format=csv,noheader
command -v docker >/dev/null || { echo "Docker manque. Installez-le : https://docs.docker.com/engine/install/"; exit 1; }
docker compose version >/dev/null || { echo "Le module « docker compose » manque."; exit 1; }
docker info 2>/dev/null | grep -i nvidia >/dev/null || { echo "Docker ne voit pas la carte. Installez « NVIDIA Container Toolkit », puis relancez."; exit 1; }
# Le nom doit mener à cette machine, sinon le HTTPS ne peut pas s'activer.
ICI=$(curl -fsS -4 --max-time 8 https://ifconfig.me || true); LA=$(getent ahostsv4 "$DOMAINE" | awk 'NR==1{print $1}' || true)
[ -n "$LA" ] || { echo "Le nom $DOMAINE n'existe pas encore. Créez-le chez votre fournisseur de nom de domaine, vers l'adresse ${ICI:-de cette machine}."; exit 1; }
[ -z "$ICI" ] || [ "$ICI" = "$LA" ] || echo "Attention : $DOMAINE mène à $LA, et cette machine est $ICI."

dire "Clé secrète"
# Créée ici, une seule fois. Elle ne doit aller que dans les secrets de Supabase.
CLE=$(grep -s '^CLE=' .env | cut -d= -f2- || true)
[ -n "$CLE" ] || CLE=$(openssl rand -hex 32)
umask 077
{ cat "$PROFIL"; echo "DOMAINE=$DOMAINE"; echo "CLE=$CLE"; } > .env

dire "Pare-feu"
if command -v ufw >/dev/null; then sudo ufw allow 22/tcp >/dev/null; sudo ufw allow 80/tcp >/dev/null; sudo ufw allow 443/tcp >/dev/null; sudo ufw --force enable >/dev/null; echo "Ouverts : 22, 80 et 443."
else echo "Pas de pare-feu « ufw ». Chez votre hébergeur, n'ouvrez que les ports 22, 80 et 443."; fi

dire "Démarrage (le premier télécharge le modèle : comptez 20 à 60 minutes)"
docker compose pull -q
docker compose up -d
for _ in $(seq 1 360); do
  [ "$(docker inspect -f '{{.State.Health.Status}}' "$(docker compose ps -q ia)" 2>/dev/null)" = healthy ] && break
  [ "$(docker inspect -f '{{.State.Status}}' "$(docker compose ps -q ia)" 2>/dev/null)" = running ] || { docker compose logs --tail 30 ia; echo "L'IA s'est arrêtée. Lisez les lignes ci-dessus."; exit 1; }
  sleep 10
done
./essai.sh

. ./.env
dire "À mettre dans Supabase, « Edge Functions », « Secrets »"
echo "SERVEUR_URL      https://$DOMAINE/v1"
echo "SERVEUR_MODELES  $NOM"
echo "SERVEUR_CLE      $CLE"
echo
echo "Cette clé donne accès à votre serveur : ne la mettez nulle part ailleurs."
