const fs = require('fs-extra');
const { handleMessage } = require('../src/bot/handlers/messageHandler');
const { loadConfig } = require('../src/config');
const { initDatabase } = require('../src/database');
const { createLogger } = require('../src/utils/logger');

async function runTest() {
  console.log('Загрузка конфигурации и БД...');
  const config = loadConfig();
  createLogger(config);
  await initDatabase(config);
  
  console.log('Создание тестового сообщения...');
  const msg = {
    id: { _serialized: 'mock_voice_123' },
    from: '12345@g.us', // Групповой чат
    author: '79990000000@c.us',
    body: '',
    hasMedia: true,
    type: 'ptt', // WhatsApp voice message type
    fromMe: false,
    getContact: async () => ({ pushname: 'Тестовый Сотрудник' }),
    reply: async (text) => {
      console.log('\n==================================');
      console.log('🤖 БОТ ОТВЕТИЛ В ЧАТ:');
      console.log(text);
      console.log('==================================\n');
    },
    downloadMedia: async () => {
      console.log('Бот запрашивает скачивание аудиофайла...');
      // Подсовываем наш тестовый файл
      const data = await fs.readFile('./data/audio/test_say.aiff', 'base64');
      return {
        mimetype: 'audio/aiff',
        data: data
      };
    }
  };

  const client = {
    sendMessage: async (chatId, text) => console.log('>>> БОТ ОТПРАВИЛ В', chatId, ':', text)
  };

  console.log('--- Начинаем обработку сообщения ботом ---');
  await handleMessage(client, msg, config);
  console.log('--- Обработка завершена ---');
}

runTest().catch(console.error).finally(() => process.exit(0));
