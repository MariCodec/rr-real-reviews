// Елементи сторінки й невеликі спільні частини інтерфейсу, якими користуються різні екрани
import { DEMO } from './data.js';
import { TONES } from './dictionaries.js';
import { PAGE_SIZE } from './config.js';
import { h, byId } from './utils.js';

export const els = {
    stats: byId('stats'),
    search: byId('search'),
    addBtn: byId('add-btn'),
    status: byId('status'),
    filters: byId('filters'),
    listCount: byId('list-count'),
    sort: byId('sort'),
    list: byId('company-list'),
    content: byId('content'),
    dialog: byId('add-dialog'),
    form: byId('add-form'),
    cancelBtn: byId('cancel-btn'),
    companyOptions: byId('company-options'),
    toneFieldset: byId('tone-fieldset'),
    textHint: byId('text-hint'),
    dialogTitle: byId('add-dialog-title'),
    formSub: byId('form-sub'),
    formError: byId('form-error'),
    submitBtn: byId('submit-btn'),
    demoBar: byId('demo-bar'),
    demoReset: byId('demo-reset'),
};

export function companyHref(id) {
    return `#${encodeURIComponent(id)}`;
}

export function externalLink(href, text, className = null) {
    // Демо: посилання видно (щоб була зрозуміла задумка), але воно нікуди не веде.
    // <a> без href — «заглушка» посилання: не клікається й не потрапляє в Tab-навігацію.
    if (DEMO) {
        return h('a', {
            class: className ? `${className} demo-link` : 'demo-link',
            title: 'Демо: посилання вимкнене',
            'aria-disabled': 'true',
        }, text);
    }
    return h('a', {
        class: className,
        href,
        target: '_blank',            // відкривати в новій вкладці
        rel: 'noopener noreferrer',  // нова вкладка не отримує доступу до нашої сторінки
    }, text);
}

export function douLink(company, className, text) {
    // Пропускаємо лише http(s): посилання з даних іде в href, а там міг би опинитися javascript:
    if (!/^https?:\/\//i.test(company.dou ?? '')) return null;
    return externalLink(company.dou, text, className);
}

// Смужка тону: довжина кожного кольору пропорційна кількості записів цього тону
export function toneBar(tones) {
    const title = Object.entries(TONES).map(([key, t]) => `${t.emoji} ${tones[key] ?? 0}`).join('  ');
    return h('span', { class: 'tone-bar', title, 'aria-hidden': 'true' },
        Object.keys(TONES)
            .filter((key) => tones[key] > 0)
            .map((key) => h('span', { class: `tone-bar__part tone-bar__part--${key}`, style: { flexGrow: tones[key] } })),
    );
}

export function clearSearchButton(label) {
    return h('button', { type: 'button', class: 'link-button', dataset: { action: 'clear-search', focusKey: 'clear-search' } }, label);
}

export function moreButton(rest) {
    if (rest <= 0) return null;
    return h('button', { type: 'button', class: 'btn btn--block', dataset: { action: 'more', focusKey: 'more' } },
        `Показати ще ${Math.min(rest, PAGE_SIZE)}`, h('span', { class: 'count' }, `з ${rest}`));
}

export function emptyState(title, text = null, action = null) {
    return h('div', { class: 'empty' },
        h('p', { class: 'empty__title' }, title),
        text ? h('p', { class: 'empty__text' }, text) : null,
        action);
}

// Спливне повідомлення внизу сторінки; hideAfterMs = 0 — не ховати автоматично
let statusTimer;
export function setStatus(message, type = 'info', hideAfterMs = 0) {
    clearTimeout(statusTimer);
    els.status.textContent = message;
    els.status.className = `toast toast--${type}`;
    if (hideAfterMs) statusTimer = setTimeout(() => setStatus(''), hideAfterMs);
}
