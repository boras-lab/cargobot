const { DateTime } = require('luxon');
const { getCargoEventsByDate, getStatsByDate, insertDailyReport, nowPair } = require('../database');
const { actionLabel, actionEmoji, sourceEmoji } = require('../utils/language');

function formatNumber(value) {
  if (Number.isInteger(value)) return String(value);
  return String(Number(value.toFixed(2)));
}

function formatDateHuman(dateLocal, lang) {
  const dt = DateTime.fromISO(dateLocal, { zone: 'Asia/Almaty' });
  return dt.setLocale(lang === 'kk' ? 'kk' : 'ru').toFormat('dd.MM.yyyy');
}

function groupStats(events, action) {
  const selected = events.filter((event) => event.action === action);
  const byUnit = new Map();

  for (const event of selected) {
    const key = event.unit || 'шт';
    byUnit.set(key, (byUnit.get(key) || 0) + Number(event.quantity || 0));
  }

  if (selected.length === 0) return { count: 0, text: '0' };

  const quantities = [...byUnit.entries()]
    .map(([unit, total]) => `${formatNumber(total)} ${unit}`)
    .join(', ');

  return { count: selected.length, text: quantities };
}

function buildItemStats(stats) {
  const itemMap = new Map();

  for (const row of stats) {
    const key = row.item;
    if (!itemMap.has(key)) {
      itemMap.set(key, { accepted: [], sent: [] });
    }
    const entry = itemMap.get(key);
    const label = `${formatNumber(row.total_quantity)} ${row.unit}`;
    if (row.action === 'accepted') {
      entry.accepted.push(label);
    } else if (row.action === 'sent') {
      entry.sent.push(label);
    }
  }

  return itemMap;
}

async function generateDailyReport({ dateLocal, chatId, lang = 'ru', config, trigger = 'manual' }) {
  const events = await getCargoEventsByDate(dateLocal, chatId, false);
  const accepted = groupStats(events, 'accepted');
  const sent = groupStats(events, 'sent');
  const dateText = formatDateHuman(dateLocal, lang);
  const includeSource = config.report.includeSource !== false;
  const groupByItem = config.report.groupByItem !== false;

  let report;

  if (lang === 'kk') {
    report = buildReportKk({
      events, accepted, sent, dateText, includeSource, groupByItem, dateLocal, config,
    });
  } else {
    report = buildReportRu({
      events, accepted, sent, dateText, includeSource, groupByItem, dateLocal, config,
    });
  }

  // Сохранение отчёта в БД
  if (config.report.saveToDb !== false) {
    try {
      const { utc, local } = nowPair(config.report.timezone);
      await insertDailyReport({
        dateLocal,
        language: lang,
        reportText: report,
        eventCount: events.length,
        sentAtUtc: utc.toISO(),
        sentAtLocal: local.toISO(),
        trigger,
      });
    } catch (_) {
      // Не блокируем отправку отчёта из-за ошибки сохранения
    }
  }

  return report;
}

function buildReportRu({ events, accepted, sent, dateText, includeSource, groupByItem, dateLocal, config }) {
  const lines = [];
  lines.push('📦 Ежедневный отчёт по грузам');
  lines.push(`📅 Дата: ${dateText}`);
  lines.push('─────────────────────────');

  if (events.length === 0) {
    lines.push('');
    lines.push('За сегодня активных записей нет.');
  } else {
    lines.push('');
    lines.push('📋 Записи:');
    lines.push('');

    events.forEach((event, index) => {
      const num = index + 1;
      const emoji = actionEmoji(event.action);
      const src = includeSource ? ` ${sourceEmoji(event.source)}` : '';
      lines.push(
        `${num}. [ID: ${event.id}] [${event.time_local}] ${emoji} ${actionLabel(event.action, 'ru')}: ` +
        `${formatNumber(Number(event.quantity))} ${event.unit} ${event.item}` +
        ` — ${event.author_name || event.author_id || 'неизвестно'}${src}`
      );
    });
  }

  lines.push('');
  lines.push('─────────────────────────');
  lines.push('📊 Итоговая статистика:');
  lines.push(`📥 Принято: ${accepted.text} (${accepted.count} записей)`);
  lines.push(`📤 Отправлено: ${sent.text} (${sent.count} записей)`);

  if (groupByItem && events.length > 0) {
    lines.push('');
    lines.push('📦 По товарам:');
    const itemMap = buildItemStatsSync(events);
    for (const [item, data] of itemMap) {
      const parts = [];
      if (data.accepted.length > 0) parts.push(`📥 ${data.accepted.join(', ')}`);
      if (data.sent.length > 0) parts.push(`📤 ${data.sent.join(', ')}`);
      lines.push(`  • ${item}: ${parts.join(' | ')}`);
    }
  }

  if (config.report.askAfterReport) {
    lines.push('');
    lines.push('─────────────────────────');
    lines.push('Всё верно? Нужно что-то удалить? Для удаления: /delete ID');
  }

  return lines.join('\n');
}

function buildReportKk({ events, accepted, sent, dateText, includeSource, groupByItem, dateLocal, config }) {
  const lines = [];
  lines.push('📦 Күнделікті жүк есебі');
  lines.push(`📅 Күні: ${dateText}`);
  lines.push('─────────────────────────');

  if (events.length === 0) {
    lines.push('');
    lines.push('Бүгін белсенді жазбалар жоқ.');
  } else {
    lines.push('');
    lines.push('📋 Жазбалар:');
    lines.push('');

    events.forEach((event, index) => {
      const num = index + 1;
      const emoji = actionEmoji(event.action);
      const src = includeSource ? ` ${sourceEmoji(event.source)}` : '';
      lines.push(
        `${num}. [ID: ${event.id}] [${event.time_local}] ${emoji} ${actionLabel(event.action, 'kk')}: ` +
        `${formatNumber(Number(event.quantity))} ${event.unit} ${event.item}` +
        ` — ${event.author_name || event.author_id || 'белгісіз'}${src}`
      );
    });
  }

  lines.push('');
  lines.push('─────────────────────────');
  lines.push('📊 Итог статистика:');
  lines.push(`📥 Қабылданды: ${accepted.text} (${accepted.count} жазба)`);
  lines.push(`📤 Жіберілді: ${sent.text} (${sent.count} жазба)`);

  if (groupByItem && events.length > 0) {
    lines.push('');
    lines.push('📦 Тауарлар бойынша:');
    const itemMap = buildItemStatsSync(events);
    for (const [item, data] of itemMap) {
      const parts = [];
      if (data.accepted.length > 0) parts.push(`📥 ${data.accepted.join(', ')}`);
      if (data.sent.length > 0) parts.push(`📤 ${data.sent.join(', ')}`);
      lines.push(`  • ${item}: ${parts.join(' | ')}`);
    }
  }

  if (config.report.askAfterReport) {
    lines.push('');
    lines.push('─────────────────────────');
    lines.push('Бәрі дұрыс па? Бір нәрсені өшіру керек пе? Өшіру үшін: /delete ID');
  }

  return lines.join('\n');
}

function buildItemStatsSync(events) {
  const itemMap = new Map();

  for (const event of events) {
    const key = event.item;
    if (!itemMap.has(key)) {
      itemMap.set(key, { accepted: [], sent: [] });
    }
    const entry = itemMap.get(key);
    const label = `${formatNumber(Number(event.quantity))} ${event.unit}`;
    if (event.action === 'accepted') {
      entry.accepted.push(label);
    } else if (event.action === 'sent') {
      entry.sent.push(label);
    }
  }

  // Агрегировать одинаковые единицы
  const result = new Map();
  for (const [item, data] of itemMap) {
    result.set(item, {
      accepted: aggregateUnits(data.accepted),
      sent: aggregateUnits(data.sent),
    });
  }

  return result;
}

function aggregateUnits(labels) {
  if (labels.length === 0) return [];
  const unitTotals = new Map();
  for (const label of labels) {
    const match = label.match(/^([\d.,]+)\s+(.+)$/);
    if (match) {
      const qty = Number(match[1].replace(',', '.'));
      const unit = match[2];
      unitTotals.set(unit, (unitTotals.get(unit) || 0) + qty);
    }
  }
  return [...unitTotals.entries()].map(([unit, total]) => `${formatNumber(total)} ${unit}`);
}

function getTodayLocal(config) {
  return DateTime.now().setZone(config.report.timezone).toISODate();
}

function getYesterdayLocal(config) {
  return DateTime.now().setZone(config.report.timezone).minus({ days: 1 }).toISODate();
}

module.exports = {
  generateDailyReport,
  getTodayLocal,
  getYesterdayLocal,
};
