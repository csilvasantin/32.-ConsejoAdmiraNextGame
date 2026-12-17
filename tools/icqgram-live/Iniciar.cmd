@echo off
setlocal
set "ENV_DIR=%LOCALAPPDATA%\ICQGram-Live\venv"
if not exist "%ENV_DIR%\Scripts\python.exe" python -m venv "%ENV_DIR%"
if errorlevel 1 goto error
"%ENV_DIR%\Scripts\python.exe" -m pip install --disable-pip-version-check -q -r "%~dp0requirements.txt"
if errorlevel 1 goto error
"%ENV_DIR%\Scripts\python.exe" -B "%~dp0live.py"
if not errorlevel 1 exit /b 0
:error
echo No se pudo iniciar Live. Revisa Python, la conexion y los datos de Telegram.
pause
