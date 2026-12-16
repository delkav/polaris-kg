@echo off
cd /d "%~dp0"
if not exist node_modules\.bin\vite.cmd (
  call npm ci
  if errorlevel 1 goto fail
)
call npm run build
if errorlevel 1 goto fail
call node_modules\.bin\vite.cmd preview --host localhost --port 4173 --strictPort --open
:fail
pause
