@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Node.js 20 or newer is required. Open Arena.html for offline play.
 pause
 exit /b 1
)
node server.cjs --open
pause
