# suivre.sh JOURNAL PREFIXE COMMANDE_PHOTO... : photographie à chaque « PHOTO nom », s'arrête à FIN
J=$1; P=$2; shift 2; fait=0
for i in $(seq 1 1300); do
  n=$(grep -c "ESSAI PHOTO" $J || true)
  if [ "$n" -gt "$fait" ]; then fait=$((fait+1)); nom=$(grep "ESSAI PHOTO" $J | sed -n "${fait}p" | awk '{print $3}' | tr -d '\r'); sleep 1; "$@" ~/o/$P-$nom.png; fi
  grep -q "ESSAI FIN" $J && [ "$n" -le "$fait" ] && break; sleep 0.5
done
grep ESSAI $J || (echo RIEN; tail -30 $J)
