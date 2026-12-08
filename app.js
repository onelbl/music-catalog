const SHEET_CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vTTlSaNcZnobyZfKkEO1W10xzgxFntrsk86147SZTvp754On-E0xg5SrSs0omXkiUM262jnmgHqwU86/pub?gid=0&single=true&output=csv";
const SUGGEST_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwZ8_eG2p99OHg9f33V2FWJeBiE9Mzw7XlsU2SLyr_uaCgCJ4nSGPbTaxLcPCXFf2LhFg/exec";
const RATING_CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vTTlSaNcZnobyZfKkEO1W10xzgxFntrsk86147SZTvp754On-E0xg5SrSs0omXkiUM262jnmgHqwU86/pub?gid=131065535&single=true&output=csv";
const tg = (window.Telegram && window.Telegram.WebApp) ? window.Telegram.WebApp : null;

let catalog = {}, currentLang = null, currentArtist = null;
let viewMode = 'catalog';
let randomPick = null, isAnonMode = false;

const container = document.getElementById('listContainer');
const title = document.getElementById('pageTitle');
const backBtn = document.getElementById('backBtn');
const searchInput = document.getElementById('searchInput');
const suggestActions = document.getElementById('suggestActions');
const homeWidgets = document.getElementById('homeWidgets');

function getLikedMap() { try { return JSON.parse(localStorage.getItem('liked_albums') || '{}'); } catch (e) { return {}; } }
function setLikedMap(map) { try { localStorage.setItem('liked_albums', JSON.stringify(map)); } catch (e) {} }
function getViewedMap() { try { return JSON.parse(localStorage.getItem('viewed_albums') || '{}'); } catch (e) { return {}; } }
function setViewedMap(map) { try { localStorage.setItem('viewed_albums', JSON.stringify(map)); } catch (e) {} }

function getTgUserInfo() {
    const u = (tg && tg.initDataUnsafe) ? tg.initDataUnsafe.user : null;
    if (!u) return { userId: '', userName: '' };
    const fullName = [u.first_name, u.last_name].filter(Boolean).join(' ');
    const name = fullName + (u.username ? ' (@' + u.username + ')' : '');
    return { userId: String(u.id), userName: name || 'Читатель' };
}

function sendStatEvent(action, artist, album, delta) {
    if (!SUGGEST_SCRIPT_URL) return;
    const info = getTgUserInfo();
    fetch(SUGGEST_SCRIPT_URL, {
        method: 'POST', mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            action: action, artist: artist, album: album,
            delta: delta || 1, userId: info.userId, userName: info.userName
        })
    }).catch(function() {});
}

function saveState() {
    try {
        localStorage.setItem('music_lang', currentLang || '');
        localStorage.setItem('music_artist', currentArtist || '');
    } catch (e) {}
}

function loadState() {
    try {
        const l = localStorage.getItem('music_lang'), a = localStorage.getItem('music_artist');
        if (l && catalog[l]) { currentLang = l; if (a && catalog[l][a]) currentArtist = a; }
    } catch (e) {}
}

function goBackStep() {
    if (viewMode !== 'catalog') { viewMode = 'catalog'; randomPick = null; }
    else if (currentArtist) currentArtist = null;
    else if (currentLang) currentLang = null;
    saveState(); render();
}

function updateTelegramBackButton() {
    if (!tg || !tg.BackButton) return;
    if (viewMode !== 'catalog' || currentLang || currentArtist) tg.BackButton.show();
    else tg.BackButton.hide();
}

function parseCSV(text) {
    const rows = []; let curRow = [], curVal = '', inQuotes = false;
    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (inQuotes) {
            if (c === '"' && text[i + 1] === '"') { curVal += '"'; i++; }
            else if (c === '"') inQuotes = false; else curVal += c;
        } else {
            if (c === '"') inQuotes = true;
            else if (c === ',') { curRow.push(curVal.trim()); curVal = ''; }
            else if (c === '\n' || c === '\r') {
                if (c === '\r' && text[i + 1] === '\n') i++;
                curRow.push(curVal.trim());
                if (curRow.some(function(v) { return v !== ''; })) rows.push(curRow);
                curRow = []; curVal = '';
            } else curVal += c;
        }
    }
    if (curVal !== '' || curRow.length > 0) { curRow.push(curVal.trim()); rows.push(curRow); }
    return rows;
}

async function loadCatalog() {
    try {
        const sep = SHEET_CSV_URL.includes('?') ? '&' : '?';
        const res = await fetch(SHEET_CSV_URL + sep + "t=" + Date.now());
        const rows = parseCSV(await res.text());
        catalog = {};
        for (let i = 1; i < rows.length; i++) {
            const r = rows[i];
            const lang = r[0], artist = r[1], album = r[2], year = r[3], url = r[4];
            const cover = r[5], rating = r[6], review = r[7], artistCover = r[8], likes = r[9], views = r[10];
            if (!lang || !artist || !album || !url) continue;
            if (!catalog[lang]) catalog[lang] = {};
            if (!catalog[lang][artist]) catalog[lang][artist] = { photo: "", albums: [] };
            if (artistCover && artistCover.trim()) catalog[lang][artist].photo = artistCover.trim();
            catalog[lang][artist].albums.push({
                title: album, year: year || "", url: url.trim(),
                cover: cover ? cover.trim() : "", rating: rating ? rating.trim() : "",
                review: review ? review.trim() : "", likes: parseInt(likes, 10) || 0, views: parseInt(views, 10) || 0
            });
        }
    } catch (e) { container.innerHTML = '<div class="loader">Ошибка загрузки таблицы.</div>'; }
}

backBtn.addEventListener('click', goBackStep);
searchInput.addEventListener('input', function() { render(); });

