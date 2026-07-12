const path = require('path');
const fs = require('fs-extra');
const exceljs = require('exceljs');
const { getCargoEventsByMonth } = require('../database');
const { actionLabel } = require('../utils/language');
const { getLogger } = require('../utils/logger');

async function exportMonthToExcel(yearMonth, chatId, config) {
  const logger = getLogger();
  const events = await getCargoEventsByMonth(yearMonth, chatId);
  
  if (!events || events.length === 0) {
    return null;
  }

  const workbook = new exceljs.Workbook();
  workbook.creator = 'Cargo Bot';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet(`Отчет ${yearMonth}`);

  sheet.columns = [
    { header: 'ID', key: 'id', width: 10 },
    { header: 'Дата', key: 'date', width: 15 },
    { header: 'Время', key: 'time', width: 10 },
    { header: 'Действие', key: 'action', width: 15 },
    { header: 'Кол-во', key: 'quantity', width: 10 },
    { header: 'Единица', key: 'unit', width: 15 },
    { header: 'Товар', key: 'item', width: 20 },
    { header: 'Источник', key: 'source', width: 10 },
    { header: 'Автор', key: 'author', width: 25 },
    { header: 'Язык', key: 'language', width: 10 },
  ];

  // Стилизуем заголовок
  sheet.getRow(1).font = { bold: true };
  sheet.getRow(1).alignment = { vertical: 'middle', horizontal: 'center' };

  for (const event of events) {
    sheet.addRow({
      id: event.id,
      date: event.date_local,
      time: event.time_local,
      action: actionLabel(event.action, event.language),
      quantity: event.quantity,
      unit: event.unit,
      item: event.item,
      source: event.source === 'voice' ? 'Голос' : 'Текст',
      author: event.author_name || event.author_id,
      language: event.language,
    });
  }

  const exportDir = path.join(config.rootDir, 'data', 'exports');
  await fs.ensureDir(exportDir);

  const filePath = path.join(exportDir, `cargo_export_${yearMonth}.xlsx`);
  await workbook.xlsx.writeFile(filePath);
  
  logger.info(`Экспорт завершен: ${filePath}`);
  return filePath;
}

module.exports = {
  exportMonthToExcel,
};
