!macro customInstall
  ; Une personne a lu et accepté la page des conditions (conditions.txt). Une mise à jour ou une installation silencieuse ne vaut pas accord.
  ${IfNot} ${Silent}
  ${AndIfNot} ${isUpdated}
    FileOpen $R9 "$INSTDIR\conditions-2" w
    FileClose $R9
  ${EndIf}
  ; Le site donne l'installeur de sa langue : ThanksBob-Windows-en.exe. Même programme, seul le nom change (variantes.js). L'application télécharge cette langue à l'ouverture.
  !if "${PRODUCT_NAME}" == "Working Bob"
    StrCpy $R8 $EXEFILE 4 18
    StrCpy $R7 $EXEFILE 6 10
    ${If} $R7 == "-Beta-"
      StrCpy $R8 $EXEFILE 4 23
    ${EndIf}
  !else
    StrCpy $R8 $EXEFILE 4 17
    StrCpy $R7 $EXEFILE 6 9
    ${If} $R7 == "-Beta-"
      StrCpy $R8 $EXEFILE 4 22
    ${EndIf}
  !endif
  StrCpy $R7 $R8 1
  StrCpy $R8 $R8 2 1
  ${If} $R7 == "-"
    ${If} $R8 == "fr"
    ${OrIf} $R8 == "en"
    ${OrIf} $R8 == "es"
    ${OrIf} $R8 == "de"
    ${OrIf} $R8 == "ja"
    ${OrIf} $R8 == "ko"
      FileOpen $R9 "$INSTDIR\langue" w
      FileWrite $R9 $R8
      FileClose $R9
    ${EndIf}
  ${EndIf}
!macroend
