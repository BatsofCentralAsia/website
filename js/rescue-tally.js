// Однократный пересчёт показателей при появлении блока в области просмотра.
(function () {
  'use strict';
  var tally = document.querySelector('.rescue-tally');
  if (!tally || window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      typeof window.requestAnimationFrame !== 'function') return;

  var counters = Array.from(tally.querySelectorAll('[data-rescue-count]')).map(function (node) {
    return { node: node, target: Number(node.textContent.trim()) };
  }).filter(function (item) {
    return Number.isSafeInteger(item.target) && item.target >= 0;
  });
  if (!counters.length) return;

  var started = false;
  function start() {
    if (started) return;
    started = true;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      counters.forEach(function (item) { item.node.textContent = String(item.target); });
      return;
    }
    var began;
    var duration = 1500;
    function step(now) {
      if (began === undefined) began = now;
      var progress = Math.min(1, (now - began) / duration);
      var eased = 1 - Math.pow(1 - progress, 2);
      counters.forEach(function (item) {
        item.node.textContent = String(Math.round(item.target * eased));
      });
      if (progress < 1) window.requestAnimationFrame(step);
    }
    window.requestAnimationFrame(step);
  }

  // Без JS и при отключённой анимации исходный HTML показывает итоговые числа.
  counters.forEach(function (item) { item.node.textContent = '0'; });
  if ('IntersectionObserver' in window) {
    var observer = new IntersectionObserver(function (entries) {
      if (entries.some(function (entry) { return entry.isIntersecting; })) {
        observer.disconnect();
        start();
      }
    }, { threshold: 0.15 });
    observer.observe(tally);
  } else {
    start();
  }
})();
