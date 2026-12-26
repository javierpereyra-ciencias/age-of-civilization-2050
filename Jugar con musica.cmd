@echo off
setlocal
set "game=%~dp0Jugar.html"
set "browser="
for %%B in ("%ProgramFiles%\Google\Chrome\Application\chrome.exe" "%LocalAppData%\Google\Chrome\Application\chrome.exe" "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe") do if not defined browser if exist "%%~B" set "browser=%%~B"
if not defined browser (
  start "" "%game%"
  exit /b
)
rem Perfil exclusivo del juego. No cambia el perfil habitual del navegador.
start "" "%browser%" "--user-data-dir=%LocalAppData%\ProyectoAustral\Juego" --no-first-run --no-default-browser-check --autoplay-policy=no-user-gesture-required "--app=file:///%game:\=/%"
