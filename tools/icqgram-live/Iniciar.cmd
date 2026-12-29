@echo off
setlocal EnableExtensions
rem ICQGram Live - arranque del conector local.
rem Si se abre desde dentro del zip (Windows lo extrae solo a una carpeta temporal y deja fuera
rem requirements.txt), busca icqgram-live.zip en Descargas, lo extrae entero en
rem %LOCALAPPDATA%\AdmiraNeXT\ICQGram-Live y sigue desde ahi.
set "ORIGEN=%~dp0"
set "DESTINO=%LOCALAPPDATA%\AdmiraNeXT\ICQGram-Live"
set "ENZIP="
if not exist "%ORIGEN%requirements.txt" set "ENZIP=1"
echo "%ORIGEN%" | find /i ".zip" >nul && set "ENZIP=1"
if defined ENZIP goto desdezip
goto preparar

:desdezip
echo ICQGram Live se ha abierto desde dentro del zip. Lo instalo en %DESTINO% ...
if exist "%DESTINO%\requirements.txt" if exist "%DESTINO%\live.py" goto instalado
set "ZIP="
call :buscarzip "%USERPROFILE%\Downloads"
if not defined ZIP call :buscarzip "%USERPROFILE%\Descargas"
if not defined ZIP call :buscarzip "%USERPROFILE%\OneDrive\Downloads"
if not defined ZIP call :buscarzip "%USERPROFILE%\OneDrive\Descargas"
if not defined ZIP goto sinzip
set "TMPX=%TEMP%\icqgram-live-extraer-%RANDOM%%RANDOM%"
mkdir "%TMPX%" >nul 2>&1
powershell -NoProfile -ExecutionPolicy Bypass -Command "Expand-Archive -LiteralPath $env:ZIP -DestinationPath $env:TMPX -Force"
if errorlevel 1 goto sinsacar
set "CARPETA="
if exist "%TMPX%\ICQGram-Live\requirements.txt" set "CARPETA=%TMPX%\ICQGram-Live"
if not defined CARPETA if exist "%TMPX%\requirements.txt" set "CARPETA=%TMPX%"
if not defined CARPETA goto sinsacar
if not exist "%DESTINO%" mkdir "%DESTINO%" >nul 2>&1
copy /y "%CARPETA%\*" "%DESTINO%\" >nul
rmdir /s /q "%TMPX%" >nul 2>&1
if not exist "%DESTINO%\requirements.txt" goto sinsacar

:instalado
set "ORIGEN=%DESTINO%\"
echo Listo: %DESTINO%
goto preparar

:buscarzip
if exist "%~1\icqgram-live.zip" set "ZIP=%~1\icqgram-live.zip"
exit /b 0

:sinzip
echo.
echo No encuentro icqgram-live.zip en Descargas, asi que no puedo completar el conector.
echo Lo mas facil: en Win95, ICQGram, Live, pulsa "Instalar Live (1 paso)", pega la linea en Win+R y pulsa Intro.
echo O descomprime el zip entero (boton derecho, Extraer todo) y abre Iniciar.cmd desde la carpeta extraida.
goto error

:sinsacar
echo.
echo No se pudo descomprimir "%ZIP%". Descomprimelo con boton derecho, Extraer todo, o usa "Instalar Live (1 paso)".
if exist "%TMPX%" rmdir /s /q "%TMPX%" >nul 2>&1
goto error

:preparar
rem Entorno: el del instalador de un paso si existe; si no, el de siempre; si no hay ninguno, se crea junto al conector.
set "ENV_DIR=%DESTINO%\venv"
if exist "%ENV_DIR%\Scripts\python.exe" goto entorno
set "ENV_DIR=%LOCALAPPDATA%\ICQGram-Live\venv"
if exist "%ENV_DIR%\Scripts\python.exe" goto entorno
set "ENV_DIR=%DESTINO%\venv"
:entorno
set "PYEXE="
if exist "%LOCALAPPDATA%\Programs\Python\Python312\python.exe" set "PYEXE=%LOCALAPPDATA%\Programs\Python\Python312\python.exe"
if not defined PYEXE set "PYEXE=python"
if not exist "%ENV_DIR%\Scripts\python.exe" "%PYEXE%" -m venv "%ENV_DIR%"
if errorlevel 1 goto error
"%ENV_DIR%\Scripts\python.exe" -m pip install --disable-pip-version-check -q -r "%ORIGEN%requirements.txt"
if errorlevel 1 goto error
"%ENV_DIR%\Scripts\python.exe" -B "%ORIGEN%live.py"
if not errorlevel 1 exit /b 0
:error
echo No se pudo iniciar Live. Revisa Python, la conexion y los datos de Telegram.
pause
