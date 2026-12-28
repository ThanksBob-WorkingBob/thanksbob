; Le même installeur est publié sous deux noms. Celui qui s'appelle « WorkingBob… » laisse une marque : l'application s'ouvrira en mode WorkingBob.
!macro customInstall
  StrCpy $R8 $EXEFILE 10
  ${If} $R8 == "WorkingBob"
    FileOpen $R9 "$INSTDIR\workingbob" w
    FileClose $R9
  ${EndIf}
!macroend
