FROM node:18-bullseye-slim

# Установка системных зависимостей для сборки, аудио (ffmpeg) и Python
RUN apt-get update && apt-get install -y \
    python3 \
    python3-pip \
    python3-venv \
    ffmpeg \
    wget \
    unzip \
    ca-certificates \
    libnss3 \
    libxss1 \
    libasound2 \
    libatk-bridge2.0-0 \
    libgtk-3-0 \
    && rm -rf /var/lib/apt/lists/*

# Создаем рабочую директорию
WORKDIR /app

# Копируем package.json и устанавливаем Node.js зависимости
COPY package*.json ./
RUN npm ci

# Устанавливаем Python-зависимости
# Используем venv, чтобы избежать предупреждений о глобальной установке pip
RUN python3 -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Копируем исходный код бота
COPY . .

# Даем права на выполнение скрипту скачивания моделей
RUN chmod +x scripts/download_models.sh

# Запуск приложения
CMD ["npm", "start"]
