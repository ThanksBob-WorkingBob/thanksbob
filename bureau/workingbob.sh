#!/bin/sh
# Prépare le téléchargement « WorkingBob » : la même application, qui s'ouvre en mode WorkingBob au premier lancement.
set -e
cd "$(dirname "$0")/sortie"
if [ -f ThanksBob-Windows.exe ]; then cp ThanksBob-Windows.exe WorkingBob-Windows.exe; fi   # son nom suffit : voir installeur.nsh
if [ -f ThanksBob-Linux.deb ]; then
  T=$(mktemp -d); dpkg-deb -R ThanksBob-Linux.deb "$T"
  : > "$T/opt/Thanks Bob/workingbob"
  dpkg-deb --root-owner-group -Zxz -b "$T" WorkingBob-Linux.deb; rm -r "$T"
fi
