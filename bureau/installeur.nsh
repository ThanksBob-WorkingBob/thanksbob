!macro customInstall
  ; Une personne a lu et accepté la page des conditions (conditions.txt). Une mise à jour ou une installation silencieuse ne vaut pas accord.
  ${IfNot} ${Silent}
  ${AndIfNot} ${isUpdated}
    FileOpen $R9 "$INSTDIR\conditions-1" w
    FileClose $R9
  ${EndIf}
!macroend
