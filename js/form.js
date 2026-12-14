// Свої записи: форма додавання й редагування, видалення, збереження через шар даних.
// Свої записи — ті, що додані через форму. У них немає tg_id, і тільки їх можна змінювати
// й видаляти зі сторінки. Записи з Telegram сторінка не чіпає.
import { saveChange, saveMode } from './data.js';
import { SOURCES } from './dictionaries.js';
import { MIN_TEXT, LAST_SOURCE_KEY, FORMS } from './config.js';
import { state, reindex, getParts, itemText, isOwn } from './state.js';
import { h, plural, formatDate, todayIso, makeId, slugify } from './utils.js';
import { els, setStatus } from './ui.js';
import { render, clearSearch, openCompany } from './render.js';

let editingId = null;   // id запису, який зараз редагуємо; null — додаємо новий
let saving = false;     // поки йде збереження, повторний клік нічого не робить

// item — запис для редагування; без нього форма відкривається для нового запису
export function openRecordDialog(item = null) {
    editingId = item?.id ?? null;
    els.form.reset();
    renderCompanyOptions();
    showFormError('');

    const fields = els.form.elements;
    const company = state.companies.find((c) => c.id === (item?.company_id ?? state.selectedId));
    fields.company.value = company?.name ?? '';
    fields.date.max = todayIso();   // дата з майбутнього — точно помилка

    if (item) {
        fields.kind.value = item.kind;
        if (item.tone) fields.tone.value = item.tone;
        fields.text.value = itemText(item);
        fields.date.value = item.date ?? todayIso();
        fields.source.value = item.source in SOURCES ? item.source : 'other';
        fields.url.value = getParts(item)[0]?.url ?? '';
        fields.secondhand.checked = Boolean(item.secondhand);
        fields.author.value = item.author ?? '';
        fields.note.value = item.note ?? '';
    } else {
        fields.date.value = todayIso();
        fields.source.value = lastSource();
    }

    els.dialogTitle.textContent = item ? 'Редагувати запис' : 'Новий запис';
    els.submitBtn.textContent = item ? 'Зберегти' : 'Додати';
    els.formSub.textContent = {
        demo: 'Демо: запис збережеться лише у вашому браузері. «Скинути демо-дані» вгорі повертає початковий стан.',
        file: 'Запис збережеться у reviews.json. Першого разу браузер попросить вибрати цей файл у папці проєкту й дозволити зміни.',
        download: 'Цей браузер не вміє зберігати у файл: після збереження завантажиться оновлений reviews.json — замініть ним файл у папці проєкту.',
    }[saveMode()];
    syncToneField();
    syncTextValidity();
    els.dialog.showModal();
}

function renderCompanyOptions() {
    const names = state.companies.map((c) => c.name).sort((a, b) => a.localeCompare(b, 'uk'));
    els.companyOptions.replaceChildren(...names.map((name) => h('option', { value: name })));
}

// Для «Інфо» тону немає: ховаємо блок і вимикаємо його, щоб браузер не вимагав вибрати тон
export function syncToneField() {
    const isInfo = els.form.elements.kind.value === 'info';
    els.toneFieldset.disabled = isInfo;
    els.toneFieldset.hidden = isInfo;
}

// required пропускає рядок із самих пробілів і одну літеру, тому перевіряємо довжину самі
export function syncTextValidity() {
    const field = els.form.elements.text;
    const length = field.value.trim().length;
    const missing = MIN_TEXT - length;
    field.setCustomValidity(missing > 0
        ? `Опишіть досвід хоча б кількома реченнями: ще ${plural(missing, FORMS.symbol)}.`
        : '');
    els.textHint.textContent = missing > 0
        ? `Мінімум ${MIN_TEXT} символів · ще ${missing}`
        : `✓ ${plural(length, FORMS.symbol)}`;
    els.textHint.classList.toggle('is-ok', missing <= 0);
}

export async function handleRecordSubmit(event) {
    event.preventDefault(); // не відправляти форму й не перезавантажувати сторінку
    if (saving) return;

    const fields = els.form.elements;
    const companyName = fields.company.value.trim().replace(/\s+/g, ' ');
    if (!companyName) fields.company.value = '';
    syncTextValidity();
    if (!els.form.reportValidity()) return;

    // Порядок полів — як у записах з Telegram, щоб файл лишався однорідним
    const kind = fields.kind.value;
    const text = fields.text.value.trim();
    const url = fields.url.value.trim();
    const note = fields.note.value.trim();
    const record = {
        kind,
        tone: kind === 'info' ? null : fields.tone.value,
        author: fields.author.value.trim() || null,
        date: fields.date.value,
        source: fields.source.value,
        reactions: 0,
        parts: [url ? { text, url } : { text }],
    };
    if (fields.secondhand.checked) record.secondhand = true;
    if (note) record.note = note;

    const id = editingId ?? makeId();
    const editing = editingId !== null;
    let companyId = null;

    // Ця функція виконається над свіжим вмістом файлу (див. saveChange у data.js),
    // тому компанію й запис шукаємо там, а не в state
    const saved = await persist((data) => {
        const company = findCompanyByName(data.companies, companyName) ?? addCompany(data.companies, companyName);
        companyId = company.id;
        const item = { id, company_id: company.id, ...record };
        if (editing) {
            const index = data.items.findIndex((x) => x.id === id);
            if (index === -1) throw new Error('цього запису вже немає у файлі');
            if (!isOwn(data.items[index])) throw new Error('записи з Telegram зі сторінки не змінюються');
            data.items[index] = item;
        } else {
            data.items.push(item);
        }
        removeEmptyCompanies(data);
    }, editing ? 'Зміни внесено' : 'Запис додано');
    if (!saved) return;

    rememberSource(record.source);
    els.dialog.close();

    // Скидаємо пошук і фільтри, щоб запис точно було видно
    clearSearch();
    state.types.clear();
    state.domains.clear();
    openCompany(companyId);
}

export async function deleteRecord(id) {
    const item = state.items.find((x) => x.id === id);
    if (!item || !isOwn(item) || saving) return;
    const company = state.companies.find((c) => c.id === item.company_id);
    const question = `Видалити запис про ${company?.name ?? 'компанію'} від ${formatDate(item.date)}?\nВідновити його не вийде.`;
    if (!window.confirm(question)) return;

    const saved = await persist((data) => {
        const before = data.items.length;
        data.items = data.items.filter((x) => !(x.id === id && isOwn(x)));
        if (data.items.length === before) throw new Error('цього запису вже немає у файлі');
        removeEmptyCompanies(data);
    }, 'Запис видалено');
    if (!saved) return;

    // Якщо разом із записом зникла й компанія (її створили через форму) — на головну
    if (state.selectedId && !state.companies.some((c) => c.id === state.selectedId)) {
        location.hash = '';
    } else {
        render();
    }
}

// Зберегти зміну й оновити сторінку свіжими даними. Повертає true, якщо вдалося.
async function persist(change, doneLabel) {
    saving = true;
    els.submitBtn.disabled = true;
    showFormError('');
    try {
        const { data, mode } = await saveChange(change, {
            meta: state.meta,
            companies: state.companies,
            items: state.items,
        });
        state.meta = data.meta;
        state.companies = data.companies;
        state.items = data.items;
        reindex();
        if (mode === 'demo') {
            setStatus(`${doneLabel} — збережено у вашому браузері (демо).`, 'info', 5000);
        } else if (mode === 'file') {
            setStatus(`${doneLabel} — збережено в reviews.json.`, 'info', 5000);
        } else {
            setStatus(`${doneLabel}. Завантажено оновлений reviews.json: замініть ним файл у папці проєкту, інакше після перезавантаження сторінки зміни зникнуть.`, 'info');
        }
        return true;
    } catch (error) {
        console.error(error);
        const message = error.name === 'AbortError'
            ? 'Файл не вибрано — нічого не збережено.'
            : `Не збережено: ${error.message}`;
        // Поки відкрита форма, спливне повідомлення сховалося б за нею, тож показуємо помилку у формі
        if (els.dialog.open) showFormError(message);
        else setStatus(message, 'error', 10000);
        return false;
    } finally {
        saving = false;
        els.submitBtn.disabled = false;
    }
}

function showFormError(message) {
    els.formError.textContent = message;
    els.formError.hidden = !message;
}

// Компанія без жодного запису, створена через форму (без посилання на DOU і без моделі), зайва в списку
function removeEmptyCompanies(data) {
    const used = new Set(data.items.map((item) => item.company_id));
    data.companies = data.companies.filter((c) => used.has(c.id) || c.dou || 'types' in c);
}

function lastSource() {
    try {
        const saved = localStorage.getItem(LAST_SOURCE_KEY);
        return saved in SOURCES ? saved : 'threads';
    } catch {
        return 'threads'; // localStorage буває вимкнений у приватному режимі
    }
}

function rememberSource(source) {
    try {
        localStorage.setItem(LAST_SOURCE_KEY, source);
    } catch {
        // не страшно: наступного разу просто буде Threads
    }
}

function findCompanyByName(companies, name) {
    const wanted = name.toLowerCase();
    return companies.find((c) => c.name.toLowerCase() === wanted
        || (c.aliases ?? []).some((alias) => alias.toLowerCase() === wanted));
}

// Нова компанія з форми. id — латиницею з назви (він же адреса: index.html#my-company).
// Поля types/domains не ставимо: це позначка «модель і сферу ще не перевіряли».
function addCompany(companies, name) {
    const base = slugify(name) || 'company';
    const taken = new Set(companies.map((c) => c.id));
    let id = base;
    for (let n = 2; taken.has(id); n += 1) id = `${base}-${n}`;
    const company = { id, name, aliases: [], dou: null };
    companies.push(company);
    return company;
}
