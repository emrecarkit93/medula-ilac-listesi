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
Var NEDEN     ; dosyaların neden yeniden çıkarıldığı (programın tanı bilgisine girer)
Var BASLA     ; başlatıcının başladığı an (ms)

Function .onInit
  System::Call 'kernel32::GetTickCount() i .r0'
  StrCpy $BASLA $0
  SetSilent silent
  !insertmacro check64BitAndSetRegView
FunctionEnd

; hazir.txt çıkarma bitince yazılır: dosya yoksa çıkarma yarım kalmıştır.
; Programın açılması için gereken dosyalardan biri yoksa (ör. virüs programı sildi) dosyalar yeniden çıkarılır.
; Klasörün toplam boyutuna bakılmaz: gereksiz bir dosya silinirse program her açılışta yeniden çıkarılırdı (v61).
!macro GerekliDosya AD
  ${IfNot} ${FileExists} "$INSTDIR\${AD}"
    StrCpy $HAZIR "0"
    StrCpy $NEDEN "$NEDEN yok:${AD}"
  ${EndIf}
!macroend
Function HazirMi
  StrCpy $HAZIR "1"
  StrCpy $NEDEN ""
  !insertmacro GerekliDosya "hazir.txt"
  !insertmacro GerekliDosya "${APP_EXECUTABLE_FILENAME}"
  !insertmacro GerekliDosya "resources\app.asar"
  !insertmacro GerekliDosya "resources.pak"
  !insertmacro GerekliDosya "icudtl.dat"
  !insertmacro GerekliDosya "ffmpeg.dll"
  !insertmacro GerekliDosya "v8_context_snapshot.bin"
  !insertmacro GerekliDosya "locales\tr.pak"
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
    ${If} ${Errors}
      StrCpy $NEDEN "$NEDEN hazir.txt-yazilamadi"
    ${Else}
      StrCpy $HAZIR "1"
    ${EndIf}
  ${Else}
    StrCpy $NEDEN "$NEDEN eksik-cikti:$0/${APP_64_UNPACKED_SIZE}KB"
  ${EndIf}
FunctionEnd

; Kalıcı klasöre çıkarır. $KOK ayarlanmış olmalı
Function KaliciCikar
  StrCpy $INSTDIR "$KOK\${UNPACK_DIR_NAME}"
  Call Cikar
  ${If} $HAZIR != "1"
    RMDir /r "$INSTDIR"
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
    ; Önceki açılışta ikinci klasör kullanıldıysa oraya bak
    StrCpy $R8 $NEDEN
    StrCpy $KOK "$PROFILE\MedulaIlacListesi\program"
    StrCpy $INSTDIR "$KOK\${UNPACK_DIR_NAME}"
    Call HazirMi
    ${If} $HAZIR != "1"
      StrCpy $KOK "$LOCALAPPDATA\MedulaIlacListesi\program"
      StrCpy $INSTDIR "$KOK\${UNPACK_DIR_NAME}"
      StrCpy $NEDEN $R8
    ${EndIf}
  ${EndIf}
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
    Call KaliciCikar
    ${If} $HAZIR != "1"
      ; Birinci klasöre yazılamadı: kullanıcı klasörü denenir
      StrCpy $KOK "$PROFILE\MedulaIlacListesi\program"
      Call KaliciCikar
    ${EndIf}
    ${If} $HAZIR != "1"
      ; Kalıcı klasörlere yazılamadı: eskisi gibi geçici klasörden çalışır, kapanınca silinir
      StrCpy $KALICI "0"
      StrCpy $INSTDIR "$PLUGINSDIR\app"
      Call Cikar
    ${EndIf}
    Banner::destroy
  ${EndIf}

  System::Call 'Kernel32::SetEnvironmentVariable(t, t)i ("PORTABLE_EXECUTABLE_DIR", "$EXEDIR").r0'
  System::Call 'Kernel32::SetEnvironmentVariable(t, t)i ("PORTABLE_EXECUTABLE_FILE", "$EXEPATH").r0'
  System::Call 'Kernel32::SetEnvironmentVariable(t, t)i ("PORTABLE_EXECUTABLE_APP_FILENAME", "${APP_FILENAME}").r0'
  ; Açılış kaydı: ne oldu ve başlatıcı kaç ms sürdü (program tanı bilgisine ekler)
  System::Call 'kernel32::GetTickCount() i .r0'
  IntOp $0 $0 - $BASLA
  StrCpy $1 "cikarildi=$R9 kalici=$KALICI ms=$0 neden=$NEDEN"
  System::Call 'Kernel32::SetEnvironmentVariable(t, t)i ("MEDULA_BASLATICI", r1).r0'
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
