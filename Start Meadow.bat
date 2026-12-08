@echo off
cd /d "%~dp0"
if not exist "node_modules\electron\dist\electron.exe" (
  echo Meadow is not installed yet. Running Install.bat first...
  call Install.bat
)
start "" "%~dp0node_modules\electron\dist\electron.exe" "%~dp0."
