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
  const freeze = document.querySelector('.freeze');
  const canvas = document.querySelector('.hero canvas');
  const hero = document.querySelector('.hero');
  let stopped = motion.matches;
  let surface, count = 0, visible = true;
  let playing = !motion.matches && document.querySelector('.hero').classList.contains('move');
  let index = 0;
  let timer;
  function schedule() {
    clearTimeout(timer);
    const active = !stopped && !document.hidden && !document.querySelector('dialog[open]') && visible;
    if (surface) {
      const running = active && hero.classList.contains('move');
      surface.setPaused(!running);
      hero.classList.toggle('running',running);
      if (running) timer = setTimeout(() => changePicture(), 6200);
    }
    if (!pause) return;
    pause.textContent = playing ? 'Ⅱ' : '▶';
    pause.setAttribute('aria-label', playing ? '自動切替を停止' : '自動切替を再生');
    const running = playing && active;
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
    pause.onclick = () => { playing = !playing; if (playing) stopped = false; refresh(); };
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
  }

  function changePicture(event) {
    const rect = canvas.getBoundingClientRect();
    index = (index + 1) % count;
    surface.show(index, event && event.clientX - rect.left, event && event.clientY - rect.top);
    hero.querySelector('.meter b').textContent = String(index + 1).padStart(2,'0');
    hero.querySelector('.meter i').getAnimations({subtree:true}).forEach(animation => { animation.currentTime = 0; });
    schedule();
  }
  if (canvas) {
    // Short phrases keep their punctuation and get a staggered entrance.
    const segmenter = Intl.Segmenter && new Intl.Segmenter('ja', {granularity:'grapheme'});
    let n = 0;
    for (const line of segmenter ? hero.querySelectorAll('h1 span') : []) {
      const letters = Array.from(segmenter.segment(line.textContent), ({segment}) => {
        const letter = document.createElement('i');
        letter.style.setProperty('--n',n++);
        letter.textContent = segment;
        return letter;
      });
      line.replaceChildren(...letters);
    }
    // Reuse the inlined CSS data, so photos still display in script-free captures.
    const root = getComputedStyle(document.documentElement);
    const focus = {coffee:'.47 .61',coffeecup:'.67 .53',latte:'.586 .49'};
    const images = [];
    for (const id of hero.dataset.art.split(' ')) {
      const data = root.getPropertyValue('--art-' + id).match(/data:image\/webp;base64,[a-zA-Z0-9+/=]+/);
      if (!data) continue;
      const image = new Image();
      image.src = data[0];
      if (focus[id]) image.dataset.focus = focus[id];
      images.push(image);
    }
    count = images.length || 3;
    hero.querySelector('.meter small').textContent = String(count).padStart(2,'0');
    if (count === 1) hero.querySelector('.meter').hidden = true;
    surface = createSurface(canvas, images, document.body.dataset.motif, root.getPropertyValue('--sub').trim());
    hero.onclick = event => {
      if (!event.target.closest('a')) changePicture(event.detail ? event : undefined);
    };
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }).observe(hero);
  }

  function refresh() {
    if (freeze) {
      document.body.classList.toggle('paused',stopped);
      freeze.setAttribute('aria-pressed',String(stopped));
      freeze.setAttribute('aria-label',stopped?'動きを再生':'動きを止める');
      freeze.textContent = stopped?'▶':'Ⅱ';
    }
    schedule();
  }
  if (freeze) freeze.onclick = () => { stopped = !stopped; refresh(); };
  motion.addEventListener('change', () => {
    stopped = motion.matches;
    playing = !stopped && hero.classList.contains('move');
    refresh();
  });
  document.addEventListener('visibilitychange', schedule);
  refresh();

  const chapters = [...document.querySelectorAll('.chapter')];
  const plates = document.querySelectorAll('.scene');
  const choices = document.querySelectorAll('.jump a');
  let chapter = -1;
  function position() {
    if (canvas) header.classList.toggle('over-photo',scrollY < 48);
    if (!chapters.length) return;
    const edge = innerWidth <= 800 ? document.querySelector('.exhibit').offsetHeight + 68 : 0;
    const line = (innerHeight + edge) / 2;
    const next = Math.max(0, chapters.findLastIndex(el => el.getBoundingClientRect().top <= line));
    if (next === chapter) return;
    chapter = next;
    chapters.forEach((el,i) => {
      plates[i].classList.toggle('is-current', i === next);
      if (i === next) choices[i].setAttribute('aria-current','true');
      else choices[i].removeAttribute('aria-current');
    });
  }
  if (freeze) {
    document.body.classList.add('interactive');
    addEventListener('scroll', position, { passive:true });
    addEventListener('resize', position);
    position();
  }
  // The sandboxed data: preview must not navigate to a new document.
  if (location.protocol === 'data:') document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    event.preventDefault();
    document.getElementById(link.hash.slice(1))?.scrollIntoView();
  });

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
  document.querySelectorAll('.move :is(.section-head, .entry, .story article, .statement, .chapter), .move:is(.contact, .footer)')
    .forEach(element => observe.observe(element));
})();
