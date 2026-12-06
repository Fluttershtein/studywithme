@echo off
chcp 65001 >nul
setlocal

rem StudyWithMe ni QUIC (HTTP/3) o'chirilgan holda ochadi.
rem Bu Windows tarmog'i yoki VPN QUIC paketlarini to'sganda yuzaga
rem keladigan "ERR_QUIC_PROTOCOL_ERROR" xatosini chetlab o'tadi.

set "SITE=https://studywithme-gsizkh.freebuff.site/"
set "PROFILE=%LocalAppData%\StudyWithMeChrome"

set "BROWSER="
set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if exist "%CHROME%" set "BROWSER=%CHROME%"
if not defined BROWSER (
  set "CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
  if exist "%CHROME%" set "BROWSER=%CHROME%"
)
if not defined BROWSER (
  set "CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe"
  if exist "%CHROME%" set "BROWSER=%CHROME%"
)
if not defined BROWSER (
  set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
  if exist "%EDGE%" set "BROWSER=%EDGE%"
)
if not defined BROWSER (
  set "EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
  if exist "%EDGE%" set "BROWSER=%EDGE%"
)

if not defined BROWSER (
  echo Chrome ham, Edge ham topilmadi.
  echo Saytni istalgan brauzerda oching: %SITE%
  pause
  exit /b 1
)

echo StudyWithMe QUIC o'chirilgan holda ochilmoqda...
echo Agar sahifa baribir ochilmasa: VPN va antivirus qalqonini vaqtincha o'chirib ko'ring.
start "" "%BROWSER%" --disable-quic --no-first-run --no-default-browser-check --user-data-dir="%PROFILE%" "%SITE%"
exit /b 0
