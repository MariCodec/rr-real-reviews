// Стан застосунку і вибірка даних з нього.
// Усе, що видно на сторінці, малює render() зі state. Будь-яка дія = змінити state + викликати render().
import { PAGE_SIZE, FILTER_GROUPS } from './config.js';
import { TONES, COMPANY_TYPES, DOMAINS } from './dictionaries.js';

export const state = {
    meta: {},
    companies: [],
    items: [],
    query: '',              // текст пошуку в нижньому регістрі
    sort: 'count',          // count | name | recent
    types: new Set(),       // фільтр «Модель»: вибрані коди з COMPANY_TYPES
    domains: new Set(),     // фільтр «Сфера»: вибрані коди з DOMAINS
    openFilters: new Set(), // групи фільтрів, розгорнуті кнопкою «ще N»
    kind: 'all',            // вкладка в картці: all | review | interview | info
    tone: 'all',            // all | positive | neutral | negative
    selectedId: null,       // компанія з адреси (index.html#kashtan-labs); null — головна
    expanded: new Set(),    // id розгорнутих довгих записів
    limit: PAGE_SIZE,       // скільки записів зараз показано
};

// Записи, згруповані за компаніями (найновіші зверху). Будує reindex() після зміни state.items.
let byCompany = new Map();

const byName = (a, b) => a.company.name.localeCompare(b.company.name, 'uk');
export const SORTERS = {
    count: (a, b) => b.items.length - a.items.length || byName(a, b),
    name: byName,
    recent: (a, b) => b.lastDate.localeCompare(a.lastDate) || byName(a, b),
};

export function reindex() {
    byCompany = new Map();
    for (const item of state.items) {
        if (!byCompany.has(item.company_id)) byCompany.set(item.company_id, []);
        byCompany.get(item.company_id).push(item);
    }
    for (const items of byCompany.values()) items.sort(newestFirst);
}

export function itemsOf(companyId) {
    return byCompany.get(companyId) ?? [];
}

export function newestFirst(a, b) {
    return (b.date ?? '').localeCompare(a.date ?? '')
        || String(b.id).localeCompare(String(a.id), 'en', { numeric: true });
}

export function matches(text, query) {
    return (text ?? '').toLowerCase().includes(query);
}

function companyNameMatches(company, query) {
    return matches(company.name, query)
        || (company.aliases ?? []).some((alias) => matches(alias, query));
}

// Записи компанії, що відповідають пошуку. Якщо збіглася назва компанії — усі її записи.
// Автор у пошуку не бере участі: інакше пошук за іменем показав би, хто що писав.
export function searchItems(company) {
    const items = itemsOf(company.id);
    if (state.query === '' || companyNameMatches(company, state.query)) return items;
    return items.filter((item) => matches(itemText(item), state.query));
}

// Усередині однієї групи фільтрів — «або» (Фінтех або Мілтех), між групами — «і» (Продуктова і Фінтех)
function passesCompanyFilters(company) {
    return FILTER_GROUPS.every(({ key }) => state[key].size === 0
        || (company[key] ?? []).some((value) => state[key].has(value)));
}

export function hasCompanyFilters() {
    return FILTER_GROUPS.some(({ key }) => state[key].size > 0);
}

// Рядки списку: компанія + її записи за пошуком + статистика, уже відсортовані
export function buildRows() {
    const rows = [];
    for (const company of state.companies) {
        if (!passesCompanyFilters(company)) continue;
        const items = searchItems(company);
        if (state.query !== '' && items.length === 0) continue;
        rows.push({ company, items, tones: countBy(items, 'tone'), lastDate: items[0]?.date ?? '' });
    }
    return rows.sort(SORTERS[state.sort]);
}

export function countBy(items, key) {
    const counts = {};
    for (const item of items) {
        const value = item[key] ?? 'none';
        counts[value] = (counts[value] ?? 0) + 1;
    }
    return counts;
}

// Частка позитивних серед записів з тоном (інфо не враховуємо); null — якщо таких записів немає
export function positiveShare(tones) {
    const total = Object.keys(TONES).reduce((sum, key) => sum + (tones[key] ?? 0), 0);
    return total === 0 ? null : Math.round(((tones.positive ?? 0) / total) * 100);
}

export function companyIdFromHash() {
    let id = '';
    try {
        id = decodeURIComponent(location.hash.slice(1));
    } catch {
        // зіпсована адреса (наприклад, самотній %) — просто головна
    }
    return state.companies.some((company) => company.id === id) ? id : null;
}

export function companyTags(company) {
    return [
        ...(company.types ?? []).map((value) => COMPANY_TYPES[value] ?? value),
        ...(company.domains ?? []).map((value) => DOMAINS[value] ?? value),
    ];
}

// Запис може складатися з кількох повідомлень (parts).
// Запис без parts (старий формат) вважаємо однією частиною з поля text.
export function getParts(item) {
    return item.parts ?? [{ text: item.text ?? '' }];
}

export function itemText(item) {
    return getParts(item).map((part) => part.text ?? '').join('\n');
}

// Свої записи — додані через форму. У них немає tg_id, і тільки їх можна змінювати й видаляти зі сторінки.
export function isOwn(item) {
    return getParts(item).every((part) => part.tg_id == null);
}
