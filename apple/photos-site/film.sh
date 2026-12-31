#!/bin/bash
# Monte le film du site : film.sh <dossier photos> <langue> <sortie>. Trois vitesses (la saisie, le travail de Bob, la suite), quinze secondes, en mp4 et en webm.
D=$1 l=$2 O=$3; s=; [ $l = fr ] || s=-$l; v(){ sed -n "s/.*TEMPS $1 //p" $D/temps-$l.txt; }
B=${BASE:-3.6}; e=$(v envoi) r=$(v reponse) f=$(v fin)
read a b c d < <(awk -v B=$B -v e=$e -v r=$r -v f=$f 'BEGIN{print B+.2,B+e,B+r,B+f}')
read p q z < <(awk -v a=$a -v b=$b -v c=$c -v d=$d 'BEGIN{printf "%.3f %.3f %.3f",(b-a)/3.0,(c-b)/3.8,(d-c)/6.8}')
F="[0]fps=30,setpts=PTS-STARTPTS,split=3[a][b][c];[a]trim=$a:$b,setpts=(PTS-STARTPTS)/$p[A];[b]trim=$b:$c,setpts=(PTS-STARTPTS)/$q[B];[c]trim=$c:$d,setpts=(PTS-STARTPTS)/$z[C];[A][B][C]concat=n=3,tpad=stop_mode=clone:stop_duration=1.4,fps=24,scale=1440:900:flags=lanczos,format=yuv420p[o]"
ffmpeg -v error -y -i $D/film-$l.mov -filter_complex "$F" -map "[o]" -an -c:v libx264 -crf 12 -preset veryfast $O/m-$l.mp4
ffmpeg -v error -y -i $O/m-$l.mp4 -c:v libx264 -crf 25 -preset slow -tune animation -movflags +faststart -pix_fmt yuv420p $O/workingbob-film$s.mp4 &
ffmpeg -v error -y -i $O/m-$l.mp4 -c:v libvpx-vp9 -crf 36 -b:v 0 -row-mt 1 -cpu-used 2 $O/workingbob-film$s.webm & wait; rm $O/m-$l.mp4
