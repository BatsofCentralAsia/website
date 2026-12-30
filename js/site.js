/*
 * Общие элементы контентных страниц (ночная тема): шапка с меню, переключатель языков,
 * подвал с пейзажем, плитка мифов, фильтры справочника видов.
 * Каждая страница сообщает о себе через атрибуты <html>:
 *   lang      — язык страницы (ru, en, kk, ky, tg, tk, uz)
 *   data-root — путь до корня сайта ("", "../", "../../")
 *   data-path — путь страницы внутри языковой папки ("help.html", "encyclopedia/caves.html")
 * Переводы одной страницы лежат по одинаковому пути в папке своего языка.
 */
(function () {
  var LANGS = [
    { code: 'en', name: 'English' },
    { code: 'kk', name: 'Қазақша' },
    { code: 'ky', name: 'Кыргызча' },
    { code: 'ru', name: 'Русский' },
    { code: 'tg', name: 'Тоҷикӣ' },
    { code: 'tk', name: 'Türkmençe' },
    { code: 'uz', name: 'Oʻzbekcha' }
  ];

  // Пункты главного меню
  var NAV = ['help.html', 'myths.html', 'encyclopedia.html', 'materials.html', 'about.html'];

  // Соцсети
  var SOCIAL = [
    { id: 'telegram',  name: 'Telegram',  url: 'https://t.me/bats_uz' },
    { id: 'instagram', name: 'Instagram', url: 'https://www.instagram.com/bats.uz' },
    { id: 'facebook',  name: 'Facebook',  url: 'https://www.facebook.com/people/Bats-of-Central-Asia-%D0%9B%D0%B5%D1%82%D1%83%D1%87%D0%B8%D0%B5-%D0%BC%D1%8B%D1%88%D0%B8-%D0%A6%D0%B5%D0%BD%D1%82%D1%80%D0%B0%D0%BB%D1%8C%D0%BD%D0%BE%D0%B9-%D0%90%D0%B7%D0%B8%D0%B8/61589223601874/' }
  ];

  // Одноцветные иконки — берут цвет текста
  var ICONS = {
    telegram: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21.4 4.1 2.9 11.3c-1.3.5-1.2 1.2-.2 1.5l4.7 1.5 1.8 5.5c.2.6.4.8.9.8.4 0 .6-.2.9-.4l2.3-2.2 4.8 3.5c.9.5 1.5.2 1.7-.8l3.1-14.8c.3-1.3-.5-1.9-1.5-1.3ZM9 14.6l-.3 3.6-1.5-4.6 10.6-6.7c.5-.3.9-.1.5.2L9 14.6Z"/></svg>',
    instagram: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="17.3" cy="6.7" r="1.2" fill="currentColor"/></svg>',
    facebook: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.6 21.5v-8.6h2.9l.4-3.4h-3.3V7.4c0-1 .3-1.6 1.7-1.6h1.8v-3a24 24 0 0 0-2.6-.1c-2.6 0-4.3 1.6-4.3 4.4v2.4H7.3v3.4h2.9v8.6h3.4Z"/></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="13.5" cy="10.5" r="6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9.2 14.8 4 20" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>'
  };

  var T = {
    ru: {
      nav: { 'encyclopedia.html': 'Летучие&nbsp;мыши Центральной&nbsp;Азии', 'help.html': 'Помощь летучим&nbsp;мышам', 'myths.html': 'Они опасные?', 'materials.html': 'Материалы', 'about.html': 'О&nbsp;нас' },
      title: 'Летучие мыши Центральной Азии',
      contact: 'Связаться с нами', search: 'Поиск по сайту',
      skip: 'Перейти к содержимому', menu: 'Меню', mainNav: 'Главное меню', language: 'Язык', langs: 'Выбор языка', social: 'Соцсети',
      speciesCount: function (n, total) {
        var f = n % 10 === 1 && n % 100 !== 11 ? 'вид' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'вида' : 'видов';
        return n + ' ' + f + ' из ' + total;
      },
      footerDraft: 'Сайт в разработке.', footerStats: 'Статистика посещений'
    },
    en: {
      nav: { 'encyclopedia.html': 'Bats of Central Asia', 'help.html': 'Help bats', 'myths.html': 'Are they dangerous?', 'materials.html': 'Materials', 'about.html': 'About us' },
      title: 'Bats of Central Asia',
      contact: 'Contact us', search: 'Search the site',
      skip: 'Skip to content', menu: 'Menu', mainNav: 'Main navigation', language: 'Language', langs: 'Choose language', social: 'Social media',
      speciesCount: function (n, total) { return n + ' of ' + total + ' species'; },
      footerDraft: 'Site under construction.', footerStats: 'Visitor statistics'
    },
    kk: {
      nav: { 'encyclopedia.html': 'Орталық Азия жарқанаттары', 'help.html': 'Жарқанаттарға көмек', 'myths.html': 'Олар қауіпті ме?', 'materials.html': 'Материалдар', 'about.html': 'Біз туралы' },
      title: 'Орталық Азия жарқанаттары',
      contact: 'Бізбен байланысу', search: 'Сайттан іздеу',
      skip: 'Негізгі мазмұнға өту', menu: 'Мәзір', mainNav: 'Басты мәзір', language: 'Тіл', langs: 'Тілді таңдау', social: 'Әлеуметтік желілер',
      speciesCount: function (n, total) { return total + ' түрдің ' + n + '-і'; },
      footerDraft: 'Сайт әзірленуде.', footerStats: 'Кіру статистикасы'
    },
    ky: {
      nav: { 'encyclopedia.html': 'Борбордук Азиянын жарганаттары', 'help.html': 'Жарганаттарга жардам', 'myths.html': 'Алар коркунучтуубу?', 'materials.html': 'Материалдар', 'about.html': 'Биз жөнүндө' },
      title: 'Борбордук Азиянын жарганаттары',
      contact: 'Биз менен байланышуу', search: 'Сайттан издөө',
      skip: 'Негизги мазмунга өтүү', menu: 'Меню', mainNav: 'Башкы меню', language: 'Тил', langs: 'Тилди тандоо', social: 'Социалдык тармактар',
      speciesCount: function (n, total) { return total + ' түрдүн ичинен ' + n; },
      footerDraft: 'Сайт иштелип чыгууда.', footerStats: 'Сайтка кирүү статистикасы'
    },
    tg: {
      nav: { 'encyclopedia.html': 'Кӯршабпаракҳои Осиёи Марказӣ', 'help.html': 'Кумак ба кӯршабпаракҳо', 'myths.html': 'Оё онҳо хатарноканд?', 'materials.html': 'Маводҳо', 'about.html': 'Дар бораи мо' },
      title: 'Кӯршабпаракҳои Осиёи Марказӣ',
      contact: 'Бо мо тамос гиред', search: 'Ҷустуҷӯ дар сомона',
      skip: 'Гузаштан ба муҳтавои асосӣ', menu: 'Меню', mainNav: 'Менюи асосӣ', language: 'Забон', langs: 'Интихоби забон', social: 'Шабакаҳои иҷтимоӣ',
      speciesCount: function (n, total) { return n + ' намуд аз ' + total; },
      footerDraft: 'Сомона дар ҳоли таҳия қарор дорад.', footerStats: 'Омори боздидҳо'
    },
    tk: {
      nav: { 'encyclopedia.html': 'Merkezi Aziýanyň ýarganatlary', 'help.html': 'Ýarganatlara kömek', 'myths.html': 'Olar howplumy?', 'materials.html': 'Materiallar', 'about.html': 'Biz barada' },
      title: 'Merkezi Aziýanyň ýarganatlary',
      contact: 'Biz bilen habarlaşmak', search: 'Saýtda gözlemek',
      skip: 'Esasy mazmuna geçmek', menu: 'Menýu', mainNav: 'Esasy menýu', language: 'Dil', langs: 'Dil saýlamak', social: 'Sosial ulgamlar',
      speciesCount: function (n, total) { return total + ' görnüşden ' + n; },
      footerDraft: 'Saýt taýýarlanylýar.', footerStats: 'Giriş statistikasy'
    },
    uz: {
      nav: { 'encyclopedia.html': 'Markaziy Osiyo koʻrshapalaklari', 'help.html': 'Koʻrshapalaklarga yordam', 'myths.html': 'Ular xavflimi?', 'materials.html': 'Materiallar', 'about.html': 'Biz haqimizda' },
      title: 'Markaziy Osiyo koʻrshapalaklari',
      contact: 'Biz bilan bogʻlanish', search: 'Saytdan qidirish',
      skip: 'Asosiy mazmunga oʻtish', menu: 'Menyu', mainNav: 'Asosiy menyu', language: 'Til', langs: 'Tilni tanlash', social: 'Ijtimoiy tarmoqlar',
      speciesCount: function (n, total) { return total + ' ta turdan ' + n + ' tasi'; },
      footerDraft: 'Sayt ishlab chiqilmoqda.', footerStats: 'Tashriflar statistikasi'
    }
  };

  var doc = document.documentElement;
  var lang = doc.lang;
  var root = doc.getAttribute('data-root') || '';
  var path = doc.getAttribute('data-path') || 'index.html';
  var automaticTitle = { ru: 'Автоматический перевод Google', en: 'Automatic Google translation', kk: 'Google автоматты аудармасы', ky: 'Google автоматтык котормосу', tg: 'Тарҷумаи худкори Google', tk: 'Google-yň awtomatik terjimesi', uz: 'Google avtomatik tarjimasi' };

  var base = root + (lang === 'ru' ? '' : lang + '/');
  var canonical = 'https://batsca.org/';
  var indoorsPath = 'help/indoors.html';
  var manualLangs = ['en', 'kk', 'ky', 'tg', 'tk', 'uz'];
  var profilePath = 'specialists/elizaveta-ignatieva.html';

  function supportedLanguage(code) {
    return code === 'ru' || manualLangs.indexOf(code) !== -1;
  }
  var onProxy = /(^|\.)translate\.goog$/.test(location.hostname);
  var proxyLang = onProxy ? new URLSearchParams(location.search).get('_x_tr_tl') : null;
  if (!supportedLanguage(proxyLang)) proxyLang = null;
  // The search page has its own translated interface, selected by the lang parameter.
  var searchLang = path === 'search.html' ? new URLSearchParams(location.search).get('lang') : null;
  if (!supportedLanguage(searchLang)) searchLang = null;
  var currentLang = proxyLang || searchLang || (supportedLanguage(lang) ? lang : 'ru');
  var t = T[searchLang || lang] || T.ru;

  function hasManualTranslation(code, page) {
    return ((page === indoorsPath || page === 'index.html') && manualLangs.indexOf(code) !== -1) ||
      (page === profilePath && (code === 'en' || code === 'uz'));
  }

  function cleanSuffix(search, hash) {
    var query = new URLSearchParams(search);
    Array.from(query.keys()).forEach(function (key) {
      if (key.indexOf('_x_tr_') === 0) query.delete(key);
    });
    var value = query.toString();
    return (value ? '?' + value : '') + (hash || '');
  }

  function pageUrl(code, page, suffix) {
    suffix = suffix || '';
    var prefix = onProxy ? canonical : root;
    if (page === 'search.html') {
      var query = new URLSearchParams(suffix.split('#')[0]);
      if (code === 'ru') query.delete('lang'); else query.set('lang', code);
      var tail = query.toString();
      var hash = suffix.indexOf('#') === -1 ? '' : suffix.slice(suffix.indexOf('#'));
      return prefix + page + (tail ? '?' + tail : '') + hash;
    }
    if (code === 'ru') return prefix + page + suffix;
    if (hasManualTranslation(code, page)) return prefix + code + '/' + (page === 'index.html' ? '' : page) + suffix;
    return 'https://translate.google.com/translate?sl=ru&tl=' + encodeURIComponent(code) +
      '&u=' + encodeURIComponent(canonical + page + suffix);
  }

  // A visit through Google's translation proxy must use the curated page.
  if (onProxy && hasManualTranslation(proxyLang, path)) {
    location.replace(pageUrl(proxyLang, path, cleanSuffix(location.search, location.hash)));
    return;
  }

  var manualPage = hasManualTranslation(lang, path);
  function navUrl(page) {
    return manualPage || proxyLang || searchLang ? pageUrl(currentLang, page).replace(/&/g, '&amp;') : base + page;
  }

  function siteTarget(anchor) {
    var url;
    try { url = new URL(anchor.getAttribute('href'), location.href); }
    catch (e) { return null; }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (url.hostname !== 'batsca.org' && url.hostname !== 'www.batsca.org' &&
        url.hostname !== location.hostname && url.hostname !== 'batsca-org.translate.goog') return null;
    // Explicit language links must not be rewritten to the current language.
    if (anchor.hasAttribute('hreflang') || anchor.hasAttribute('lang')) return null;
    var page = url.pathname.replace(/^\//, '');
    var parts = page.split('/');
    if (manualLangs.indexOf(parts[0]) !== -1) page = parts.slice(1).join('/');
    if (!page || page === 'index.html' || manualLangs.some(function (code) { return page === code + '/' || page === code + '/index.html'; })) {
      return { page: 'index.html', suffix: cleanSuffix(url.search, url.hash) };
    }
    if (!/\.html$/.test(page)) return null;
    return { page: page, suffix: cleanSuffix(url.search, url.hash) };
  }

  function isActive(item) {
    return path === item || path.indexOf(item.replace('.html', '/')) === 0;
  }

  var social = '';
  for (var s = 0; s < SOCIAL.length; s++) {
    social += '<a href="' + SOCIAL[s].url + '" title="' + SOCIAL[s].name + '" target="_blank" rel="noopener">' +
      ICONS[SOCIAL[s].id] + '<span class="visually-hidden">' + SOCIAL[s].name + '</span></a>';
  }

  // Шапка
  var header = document.getElementById('site-header');
  if (header) {
    var nav = '';
    for (var n = 0; n < NAV.length; n++) {
      nav += '<li><a href="' + navUrl(NAV[n]) + '"' + (isActive(NAV[n]) ? ' aria-current="page"' : '') + '>' +
        '<span>' + t.nav[NAV[n]] + '</span></a></li>';
    }
    var langs = '';
    var suffix = cleanSuffix(location.search, location.hash);
    for (var l = 0; l < LANGS.length; l++) {
      var L = LANGS[l];
      var href = pageUrl(L.code, path, suffix);
      var isManual = hasManualTranslation(L.code, path);
      langs += '<li><a href="' + href.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;') + '" hreflang="' + L.code + '" lang="' + L.code + '"' +
        (L.code === currentLang ? ' aria-current="true"' : '') +
        (L.code === 'ru' || isManual ? '' : ' title="' + (automaticTitle[lang] || automaticTitle.ru) + '"') + '>' + L.code.toUpperCase() + ' · ' + L.name + '</a></li>';
    }

    header.insertAdjacentHTML('beforebegin', '<a class="skip-link" href="#main">' + t.skip + '</a>');
    header.innerHTML =
      '<div class="site-header__inner">' +
        '<a class="brand" href="' + navUrl('index.html') + '">' +
          '<img src="' + root + 'images/logo-transparent-header.webp" alt="Bats of Central Asia — ' + t.title + '" width="240" height="300">' +
        '</a>' +
        '<button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-panel">' +
          '<span class="nav-toggle__bar" aria-hidden="true"></span><span class="visually-hidden">' + t.menu + '</span>' +
        '</button>' +
        '<div class="site-panel" id="site-panel">' +
          '<nav class="site-nav" aria-label="' + t.mainNav + '"><ul>' + nav + '</ul></nav>' +
          '<div class="tools">' +
            '<div class="tools__row">' +
              '<nav class="social" aria-label="' + t.social + '">' + social + '</nav>' +
              '<form class="search" role="search" action="' + (onProxy ? canonical : root) + 'search.html">' +
                '<button type="submit" class="search__icon" aria-label="' + t.search + '" style="border:0;background:none;padding:0;cursor:pointer">' + ICONS.search + '</button>' +
                '<input class="search__input" type="search" name="q" maxlength="150" required aria-label="' + t.search + '" placeholder="' + t.search + '">' +
              '</form>' +
              '<details class="lang">' +
                '<summary class="lang__current notranslate" translate="no" aria-label="' + T[currentLang].langs + '">' + currentLang.toUpperCase() + '</summary>' +
                '<ul class="lang__list" translate="no">' + langs + '</ul>' +
              '</details>' +
            '</div>' +
            '<a class="contact-btn" href="' + navUrl('about.html#contacts') + '">' + t.contact + '</a>' +
          '</div>' +
        '</div>' +
      '</div>';

    // Мобильное меню
    var btn = header.querySelector('.nav-toggle');
    var panel = header.querySelector('.site-panel');
    btn.addEventListener('click', function () {
      var open = panel.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });

    // Внутренний поиск по сайту
    header.querySelector('.search').addEventListener('submit', function (e) {
      e.preventDefault();
      var q = this.q.value.trim();
      if (!q) return;
      var code = currentLang;
      location.assign((onProxy ? canonical : root) + 'search.html?q=' + encodeURIComponent(q) + (code !== 'ru' ? '&lang=' + encodeURIComponent(code) : ''));
    });

    // Закрывать список языков при клике вне его
    var langBox = header.querySelector('.lang');
    document.addEventListener('click', function (e) {
      if (langBox.open && !langBox.contains(e.target)) langBox.open = false;
    });
  }

  // Curated indoors pages lead back to the automatically translated site.
  // Same-page anchors, messenger links, video and other external links stay intact.
  if (manualPage) {
    document.querySelectorAll('#main a[href]').forEach(function (anchor) {
      if (anchor.getAttribute('href').charAt(0) === '#') return;
      var target = siteTarget(anchor);
      if (target) anchor.href = pageUrl(lang, target.page, target.suffix);
    });
  }

  // Links from the automatically translated site bypass Google's proxy for
  // curated pages. The early redirect also covers direct visits.
  if (onProxy && hasManualTranslation(proxyLang, indoorsPath)) {
    document.querySelectorAll('a[href]').forEach(function (anchor) {
      var target = siteTarget(anchor);
      if (target && hasManualTranslation(proxyLang, target.page)) {
        anchor.href = pageUrl(proxyLang, target.page, target.suffix);
      }
    });
    document.addEventListener('click', function (event) {
      var anchor = event.target.closest('a[href]');
      if (!anchor || event.defaultPrevented || event.button !== 0 ||
          event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      var target = siteTarget(anchor);
      if (target && hasManualTranslation(proxyLang, target.page)) {
        event.preventDefault();
        location.assign(pageUrl(proxyLang, target.page, target.suffix));
      }
    });
  }

  // Подвал с пейзажем
  var footer = document.getElementById('site-footer');
  if (footer) {
    footer.className = 'landscape';
    footer.innerHTML =
      '<img class="landscape__art" src="' + root + 'images/landscape.jpg" alt="" width="1086" height="560" loading="lazy" decoding="async">' +
      '<div class="landscape__bar">' +
        '<p class="landscape__meta">© ' + new Date().getFullYear() + ' Bats of Central Asia · ' + t.footerDraft + ' · <a href="https://bca.goatcounter.com/" target="_blank" rel="noopener noreferrer">' + t.footerStats + '</a></p>' +
        '<nav class="social landscape__links" aria-label="' + t.social + '">' + social + '</nav>' +
      '</div>';
  }

  // Мифы: на широком экране — плитка, ответ показывается в панели справа;
  // на узком — обычные раскрывающиеся <details>
  var myths = document.querySelector('.myths');
  if (myths) {
    var mythPanel = myths.querySelector('.myths__panel');
    var mythItems = myths.querySelectorAll('.myth-item');
    var wide = window.matchMedia('(min-width: 900px)');
    var showMyth = function (item) {
      for (var k = 0; k < mythItems.length; k++) mythItems[k].classList.toggle('is-active', mythItems[k] === item);
      mythPanel.innerHTML = item.querySelector('.myth__answer').innerHTML;
    };
    var onShow = function (e) {
      if (!wide.matches) return;
      if (e.type === 'click') e.preventDefault();
      showMyth(this.parentNode);
    };
    for (var m = 0; m < mythItems.length; m++) {
      var summary = mythItems[m].querySelector('summary');
      // Клик, наведение мышью и фокус с клавиатуры
      summary.addEventListener('click', onShow);
      summary.addEventListener('mouseenter', onShow);
      summary.addEventListener('focus', onShow);
    }
    if (mythItems.length) showMyth(mythItems[0]);
  }

  // Справочник видов: фильтры по стране, охранному статусу, риску ветряков и поиск по названию.
  // Карточки — обычные ссылки в HTML (их видят поисковики), фильтр только скрывает лишние.
  var explorer = document.querySelector('.species-explorer');
  if (explorer) {
    var cards = explorer.querySelectorAll('.species-card');
    var countEl = explorer.querySelector('.species-count');
    var emptyEl = explorer.querySelector('.species-empty');
    var filter = { country: '', status: '', wind: '', q: '' };
    var norm = function (s) { return s.toLowerCase().replace(/ё/g, 'е').replace(/[ʻʼ'`‘’]/g, ''); };
    var words = function (s) { return s ? s.split(' ') : []; };
    var applyFilter = function () {
      var shown = 0;
      for (var i = 0; i < cards.length; i++) {
        var c = cards[i];
        var red = words(c.getAttribute('data-redbook'));
        var inRed = filter.country ? red.indexOf(filter.country) >= 0 : red.length > 0;
        var ok = (!filter.country || words(c.getAttribute('data-countries')).indexOf(filter.country) >= 0) &&
          (!filter.status || (filter.status === 'in') === inRed) &&
          (!filter.wind || c.getAttribute('data-wind') === filter.wind) &&
          (!filter.q || norm(c.getAttribute('data-search')).indexOf(filter.q) >= 0);
        c.hidden = !ok;
        if (ok) shown++;
      }
      countEl.textContent = t.speciesCount(shown, cards.length);
      emptyEl.hidden = shown > 0;
    };
    var chips = explorer.querySelectorAll('.chip');
    for (var ch = 0; ch < chips.length; ch++) {
      chips[ch].addEventListener('click', function () {
        var group = this.getAttribute('data-group');
        filter[group] = this.getAttribute('data-value');
        var same = explorer.querySelectorAll('.chip[data-group="' + group + '"]');
        for (var j = 0; j < same.length; j++) same[j].setAttribute('aria-pressed', same[j] === this ? 'true' : 'false');
        applyFilter();
      });
    }
    explorer.querySelector('.species-search').addEventListener('input', function () {
      filter.q = norm(this.value.trim());
      applyFilter();
    });
    applyFilter();
  }
})();

