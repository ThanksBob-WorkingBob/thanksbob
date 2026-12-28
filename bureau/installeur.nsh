; Le même installeur est publié sous deux noms. Celui qui s'appelle « WorkingBob… » laisse une marque : l'application s'ouvrira en mode WorkingBob.
!macro customInstall
  StrCpy $R8 $EXEFILE 10
  ${If} $R8 == "WorkingBob"
    FileOpen $R9 "$INSTDIR\workingbob" w
    FileClose $R9
  ${EndIf}
  ; Une personne a lu et accepté la page des conditions (conditions.txt). Une mise à jour ou une installation silencieuse ne vaut pas accord.
  ${IfNot} ${Silent}
  ${AndIfNot} ${isUpdated}
    FileOpen $R9 "$INSTDIR\conditions-1" w
    FileClose $R9
  ${EndIf}
!macroend
