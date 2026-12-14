// Перемальовування сторінки зі state і дії, після яких треба перемалювати (скинути пошук, відкрити компанію)
import { state, buildRows } from './state.js';
import { PAGE_SIZE } from './config.js';
import { els, companyHref } from './ui.js';
import { renderStats, renderFilters, renderSort, renderList } from './views/list.js';
import { renderHome } from './views/home.js';
import { renderCompany } from './views/company.js';

export function render() {
    // Після перемальовування старих кнопок уже немає. Запам'ятовуємо, на якій був фокус,
    // і повертаємо його на нову таку саму — інакше фокус клавіатури губився б після кожного кліку.
    const focusKey = document.activeElement?.dataset?.focusKey;

    const rows = buildRows();
    const company = state.companies.find((c) => c.id === state.selectedId);
    document.body.classList.toggle('is-company', Boolean(company));

    renderStats();
    renderFilters();
    renderSort();
    renderList(rows);
    if (company) renderCompany(company);
    else renderHome(rows);

    if (focusKey) {
        document.querySelector(`[data-focus-key="${CSS.escape(focusKey)}"]`)?.focus({ preventScroll: true });
    }
}

export function clearSearch() {
    els.search.value = '';
    state.query = '';
    state.limit = PAGE_SIZE;
}

export function openCompany(id) {
    const hash = companyHref(id);
    if (location.hash === hash) {
        state.kind = 'all';
        state.tone = 'all';
        render();
    } else {
        location.hash = hash; // далі спрацює обробник hashchange у main.js
    }
}
