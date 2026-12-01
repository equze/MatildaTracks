@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo MatildaTracks - Audio Converter
where py >nul 2>nul
if not errorlevel 1 (
    set "PYTHON_CMD=py"
) else (
    set "PYTHON_CMD=python"
)

%PYTHON_CMD% --version >nul 2>nul
if errorlevel 1 (
    echo Python не найден. Установи Python 3 и включи Add Python to PATH.
    echo https://www.python.org/downloads/
    pause
    exit /b 1
)

where ffmpeg >nul 2>nul
if errorlevel 1 (
    %PYTHON_CMD% -c "import imageio_ffmpeg" >nul 2>nul
    if errorlevel 1 (
        echo Устанавливаю компонент FFmpeg...
        %PYTHON_CMD% -m pip install --user imageio-ffmpeg
        if errorlevel 1 (
            echo Не удалось установить imageio-ffmpeg.
            pause
            exit /b 1
        )
    )
)

%PYTHON_CMD% compress_audio.py
set "EXIT_CODE=%ERRORLEVEL%"
echo.
if not "%EXIT_CODE%"=="0" echo Программа завершилась с ошибкой. См. сообщение выше.
pause
exit /b %EXIT_CODE%
