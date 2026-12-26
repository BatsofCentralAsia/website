// Пересчёт при появлении самой крупной цифры в области просмотра.
(function () {
  'use strict';
  var tally = document.querySelector('.rescue-tally');
  var number = tally && tally.querySelector('.rescue-tally__number');
  if (!number || typeof window.requestAnimationFrame !== 'function') return;
  var motion = window.matchMedia('(prefers-reduced-motion: reduce)');

  var counters = Array.from(tally.querySelectorAll('[data-rescue-count]')).map(function (node) {
    return { node: node, target: Number(node.textContent.trim()) };
  }).filter(function (item) {
    return Number.isSafeInteger(item.target) && item.target >= 0;
  });
  if (!counters.length) return;

  var visible = false;
  var armed = true;
  var timer = null;
  var frame = null;
  var duration = 2600;

  function render(progress) {
    counters.forEach(function (item) {
      item.node.textContent = String(Math.round(item.target * progress));
    });
  }

  function stop() {
    if (timer !== null) window.clearTimeout(timer);
    if (frame !== null) window.cancelAnimationFrame(frame);
    timer = frame = null;
    render(1);
  }

  function schedule() {
    if (!armed || !visible || document.hidden || motion.matches ||
        timer !== null || frame !== null) return;
    // A short pause makes the start noticeable rather than completing while
    // only the heading is at the edge of the screen.
    render(0);
    timer = window.setTimeout(function () {
      timer = null;
      if (!visible || document.hidden || motion.matches) {
        render(1);
        return;
      }
      armed = false;
      var began;
      function step(now) {
        if (began === undefined) began = now;
        var progress = Math.min(1, (now - began) / duration);
        render(progress);
        frame = progress < 1 ? window.requestAnimationFrame(step) : null;
      }
      frame = window.requestAnimationFrame(step);
    }, 300);
  }

  function updateVisibility(ratio) {
    visible = ratio >= 0.75;
    if (ratio <= 0.05) {
      // A later visit to the block should replay the count.
      stop();
      armed = true;
    } else if (!visible && timer !== null) {
      // Do not start while the large number is only partly on screen.
      stop();
    } else if (visible) {
      schedule();
    }
  }

  if (typeof window.IntersectionObserver === 'function') {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) { updateVisibility(entry.intersectionRatio); });
    }, { threshold: [0, 0.05, 0.75, 1] });
    observer.observe(number);
  } else {
    // Fallback for browsers without IntersectionObserver.
    function checkPosition() {
      var rect = number.getBoundingClientRect();
      var amount = Math.max(0, Math.min(rect.bottom, window.innerHeight) - Math.max(0, rect.top));
      updateVisibility(rect.height ? amount / rect.height : 0);
    }
    window.addEventListener('scroll', checkPosition, { passive: true });
    window.addEventListener('resize', checkPosition);
    checkPosition();
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      stop();
      armed = true;
    } else {
      schedule();
    }
  });
  function motionChanged() {
    if (motion.matches) { stop(); armed = true; }
    else schedule();
  }
  if (typeof motion.addEventListener === 'function') motion.addEventListener('change', motionChanged);
  else if (typeof motion.addListener === 'function') motion.addListener(motionChanged);
})();
