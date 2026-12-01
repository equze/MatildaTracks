@echo off
chcp 65001 >nul
set PYTHONUTF8=1
set PYTHONIOENCODING=utf-8
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (
  py -3 genius_importer.py
) else (
  where python >nul 2>nul
  if %errorlevel%==0 (
    python genius_importer.py
  ) else (
    echo Python 3 не найден. Установи Python и повтори запуск.
  )
)
echo.
pause
