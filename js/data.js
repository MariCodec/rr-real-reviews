// Шар даних: лише цей файл знає, ЗВІДКИ беруться відгуки і КУДИ зберігаються.
//
// Два режими:
// • DEMO = true  — демо-версія з вигаданими даними. Сторінка читає reviews.json, а зміни
//   (додати / змінити / видалити запис) зберігає в localStorage браузера: у кожного відвідувача
//   своя копія, файл на сервері не змінюється.
// • DEMO = false — робоча версія. Зміни пишуться прямо у reviews.json на диску через
//   File System Access API (Chrome, Edge): сторінка один раз просить вибрати файл, далі пише сама.
//   Де цього API немає (Safari, Firefox) — пропонує завантажити оновлений файл.
export const DEMO = true;

const DATA_URL = 'reviews.json';
const FILE_NAME = 'reviews.json';
const DEMO_KEY = 'rr-demo:data';

export async function loadData() {
    if (DEMO) {
        const saved = readDemo();
        if (saved) return normalize(saved);
    }

    // cache: 'no-store' — щоразу брати свіжий файл, а не копію з кешу браузера
    const response = await fetch(DATA_URL, { cache: 'no-store' });

    // fetch не вважає 404 чи 500 помилкою, тому перевіряємо статус самі
    if (!response.ok) {
        throw new Error(`Сервер відповів ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    return normalize(data);
}

// Куди піде наступна зміна: 'demo' (localStorage), 'file' (прямо у файл) або 'download' (завантажити файл)
export function saveMode() {
    if (DEMO) return 'demo';
    return 'showOpenFilePicker' in window ? 'file' : 'download';
}

// Зберегти одну зміну. change(data) змінює об'єкт даних на місці.
//
// Схема «прочитати → змінити → записати»: зміну застосовуємо до СВІЖОГО вмісту файлу, а не до того,
// що сторінка завантажила раніше. Так нічого не затреться, якщо файл тим часом змінили поза сторінкою.
//
// current — дані сторінки; потрібні в режимах 'demo' і 'download'.
// Повертає { data, mode }.
export async function saveChange(change, current) {
    const mode = saveMode();

    if (mode === 'demo' || mode === 'download') {
        const data = structuredClone(current);
        applyChange(data, change);
        if (mode === 'demo') localStorage.setItem(DEMO_KEY, toJson(data));
        else downloadJson(data);
        return { data: normalize(data), mode };
    }

    const handle = await getFileHandle();
    let file;
    try {
        file = await handle.getFile();
    } catch (error) {
        if (error.name !== 'NotFoundError') throw error;
        // Файл перемістили чи перейменували: забуваємо старий шлях, наступного разу спитаємо знову
        await idb('readwrite', (store) => store.delete(FILE_NAME));
        throw new Error('Не знайшов reviews.json на старому місці. Натисніть кнопку ще раз і виберіть файл заново');
    }
    const data = JSON.parse(await file.text());
    applyChange(data, change);

    // createWritable пише в тимчасовий файл і підміняє reviews.json лише в close():
    // якщо щось зламається посередині, старий файл лишиться цілим
    const writable = await handle.createWritable();
    await writable.write(toJson(data));
    await writable.close();
    return { data: normalize(data), mode };
}

// Демо: забути зміни відвідувача й повернутися до початкових даних
export function resetDemo() {
    localStorage.removeItem(DEMO_KEY);
}

function readDemo() {
    try {
        const text = localStorage.getItem(DEMO_KEY);
        return text ? JSON.parse(text) : null;
    } catch {
        return null; // localStorage вимкнений або там зіпсовані дані — показуємо початкові
    }
}

function applyChange(data, change) {
    if (!Array.isArray(data.companies) || !Array.isArray(data.items)) {
        throw new Error('У файлі немає списків companies і items — це не той reviews.json');
    }
    // Записи з Telegram зі сторінки змінювати не можна, тож після зміни їх має бути стільки ж
    const telegramBefore = countTelegram(data.items);
    change(data);
    if (countTelegram(data.items) !== telegramBefore) {
        throw new Error('Зміна зачепила записи з Telegram — нічого не збережено');
    }
    data.meta = { ...data.meta, updated: todayIso() };
}

function countTelegram(items) {
    return items.filter((item) => (item.parts ?? []).some((part) => part.tg_id != null)).length;
}

// ─── Доступ до файлу (робоча версія) ───────────────────────────────────
// Вибраний файл («дескриптор») пам'ятаємо в IndexedDB браузера, щоб не питати щоразу.
// Після перезапуску браузера Chrome ще раз попросить дозвіл на зміну файлу — це його захист.
async function getFileHandle() {
    const saved = await idb('readonly', (store) => store.get(FILE_NAME)).catch(() => null);
    if (saved) {
        if (await hasWriteAccess(saved)) return saved;
        throw new Error('Браузер не дав дозволу змінювати reviews.json. Натисніть кнопку ще раз і дозвольте');
    }

    const [handle] = await window.showOpenFilePicker({
        types: [{ description: 'Дані RR (reviews.json)', accept: { 'application/json': ['.json'] } }],
        excludeAcceptAllOption: true,
        multiple: false,
    });
    if (handle.name !== FILE_NAME) {
        throw new Error(`Вибрано файл «${handle.name}», а потрібен ${FILE_NAME} з папки проєкту`);
    }
    // Перевіряємо, що це саме той файл, який показує сторінка, а не стара копія, скажімо, із «Завантажень»
    const [fileText, serverText] = await Promise.all([
        handle.getFile().then((file) => file.text()),
        fetch(DATA_URL, { cache: 'no-store' }).then((response) => response.text()),
    ]);
    if (fileText !== serverText) {
        throw new Error('Цей reviews.json відрізняється від того, що відкритий на сторінці. Виберіть файл у папці проєкту');
    }
    // Запам'ятовуємо файл одразу: навіть якщо дозвіл на запис доведеться просити окремим кліком,
    // вибирати файл удруге не доведеться
    await idb('readwrite', (store) => store.put(handle, FILE_NAME));
    try {
        if (await hasWriteAccess(handle)) return handle;
    } catch (error) {
        // Вікно вибору файлу «витрачає» клік, а просити дозвіл браузер дозволяє лише одразу після кліку
        if (error.name === 'SecurityError') {
            throw new Error('Файл підключено. Натисніть кнопку ще раз, щоб дозволити запис у нього');
        }
        throw error;
    }
    throw new Error('Браузер не дав дозволу змінювати reviews.json. Натисніть кнопку ще раз і дозвольте');
}

async function hasWriteAccess(handle) {
    const options = { mode: 'readwrite' };
    if (await handle.queryPermission(options) === 'granted') return true;
    return await handle.requestPermission(options) === 'granted';
}

// Мінімальна обгортка над IndexedDB: відкрити базу, виконати один запит, повернути результат
function idb(mode, request) {
    return new Promise((resolve, reject) => {
        const open = indexedDB.open('rr', 1);
        open.onupgradeneeded = () => open.result.createObjectStore('files');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
            const db = open.result;
            const tx = db.transaction('files', mode);
            const req = request(tx.objectStore('files'));
            tx.oncomplete = () => {
                db.close();
                resolve(req.result);
            };
            tx.onerror = () => {
                db.close();
                reject(tx.error);
            };
        };
    });
}

// ─── Запасний варіант: завантажити файл ────────────────────────────────
function downloadJson(data) {
    const url = URL.createObjectURL(new Blob([toJson(data)], { type: 'application/json' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: FILE_NAME });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Той самий формат, що й у файлі: відступ 2 пробіли й перенос рядка в кінці
function toJson(data) {
    return `${JSON.stringify(data, null, 2)}\n`;
}

function todayIso() {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// Підстраховка: навіть якщо в JSON чогось бракує, застосунок отримає масиви, а не undefined
function normalize(data) {
    return {
        meta: data.meta ?? {},
        companies: Array.isArray(data.companies) ? data.companies : [],
        items: Array.isArray(data.items) ? data.items : [],
    };
}
