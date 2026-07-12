const KAZAKH_CHARS = /[әғқңөұүһіӘҒҚҢӨҰҮҺІ]/;

const kkWords = [
  'қабылдады', 'қабылданды', 'алынды', 'жіберді', 'жөнелтті', 'берілді',
  'қорап', 'жәшік', 'дана', 'жүк', 'есеп', 'өшіру', 'өшір', 'дұрыс',
  'жүктеді', 'тасымалдады', 'тапсырылды', 'шығарды', 'алып', 'кетті',
];

const ruWords = [
  'приняли', 'принято', 'получили', 'получено', 'отправили', 'выдали',
  'коробка', 'коробок', 'ящик', 'паллет', 'груз', 'отчет', 'удалить', 'верно',
  'загрузили', 'доставлено', 'отгрузили', 'вывезли', 'увезли', 'пришло',
];

function countMatches(text, words) {
  const lower = (text || '').toLowerCase();
  return words.reduce((sum, word) => (lower.includes(word) ? sum + 1 : sum), 0);
}

function detectLanguage(text) {
  if (!text || typeof text !== 'string') return 'ru';

  if (KAZAKH_CHARS.test(text)) return 'kk';

  const kkScore = countMatches(text, kkWords);
  const ruScore = countMatches(text, ruWords);

  if (kkScore > ruScore) return 'kk';
  return 'ru';
}

function actionLabel(action, lang) {
  const labels = {
    ru: {
      accepted: 'Принято',
      sent: 'Отправлено',
      unknown: 'Не определено',
    },
    kk: {
      accepted: 'Қабылданды',
      sent: 'Жіберілді',
      unknown: 'Анықталмады',
    },
  };
  return (labels[lang] || labels.ru)[action] || (labels[lang] || labels.ru).unknown;
}

function actionEmoji(action) {
  if (action === 'accepted') return '📥';
  if (action === 'sent') return '📤';
  return '❓';
}

function sourceEmoji(source) {
  if (source === 'voice') return '🎙️';
  return '📝';
}

const messages = {
  ru: {
    saved: '✅ Запись сохранена.\nID: {id}\nДействие: {action}\nКоличество: {quantity} {unit}\nТовар: {item}\n\nДля отмены напишите: удалить',
    savedVoice: '🎙️ Распознано: "{text}"\n\n✅ Запись сохранена.\nID: {id}\nДействие: {action}\nКоличество: {quantity} {unit}\nТовар: {item}\n\nДля отмены напишите: удалить',
    parseFailed: '⚠️ Не смог понять грузовую операцию. Напишите, например: "Приняли 10 коробок кабеля" или "Отправили 5 паллет плитки".',
    voiceParseFailed: '🎙️ Распознано: "{text}"\n\n⚠️ Не смог понять грузовую операцию. Отправьте сообщение ещё раз более чётко или напишите текстом.',
    voiceNotRecognized: '⚠️ Не удалось распознать голосовое сообщение. Попробуйте сказать короче и чётче или отправьте текстом.',
    mediaDownloadFailed: '⚠️ Не удалось скачать голосовое сообщение. Возможно, файл уже недоступен в WhatsApp.',
    deleted: '✅ Запись ID {id} удалена из отчётов.',
    deleteNotFound: '⚠️ Активная запись ID {id} не найдена.',
    deleteUsage: 'Команда удаления: /delete ID\nНапример: /delete 15',
    unknownCommand: 'Неизвестная команда. Напишите /help.',
    help: 'Команды:\n/report — отчёт за сегодня\n/report ru — отчёт на русском\n/report kk — есеп қазақ тілінде\n/report yesterday — отчёт за вчера\n/status — статус бота и записей за сегодня\n/delete ID — удалить запись из отчёта\n/help — справка\n\nПример записи: Приняли 10 коробок кабеля',
    groupNotConfigured: 'Бот ещё не настроен: не указан WHATSAPP_GROUP_ID.',
    statusInfo: '📊 Статус бота\n─────────────\n📅 Дата: {date}\n📝 Записей за сегодня: {count}\n🕐 Последняя запись: {lastTime}\n✅ Бот работает',
    statusEmpty: '📊 Статус бота\n─────────────\n📅 Дата: {date}\n📝 Записей за сегодня: 0\n✅ Бот работает, записей пока нет',
    reportSaved: '💾 Отчёт сохранён в архив.',
    notAdmin: '⛔ У вас нет прав для выполнения этой команды.\nВаш ID: {authorId}\nДобавьте его в файл config.yaml в блок admins, чтобы получить доступ.',
    exportEmpty: '❌ Нет данных за указанный месяц.',
  },
  kk: {
    saved: '✅ Жазба сақталды.\nID: {id}\nӘрекет: {action}\nСаны: {quantity} {unit}\nТауар: {item}\n\nБолдырмау үшін жазыңыз: өшіру',
    savedVoice: '🎙️ Танылған мәтін: "{text}"\n\n✅ Жазба сақталды.\nID: {id}\nӘрекет: {action}\nСаны: {quantity} {unit}\nТауар: {item}\n\nБолдырмау үшін жазыңыз: өшіру',
    parseFailed: '⚠️ Жүк операциясын түсіну мүмкін болмады. Мысалы: "Қабылдады 10 қорап кабель" немесе "Жіберді 5 паллет плитка" деп жазыңыз.',
    voiceParseFailed: '🎙️ Танылған мәтін: "{text}"\n\n⚠️ Жүк операциясын түсіну мүмкін болмады. Хабарламаны анық айтып қайта жіберіңіз немесе мәтінмен жазыңыз.',
    voiceNotRecognized: '⚠️ Дауыстық хабарламаны тану мүмкін болмады. Қысқа әрі анық айтып көріңіз немесе мәтінмен жіберіңіз.',
    mediaDownloadFailed: '⚠️ Дауыстық хабарламаны жүктеу мүмкін болмады. Файл WhatsApp-та қолжетімсіз болуы мүмкін.',
    deleted: '✅ ID {id} жазбасы есептен өшірілді.',
    deleteNotFound: '⚠️ ID {id} бойынша белсенді жазба табылмады.',
    deleteUsage: 'Өшіру командасы: /delete ID\nМысалы: /delete 15',
    unknownCommand: 'Белгісіз команда. /help деп жазыңыз.',
    help: 'Командалар:\n/report — бүгінгі есеп\n/report ru — отчёт на русском\n/report kk — есеп қазақ тілінде\n/report yesterday — кешегі есеп\n/status — бот күйі мен бүгінгі жазбалар\n/export [MM.YYYY] — экспорт в Excel\n/delete ID — жазбаны есептен өшіру\n/help — көмек\n\nЖазба үлгісі: Қабылдады 10 қорап кабель',
    groupNotConfigured: 'Бот әлі бапталмаған: WHATSAPP_GROUP_ID көрсетілмеген.',
    statusInfo: '📊 Бот күйі\n─────────────\n📅 Күні: {date}\n📝 Бүгінгі жазбалар: {count}\n🕐 Соңғы жазба: {lastTime}\n✅ Бот жұмыс істеуде',
    statusEmpty: '📊 Бот күйі\n─────────────\n📅 Күні: {date}\n📝 Бүгінгі жазбалар: 0\n✅ Бот жұмыс істеуде, жазбалар жоқ',
    reportSaved: '💾 Есеп мұрағатқа сақталды.',
    notAdmin: '⛔ Бұл команданы орындауға құқығыңыз жоқ.\nСіздің ID: {authorId}\nРұқсат алу үшін оны config.yaml файлындағы admins блогына қосыңыз.',
    exportEmpty: '❌ Көрсетілген ай бойынша деректер жоқ.',
  },
};

function formatMessage(lang, key, variables = {}) {
  const selected = messages[lang] || messages.ru;
  const template = selected[key] || messages.ru[key] || '';
  return Object.entries(variables).reduce(
    (text, [name, value]) => text.replaceAll(`{${name}}`, String(value ?? '')),
    template
  );
}

module.exports = {
  detectLanguage,
  actionLabel,
  actionEmoji,
  sourceEmoji,
  formatMessage,
};
