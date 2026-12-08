function render() {
    const query = searchInput.value.toLowerCase();
    container.innerHTML = '';
    updateTelegramBackButton();
    updateFavCounter();
    document.getElementById('suggestModal').classList.remove('open');
    document.getElementById('topModal').classList.remove('open');

    if (viewMode === 'random' && randomPick) {
        title.innerText = '🎲 Случайный альбом';
        backBtn.style.display = 'block';
        searchInput.style.display = 'none';
        suggestActions.style.display = 'none';
        homeWidgets.style.display = 'none';
        container.appendChild(buildAlbumCard(randomPick.artist, randomPick.album, { showArtist: true, autoOpenReview: true }));
        const rerollBtn = document.createElement('button');
        rerollBtn.className = 'widget-btn random-btn';
        rerollBtn.innerHTML = '🎲 Выбрать другой случайный';
        rerollBtn.onclick = triggerRandomAlbum;
        container.appendChild(rerollBtn);
        return;
    }

    if (viewMode === 'favorites') {
        title.innerText = '🍓 Мои фавориты';
        backBtn.style.display = 'block';
        searchInput.style.display = 'none';
        suggestActions.style.display = 'none';
        homeWidgets.style.display = 'none';
        const likedMap = getLikedMap();
        const favs = getAllAlbumsFlat().filter(function(x) {
            return likedMap[x.artist + '__' + x.album.title];
        });
        if (!favs.length) {
            container.innerHTML = '<div class="loader">Пока пусто. Ставь 🍓 понравившимся альбомам!</div>';
        } else {
            favs.forEach(function(item) {
                container.appendChild(buildAlbumCard(item.artist, item.album, { showArtist: true }));
            });
        }
        return;
    }

    if (!currentLang) {
        title.innerText = 'Каталог музыки';
        backBtn.style.display = 'none';
        searchInput.style.display = 'none';
        searchInput.value = '';
        suggestActions.style.display = 'flex';
        homeWidgets.style.display = 'flex';
        Object.keys(catalog).forEach(function(lang) {
            const div = document.createElement('div');
            div.className = 'item';
            div.innerHTML = '<div><div>' + lang + '</div><div class="item-sub">Исполнителей: ' + Object.keys(catalog[lang]).length + '</div></div><div class="arrow">›</div>';
            div.onclick = function() { currentLang = lang; saveState(); render(); };
            container.appendChild(div);
        });
    } else if (!currentArtist) {
        title.innerText = currentLang;
        backBtn.style.display = 'block';
        searchInput.style.display = 'block';
        suggestActions.style.display = 'none';
        homeWidgets.style.display = 'none';
        Object.keys(catalog[currentLang]).filter(function(a) {
            return a.toLowerCase().indexOf(query) !== -1;
        }).sort().forEach(function(artist) {
            const artistData = catalog[currentLang][artist];
            const div = document.createElement('div');
            div.className = 'item';
            const avatarUrl = artistData.photo || (artistData.albums[0] ? artistData.albums[0].cover : "");
            const avatarHtml = avatarUrl
                ? '<img src="' + avatarUrl + '" class="artist-avatar" onerror="this.outerHTML=\'<div class=\\\'artist-avatar\\\'>🎤</div>\'">'
                : '<div class="artist-avatar">🎤</div>';
            div.innerHTML = '<div class="album-left">' + avatarHtml + '<div class="album-info"><div class="album-title">' + artist + '</div><div class="item-sub">Альбомов: ' + artistData.albums.length + '</div></div></div><div class="arrow">›</div>';
            div.onclick = function() { currentArtist = artist; saveState(); render(); };
            container.appendChild(div);
        });
    } else {
        title.innerText = currentArtist;
        backBtn.style.display = 'block';
        searchInput.style.display = 'none';
        suggestActions.style.display = 'none';
        homeWidgets.style.display = 'none';
        catalog[currentLang][currentArtist].albums.forEach(function(album) {
            container.appendChild(buildAlbumCard(currentArtist, album));
        });
    }
}

function triggerRandomAlbum() {
    const all = getAllAlbumsFlat();
    if (!all.length) return;
    if (tg && tg.HapticFeedback) tg.HapticFeedback.impactOccurred('medium');
    randomPick = all[Math.floor(Math.random() * all.length)];
    viewMode = 'random';
    render();
}

async function openTopModal() {
    const topModal = document.getElementById('topModal');
    const topList = document.getElementById('topListContainer');
    topModal.classList.add('open');
    topList.innerHTML = '<div class="loader">Загрузка рейтинга...</div>';
    try {
        if (typeof RATING_CSV_URL === 'undefined' || !RATING_CSV_URL) {
            topList.innerHTML = '<div class="loader">Не указана ссылка на лист Рейтинг</div>';
            return;
        }
        const sep = RATING_CSV_URL.indexOf('?') !== -1 ? '&' : '?';
        const res = await fetch(RATING_CSV_URL + sep + 't=' + Date.now());
        const rows = parseCSV(await res.text());
        const users = [];
        for (let i = 1; i < rows.length; i++) {
            const count = parseInt(rows[i][2], 10) || 0;
            if (rows[i][1] && count > 0) {
                users.push({ name: rows[i][1], count: count });
            }
        }
        users.sort(function(a, b) { return b.count - a.count; });
        if (!users.length) {
            topList.innerHTML = '<div class="loader">Пока никто не поставил клубничку 🍓</div>';
            return;
        }
        const medals = ['🥇', '🥈', '🥉'];
                topList.innerHTML = users.slice(0, 20).map(function(u, idx) {
            const rank = medals[idx] || (idx + 1);
            const cleanName = String(u.name).replace(/\s*\(@[^)]+\)/g, '').trim() || 'Читатель';
            return '<div class="top-row"><div class="top-left"><span class="top-rank">' + rank + '</span><span>' + cleanName + '</span></div><span class="top-score">🍓 ' + u.count + '</span></div>';
        }).join('');
    } catch (e) {
        topList.innerHTML = '<div class="loader">Не удалось загрузить рейтинг.</div>';
    }
}

document.getElementById('btnRandomAlbum').onclick = triggerRandomAlbum;
document.getElementById('btnFavorites').onclick = function() { viewMode = 'favorites'; render(); };
document.getElementById('btnTopUsers').onclick = openTopModal;
document.getElementById('closeTopBtn').onclick = function() { document.getElementById('topModal').classList.remove('open'); };
document.getElementById('topModal').onclick = function(e) { if (e.target.id === 'topModal') e.target.classList.remove('open'); };

const modal = document.getElementById('suggestModal');
const modalTitle = document.getElementById('modalTitle');
const modalSub = document.getElementById('modalSub');
const albumInput = document.getElementById('albumInput');
const commentInput = document.getElementById('commentInput');
const sendSuggestBtn = document.getElementById('sendSuggestBtn');

function openSuggestModal(anon) {
    isAnonMode = anon;
    modalTitle.innerText = anon ? '🕵️‍♂️ Предложить анонимно' : '📩 Предложить обзор';
    modalSub.innerText = anon ? 'Ваше имя и аккаунт Telegram будут скрыты.' : 'Заявка отправится с указанием вашего профиля Telegram.';
    albumInput.value = '';
    commentInput.value = '';
    modal.classList.add('open');
    const senderInput = document.getElementById('senderInput');
    const hasUser = !!(tg && tg.initDataUnsafe && tg.initDataUnsafe.user);
    senderInput.style.display = (!anon && !hasUser) ? 'block' : 'none';
    senderInput.value = '';
}

document.getElementById('btnSuggestPublic').onclick = function() { openSuggestModal(false); };
document.getElementById('btnSuggestAnon').onclick = function() { openSuggestModal(true); };
document.getElementById('closeModalBtn').onclick = function() { modal.classList.remove('open'); };
modal.onclick = function(e) { if (e.target === modal) modal.classList.remove('open'); };

sendSuggestBtn.onclick = async function() {
    const albumText = albumInput.value.trim();
    if (!albumText) { albumInput.focus(); return; }
    let senderName = "Аноним";
    if (!isAnonMode) {
        const u = getTgUserInfo();
        if (u.userId) {
            senderName = u.userName + ' [ID: ' + u.userId + ']';
        } else {
            const manual = document.getElementById('senderInput').value.trim();
            if (!manual) { document.getElementById('senderInput').focus(); return; }
            senderName = manual;
        }
    }
    sendSuggestBtn.disabled = true;
    sendSuggestBtn.innerText = 'Отправка...';
    try {
        await fetch(SUGGEST_SCRIPT_URL, {
            method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ isAnon: isAnonMode, sender: senderName, album: albumText, comment: commentInput.value.trim() })
        });
        modal.classList.remove('open');
        if (tg && tg.showAlert) tg.showAlert('✅ Спасибо! Ваша заявка отправлена.');
        else alert('Спасибо!');
    } catch (e) {
        alert('Ошибка отправки.');
    } finally {
        sendSuggestBtn.disabled = false;
        sendSuggestBtn.innerText = 'Отправить';
    }
};

if (tg) {
    tg.ready();
    tg.expand();
    if (tg.setHeaderColor) tg.setHeaderColor('#160a1e');
    if (tg.setBackgroundColor) tg.setBackgroundColor('#160a1e');
    if (tg.BackButton) tg.BackButton.onClick(goBackStep);
}
(async function() { await loadCatalog(); loadState(); render(); })();
