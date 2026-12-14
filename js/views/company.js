// Картка вибраної компанії: підсумок, вкладки за типом і тоном, записи
import { state, itemsOf, searchItems, countBy, positiveShare, companyTags } from '../state.js';
import { KINDS, TONES } from '../dictionaries.js';
import { h, highlight, formatDate } from '../utils.js';
import { els, douLink, toneBar, clearSearchButton, moreButton, emptyState } from '../ui.js';
import { renderRecord } from './record.js';

export function renderCompany(company) {
    const all = itemsOf(company.id);
    const found = searchItems(company);

    // Вкладки за типом рахуємо з усіх знайдених, кнопки тону — у межах вибраного типу
    const kindCounts = countBy(found, 'kind');
    const byKind = state.kind === 'all' ? found : found.filter((item) => item.kind === state.kind);
    const tone = state.kind === 'info' ? 'all' : state.tone;   // у «Інфо» тону немає
    const toneCounts = countBy(byKind, 'tone');
    const visible = tone === 'all' ? byKind : byKind.filter((item) => item.tone === tone);
    const shown = visible.slice(0, state.limit);

    const allTones = countBy(all, 'tone');
    const share = positiveShare(allTones);
    const tags = companyTags(company);

    els.content.replaceChildren(h('article', { class: 'page' },
        h('a', { class: 'back-link', href: '#' }, '← Усі компанії'),

        h('header', { class: 'company-head' },
            h('div', { class: 'company-head__top' },
                h('div', {},
                    h('h1', { class: 'company-head__name' }, highlight(company.name, state.query)),
                    company.aliases?.length
                        ? h('p', { class: 'company-head__aliases' }, `Також: ${company.aliases.join(', ')}`)
                        : null,
                ),
                douLink(company, 'btn btn--soft', 'Відгуки на DOU ↗'),
            ),
            tags.length ? h('div', { class: 'tags' }, tags.map((tag) => h('span', { class: 'tag' }, tag))) : null,
            h('dl', { class: 'company-stats' },
                stat('Записів', String(all.length)),
                stat('Позитивних', share === null ? '—' : `${share}%`),
                stat('Період', period(all), 'stat__value--text'),
            ),
            toneSummary(allTones),
        ),

        state.query !== '' && found.length !== all.length
            ? h('p', { class: 'notice' },
                `Пошук «${els.search.value.trim()}»: збігаються ${found.length} з ${all.length}.`,
                clearSearchButton('Показати всі записи'))
            : null,

        h('div', { class: 'card-filters' },
            h('div', { class: 'segmented segmented--lg', role: 'group', 'aria-label': 'Тип запису' },
                filterButton('kind', 'all', 'Усі', found.length, state.kind),
                Object.entries(KINDS).map(([key, kind]) =>
                    filterButton('kind', key, kind.plural, kindCounts[key] ?? 0, state.kind)),
            ),
            state.kind === 'info'
                ? null
                : h('div', { class: 'tone-filter', role: 'group', 'aria-label': 'Тон' },
                    filterButton('tone', 'all', 'Будь-який тон', null, tone, 'chip-toggle'),
                    Object.entries(TONES).map(([key, t]) =>
                        filterButton('tone', key, t.emoji, toneCounts[key] ?? 0, tone, 'chip-toggle', t.short))),
        ),

        visible.length > 0
            ? h('ul', { class: 'records' }, shown.map((item) => h('li', {}, renderRecord(item))))
            : emptyState('Немає записів з такими фільтрами', null,
                h('button', { type: 'button', class: 'btn', dataset: { action: 'reset-card', focusKey: 'reset-card' } }, 'Показати всі')),
        moreButton(visible.length - shown.length),
    ));
}

function filterButton(action, value, label, count, current, className = null, ariaLabel = null) {
    const pressed = current === value;
    return h('button', {
        type: 'button',
        class: className,
        'aria-pressed': String(pressed),
        // Кнопка з самим emoji: підпис для програм зчитування з екрана і підказка під курсором
        'aria-label': ariaLabel && count != null ? `${ariaLabel}: ${count}` : null,
        title: ariaLabel,
        disabled: count === 0 && !pressed,
        dataset: { action, value, focusKey: `${action}-${value}` },
    }, label, count == null ? null : h('span', { class: 'count' }, String(count)));
}

function stat(label, value, valueClass = '') {
    return h('div', { class: 'stat' },
        h('dt', { class: 'stat__label' }, label),
        h('dd', { class: `stat__value ${valueClass}`.trim() }, value));
}

function toneSummary(tones) {
    return h('div', { class: 'tone-summary' },
        toneBar(tones),
        h('div', { class: 'tone-summary__legend' },
            Object.entries(TONES).map(([key, t]) =>
                h('span', { class: `legend legend--${key}` }, `${t.short}: ${tones[key] ?? 0}`)),
            tones.none ? h('span', { class: 'legend' }, `Інфо: ${tones.none}`) : null,
        ),
    );
}

function period(items) {
    const dates = items.map((item) => item.date).filter(Boolean).sort();
    if (dates.length === 0) return '—';
    const from = formatDate(dates[0], false);
    const to = formatDate(dates.at(-1), false);
    return from === to ? from : `${from} – ${to}`;
}
