@echo off
cd /d "%~dp0"
if not exist node_modules\.bin\vite.cmd (
 call npm ci
 if errorlevel 1 goto fail
)
call npm run android
if errorlevel 1 goto fail
call npx cap open android
:fail
pause
