function getAllAlbumsFlat() {
    const all = [];
    Object.keys(catalog).forEach(function(lang) {
        Object.keys(catalog[lang]).forEach(function(artist) {
            catalog[lang][artist].albums.forEach(function(album) {
                all.push({ lang: lang, artist: artist, album: album });
            });
        });
    });
    return all;
}

function updateFavCounter() {
    const likedMap = getLikedMap();
    const count = getAllAlbumsFlat().filter(function(x) {
        return likedMap[x.artist + '__' + x.album.title];
    }).length;
    const badge = document.getElementById('favCounterBadge');
    if (badge) badge.innerText = count;
}

function buildAlbumCard(artistName, album, options) {
    const opts = options || {};
    const showArtist = !!opts.showArtist;
    const autoOpenReview = !!opts.autoOpenReview;
    const likedMap = getLikedMap(), viewedMap = getViewedMap();
    const albumKey = artistName + '__' + album.title;

    const card = document.createElement('div');
    card.className = 'album-card';

    const coverHtml = album.cover
        ? '<img src="' + album.cover + '" class="album-cover" onerror="this.outerHTML=\'<div class=\\\'album-cover\\\'>💿</div>\'">'
        : '<div class="album-cover">💿</div>';
    const ratingHtml = album.rating ? '<span class="rating-badge">★ ' + album.rating + '</span>' : '';
    const yearHtml = album.year ? '<span class="item-sub">' + album.year + '</span>' : '';
    const artistHtml = showArtist ? '<div class="artist-tag">' + artistName + '</div>' : '';

    const topDiv = document.createElement('div');
    topDiv.className = 'album-top';
    topDiv.innerHTML = '<div class="album-left">' + coverHtml +
        '<div class="album-info">' + artistHtml +
        '<div class="album-title">' + album.title + '</div>' +
        '<div class="album-meta">' + yearHtml + ratingHtml + '</div></div></div>';

    const viewsSpan = document.createElement('div');
    viewsSpan.className = 'views-counter';
    viewsSpan.innerHTML = '👁 <span>' + album.views + '</span>';

    function registerView() {
        if (!viewedMap[albumKey]) {
            viewedMap[albumKey] = true;
            setViewedMap(viewedMap);
            album.views += 1;
            viewsSpan.querySelector('span').innerText = album.views;
            sendStatEvent('view', artistName, album.title, 1);
        }
    }

    const playBtn = document.createElement('div');
    playBtn.className = 'play-badge';
    playBtn.innerText = 'Слушать';
    playBtn.onclick = function() {
        registerView();
        saveState();
        if (tg) tg.openTelegramLink(album.url);
        else window.open(album.url, '_blank');
    };
    topDiv.appendChild(playBtn);
    card.appendChild(topDiv);

    const footerDiv = document.createElement('div');
    footerDiv.className = 'album-footer';
    const statsGroup = document.createElement('div');
    statsGroup.className = 'stats-group';

    const likeBtn = document.createElement('button');
    likeBtn.className = 'like-btn' + (likedMap[albumKey] ? ' liked' : '');
    likeBtn.innerHTML = '🍓 <span>' + album.likes + '</span>';
    likeBtn.onclick = function() {
        const curMap = getLikedMap();
        if (curMap[albumKey]) {
            delete curMap[albumKey];
            album.likes = Math.max(0, album.likes - 1);
            likeBtn.classList.remove('liked');
            sendStatEvent('like', artistName, album.title, -1);
        } else {
            curMap[albumKey] = true;
            album.likes += 1;
            likeBtn.classList.add('liked');
            if (tg && tg.HapticFeedback) tg.HapticFeedback.impactOccurred('light');
            sendStatEvent('like', artistName, album.title, 1);
        }
        setLikedMap(curMap);
        likeBtn.querySelector('span').innerText = album.likes;
        updateFavCounter();
        if (viewMode === 'favorites') render();
    };

    const shareBtn = document.createElement('button');
    shareBtn.className = 'share-btn';
    shareBtn.innerHTML = '📤';
    shareBtn.onclick = function() {
        const reviewPart = album.review ? '\n\n📝 Обзор:\n' + album.review : '';
        const ratingPart = album.rating ? ' (' + album.rating + ')' : '';
        const text = '🎧 ' + artistName + ' — ' + album.title + ratingPart + reviewPart + '\n\n🔗 Слушать: ' + album.url;
        const shareUrl = 'https://t.me' + encodeURIComponent(album.url) + '&text=' + encodeURIComponent(text);
        if (tg && tg.openTelegramLink) tg.openTelegramLink(shareUrl);
        else window.open(shareUrl, '_blank');
    };

    statsGroup.appendChild(likeBtn);
    statsGroup.appendChild(viewsSpan);
    statsGroup.appendChild(shareBtn);
    footerDiv.appendChild(statsGroup);

    if (album.review) {
        const toggleBtn = document.createElement('div');
        toggleBtn.className = 'review-toggle';
        toggleBtn.innerHTML = '<span>📝 Обзор</span><span class="toggle-arrow">' + (autoOpenReview ? '▴' : '▾') + '</span>';
        const reviewDiv = document.createElement('div');
        reviewDiv.className = 'review-text' + (autoOpenReview ? ' open' : '');
        reviewDiv.innerText = album.review;
        if (autoOpenReview) registerView();
        toggleBtn.onclick = function() {
            registerView();
            const isOpen = reviewDiv.classList.toggle('open');
            toggleBtn.querySelector('.toggle-arrow').innerText = isOpen ? '▴' : '▾';
        };
        footerDiv.appendChild(toggleBtn);
        card.appendChild(footerDiv);
        card.appendChild(reviewDiv);
    } else {
        card.appendChild(footerDiv);
    }

    return card;
}

