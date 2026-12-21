@echo off
cd /d "%~dp0"
if not exist node_modules\express\package.json call npm ci
if errorlevel 1 goto failed
echo Open http://127.0.0.1:4173 when TIPLY is listening.
call npm start
:failed
pause
