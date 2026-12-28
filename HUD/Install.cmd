@echo off
chcp 65001 >nul
"%~dp0MERIDIAN-HUD-Setup.exe" install
set "r=%errorlevel%"
pause
exit /b %r%
