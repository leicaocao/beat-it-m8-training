@echo off
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0Install-ForeverBossBars.ps1" -Pull %*
set "exitCode=%errorlevel%"
echo.
pause
exit /b %exitCode%
