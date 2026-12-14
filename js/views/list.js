// Ліва колонка: лічильники в шапці, фільтри, сортування й список компаній
import { state, itemsOf, hasCompanyFilters, companyTags } from '../state.js';
import { FILTER_GROUPS, FILTER_PREVIEW, FORMS } from '../config.js';
import { h, highlight, plural } from '../utils.js';
import { els, companyHref, douLink, toneBar } from '../ui.js';

export function renderStats() {
    els.stats.textContent = `${plural(state.companies.length, FORMS.company)} · ${plural(state.items.length, FORMS.record)}`;
}

export function renderFilters() {
    const groups = FILTER_GROUPS.map((group) => {
        // Показуємо лише значення, що справді є в даних, — від найчастішого
        const counts = new Map();
        for (const company of state.companies) {
            for (const value of new Set(company[group.key] ?? [])) {
                counts.set(value, (counts.get(value) ?? 0) + 1);
            }
        }
        if (counts.size === 0) return null;

        const options = [...counts].sort((a, b) => b[1] - a[1]);

        // Згорнута група показує найчастіші значення, а вибрані — завжди, навіть якщо вони далі в списку.
        // Ховаємо щонайменше два: кнопка «ще 1» займала б стільки ж місця, скільки сама схована кнопка.
        const selected = state[group.key];
        const collapsible = options.length > FILTER_PREVIEW + 1;
        const open = !collapsible || state.openFilters.has(group.key);
        const visible = open
            ? options
            : options.filter(([value], index) => index < FILTER_PREVIEW || selected.has(value));
        const hidden = options.length - visible.length;

        return h('div', { class: 'filter-group' },
            h('span', { class: 'filter-group__title' }, group.title),
            h('div', { class: 'filter-group__chips' },
                visible.map(([value, count]) => h('button', {
                    type: 'button',
                    class: 'chip-toggle',
                    'aria-pressed': String(selected.has(value)),
                    dataset: { filter: group.key, value, focusKey: `filter-${group.key}-${value}` },
                }, group.labels[value] ?? value, h('span', { class: 'count' }, String(count)))),
                collapsible && (open || hidden > 0)
                    ? h('button', {
                        type: 'button',
                        class: 'chip-more',
                        'aria-expanded': String(open),
                        dataset: { filter: 'more', value: group.key, focusKey: `filter-more-${group.key}` },
                    }, open ? 'Згорнути' : `ще ${hidden}`)
                    : null,
            ),
        );
    }).filter(Boolean);

    if (groups.length === 0) {
        els.filters.replaceChildren(h('p', { class: 'filters__hint' },
            'Фільтри «Модель» і «Сфера» з\'являться тут, коли в компаній будуть заповнені ці дані.'));
        return;
    }

    const reset = hasCompanyFilters()
        ? h('button', { type: 'button', class: 'link-button', dataset: { filter: 'reset', focusKey: 'filter-reset' } }, 'Скинути фільтри')
        : null;
    els.filters.replaceChildren(h('div', { class: 'filters__inner' }, groups, reset));
}

export function renderSort() {
    for (const button of els.sort.querySelectorAll('[data-sort]')) {
        button.setAttribute('aria-pressed', String(button.dataset.sort === state.sort));
    }
}

export function renderList(rows) {
    const filtered = state.query !== '' || hasCompanyFilters();
    els.listCount.textContent = filtered
        ? `Знайдено: ${plural(rows.length, FORMS.company)}`
        : plural(rows.length, FORMS.company);

    if (rows.length === 0) {
        els.list.replaceChildren(h('li', { class: 'empty' }, h('p', { class: 'empty__text' }, 'Нічого не знайдено')));
        return;
    }
    els.list.replaceChildren(...rows.map(renderCompanyRow));
}

// Рядок списку. Уся верхня частина — посилання #id (працює й «Відкрити в новій вкладці»).
// Посилання на DOU стоїть окремо під ним: посилання не можна вкладати одне в одне.
function renderCompanyRow({ company, items, tones }) {
    const selected = company.id === state.selectedId;
    const total = itemsOf(company.id).length;
    const partial = items.length !== total;
    const tags = companyTags(company);
    const dou = douLink(company, 'company__dou', 'DOU ↗');

    return h('li', { class: selected ? 'company is-selected' : 'company' },
        h('a', {
            class: 'company__link',
            href: companyHref(company.id),
            'aria-current': selected ? 'page' : null,
            dataset: { focusKey: `company-${company.id}` },
        },
            h('span', { class: 'company__name' }, highlight(company.name, state.query)),
            h('span', {
                class: 'company__count',
                title: partial ? `Збігаються з пошуком: ${items.length} з ${total}` : plural(total, FORMS.record),
            }, partial ? `${items.length}/${total}` : String(total)),
            toneBar(tones),
        ),
        dou || tags.length
            ? h('div', { class: 'company__extra' },
                dou,
                tags.length ? h('span', { class: 'company__tags' }, tags.join(' · ')) : null)
            : null,
    );
}
