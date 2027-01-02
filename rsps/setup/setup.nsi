; DominionSetup.exe: puts the launcher on a Windows PC. It needs no administrator. Made by make.mjs, which gives APP, OUT, SHELL, SUM and, for friends, JOIN.
Unicode true
SetCompressor /SOLID lzma
!include LogicLib.nsh
!include MUI2.nsh
!include x64.nsh
Name "DominionPS"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\DominionPS"
RequestExecutionLevel user
BrandingText " "
VIProductVersion 1.0.0.0
VIAddVersionKey ProductName "DominionPS"
VIAddVersionKey FileDescription "DominionPS Setup"
VIAddVersionKey FileVersion "1.0"
VIAddVersionKey LegalCopyright "A fan project, not made or approved by Jagex"
!define ROW "Software\Microsoft\Windows\CurrentVersion\Uninstall\DominionPS"
!define FROM "https://github.com/electron/electron/releases/download/${SHELL}/electron-${SHELL}-win32-x64.zip"
; This program is a 32-bit one. Windows keeps its own curl and tar where only this name leads.
!define TOOLS "$WINDIR\Sysnative"
!define MUI_ICON "${APP}\icon.ico"
!define MUI_UNICON "${APP}\icon.ico"
!define MUI_BGCOLOR 140A07
!define MUI_TEXTCOLOR FFD987
!define MUI_INSTFILESPAGE_COLORS "FFD987 140A07"
!define MUI_INSTFILESPAGE_PROGRESSBAR "colored smooth"
!define MUI_PAGE_HEADER_TEXT "DominionPS"
!define MUI_PAGE_HEADER_SUBTEXT "The launcher opens by itself when this is done."
!define MUI_PAGE_CUSTOMFUNCTION_SHOW Look
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
ShowInstDetails nevershow
AutoCloseWindow true

!macro Run what line
  nsExec::Exec '${line}'
  Pop $0
  ${If} $0 != 0
    StrCpy $1 "${what}"
    Call Wrong
  ${EndIf}
!macroend
Function Wrong
  Delete "$INSTDIR\shell.zip"
  Delete "$INSTDIR\piece"
  MessageBox MB_OK|MB_ICONSTOP "$1 didn't work. Check the internet and the free space, and open the setup again."
  Abort
FunctionEnd
; In pieces, so that there is something to see.
!macro Piece from to done
  DetailPrint "Getting the launcher: ${done}%"
  !insertmacro Run "The download" '"${TOOLS}\curl.exe" -fsSL --retry 4 -r ${from}-${to} -o piece "${FROM}"'
  !insertmacro Run "The download" '"$WINDIR\System32\cmd.exe" /c copy /b /y shell.zip+piece shell.zip'
!macroend

; The window in our colours, with the two bosses under the bar.
Function Look
  InitPluginsDir
  File "/oname=$PLUGINSDIR\banner.bmp" "banner.bmp"
  SetCtlColors $HWNDPARENT FFD987 140A07
  FindWindow $3 "#32770" "" $HWNDPARENT
  SetCtlColors $3 FFD987 140A07
  GetDlgItem $4 $3 1006
  SetCtlColors $4 FFD987 140A07
  ; Only a bar without Windows' own look takes colours: gold on black.
  GetDlgItem $4 $3 1004
  System::Call 'uxtheme::SetWindowTheme(p r4, w " ", w " ")'
  SendMessage $4 0x409 0 0x3BB1FF
  SendMessage $4 0x2001 0 0x000000
  ${ForEach} $5 1 3 + 1
    GetDlgItem $4 $HWNDPARENT $5
    ShowWindow $4 ${SW_HIDE}
  ${Next}
  GetDlgItem $4 $HWNDPARENT 1256
  ShowWindow $4 ${SW_HIDE}
  ${For} $5 1028 1045
    ${If} $5 = 1028
    ${OrIf} $5 = 1035
    ${OrIf} $5 = 1036
    ${OrIf} $5 = 1045
      GetDlgItem $4 $HWNDPARENT $5
      ShowWindow $4 ${SW_HIDE}
    ${EndIf}
  ${Next}
  System::Call 'user32::CreateWindowExW(i 0, w "STATIC", w "", i 0x5000000E, i 0, i 50, i 450, i 172, p r3, p 0, p 0, p 0) p .r4'
  System::Call 'user32::LoadImageW(p 0, w "$PLUGINSDIR\banner.bmp", i 0, i 0, i 0, i 0x10) p .r5'
  SendMessage $4 0x172 0 $5
FunctionEnd
Function .onInit
  System::Call 'kernel32::CreateMutexW(p 0, i 0, w "DominionSetup") p .r1 ?e'
  Pop $0
  ${If} $0 <> 0
    MessageBox MB_OK "The setup is open already."
    Abort
  ${EndIf}
  ${IfNot} ${RunningX64}
  ${OrIfNot} ${FileExists} "${TOOLS}\curl.exe"
    MessageBox MB_OK|MB_ICONSTOP "DominionPS needs Windows 10 or 11, 64-bit."
    Abort
  ${EndIf}
!ifdef JOIN
  ; The friend's link stands in the last bytes (launcher/friends.mjs). Without it this setup is good for nothing.
  ClearErrors
  FileOpen $2 "$EXEPATH" r
  FileSeek $2 -512 END
  FileRead $2 $6
  FileClose $2
  StrCpy $5 $6 16
  ${If} $5 != "DPSJOIN https://"
    MessageBox MB_OK|MB_ICONSTOP "This download isn't whole. Open your friend's link and download it again."
    Abort
  ${EndIf}
  StrCpy $6 $6 "" 8
!endif
FunctionEnd

Section
  SetOutPath "$INSTDIR"
  ${IfNot} ${FileExists} "$INSTDIR\launcher-${SHELL}\DominionPS.exe"
    FileOpen $2 "shell.zip" w
    FileClose $2
    !include "${PIECES}"
    Delete "piece"
    DetailPrint "Checking it"
    !insertmacro Run "Checking the download" '"${TOOLS}\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -Command "if ((Get-FileHash shell.zip -Algorithm SHA256).Hash -ne $\'${SUM}$\') { exit 1 }"'
    DetailPrint "Unpacking it"
    RMDir /r "$INSTDIR\launcher-${SHELL}"
    CreateDirectory "$INSTDIR\launcher-${SHELL}"
    !insertmacro Run "Unpacking" '"${TOOLS}\tar.exe" -xf shell.zip -C launcher-${SHELL}'
    Delete "shell.zip"
    Rename "$INSTDIR\launcher-${SHELL}\electron.exe" "$INSTDIR\launcher-${SHELL}\DominionPS.exe"
    ${IfNot} ${FileExists} "$INSTDIR\launcher-${SHELL}\DominionPS.exe"
      StrCpy $1 "Unpacking"
      Call Wrong
    ${EndIf}
  ${EndIf}
  DetailPrint "Putting it on the desktop"
  SetOutPath "$INSTDIR\app"
  File "${APP}\*.*"
  SetOutPath "$INSTDIR"
!ifdef JOIN
  ; A PC that runs a world of its own stays as it is.
  ${IfNot} ${FileExists} "$INSTDIR\tsps\*.*"
    FileOpen $2 "$INSTDIR\invite.txt" w
    FileWrite $2 $6
    FileClose $2
    FileOpen $2 "$INSTDIR\mode.txt" w
    FileWrite $2 "server"
    FileClose $2
  ${EndIf}
!endif
  CreateShortCut "$DESKTOP\DominionPS.lnk" "$INSTDIR\launcher-${SHELL}\DominionPS.exe" '"$INSTDIR\app"' "$INSTDIR\app\icon.ico"
  CreateShortCut "$SMPROGRAMS\DominionPS.lnk" "$INSTDIR\launcher-${SHELL}\DominionPS.exe" '"$INSTDIR\app"' "$INSTDIR\app\icon.ico"
  WriteUninstaller "$INSTDIR\Remove DominionPS.exe"
  WriteRegStr HKCU "${ROW}" "DisplayName" "DominionPS"
  WriteRegStr HKCU "${ROW}" "DisplayIcon" "$INSTDIR\app\icon.ico"
  WriteRegStr HKCU "${ROW}" "UninstallString" '"$INSTDIR\Remove DominionPS.exe"'
  WriteRegDWORD HKCU "${ROW}" "NoModify" 1
  WriteRegDWORD HKCU "${ROW}" "NoRepair" 1
  Exec '"$INSTDIR\launcher-${SHELL}\DominionPS.exe" "$INSTDIR\app"'
SectionEnd

Section Uninstall
  ; Only what the setup and the launcher made. Players made on this PC stay.
  Delete "$DESKTOP\DominionPS.lnk"
  Delete "$SMPROGRAMS\DominionPS.lnk"
  RMDir /r "$INSTDIR\launcher-${SHELL}"
  RMDir /r "$INSTDIR\app"
  RMDir /r "$INSTDIR\window"
  Delete "$INSTDIR\key.txt"
  Delete "$INSTDIR\invite.txt"
  Delete "$INSTDIR\friend.json"
  Delete "$INSTDIR\mode.txt"
  Delete "$INSTDIR\launcher.txt"
  Delete "$INSTDIR\launcher.log"
  Delete "$INSTDIR\Remove DominionPS.exe"
  DeleteRegKey HKCU "${ROW}"
  ${If} ${FileExists} "$INSTDIR\tsps\*.*"
    MessageBox MB_OK "The world and the players made on this PC are still in $INSTDIR. Delete that folder if you don't want them any more."
  ${EndIf}
  RMDir "$INSTDIR"
SectionEnd
