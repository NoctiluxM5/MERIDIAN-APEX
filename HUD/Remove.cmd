@echo off
chcp 65001 >nul
"%~dp0MERIDIAN-HUD-Setup.exe" remove
set "r=%errorlevel%"
pause
exit /b %r%
