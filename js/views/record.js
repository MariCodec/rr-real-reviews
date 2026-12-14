// Один запис: шапка з мітками, текст (згорнутий, якщо довгий), примітка, дії для своїх записів
import { state, getParts, itemText, isOwn, matches } from '../state.js';
import { COLLAPSE_AFTER } from '../config.js';
import { TONES, KINDS, SOURCES } from '../dictionaries.js';
import { h, highlight, formatDate } from '../utils.js';
import { companyHref, externalLink } from '../ui.js';

// company передаємо на головній, щоб показати, про яку компанію запис
export function renderRecord(item, company = null) {
    const parts = getParts(item);
    const text = itemText(item);
    const tone = TONES[item.tone];
    const kind = KINDS[item.kind];
    const source = SOURCES[item.source] ?? item.source ?? '';
    const sourceHref = sourceLink(item, parts[0]);

    // Якщо пошук знайшов слово в тексті, розгортаємо: інакше збіг міг би сховатися в згорнутій частині
    const hit = state.query !== '' && matches(text, state.query);
    const long = text.length > COLLAPSE_AFTER;
    const open = !long || hit || state.expanded.has(item.id);
    const bodyId = `record-${item.id}`;

    return h('article', { class: 'record', dataset: { tone: item.tone ?? 'none' } },
        h('header', { class: 'record__head' },
            company
                ? h('a', { class: 'record__company', href: companyHref(company.id) }, highlight(company.name, state.query))
                : null,
            kind ? h('span', { class: 'pill' }, kind.label) : null,
            tone ? h('span', { class: `pill pill--${item.tone}` }, `${tone.emoji} ${tone.label}`) : null,
            item.secondhand
                ? h('span', { class: 'pill pill--warn', title: 'Автор сам там не працював, переказує знайомих' }, 'з чужих слів')
                : null,
            h('span', { class: 'record__meta' },
                item.date ? h('time', { datetime: item.date }, formatDate(item.date)) : null,
                sourceHref ? externalLink(sourceHref, `${source} ↗`, 'record__source') : h('span', {}, source),
                item.reactions ? h('span', { title: 'Реакції в Telegram' }, `❤️ ${item.reactions}`) : null,
            ),
        ),
        h('div', { class: open ? 'record__body' : 'record__body is-collapsed', id: bodyId },
            parts.map((part, index) => renderPart(item, part, index))),
        long && !hit
            ? h('button', {
                type: 'button',
                class: 'link-button record__toggle',
                'aria-expanded': String(open),
                'aria-controls': bodyId,
                dataset: { action: 'expand', value: item.id, focusKey: `expand-${item.id}` },
            }, open ? 'Згорнути' : 'Показати повністю')
            : null,
        item.note
            ? h('p', { class: 'record__note' }, h('strong', {}, 'Примітка: '), item.note)
            : null,
        isOwn(item)
            ? h('div', { class: 'record__actions' },
                h('button', {
                    type: 'button',
                    class: 'link-button',
                    dataset: { action: 'edit', value: item.id, focusKey: `edit-${item.id}` },
                }, 'Редагувати'),
                h('button', {
                    type: 'button',
                    class: 'link-button link-button--danger',
                    dataset: { action: 'delete', value: item.id, focusKey: `delete-${item.id}` },
                }, 'Видалити'))
            : null,
    );
}

// Кожне повідомлення запису — окремий блок; між блоками CSS малює розділювач.
// Посилання на перше повідомлення стоїть у шапці запису, на наступні — під ними.
function renderPart(item, part, index) {
    const link = telegramLink(item, part);
    const children = [];
    if (part.text) {
        children.push(h('p', { class: 'record__text' }, highlight(part.text, state.query)));
    }
    if (part.photo) {
        children.push(h('p', { class: 'record__photo' },
            '📷 Фото є лише в Telegram',
            link ? [' · ', externalLink(link, 'відкрити ↗')] : null));
    } else if (link && index > 0) {
        children.push(externalLink(link, 'Повідомлення в Telegram ↗', 'record__part-link'));
    }
    return children.length > 0 ? h('div', { class: 'record__part' }, children) : null;
}

// Посилання на повідомлення в гілці форуму: t.me/c/<чат>/<гілка>/<повідомлення>.
// Відкривається лише в учасників групи.
function telegramLink(item, part) {
    const { chat_id: chatId, topic_id: topicId } = state.meta.source ?? {};
    const messageId = Number(part?.tg_id);
    if (item.source !== 'telegram' || !Number.isInteger(messageId)) return null;
    if (!Number.isInteger(Number(chatId)) || !Number.isInteger(Number(topicId))) return null;
    return `https://t.me/c/${chatId}/${topicId}/${messageId}`;
}

// Посилання на оригінал запису: повідомлення в Telegram або адреса, вписана у формі (наприклад, допис у Threads)
function sourceLink(item, part) {
    return telegramLink(item, part) ?? (/^https?:\/\//i.test(part?.url ?? '') ? part.url : null);
}
