// Допоміжні функції без стану застосунку: створення елементів, форматування, транслітерація

const pluralRules = new Intl.PluralRules('uk-UA');
const dateFormat = new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'short', year: 'numeric' });
const monthFormat = new Intl.DateTimeFormat('uk-UA', { month: 'short', year: 'numeric' });

// Створює елемент: h('p', { class: 'x' }, 'текст', іншийЕлемент).
// Рядки стають текстовими вузлами, тому HTML із тексту відгуку ніколи не виконається.
export function h(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
        if (value == null || value === false) continue;
        if (key === 'class') node.className = value;
        else if (key === 'dataset') Object.assign(node.dataset, value);
        else if (key === 'style') Object.assign(node.style, value);
        else if (key in node) node[key] = value;
        else node.setAttribute(key, value);
    }
    node.append(...children.flat(Infinity).filter((child) => child != null && child !== false && child !== ''));
    return node;
}

// Підсвічує збіги з пошуком тегом <mark>, не використовуючи innerHTML
export function highlight(text, query) {
    const fragment = document.createDocumentFragment();
    if (!query) {
        fragment.append(text);
        return fragment;
    }
    const lower = text.toLowerCase();
    let from = 0;
    let index;
    while ((index = lower.indexOf(query, from)) !== -1) {
        fragment.append(text.slice(from, index), h('mark', {}, text.slice(index, index + query.length)));
        from = index + query.length;
    }
    fragment.append(text.slice(from));
    return fragment;
}

export function byId(id) {
    return document.getElementById(id);
}

export function plural(count, forms) {
    return `${count} ${word(count, forms)}`;
}

export function word(count, forms) {
    return forms[pluralRules.select(count)];
}

// «30 лип. 2025» або «лип. 2025» — без «р.», яке Intl додає в кінці
export function formatDate(isoDate, withDay = true) {
    // Додаємо час, щоб дата читалася в місцевому часовому поясі, а не в UTC
    const date = new Date(`${isoDate}T00:00:00`);
    if (Number.isNaN(date.getTime())) return isoDate;
    const parts = Object.fromEntries(
        (withDay ? dateFormat : monthFormat).formatToParts(date).map((part) => [part.type, part.value]));
    return withDay ? `${parts.day} ${parts.month} ${parts.year}` : `${parts.month} ${parts.year}`;
}

export function todayIso() {
    // toISOString() повертає дату в UTC (уночі це може бути вчорашній день), тому збираємо місцеву
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function makeId() {
    // randomUUID працює лише на захищених адресах (https або localhost), тому є запасний варіант
    return crypto.randomUUID?.() ?? `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

const TRANSLIT = {
    а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ie', ж: 'zh', з: 'z', и: 'y', і: 'i', ї: 'i',
    й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh',
    ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ь: '', ю: 'iu', я: 'ia', ё: 'e', ы: 'y', э: 'e', ъ: '',
};

// «Нова Компанія» → «nova-kompaniia», «Café Lab» → «cafe-lab»
export function slugify(name) {
    return name.toLowerCase()
        .replace(/[а-яёґєії]/g, (letter) => TRANSLIT[letter] ?? '')
        .normalize('NFKD').replace(/\p{M}/gu, '') // розкладаємо «é» на «e» + знак і прибираємо знак
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

export function toggle(set, value) {
    if (set.has(value)) set.delete(value);
    else set.add(value);
}

export function isEditable(target) {
    return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}
