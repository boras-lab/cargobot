const path = require('path');
const fs = require('fs-extra');
const cron = require('node-cron');
const { DateTime } = require('luxon');
const { generateDailyReport } = require('../services/reportService');
const { getEventCountToday, getActiveChatsToday } = require('../database');
const { getLogger } = require('../utils/logger');

function startScheduler(client, config) {
  const logger = getLogger();

  const task = cron.schedule(
    config.report.schedule,
    async () => {
      try {
        const dateLocal = DateTime.now().setZone(config.report.timezone).toISODate();
        const lang = config.report.defaultLanguage || 'ru';
        
        const activeChats = await getActiveChatsToday(dateLocal);
        
        if (activeChats.length === 0) {
          logger.info(`Автоматический отчёт: нет активных групп за ${dateLocal}. Рассылка пропущена.`);
          return;
        }

        for (const chatId of activeChats) {
          const eventCount = await getEventCountToday(dateLocal, chatId);
          if (eventCount === 0) continue; // На всякий случай

          const report = await generateDailyReport({ dateLocal, chatId, lang, config, trigger: 'auto' });
          await client.sendMessage(chatId, report);

          logger.info(
            `Автоматический отчёт отправлен: date=${dateLocal}, chatId=${chatId}, lang=${lang}, ` +
            `записей=${eventCount}`
          );
        }
      } catch (error) {
        logger.error(`Ошибка автоматического отчёта: ${error.stack || error.message}`);
      }
    },
    {
      scheduled: true,
      timezone: config.report.timezone,
    }
  );

  logger.info(`Планировщик отчётов запущен: schedule="${config.report.schedule}", timezone=${config.report.timezone}`);

  // Автоматические бэкапы БД каждый день в 03:00
  const backupTask = cron.schedule(
    '0 3 * * *',
    async () => {
      try {
        const dateLocal = DateTime.now().setZone(config.report.timezone).toISODate();
        const backupDir = path.join(config.rootDir, 'data', 'backups');
        await fs.ensureDir(backupDir);

        const dbFile = config.database.path;
        if (await fs.pathExists(dbFile)) {
          const backupFile = path.join(backupDir, `cargo_${dateLocal}.db`);
          await fs.copy(dbFile, backupFile);
          logger.info(`Бэкап БД успешно создан: ${backupFile}`);
        }
      } catch (error) {
        logger.error(`Ошибка при создании бэкапа БД: ${error.stack || error.message}`);
      }
    },
    {
      scheduled: true,
      timezone: config.report.timezone,
    }
  );

  return { reportTask: task, backupTask };
}

module.exports = {
  startScheduler,
};
