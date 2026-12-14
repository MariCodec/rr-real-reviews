// Головна (компанію не вибрано): цифри, найобговорюваніші компанії, останні або знайдені записи
import { state, countBy, positiveShare, newestFirst, SORTERS } from '../state.js';
import { TOP_COMPANIES, FORMS } from '../config.js';
import { h, plural, word } from '../utils.js';
import { els, companyHref, toneBar, clearSearchButton, moreButton, emptyState } from '../ui.js';
import { renderRecord } from './record.js';

export function renderHome(rows) {
    const searching = state.query !== '';
    const records = rows
        .flatMap((row) => row.items.map((item) => ({ item, company: row.company })))
        .sort((a, b) => newestFirst(a.item, b.item));
    const shown = records.slice(0, state.limit);

    let intro = null;
    let top = null;
    if (!searching) {
        const kinds = countBy(records.map((record) => record.item), 'kind');
        intro = h('section', { class: 'hero' },
            h('h1', { class: 'hero__title' }, 'Реальні відгуки про IT-компанії'),
            h('p', { class: 'hero__text' },
                'Досвід роботи й співбесід в IT-компаніях — в одному місці. Оберіть компанію ліворуч або натисніть ',
                h('kbd', {}, '/'), ' для пошуку.'),
            h('dl', { class: 'kpis' },
                kpi(rows.length, FORMS.company),
                kpi(kinds.review ?? 0, FORMS.review),
                kpi(kinds.interview ?? 0, FORMS.interview),
                kpi(kinds.info ?? 0, FORMS.info),
            ),
        );

        const topRows = [...rows].sort(SORTERS.count).slice(0, TOP_COMPANIES);
        top = topRows.length > 0
            ? h('section', { class: 'section' },
                h('h2', { class: 'section__title' }, 'Найобговорюваніші'),
                h('ul', { class: 'top-grid' }, topRows.map(renderTopTile)))
            : null;
    }

    els.content.replaceChildren(h('div', { class: 'page' },
        intro,
        top,
        h('section', { class: 'section' },
            h('div', { class: 'section__head' },
                h('h2', { class: 'section__title' },
                    searching ? `Знайдено: ${plural(records.length, FORMS.record)}` : 'Останні записи'),
                searching ? clearSearchButton('Скинути пошук') : null,
            ),
            records.length > 0
                ? h('ul', { class: 'records' }, shown.map(({ item, company }) => h('li', {}, renderRecord(item, company))))
                : emptyState('Нічого не знайдено', 'Спробуйте іншу назву або слово.'),
            moreButton(records.length - shown.length),
        ),
    ));
}

// dt (підпис) стоїть у розмітці першим, а CSS показує число над ним
function kpi(count, forms) {
    return h('div', { class: 'kpi' },
        h('dt', { class: 'kpi__label' }, word(count, forms)),
        h('dd', { class: 'kpi__value' }, String(count)));
}

function renderTopTile({ company, items, tones }) {
    const share = positiveShare(tones);
    return h('li', {},
        h('a', { class: 'top-tile', href: companyHref(company.id) },
            h('span', { class: 'top-tile__name' }, company.name),
            h('span', { class: 'top-tile__meta' },
                plural(items.length, FORMS.record),
                share === null ? '' : ` · ${share}% позитивних`),
            toneBar(tones),
        ));
}
