const { DateTime } = require('luxon');
const { insertCargoEvent } = require('../database');
const { detectLanguage } = require('../utils/language');

// Unicode-безопасная граница слова для русского/казахского текста.
// Обычный \b плохо работает с кириллицей в JavaScript.
function wordPattern(word) {
  return new RegExp(`(^|[^\\p{L}\\p{N}_])(${word})([^\\p{L}\\p{N}_]|$)`, 'iu');
}

const ACTION_PATTERNS = {
  accepted: [
    wordPattern('принял'),
    wordPattern('приняла'),
    wordPattern('приняли'),
    wordPattern('принято'),
    wordPattern('получил'),
    wordPattern('получила'),
    wordPattern('получили'),
    wordPattern('получено'),
    wordPattern('поступило'),
    wordPattern('поступили'),
    wordPattern('загрузили'),
    wordPattern('загрузил'),
    wordPattern('загружено'),
    wordPattern('пришло'),
    wordPattern('пришли'),
    wordPattern('доставлено'),
    wordPattern('доставили'),
    wordPattern('доставил'),
    wordPattern('привезли'),
    wordPattern('привезено'),
    wordPattern('разгрузили'),
    wordPattern('разгрузил'),
    wordPattern('разгружено'),
    wordPattern('оставил'),
    wordPattern('оставила'),
    wordPattern('оставили'),
    wordPattern('на базе'),
    wordPattern('на склад'),

    wordPattern('қабылдады'),
    wordPattern('қабылданды'),
    wordPattern('алынды'),
    wordPattern('келді'),
    wordPattern('келдам'),
    wordPattern('тапсырылды'),
    wordPattern('жүктеді'),
    wordPattern('түсірді'),
    wordPattern('жеткізілді'),
    wordPattern('ап келдім'),
    wordPattern('ап келдим'),
    wordPattern('алып келді'),
    wordPattern('алып келдім'),
    wordPattern('алып келдим'),
    wordPattern('алып келдам'),
    wordPattern('алып гельдым'),
    wordPattern('алып гельдім'),
    wordPattern('гельдым'),
    wordPattern('гельдім'),
    wordPattern('алапкелдим'),
    wordPattern('аллапкельдон'),
    wordPattern('апкельдон'),
    wordPattern('апкелдон'),
    wordPattern('апкелдим'),
    wordPattern('апкельм'),
    wordPattern('кельм'),
    wordPattern('кельдам'),
    wordPattern('акеп'),
    wordPattern('әкеп'),
    wordPattern('акелді'),
    wordPattern('әкелді'),
    wordPattern('тастап кетті'),
    wordPattern('тастап кеттім'),
    wordPattern('тастап кеттим'),
    wordPattern('тастадым'),
    wordPattern('базада'),
    wordPattern('складта'),
  ],
  sent: [
    wordPattern('отправил'),
    wordPattern('отправила'),
    wordPattern('отправили'),
    wordPattern('отправлено'),
    wordPattern('выдал'),
    wordPattern('выдала'),
    wordPattern('выдали'),
    wordPattern('выдано'),
    wordPattern('ушло'),
    wordPattern('отгрузили'),
    wordPattern('отгрузил'),
    wordPattern('отгружено'),
    wordPattern('убрали'),
    wordPattern('вывезли'),
    wordPattern('вывез'),
    wordPattern('увезли'),
    wordPattern('увёз'),
    wordPattern('погрузили'),
    wordPattern('погрузил'),

    wordPattern('жіберді'),
    wordPattern('жөнелтті'),
    wordPattern('берді'),
    wordPattern('берілді'),
    wordPattern('шықты'),
    wordPattern('шығарды'),
    wordPattern('алып кетті'),
    wordPattern('жүктелді'),
    wordPattern('тиелді'),
  ],
};

const NUMBER_WORDS = {
  ru: {
    один: 1,
    одна: 1,
    одну: 1,
    два: 2,
    две: 2,
    три: 3,
    четыре: 4,
    пять: 5,
    шесть: 6,
    семь: 7,
    восемь: 8,
    девять: 9,
    десять: 10,
    одиннадцать: 11,
    двенадцать: 12,
    тринадцать: 13,
    четырнадцать: 14,
    пятнадцать: 15,
    шестнадцать: 16,
    семнадцать: 17,
    восемнадцать: 18,
    девятнадцать: 19,
    двадцать: 20,
    джерма: 20,
    тридцать: 30,
    сорок: 40,
    пятьдесят: 50,
    шестьдесят: 60,
    семьдесят: 70,
    восемьдесят: 80,
    девяносто: 90,
    сто: 100,
    двести: 200,
    триста: 300,
    четыреста: 400,
    пятьсот: 500,
    шестьсот: 600,
    семьсот: 700,
    восемьсот: 800,
    девятьсот: 900,
    тысяча: 1000,
    тысячу: 1000,
  },
  kk: {
    бір: 1,
    екі: 2,
    үш: 3,
    төрт: 4,
    бес: 5,
    алты: 6,
    жеті: 7,
    сегіз: 8,
    тоғыз: 9,
    он: 10,
    жиырма: 20,
    жирма: 20,
    отыз: 30,
    қырық: 40,
    елу: 50,
    алпыс: 60,
    жетпіс: 70,
    сексен: 80,
    тоқсан: 90,
    жүз: 100,
    'екі жүз': 200,
    'үш жүз': 300,
    'төрт жүз': 400,
    'бес жүз': 500,
    мың: 1000,
  },
};

const UNIT_WORDS = [
  'коробок',
  'коробка',
  'коробки',
  'қорап',

  'паллет',
  'паллета',
  'паллеты',
  'паллетов',

  'ящик',
  'ящика',
  'ящиков',
  'жәшік',

  'мешок',
  'мешка',
  'мешков',
  'қап',

  'метр',
  'метра',
  'метров',
  'м',

  'штук',
  'штука',
  'штуки',
  'шт',
  'дана',

  'тонна',
  'тонны',
  'тонн',
  'т',

  'килограмм',
  'килограмма',
  'килограммов',
  'кг',

  'литр',
  'литра',
  'литров',
  'л',

  'рулон',
  'рулона',
  'рулонов',

  'пакет',
  'пакета',
  'пакетов',

  'бочка',
  'бочки',
  'бочек',
  'бөшке',

  'бухта',
  'бухты',
  'бухт',

  'бобина',
  'бобины',
  'бобин',

  'труба',
  'трубы',
  'труб',
  'құбыр',

  'лист',
  'листа',
  'листов',
  'парақ',

  'упаковка',
  'упаковки',
  'упаковок',

  'связка',
  'связки',
  'связок',

  'контейнер',
  'контейнера',
  'контейнеров',

  'пог.м',
  'кв.м',
];

// Нормализация товаров: привести синонимы / склонения к каноническому виду
const ITEM_NORMALIZATION = {
  ru: {
    кабеля: 'кабель',
    кабелей: 'кабель',
    плитки: 'плитка',
    плиток: 'плитка',
    трубы: 'труба',
    трубу: 'труба',
    болтов: 'болты',
    болта: 'болты',
    гвоздей: 'гвозди',
    гвоздя: 'гвозди',
    провода: 'провод',
    проводов: 'провод',
    профиля: 'профиль',
    профилей: 'профиль',
    кирпича: 'кирпич',
    кирпичей: 'кирпич',
    цемента: 'цемент',
    арматуры: 'арматура',
    доски: 'доска',
    досок: 'доска',
    краски: 'краска',
    красок: 'краска',
    гипсокартона: 'гипсокартон',
    утеплителя: 'утеплитель',
    черепицы: 'черепица',
    шифера: 'шифер',
  },
  kk: {
    кабельді: 'кабель',
    құбырды: 'құбыр',
  },
};

function normalizeText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/ё/giu, 'е')
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/[,;]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeItem(item, lang) {
  const normalized = item.toLowerCase().trim();
  const dict = ITEM_NORMALIZATION[lang] || ITEM_NORMALIZATION.ru;
  return dict[normalized] || item;
}

function findAction(text) {
  for (const [action, patterns] of Object.entries(ACTION_PATTERNS)) {
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) {
        return { action, raw: match[2] };
      }
    }
  }

  return { action: 'unknown', raw: '' };
}

function findNumberWord(text, lang) {
  const words = NUMBER_WORDS[lang] || NUMBER_WORDS.ru;
  const lower = text.toLowerCase();

  // Сначала ищем двухсловные числительные (например "екі жүз")
  const twoWordEntries = Object.entries(words).filter(([word]) => word.includes(' '));
  for (const [word, value] of twoWordEntries) {
    const idx = lower.indexOf(word);
    if (idx !== -1) {
      return { raw: word, value, index: idx };
    }
  }

  for (const [word, value] of Object.entries(words)) {
    if (word.includes(' ')) continue;
    const pattern = wordPattern(word);
    const match = lower.match(pattern);

    if (match) {
      const index = match.index + (match[1] ? match[1].length : 0);
      return {
        raw: word,
        value,
        index,
      };
    }
  }

  return null;
}

function findQuantity(text, lang) {
  const numericMatch = text.match(/\d+(?:[.,]\d+)?/u);

  if (numericMatch) {
    return {
      raw: numericMatch[0],
      value: Number(numericMatch[0].replace(',', '.')),
      index: numericMatch.index,
    };
  }

  return findNumberWord(text, lang);
}

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractUnitAndItem(textAfterQuantity, lang) {
  const cleanTail = normalizeText(textAfterQuantity).replace(/^[-–—:]+\s*/u, '');

  const unitPattern = new RegExp(
    `^(${UNIT_WORDS.map(escapeRegex).join('|')})(?=$|\\s|[^\\p{L}\\p{N}_])`,
    'iu'
  );

  const unitMatch = cleanTail.match(unitPattern);

  let unit = lang === 'kk' ? 'дана' : 'шт';
  let item = cleanTail;

  if (unitMatch) {
    unit = unitMatch[1];
    item = cleanTail.slice(unitMatch[0].length).trim();
  }

  item = item
    .replace(/^[-–—:]+\s*/u, '')
    .replace(/\s+/g, ' ')
    .trim();

  // Нормализация товара
  if (item) {
    item = normalizeItem(item, lang);
  }

  if (!item) {
    item = lang === 'kk' ? 'көрсетілмеген' : 'не указано';
  }

  return { unit, item };
}

function parseCargoMessage(text) {
  const originalText = String(text || '').trim();
  const normalizedText = normalizeText(originalText);
  const lang = detectLanguage(normalizedText);

  const actionMatch = findAction(normalizedText);
  const action = actionMatch.action;
  const quantity = findQuantity(normalizedText, lang);

  if (action === 'unknown' || !quantity || Number.isNaN(quantity.value)) {
    return {
      success: false,
      language: lang,
      originalText,
      normalizedText,
      reason: action === 'unknown' ? 'action_not_found' : 'quantity_not_found',
    };
  }

  const afterQuantity = normalizedText.slice(quantity.index + quantity.raw.length);
  
  let cleanAfterQuantity = afterQuantity;
  if (actionMatch.raw) {
    const actionRegex = new RegExp(`(^|[^\\p{L}\\p{N}_])(${escapeRegex(actionMatch.raw)})([^\\p{L}\\p{N}_]|$)`, 'iu');
    cleanAfterQuantity = cleanAfterQuantity.replace(actionRegex, '$1$3').trim();
  }

  const { unit, item } = extractUnitAndItem(cleanAfterQuantity, lang);

  return {
    success: true,
    language: lang,
    originalText,
    normalizedText,
    action,
    quantity: quantity.value,
    unit,
    item,
  };
}

async function saveCargoFromText({ text, message, source, config, recognizedText = null }) {
  const parsed = parseCargoMessage(text);

  if (!parsed.success) {
    return {
      success: false,
      parsed,
    };
  }

  const nowUtc = DateTime.utc();
  const nowLocal = nowUtc.setZone(config.report.timezone);

  const event = {
    messageId: message.messageId,
    chatId: message.chatId,
    authorId: message.authorId,
    authorName: message.authorName,
    source,
    language: parsed.language,
    originalText: parsed.originalText,
    recognizedText,
    action: parsed.action,
    quantity: parsed.quantity,
    unit: parsed.unit,
    item: parsed.item,
    createdAtUtc: nowUtc.toISO(),
    createdAtLocal: nowLocal.toISO(),
    dateLocal: nowLocal.toISODate(),
    timeLocal: nowLocal.toFormat('HH:mm'),
    timezone: config.report.timezone,
  };

  const id = await insertCargoEvent(event);

  return {
    success: true,
    id,
    parsed,
    event,
  };
}

module.exports = {
  parseCargoMessage,
  saveCargoFromText,
};