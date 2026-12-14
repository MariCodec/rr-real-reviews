// Довідники. У reviews.json зберігається короткий код (наприклад, fintech),
// а на сторінці показується підпис звідси («Фінтех»). Так у даних не з'являться
// «фінтех», «Fintech» і «фінанси» як три різні значення, а підпис легко змінити в одному місці.

// Тон запису (поле items[].tone). У записах типу info тону немає (null).
export const TONES = {
    positive: { label: 'Позитивний', short: 'Позитивні', emoji: '👍' },
    neutral: { label: 'Нейтральний', short: 'Нейтральні', emoji: '😐' },
    negative: { label: 'Негативний', short: 'Негативні', emoji: '👎' },
};

// Тип запису (поле items[].kind)
export const KINDS = {
    review: { label: 'Відгук', plural: 'Відгуки' },
    interview: { label: 'Співбесіда', plural: 'Співбесіди' },
    info: { label: 'Інфо', plural: 'Інфо' },
};

// Звідки запис (поле items[].source)
export const SOURCES = {
    telegram: 'Telegram',
    threads: 'Threads',
    dou: 'DOU',
    personal: 'Особисто',
    other: 'Інше',
};

// Модель роботи компанії (поле companies[].types).
// Це масив: компанія може мати власний продукт і водночас робити аутсорс.
export const COMPANY_TYPES = {
    product: 'Продуктова',
    outsource: 'Аутсорс',
    outstaff: 'Аутстаф',
    recruiting: 'Кадрова агенція',
};

// Сфера компанії (поле companies[].domains). Список можна доповнювати.
// У фільтрі показуються лише ті сфери, що справді є в даних.
export const DOMAINS = {
    fintech: 'Фінтех',
    miltech: 'Мілтех',
    govtech: 'GovTech',
    igaming: 'iGaming',
    gamedev: 'Геймдев',
    ecommerce: 'E-commerce',
    edtech: 'Освіта',
    healthtech: 'Медицина',
    martech: 'Маркетинг і реклама',
    travel: 'Подорожі',
    logistics: 'Логістика',
    agritech: 'Агро',
    security: 'Безпека',
    ai: 'AI і дані',
    social: 'Знайомства й соцмережі',
    retail: 'Рітейл',
    hardware: 'Електроніка',
};
