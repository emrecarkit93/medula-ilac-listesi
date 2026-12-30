; Taşınabilir .exe'nin başlatıcısı. electron-builder'ın portable.nsi şablonunun yerine geçer
; (scripts/baslatici_kur.js derlemeden önce kopyalar).
;
; Asıl şablon her açılışta bütün dosyaları (yaklaşık 300 MB) geçici klasöre yeniden çıkarır ve kapanınca siler.
; Bu başlatıcı dosyaları bir kez çıkarır: %LOCALAPPDATA%\MedulaIlacListesi\program\<derleme kimliği>
; Sonraki açılışlarda doğrudan programı başlatır. Yeni sürüm açılınca eski sürümün dosyaları silinir.
!include "common.nsh"
!include "extractAppPackage.nsh"
!include "FileFunc.nsh"

CRCCheck off
WindowIcon Off
AutoCloseWindow True
RequestExecutionLevel ${REQUEST_EXECUTION_LEVEL}

Var KOK
Var HAZIR
Var KALICI

Function .onInit
  SetSilent silent
  !insertmacro check64BitAndSetRegView
FunctionEnd

; hazir.txt çıkarma bitince yazılır ve klasörün boyutunu (KB) tutar.
; Dosya yoksa (çıkarma yarım kaldı) veya klasör küçülmüşse (ör. virüs programı bir dosyayı sildi) dosyalar yeniden çıkarılır.
Function HazirMi
  StrCpy $HAZIR "0"
  ${If} ${FileExists} "$INSTDIR\hazir.txt"
  ${AndIf} ${FileExists} "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
  ${AndIf} ${FileExists} "$INSTDIR\resources\app.asar"
  ${AndIf} ${FileExists} "$INSTDIR\resources.pak"
  ${AndIf} ${FileExists} "$INSTDIR\icudtl.dat"
    FileOpen $4 "$INSTDIR\hazir.txt" r
    FileRead $4 $3
    FileClose $4
    ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
    ${If} $3 > 0
    ${AndIf} $0 >= $3
      StrCpy $HAZIR "1"
    ${EndIf}
  ${EndIf}
FunctionEnd

Function Cikar
  ; Dosyalar doğrudan yerine çıkarılır (asıl şablon önce geçici klasöre çıkarıp sonra kopyalar)
  InitPluginsDir
  RMDir /r "$INSTDIR"
  ClearErrors
  CreateDirectory "$INSTDIR"
  SetOutPath "$INSTDIR"
  SetCompress off
  File "/oname=$PLUGINSDIR\app-64.7z" "${APP_64}"
  SetCompress auto
  Nsis7z::Extract "$PLUGINSDIR\app-64.7z"
  Delete "$PLUGINSDIR\app-64.7z"
  ; Boyut eksikse (ör. disk dolu) çıkarma başarısız sayılır
  StrCpy $HAZIR "0"
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  IntOp $3 ${APP_64_UNPACKED_SIZE} * 95
  IntOp $3 $3 / 100
  ${If} $0 >= $3
  ${AndIf} ${FileExists} "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
    ClearErrors
    FileOpen $4 "$INSTDIR\hazir.txt" w
    FileWrite $4 "$0"
    FileClose $4
    ${IfNot} ${Errors}
      StrCpy $HAZIR "1"
    ${EndIf}
  ${EndIf}
FunctionEnd

; Öteki sürümlerin klasörlerini siler. Açık olan sürümün klasörünün adı değişmez, bu yüzden ona dokunulmaz.
Function EskileriSil
  FindFirst $0 $1 "$KOK\*"
  dongu:
    StrCmp $1 "" bitti
    StrCmp $1 "." sonraki
    StrCmp $1 ".." sonraki
    StrCmp $1 "${UNPACK_DIR_NAME}" sonraki
    IfFileExists "$KOK\$1\*.*" 0 sonraki
    StrCpy $2 $1 4
    ${If} $2 == "sil-"
      RMDir /r "$KOK\$1"
    ${ElseIf} ${FileExists} "$KOK\$1\hazir.txt"
      ClearErrors
      Rename "$KOK\$1" "$KOK\sil-$1"
      ${IfNot} ${Errors}
        RMDir /r "$KOK\sil-$1"
      ${EndIf}
    ${EndIf}
  sonraki:
    FindNext $0 $1
    Goto dongu
  bitti:
  FindClose $0
FunctionEnd

Section
  StrCpy $KOK "$LOCALAPPDATA\MedulaIlacListesi\program"
  StrCpy $INSTDIR "$KOK\${UNPACK_DIR_NAME}"
  StrCpy $KALICI "1"
  StrCpy $R9 "0"

  Call HazirMi
  ${If} $HAZIR != "1"
    ; Dosyalar çıkarılırken yeniden çift tıklanırsa ikinci başlatıcı sessizce kapanır
    System::Call 'kernel32::CreateMutex(p 0, i 1, t "MedulaIlacListesi-${UNPACK_DIR_NAME}") p .r1 ?e'
    Pop $2
    ${If} $2 = 183
      Quit
    ${EndIf}
    Call HazirMi
  ${EndIf}
  ${If} $HAZIR != "1"
    StrCpy $R9 "1"
    Banner::show /NOUNLOAD /set 76 "Medula İlaç Listesi" "İlk açılış hazırlanıyor, lütfen bekleyin..."
    Call Cikar
    ${If} $HAZIR != "1"
      ; Kalıcı klasöre yazılamadı: eskisi gibi geçici klasörden çalışır, kapanınca silinir
      RMDir /r "$INSTDIR"
      StrCpy $KALICI "0"
      StrCpy $INSTDIR "$PLUGINSDIR\app"
      Call Cikar
    ${EndIf}
    Banner::destroy
  ${EndIf}

  System::Call 'Kernel32::SetEnvironmentVariable(t, t)i ("PORTABLE_EXECUTABLE_DIR", "$EXEDIR").r0'
  System::Call 'Kernel32::SetEnvironmentVariable(t, t)i ("PORTABLE_EXECUTABLE_FILE", "$EXEPATH").r0'
  System::Call 'Kernel32::SetEnvironmentVariable(t, t)i ("PORTABLE_EXECUTABLE_APP_FILENAME", "${APP_FILENAME}").r0'
  ${GetParameters} $R0
  SetOutPath $EXEDIR

  ${If} $KALICI == "1"
    ; Program görev çubuğuna sabitlenip oradan açılırsa hasta dosyasını buradaki klasörde arar
    ; (FileWriteUTF16LE bu NSIS sürümünde boş dosya yazıyor, FileWrite da Türkçe harfleri bozabilir: WriteFile kullanılır)
    StrCpy $5 "$EXEDIR"
    StrLen $6 $5
    IntOp $6 $6 * 2
    FileOpen $4 "$KOK\exe-klasoru.txt" w
    System::Call 'kernel32::WriteFile(p r4, w r5, i r6, *i .r7, p 0)'
    FileClose $4
    Exec '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" $R0'
    ${If} $R9 == "1"
      Call EskileriSil
    ${EndIf}
  ${Else}
    ExecWait '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" $R0' $0
    SetErrorLevel $0
    RMDir /r "$INSTDIR"
  ${EndIf}
SectionEnd
