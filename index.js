const fs = require('fs-extra');
const { loadConfig } = require('./src/config');
const { createLogger } = require('./src/utils/logger');
const { initDatabase, closeDatabase } = require('./src/database');
const { createWhatsAppClient } = require('./src/bot/client');
const { handleMessage } = require('./src/bot/handlers/messageHandler');
const { startScheduler } = require('./src/bot/scheduler');

const BOT_VERSION = '1.1.0';

async function main() {
  const config = loadConfig();
  const logger = createLogger(config);

  logger.info(`WhatsApp Cargo Bot v${BOT_VERSION} запускается...`);
  logger.info(`Часовой пояс: ${config.report.timezone}`);
  logger.info(`Расписание отчёта: ${config.report.schedule}`);
  logger.info(`Язык по умолчанию: ${config.report.defaultLanguage}`);

  await fs.ensureDir(config.audio.dir);
  await fs.ensureDir(config.audio.wavDir);

  await initDatabase(config);
  logger.info('SQLite база данных готова.');

  const client = createWhatsAppClient(config);

  client.on('message', async (msg) => {
    await handleMessage(client, msg, config);
  });

  client.on('ready', () => {
    startScheduler(client, config);
  });

  async function gracefulShutdown(signal) {
    logger.info(`Получен ${signal}. Завершение работы...`);
    try {
      await client.destroy();
      logger.info('WhatsApp клиент остановлен.');
    } catch (err) {
      logger.error(`Ошибка при остановке WhatsApp клиента: ${err.message}`);
    }
    await closeDatabase();
    logger.info('База данных закрыта. До свидания!');
    process.exit(0);
  }

  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

  process.on('unhandledRejection', (reason) => {
    logger.error(`Unhandled Rejection: ${reason?.stack || reason}`);
  });

  process.on('uncaughtException', (error) => {
    logger.error(`Uncaught Exception: ${error.stack || error.message}`);
  });

  await client.initialize();
}

main().catch((error) => {
  console.error('Критическая ошибка запуска:', error);
  process.exit(1);
});
