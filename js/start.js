// Стартовая страница: поиск и переключатель языков в верхней строке.
(function () {
  // Old Google Translate links to the homepage now use the real local pages.
  if (/(^|\.)translate\.goog$/.test(location.hostname)) {
    var query = new URLSearchParams(location.search);
    var translated = query.get('_x_tr_tl');
    if (['en', 'kk', 'ky', 'tg', 'tk', 'uz'].indexOf(translated) !== -1) {
      Array.from(query.keys()).forEach(function (key) {
        if (key.indexOf('_x_tr_') === 0) query.delete(key);
      });
      var tail = query.toString();
      location.replace('https://batsca.org/' + translated + '/' + (tail ? '?' + tail : '') + location.hash);
      return;
    }
  }

  // Ссылка на статистику посещений на всех языковых версиях главной.
  var analyticsLabels = {"ru":"Статистика посещений","en":"Visitor statistics","kk":"Кіру статистикасы","ky":"Сайтка кирүү статистикасы","tg":"Омори боздидҳо","tk":"Giriş statistikasy","uz":"Tashriflar statistikasi"};
  var footerMeta = document.querySelector('.landscape__meta');
  if (footerMeta) {
    var statsLink = document.createElement('a');
    statsLink.href = 'https://bca.goatcounter.com/';
    statsLink.target = '_blank';
    statsLink.rel = 'noopener noreferrer';
    statsLink.textContent = analyticsLabels[document.documentElement.lang] || analyticsLabels.ru;
    footerMeta.appendChild(document.createTextNode(' · '));
    footerMeta.appendChild(statsLink);
  }

  // Нативная отправка формы ведёт на search.html; сохраняем язык при просмотре через прокси.
  var search = document.querySelector('.topline .search');
  if (search && /(^|\.)translate\.goog$/.test(location.hostname)) search.addEventListener('submit', function (e) {
    e.preventDefault();
    var q = this.q.value.trim();
    if (!q) return;
    var lang = new URLSearchParams(location.search).get('_x_tr_tl') || 'ru';
    location.assign('https://batsca.org/search.html?q=' + encodeURIComponent(q) + '&lang=' + encodeURIComponent(lang));
  });

  // Закрывать список языков при клике вне его
  var langBox = document.querySelector('.topline .lang');
  if (langBox) document.addEventListener('click', function (e) {
    if (langBox.open && !langBox.contains(e.target)) langBox.open = false;
  });
  var facts = document.querySelectorAll('.bat-facts > span');
  var note = document.querySelector('.bat-facts');
  if (facts.length < 2 || !note) return;

  var hovering = false;
  var current = Math.floor(Math.random() * facts.length);
  var timer;
  var playing = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function showFact() {
    facts.forEach(function (fact, index) {
      fact.hidden = false;
      fact.classList.toggle('inactive', index !== current);
    });
  }

  function syncPlayback() {
    window.clearInterval(timer);
    if (playing && !hovering && document.activeElement !== note && !document.hidden) {
      timer = window.setInterval(function () {
        current = (current + 1) % facts.length;
        showFact();
      }, 12000);
    }
  }

  note.addEventListener('mouseenter', function () {
    hovering = true;
    syncPlayback();
  });
  note.addEventListener('mouseleave', function () {
    hovering = false;
    syncPlayback();
  });
  note.addEventListener('focus', syncPlayback);
  note.addEventListener('blur', syncPlayback);
  document.addEventListener('visibilitychange', syncPlayback);
  showFact();
  syncPlayback();
})();
