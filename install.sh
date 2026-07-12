#!/bin/bash
echo "========================================="
echo "Установка WhatsApp Cargo Bot (Mac/Linux)"
echo "========================================="

if ! command -v node &> /dev/null; then
    echo "ОШИБКА: Node.js не установлен! Установите через Homebrew: brew install node"
    exit 1
fi

if ! command -v python3 &> /dev/null && ! command -v python &> /dev/null; then
    echo "ОШИБКА: Python не установлен! Установите через Homebrew: brew install python"
    exit 1
fi

echo "Установка Node.js зависимостей..."
npm install

echo "Установка Python зависимостей..."
if command -v pip3 &> /dev/null; then
    pip3 install -r requirements.txt
else
    pip install -r requirements.txt
fi

chmod +x start.sh

echo "========================================="
echo "Установка успешно завершена!"
echo "Теперь вы можете запустить бота файлом start.sh (или через ./start.sh)"
echo "========================================="
