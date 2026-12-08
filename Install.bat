@echo off
cd /d "%~dp0"
echo Installing Meadow (needs Node.js from https://nodejs.org)...
call npm install
echo.
echo Done. Double-click "Start Meadow.bat" to open Meadow.
pause
