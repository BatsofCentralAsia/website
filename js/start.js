// Смена фактов на главной странице.
(function () {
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
