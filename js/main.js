// Точка входу: завантаження даних, події, навігація між головною й компаніями
import { loadData, resetDemo, DEMO } from './data.js';
import { PAGE_SIZE } from './config.js';
import { state, reindex, companyIdFromHash, isOwn } from './state.js';
import { toggle, isEditable } from './utils.js';
import { els, emptyState, setStatus } from './ui.js';
import { render, clearSearch } from './render.js';
import { openRecordDialog, deleteRecord, handleRecordSubmit, syncToneField, syncTextValidity } from './form.js';

// На телефоні список і картка — різні екрани; тут пам'ятаємо, де була прокрутка списку
let listScrollY = 0;

init();

async function init() {
    bindEvents();
    try {
        const data = await loadData();
        state.meta = data.meta;
        state.companies = data.companies;
        state.items = data.items;
        reindex();
        state.selectedId = companyIdFromHash();
        render();
    } catch (error) {
        console.error(error);
        els.stats.textContent = 'Дані не завантажено';
        els.list.replaceChildren();
        els.content.replaceChildren(emptyState('Не вдалося завантажити дані', error.message));
        setStatus(`Не вдалося завантажити reviews.json: ${error.message}`, 'error');
    }
}

function bindEvents() {
    els.search.addEventListener('input', () => {
        state.query = els.search.value.trim().toLowerCase();
        state.limit = PAGE_SIZE;
        render();
    });
    els.search.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        if (els.search.value) {
            clearSearch();
            render();
        } else {
            els.search.blur();
        }
    });

    // «/» з будь-якого місця сторінки ставить курсор у пошук (як на GitHub чи YouTube)
    document.addEventListener('keydown', (event) => {
        if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
        if (els.dialog.open || isEditable(event.target)) return;
        event.preventDefault();
        els.search.focus();
        els.search.select();
    });

    els.sort.addEventListener('click', (event) => {
        const button = event.target.closest('[data-sort]');
        if (!button) return;
        state.sort = button.dataset.sort;
        render();
    });

    // Делегування подій: один обробник на весь блок замість окремого на кожну кнопку.
    // Працює й для кнопок, які з'являться пізніше, після нового render().
    els.filters.addEventListener('click', (event) => {
        const button = event.target.closest('[data-filter]');
        if (!button) return;
        const { filter, value } = button.dataset;
        if (filter === 'more') {
            // «ще N» / «Згорнути» лише показує чи ховає кнопки, сам фільтр не змінюється
            toggle(state.openFilters, value);
            render();
            return;
        }
        if (filter === 'reset') {
            state.types.clear();
            state.domains.clear();
        } else if (state[filter] instanceof Set) {
            toggle(state[filter], value);
        }
        state.limit = PAGE_SIZE;
        render();
    });

    els.list.addEventListener('keydown', moveFocusInList);
    els.content.addEventListener('click', handleContentClick);

    // Компанії — це звичайні посилання #id. Браузер сам змінює адресу (і веде історію для «Назад»),
    // а ми лише реагуємо на зміну.
    window.addEventListener('hashchange', handleRoute);

    // Стрілкова функція, а не просто openRecordDialog: інакше першим аргументом прийшла б подія кліку
    els.addBtn.addEventListener('click', () => openRecordDialog());
    els.cancelBtn.addEventListener('click', () => els.dialog.close());
    els.form.addEventListener('submit', handleRecordSubmit);
    els.form.addEventListener('change', (event) => {
        if (event.target.name === 'kind') syncToneField();
    });
    els.form.elements.text.addEventListener('input', syncTextValidity);

    // Демо: повернути початкові дані (зміни відвідувача живуть у localStorage)
    els.demoReset?.addEventListener('click', () => {
        if (!window.confirm('Скинути всі ваші зміни й повернути початкові демо-дані?')) return;
        resetDemo();
        location.reload();
    });
    if (!DEMO) els.demoBar?.remove();
}

function handleRoute() {
    const id = companyIdFromHash();
    if (id === state.selectedId) return;

    if (state.selectedId === null) listScrollY = window.scrollY;
    state.selectedId = id;
    // Кожна компанія відкривається з усіма записами
    state.kind = 'all';
    state.tone = 'all';
    state.limit = PAGE_SIZE;
    render();

    els.content.scrollTop = 0;
    window.scrollTo(0, id ? 0 : listScrollY);   // на телефоні прокручується вся сторінка
    els.list.querySelector('.is-selected')?.scrollIntoView({ block: 'nearest' });
}

function handleContentClick(event) {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const { action, value } = button.dataset;

    // Редагування й видалення працюють із даними і самі перемальовують сторінку після збереження
    if (action === 'edit') {
        const item = state.items.find((x) => x.id === value);
        if (item && isOwn(item)) openRecordDialog(item);
        return;
    }
    if (action === 'delete') {
        deleteRecord(value);
        return;
    }

    if (action === 'kind') {
        state.kind = value;
        state.limit = PAGE_SIZE;
    } else if (action === 'tone') {
        state.tone = value;
        state.limit = PAGE_SIZE;
    } else if (action === 'reset-card') {
        state.kind = 'all';
        state.tone = 'all';
    } else if (action === 'expand') {
        toggle(state.expanded, value);
    } else if (action === 'more') {
        state.limit += PAGE_SIZE;
    } else if (action === 'clear-search') {
        clearSearch();
    } else {
        return;
    }
    render();
}

// Стрілки ↑ ↓ переходять між компаніями списку, Enter відкриває
function moveFocusInList(event) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const links = [...els.list.querySelectorAll('.company__link')];
    const index = links.indexOf(document.activeElement);
    if (index === -1) return;
    event.preventDefault(); // інакше стрілки ще й прокручуватимуть список
    links[index + (event.key === 'ArrowDown' ? 1 : -1)]?.focus();
}
