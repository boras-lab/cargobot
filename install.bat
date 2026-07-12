@echo off
chcp 65001 >nul
echo =========================================
echo Установка WhatsApp Cargo Bot (Windows)
echo =========================================

echo Проверка наличия Node.js...
node -v >nul 2>&1
IF %ERRORLEVEL% NEQ 0 (
    echo ОШИБКА: Node.js не установлен! Скачайте его с https://nodejs.org/ (версия LTS)
    pause
    exit /b
)

echo Проверка наличия Python...
python --version >nul 2>&1
IF %ERRORLEVEL% NEQ 0 (
    echo ОШИБКА: Python не установлен! Скачайте его с https://www.python.org/ 
    echo ВАЖНО: Обязательно поставьте галочку "Add Python to PATH" при установке!
    pause
    exit /b
)

echo Проверка наличия FFmpeg...
ffmpeg -version >nul 2>&1
IF %ERRORLEVEL% NEQ 0 (
    echo ВНИМАНИЕ: FFmpeg не установлен в системе глобально.
    echo Не переживайте, бот использует встроенный ffmpeg-static, но лучше установить FFmpeg для Windows, если будут проблемы со звуком.
)

echo.
echo Установка Node.js зависимостей (ожидайте)...
call npm install

echo.
echo Установка Python зависимостей (ожидайте)...
call pip install -r requirements.txt

echo.
echo =========================================
echo Установка успешно завершена! 
echo Теперь вы можете запустить бота файлом start.bat
echo =========================================
pause
