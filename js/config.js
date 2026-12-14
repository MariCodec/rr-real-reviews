// Налаштування інтерфейсу й тексти, що залежать від числа
import { COMPANY_TYPES, DOMAINS } from './dictionaries.js';

export const PAGE_SIZE = 20;         // скільки записів показувати за раз («Показати ще» додає стільки ж)
export const COLLAPSE_AFTER = 420;   // текст, довший за стільки символів, спершу згорнутий
export const MIN_TEXT = 30;          // мінімальна довжина тексту у формі: «не лише лайк»
export const TOP_COMPANIES = 6;      // скільки компаній у блоці «Найобговорюваніші»
export const FILTER_PREVIEW = 6;     // скільки кнопок фільтра видно, поки групу не розгорнули
export const LAST_SOURCE_KEY = 'rr:last-source';   // джерело, вибране у формі минулого разу

// Фільтри над списком компаній: ключ = поле компанії в reviews.json
export const FILTER_GROUPS = [
    { key: 'types', title: 'Модель', labels: COMPANY_TYPES },
    { key: 'domains', title: 'Сфера', labels: DOMAINS },
];

// Форми слів для числівників: 1 запис, 2 записи, 5 записів
export const FORMS = {
    record: { one: 'запис', few: 'записи', many: 'записів', other: 'запису' },
    company: { one: 'компанія', few: 'компанії', many: 'компаній', other: 'компанії' },
    review: { one: 'відгук', few: 'відгуки', many: 'відгуків', other: 'відгуку' },
    interview: { one: 'співбесіда', few: 'співбесіди', many: 'співбесід', other: 'співбесіди' },
    info: { one: 'інфо', few: 'інфо', many: 'інфо', other: 'інфо' },
    symbol: { one: 'символ', few: 'символи', many: 'символів', other: 'символу' },
};
