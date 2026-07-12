const { parseCargoMessage } = require('../src/services/cargoService');

// ─────────── Утилиты для тестов ───────────

let passed = 0;
let failed = 0;

function test(description, input, expected) {
  const result = parseCargoMessage(input);
  const errors = [];

  for (const [key, value] of Object.entries(expected)) {
    if (result[key] !== value) {
      errors.push(`  ${key}: ожидалось "${value}", получено "${result[key]}"`);
    }
  }

  if (errors.length === 0) {
    console.log(`  ✅ ${description}`);
    passed++;
  } else {
    console.log(`  ❌ ${description}`);
    errors.forEach((e) => console.log(e));
    failed++;
  }
}

// ─────────── Основные тесты: русский ───────────

console.log('\n📦 Русский язык — стандартные действия:');

test('Приняли 10 коробок кабеля',
  'Приняли 10 коробок кабеля',
  { success: true, action: 'accepted', quantity: 10, unit: 'коробок', item: 'кабель' }
);

test('Отправили 5 паллет плитки',
  'Отправили 5 паллет плитки',
  { success: true, action: 'sent', quantity: 5, unit: 'паллет', item: 'плитка' }
);

test('Получено 200 метров трубы',
  'Получено 200 метров трубы',
  { success: true, action: 'accepted', quantity: 200, unit: 'метров', item: 'труба' }
);

test('Выдали 3 ящика болтов',
  'Выдали 3 ящика болтов',
  { success: true, action: 'sent', quantity: 3, unit: 'ящика', item: 'болты' }
);

// ─────────── Новые паттерны действий ───────────

console.log('\n📦 Русский язык — расширенные действия:');

test('Загрузили 15 мешков цемента',
  'Загрузили 15 мешков цемента',
  { success: true, action: 'accepted', quantity: 15, unit: 'мешков', item: 'цемент' }
);

test('Доставлено 50 листов гипсокартона',
  'Доставлено 50 листов гипсокартона',
  { success: true, action: 'accepted', quantity: 50, unit: 'листов', item: 'гипсокартон' }
);

test('Доставили 100 кг арматуры',
  'Доставили 100 кг арматуры',
  { success: true, action: 'accepted', quantity: 100, unit: 'кг', item: 'арматура' }
);

test('Отгрузили 20 рулонов утеплителя',
  'Отгрузили 20 рулонов утеплителя',
  { success: true, action: 'sent', quantity: 20, unit: 'рулонов', item: 'утеплитель' }
);

test('Вывезли 8 бочек краски',
  'Вывезли 8 бочек краски',
  { success: true, action: 'sent', quantity: 8, unit: 'бочек', item: 'краска' }
);

test('Привезли 30 упаковок плитки',
  'Привезли 30 упаковок плитки',
  { success: true, action: 'accepted', quantity: 30, unit: 'упаковок', item: 'плитка' }
);

test('Пришло 12 контейнеров кирпича',
  'Пришло 12 контейнеров кирпича',
  { success: true, action: 'accepted', quantity: 12, unit: 'контейнеров', item: 'кирпич' }
);

test('Разгрузили 5 бухт провода',
  'Разгрузили 5 бухт провода',
  { success: true, action: 'accepted', quantity: 5, unit: 'бухт', item: 'провод' }
);

// ─────────── Казахский язык ───────────

console.log('\n📦 Қазақ тілі:');

test('Қабылдады 10 қорап кабель',
  'Қабылдады 10 қорап кабель',
  { success: true, action: 'accepted', quantity: 10, unit: 'қорап', item: 'кабель' }
);

test('Жіберді 5 паллет плитка',
  'Жіберді 5 паллет плитка',
  { success: true, action: 'sent', quantity: 5, unit: 'паллет', item: 'плитка' }
);

test('Алынды 200 метр құбыр',
  'Алынды 200 метр құбыр',
  { success: true, action: 'accepted', quantity: 200, unit: 'метр' }
);

test('Тапсырылды 15 қап цемент',
  'Тапсырылды 15 қап цемент',
  { success: true, action: 'accepted', quantity: 15, unit: 'қап', item: 'цемент' }
);

// ─────────── Числительные прописью ───────────

console.log('\n📦 Числительные прописью:');

test('Приняли пять коробок кабеля',
  'Приняли пять коробок кабеля',
  { success: true, action: 'accepted', quantity: 5, unit: 'коробок', item: 'кабель' }
);

test('Отправили двадцать ящиков болтов',
  'Отправили двадцать ящиков болтов',
  { success: true, action: 'sent', quantity: 20, unit: 'ящиков', item: 'болты' }
);

test('Получили сто метров трубы',
  'Получили сто метров трубы',
  { success: true, action: 'accepted', quantity: 100, unit: 'метров', item: 'труба' }
);

test('Приняли тысячу штук гвоздей',
  'Приняли тысячу штук гвоздей',
  { success: true, action: 'accepted', quantity: 1000, unit: 'штук', item: 'гвозди' }
);

// ─────────── Дробные числа ───────────

console.log('\n📦 Дробные числа:');

test('Приняли 2.5 тонны цемента',
  'Приняли 2.5 тонны цемента',
  { success: true, action: 'accepted', quantity: 2.5, unit: 'тонны', item: 'цемент' }
);

test('Получено 0,5 литра краски',
  'Получено 0,5 литра краски',
  { success: true, action: 'accepted', quantity: 0.5, unit: 'литра', item: 'краска' }
);

// ─────────── Новые единицы измерения ───────────

console.log('\n📦 Новые единицы:');

test('Приняли 3 бобины провода',
  'Приняли 3 бобины провода',
  { success: true, action: 'accepted', quantity: 3, unit: 'бобины', item: 'провод' }
);

test('Отправили 10 связок арматуры',
  'Отправили 10 связок арматуры',
  { success: true, action: 'sent', quantity: 10, unit: 'связок', item: 'арматура' }
);

// ─────────── Edge-cases ───────────

console.log('\n📦 Edge-cases:');

test('Пустая строка',
  '',
  { success: false }
);

test('Просто число без действия',
  '10 коробок',
  { success: false }
);

test('Просто действие без количества',
  'Приняли кабель',
  { success: false }
);

test('Случайный текст',
  'Привет, как дела?',
  { success: false }
);

test('Команда /report не парсится как груз',
  '/report',
  { success: false }
);

// ─────────── Итог ───────────

console.log('\n─────────────────────────');
console.log(`Итого: ✅ ${passed} прошли, ❌ ${failed} провалили`);
console.log('─────────────────────────\n');

if (failed > 0) {
  process.exit(1);
}
