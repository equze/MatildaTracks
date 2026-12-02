@echo off
setlocal
cd /d "%~dp0"
set "PYTHONUTF8=1"
set "PYTHONIOENCODING=utf-8"

if not exist "%~dp0start_matildatracks.py" goto missing_script

where py.exe >nul 2>nul
if not errorlevel 1 goto use_py

where python.exe >nul 2>nul
if not errorlevel 1 goto use_python

echo Python 3 was not found. Install Python 3 and run this file again.
pause
exit /b 1

:use_py
py -3 "%~dp0start_matildatracks.py"
if errorlevel 1 goto launch_error
goto stopped

:use_python
python "%~dp0start_matildatracks.py"
if errorlevel 1 goto launch_error
goto stopped

:missing_script
echo start_matildatracks.py was not found in this folder.
pause
exit /b 1

:launch_error
echo.
echo MatildaTracks could not start. Check the error message above.
pause
exit /b 1

:stopped
echo.
echo MatildaTracks server has stopped.
pause
exit /b 0
