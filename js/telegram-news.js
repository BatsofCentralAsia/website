// Public daily snapshot in a data-only branch; no Telegram login or token in the browser.
(function () {
  'use strict';
  var grid = document.querySelector('[data-telegram-news]');
  var status = document.querySelector('[data-telegram-status]');
  if (!grid || !status) return;

  var feedUrl = 'https://raw.githubusercontent.com/BatsofCentralAsia/website/telegram-feed/telegram-feed.json';
  var formatter = new Intl.DateTimeFormat(document.documentElement.lang || 'ru', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Tashkent'
  });

  function element(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function imageUrl(value) {
    try {
      var url = new URL(value);
      if (url.protocol !== 'https:' || url.username || url.password) return '';
      if (!/(^|\.)(telesco\.pe|telegram\.org)$/.test(url.hostname)) return '';
      return url.href;
    } catch (_) { return ''; }
  }

  function cachedImage(value) {
    return typeof value === 'string' && value.length <= 65559 &&
      /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value) ? value : '';
  }

  function externalLink(className, url, label) {
    var link = element('a', className, label);
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    return link;
  }

  function card(post) {
    if (!post || !Number.isSafeInteger(post.id) || post.id <= 0) return null;
    var date = new Date(post.published_at);
    if (!Number.isFinite(date.getTime())) return null;
    var url = 'https://t.me/bats_uz/' + post.id;
    var article = element('article', 'telegram-news__card');
    var cached = cachedImage(post.image_data);
    var remote = imageUrl(post.image_url);
    var photo = cached || remote;
    if (photo || post.kind === 'photo' || post.kind === 'video') {
      var media = externalLink('telegram-news__media', url);
      media.setAttribute('aria-label', grid.dataset.openLabel || 'Открыть публикацию в Telegram');
      var img = element('img');
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      function showFallback() {
        img.remove();
        media.classList.add('telegram-news__media--unavailable');
        media.appendChild(element('span', 'telegram-news__media-label',
          (post.kind === 'video' ? (grid.dataset.videoLabel || 'Видео') :
            (grid.dataset.photoLabel || 'Фотографии')) + ' ↗'));
      }
      img.addEventListener('error', function () {
        if (cached && remote && img.src !== remote) {
          img.src = remote;
        } else {
          showFallback();
        }
      });
      media.appendChild(img);
      if (post.kind === 'video') {
        var play = element('span', 'telegram-news__video', '▶');
        play.setAttribute('aria-hidden', 'true');
        media.appendChild(play);
      }
      if (photo) img.src = photo;
      else showFallback();
      article.appendChild(media);
    }
    var body = element('div', 'telegram-news__body');
    var time = element('time', 'telegram-news__date', formatter.format(date));
    time.dateTime = date.toISOString();
    body.appendChild(time);
    var excerpt = typeof post.text === 'string' ? post.text.trim() : '';
    if (!excerpt) {
      excerpt = post.kind === 'video' ? (grid.dataset.videoLabel || 'Видео') : post.kind === 'photo' ? (grid.dataset.photoLabel || 'Фотографии') : (grid.dataset.postLabel || 'Публикация');
    }
    var paragraph = element('p', 'telegram-news__excerpt', excerpt.slice(0, 600));
    // The feed retains the original post text; its language need not match the page.
    if (typeof post.text === 'string' && post.text.trim()) paragraph.lang = '';
    body.appendChild(paragraph);
    body.appendChild(externalLink('telegram-news__link', url, (grid.dataset.readLabel || 'Читать в Telegram') + ' ↗'));
    article.appendChild(body);
    return article;
  }

  var controller = new AbortController();
  var timeout = window.setTimeout(function () { controller.abort(); }, 12000);
  fetch(feedUrl, { signal: controller.signal, credentials: 'omit', cache: 'no-cache' })
    .then(function (response) {
      if (!response.ok) throw new Error('Feed unavailable');
      return response.json();
    })
    .then(function (feed) {
      if (!feed || feed.channel !== 'bats_uz' || !Array.isArray(feed.posts)) throw new Error('Invalid feed');
      var seen = new Set();
      var count = 0;
      feed.posts.forEach(function (post) {
        if (count >= 3 || !post || seen.has(post.id)) return;
        var item = card(post);
        if (!item) return;
        seen.add(post.id);
        grid.appendChild(item);
        count++;
      });
      if (!count) throw new Error('No posts');
    })
    .catch(function () { status.hidden = false; })
    .finally(function () {
      window.clearTimeout(timeout);
      grid.setAttribute('aria-busy', 'false');
    });
})();
