// Стартовая страница: поиск и переключатель языков в верхней строке.
(function () {
  // Поиск: пока своего поиска нет — ищем по сайту через Google (заработает после публикации на домене)
  var search = document.querySelector('.topline .search');
  if (search) search.addEventListener('submit', function (e) {
    e.preventDefault();
    var q = this.q.value.trim();
    if (!q) return;
    var site = location.hostname ? 'site:' + location.hostname + ' ' : '';
    window.open('https://www.google.com/search?q=' + encodeURIComponent(site + q), '_blank', 'noopener');
  });

  // Закрывать список языков при клике вне его
  var langBox = document.querySelector('.topline .lang');
  if (langBox) document.addEventListener('click', function (e) {
    if (langBox.open && !langBox.contains(e.target)) langBox.open = false;
  });
  var facts = document.querySelectorAll('.bat-facts > span');
  var toggle = document.querySelector('.fact-toggle');
  if (facts.length < 2 || !toggle) return;

  var note = toggle.parentElement;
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
    toggle.textContent = playing ? 'Пауза' : 'Продолжить';
    toggle.setAttribute('aria-label', playing ? 'Приостановить смену фактов' : 'Продолжить смену фактов');
    if (playing && !hovering && !document.hidden) {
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
  toggle.hidden = false;
  toggle.addEventListener('click', function () {
    playing = !playing;
    syncPlayback();
  });
  document.addEventListener('visibilitychange', syncPlayback);
  showFact();
  syncPlayback();
})();
