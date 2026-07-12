const { DateTime } = require('luxon');
const { MessageMedia } = require('whatsapp-web.js');
const { saveCargoFromText } = require('../../services/cargoService');
const { generateDailyReport, getTodayLocal, getYesterdayLocal } = require('../../services/reportService');
const { exportMonthToExcel } = require('../../services/exportService');
const { softDeleteCargoEvent, getEventCountToday, getLastEventTime, getCargoEventsByDate, getLastActiveEventByUser } = require('../../database');
const { actionLabel, detectLanguage, formatMessage } = require('../../utils/language');
const { getLogger } = require('../../utils/logger');
const { handleVoiceMessage, looksLikeVoiceMessage } = require('./voiceHandler');

async function buildMessageContext(msg) {
  let contactName = null;
  let authorId = msg.author || msg.from;

  try {
    const contact = await msg.getContact();
    contactName = contact.pushname || contact.name || contact.shortName || contact.number || null;
    authorId = contact.id?._serialized || authorId;
  } catch (_) {
    // Если WhatsApp не отдал контакт, оставляем технический ID.
  }

  return {
    messageId: msg.id?._serialized || msg.id?.id || null,
    chatId: msg.from,
    authorId,
    authorName: contactName,
  };
}

function isTargetGroupMessage(msg, config) {
  // Разрешаем обработку сообщений из любых WhatsApp-групп
  return msg.from.endsWith('@g.us');
}

function parseReportLanguage(body, fallback) {
  const normalized = body.toLowerCase().trim();
  if (normalized.includes(' kk') || normalized.includes(' kz') || normalized.includes(' қазақ')) return 'kk';
  if (normalized.includes(' ru') || normalized.includes(' рус')) return 'ru';
  return fallback || detectLanguage(body);
}

function isYesterdayRequest(body) {
  const lower = body.toLowerCase().trim();
  return lower.includes('yesterday') || lower.includes('вчера') || lower.includes('кеше');
}

async function isUserAdmin(msg, config, authorId) {
  if (config.bot.admins && config.bot.admins.includes(authorId)) {
    return true;
  }
  
  try {
    const chat = await msg.getChat();
    if (chat.isGroup) {
      const participant = chat.participants.find(p => p.id._serialized === authorId);
      if (participant && (participant.isAdmin || participant.isSuperAdmin)) {
        return true;
      }
    }
  } catch (error) {
    // Игнорируем ошибку получения чата
  }

  return false;
}

async function tryHandleCommand(client, msg, config, body) {
  const logger = getLogger();
  const lang = parseReportLanguage(body, config.report.defaultLanguage || 'ru');
  const context = await buildMessageContext(msg);

  if (/^(?:\/help|помощь|көмек|справка)(?:\s|$)/iu.test(body)) {
    await msg.reply(formatMessage(lang, 'help'));
    return true;
  }

  if (/^(?:\/status|статус|что там|қанша|итог)(?:\s|$)/iu.test(body)) {
    const isAdmin = await isUserAdmin(msg, config, context.authorId);
    if (!isAdmin) {
      await msg.reply(formatMessage(lang, 'notAdmin', { authorId: context.authorId }));
      return true;
    }
    const dateLocal = getTodayLocal(config);
    const count = await getEventCountToday(dateLocal, msg.from);
    const lastTime = await getLastEventTime(dateLocal, msg.from);
    const dateText = DateTime.fromISO(dateLocal, { zone: config.report.timezone })
      .setLocale(lang === 'kk' ? 'kk' : 'ru')
      .toFormat('dd.MM.yyyy');

    if (count > 0) {
      await msg.reply(formatMessage(lang, 'statusInfo', {
        date: dateText,
        count,
        lastTime: lastTime || '—',
      }));
    } else {
      await msg.reply(formatMessage(lang, 'statusEmpty', { date: dateText }));
    }

    logger.info(`Команда статус: date=${dateLocal}, count=${count}`);
    return true;
  }

  if (/^(?:\/report|(?:дай\s+)?отчет|есеп)(?:\s|$)/iu.test(body)) {
    const isAdmin = await isUserAdmin(msg, config, context.authorId);
    if (!isAdmin) {
      await msg.reply(formatMessage(lang, 'notAdmin', { authorId: context.authorId }));
      return true;
    }
    const yesterday = isYesterdayRequest(body);
    const dateLocal = yesterday ? getYesterdayLocal(config) : getTodayLocal(config);
    const report = await generateDailyReport({ dateLocal, chatId: msg.from, lang, config, trigger: 'manual' });
    await client.sendMessage(msg.from, report);
    logger.info(`Ручной отчёт отправлен: date=${dateLocal}, chatId=${msg.from}, lang=${lang}, yesterday=${yesterday}`);
    return true;
  }

  if (/^(?:\/export|выгрузи|экспорт|скачать отчет)(?:\s|$)/iu.test(body)) {
    const isAdmin = await isUserAdmin(msg, config, context.authorId);
    if (!isAdmin) {
      await msg.reply(formatMessage(lang, 'notAdmin', { authorId: context.authorId }));
      return true;
    }
    const match = body.match(/(?:\/export|выгрузи|экспорт|скачать отчет)(?:\s+(?:за\s+)?(\d{2}\.\d{4}))?(?:\s|$)/iu);
    const dateLocal = getTodayLocal(config);
    const [currYear, currMonth] = dateLocal.split('-');
    
    let yearMonth = `${currYear}-${currMonth}`;
    if (match) {
      const [m, y] = match[1].split('.');
      yearMonth = `${y}-${m}`;
    }

    await msg.reply('⏳ Формирую отчет, подождите...');
    const excelPath = await exportMonthToExcel(yearMonth, msg.from, config);
    if (!excelPath) {
      await msg.reply(formatMessage(lang, 'exportEmpty'));
      return true;
    }

    const media = MessageMedia.fromFilePath(excelPath);
    await client.sendMessage(msg.from, media, { sendMediaAsDocument: true, caption: `Отчет за ${yearMonth}` });
    logger.info(`Экспорт отправлен: chatId=${msg.from}, month=${yearMonth}`);
    return true;
  }

  const deleteRegex = /^(?:\/delete|удали(?:ть)?|отмени|өшір(?:у)?|оширу)(?:\s+(\d+|[а-яәіңғүұқө]+))?$|^(\d+|[а-яәіңғүұқө]+)(?:-?[дт][иіы])?\s+(?:өшір(?:у)?|оширу|удали(?:ть)?|отмени)$/iu;
  if (deleteRegex.test(body)) {
    const match = body.match(deleteRegex);
    
    const wordToNumber = {
      'один': 1, 'одна': 1, 'одну': 1, 'первую': 1, 'первый': 1, 'бір': 1, 'бірінші': 1, 'біріншісін': 1, 'біреуін': 1,
      'два': 2, 'две': 2, 'вторую': 2, 'второй': 2, 'екі': 2, 'екінші': 2, 'екіншісін': 2, 'екеуін': 2,
      'три': 3, 'третью': 3, 'третий': 3, 'үш': 3, 'үшінші': 3, 'үшіншісін': 3,
      'четыре': 4, 'четвертую': 4, 'четвертый': 4, 'төрт': 4, 'төртінші': 4,
      'пять': 5, 'пятую': 5, 'пятый': 5, 'бес': 5, 'бесінші': 5,
      'шесть': 6, 'шестую': 6, 'шестой': 6, 'алты': 6, 'алтыншы': 6,
      'семь': 7, 'седьмую': 7, 'седьмой': 7, 'жеті': 7, 'жетінші': 7,
      'восемь': 8, 'восьмую': 8, 'восьмой': 8, 'сегіз': 8, 'сегізінші': 8,
      'девять': 9, 'девятую': 9, 'девятый': 9, 'тоғыз': 9, 'тоғызыншы': 9,
      'десять': 10, 'десятую': 10, 'десятый': 10, 'он': 10, 'оныншы': 10,
    };

    let targetId = null;
    const dateLocal = getTodayLocal(config);

    if (match[1] || match[2]) {
      let reqNum = parseInt(match[1] || match[2], 10);
      if (isNaN(reqNum)) {
        const word = (match[1] || match[2]).toLowerCase();
        reqNum = wordToNumber[word];
      }
      if (!reqNum) return false;

      const events = await getCargoEventsByDate(dateLocal, msg.from, false);
      if (reqNum > 0 && reqNum <= events.length) {
        targetId = events[reqNum - 1].id;
      } else {
        targetId = reqNum; // Fallback to raw DB ID just in case
      }
    } else {
      // Пользователь просто написал "удалить", отменяем его последнюю запись
      const lastEvent = await getLastActiveEventByUser(dateLocal, msg.from, context.authorId);
      if (!lastEvent) {
        await msg.reply('⚠️ За сегодня от вас нет записей, которые можно отменить.');
        return true;
      }
      targetId = lastEvent.id;
    }

    const isAdmin = await isUserAdmin(msg, config, context.authorId);
    if (!isAdmin) {
      await msg.reply(formatMessage(lang, 'notAdmin', { authorId: context.authorId }));
      return true;
    }

    const changes = await softDeleteCargoEvent(
      targetId,
      context.authorName || context.authorId,
      'deleted_by_whatsapp_command',
      config.report.timezone
    );

    if (changes > 0) {
      await msg.reply(formatMessage(lang, 'deleted', { id: targetId }));
      logger.info(`Запись удалена: id=${targetId}, by=${context.authorName || context.authorId}`);
    } else {
      await msg.reply(formatMessage(lang, 'deleteNotFound', { id: targetId }));
    }
    return true;
  }

  // Если это не команда, возвращаем false, чтобы сообщение обработалось как грузовая запись
  return false;
}

async function handleTextCargoMessage(msg, config) {
  const logger = getLogger();
  const text = (msg.body || '').trim();
  const context = await buildMessageContext(msg);
  const result = await saveCargoFromText({
    text,
    message: context,
    source: 'text',
    config,
  });

  if (!result.success) {
    await msg.reply(formatMessage(result.parsed.language, 'parseFailed'));
    logger.info(`Текст не распознан как грузовая операция: "${text}"`);
    return;
  }

  await msg.reply(formatMessage(result.parsed.language, 'saved', {
    id: result.id,
    action: actionLabel(result.parsed.action, result.parsed.language),
    quantity: result.parsed.quantity,
    unit: result.parsed.unit,
    item: result.parsed.item,
  }));

  logger.info(`Сохранена текстовая запись: id=${result.id}, text="${text}"`);
}

async function handleMessage(client, msg, config) {
  const logger = getLogger();

  try {
    if (config.bot.ignoreOwnMessages && msg.fromMe) return;

    if (!isTargetGroupMessage(msg, config)) {
      return;
    }

    const body = (msg.body || '').trim();

    if (body) {
      const handledAsCommand = await tryHandleCommand(client, msg, config, body);
      if (handledAsCommand) return;
    }

    if (looksLikeVoiceMessage(msg)) {
      await handleVoiceMessage(client, msg, config, buildMessageContext);
      return;
    }

    if (body) {
      await handleTextCargoMessage(msg, config);
      return;
    }

    logger.info(`Сообщение пропущено: type=${msg.type}, hasMedia=${msg.hasMedia}`);
  } catch (error) {
    logger.error(`Ошибка обработки сообщения: ${error.stack || error.message}`);
    try {
      const lang = detectLanguage(msg.body || '');
      await msg.reply(lang === 'kk' ? '⚠️ Қате пайда болды. Кейінірек қайталап көріңіз.' : '⚠️ Произошла ошибка. Попробуйте ещё раз.');
    } catch (_) {
      // Не падаем, если даже ответить не удалось.
    }
  }
}

module.exports = {
  handleMessage,
  buildMessageContext,
};
