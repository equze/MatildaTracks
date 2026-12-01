@echo off
chcp 65001 >nul
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (
  py -3 start_matildatracks.py
  if not errorlevel 1 goto :eof
)
where python >nul 2>nul
if %errorlevel%==0 (
  python start_matildatracks.py
  if not errorlevel 1 goto :eof
)
where powershell >nul 2>nul
if %errorlevel%==0 (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start_matildatracks.ps1"
  goto :eof
)
echo Не найден Python или PowerShell. На обычной Windows PowerShell уже установлен.
pause
