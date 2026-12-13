(() => {
  const menu = document.querySelector('.menu');
  const header = document.querySelector('header');
  function toggle(open) {
    header.classList.toggle('expanded', open);
    menu.setAttribute('aria-expanded', String(open));
  }
  menu.onclick = () => toggle(!header.classList.contains('expanded'));
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) toggle(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && header.classList.contains('expanded')) {
      toggle(false);
      menu.focus();
    }
  });

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const slides = [...document.querySelectorAll('.slide')];
  const dots = document.querySelectorAll('[data-index]');
  const stage = document.querySelector('.stage');
  const pause = document.querySelector('.pause');
  const dialogs = document.querySelectorAll('dialog');
  let playing = !motion.matches && document.querySelector('.hero').classList.contains('move');
  let index = 0;
  let timer;
  function schedule() {
    clearTimeout(timer);
    if (!pause) return;
    pause.textContent = playing ? 'Ⅱ' : '▶';
    pause.setAttribute('aria-label', playing ? '自動切替を停止' : '自動切替を再生');
    const running = playing && !document.hidden && !document.querySelector('dialog[open]');
    stage.classList.toggle('running', running);
    if (running) timer = setTimeout(() => select(index + 1), 5200);
  }
  function select(i, manual = false) {
    if (manual) playing = false;
    index = (i + slides.length) % slides.length;
    slides.forEach((slide, n) => {
      slide.inert = n !== index;
      slide.classList.toggle('is-active', !slide.inert);
      dots[n].setAttribute('aria-pressed', String(!slide.inert));
    });
    schedule();
  }
  if (pause) {
    pause.onclick = () => { playing = !playing; schedule(); };
    dots.forEach((button,i) => button.onclick = () => select(i, true));
    document.querySelectorAll('[data-step]').forEach(button => {
      button.onclick = () => select(index + Number(button.dataset.step), true);
    });
    stage.onfocusin = event => {
      if (event.target.matches('[data-show]:focus-visible')) { playing = false; schedule(); }
    };
    let start;
    stage.addEventListener('touchstart', event => { start = event.touches[0]; }, { passive:true });
    stage.addEventListener('touchend', event => {
      const end = event.changedTouches[0];
      const dx = start.clientX - end.clientX;
      if (Math.abs(dx) > Math.max(45, Math.abs(start.clientY - end.clientY))) select(index + Math.sign(dx), true);
    });
    document.addEventListener('visibilitychange', schedule);
    motion.addEventListener('change', () => { if (motion.matches) { playing = false; schedule(); } });
    schedule();
  }

  document.querySelectorAll('[data-show]').forEach(button => {
    button.onclick = () => {
      const dialog = dialogs[Number(button.dataset.show)];
      dialog.classList.toggle('still', !!button.closest('.still'));
      dialog.showModal();
      dialog.scrollTop = 0;
      schedule();
      dialog.onclose = () => {
        button.focus({ preventScroll:true });
        schedule();
      };
    };
  });
  dialogs.forEach(dialog => {
    dialog.onclick = event => {
      if (event.target === dialog || event.target.closest('button')) dialog.close();
    };
  });

  // Trigger only on entry, keeping every section visible without script or during capture.
  const observe = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      target.classList.add('arrived');
      observe.unobserve(target);
    }
  }, { threshold:0.08 });
  document.querySelectorAll('.move :is(.section-head, .entry, .story article, .statement), .move:is(.contact, .footer)')
    .forEach(element => observe.observe(element));
})();
