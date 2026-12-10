// Android only: Learn's lesson list becomes a slide-in drawer, opened from a sticky bar
// that shows where you are, plus smooth Android Back-button/gesture navigation.
(() => {
  const screen = document.getElementById('screen-learn');
  const nav = document.getElementById('learnNav');
  const bar = document.createElement('button');
  bar.className = 'm-learn-bar';
  bar.type = 'button';
  bar.innerHTML = '<span class="m-burger" aria-hidden="true">☰</span><span class="m-cert"></span><span class="m-where"></span><span class="m-open">Browse</span>';
  const shade = document.createElement('div');
  shade.className = 'm-shade';
  screen.prepend(bar);
  screen.append(shade);

  const label = () => {
    const certEl = bar.querySelector('.m-cert');
    if (certEl) certEl.textContent = (typeof CERT !== 'undefined' && CERT && CERT.id) || '';
    const a = nav.querySelector('.active');
    let t = 'Curriculum';
    if (a) {
      const c = a.cloneNode(true);
      c.querySelectorAll('.ln-due, .ln-check, .ln-flag, .ln-quiz, .ln-pct').forEach((x) => x.remove());
      t = c.textContent.replace(/\s+/g, ' ').trim();
    }
    bar.querySelector('.m-where').textContent = t;
  };

  let guardArmed = false;
  const isDeep = () => {
    const cmdOpen = !document.getElementById('cmdModal')?.hidden || !document.getElementById('keysModal')?.hidden;
    const popOpen = !document.getElementById('topExamMenu')?.hidden || !document.getElementById('topScaleMenu')?.hidden;
    const activeSc = document.querySelector('.screen.active')?.id || 'screen-home';
    const onLearnSub = activeSc === 'screen-learn' && typeof learn !== 'undefined' && learn.view !== 'overview';
    return cmdOpen || popOpen || screen.classList.contains('nav-open') || onLearnSub || activeSc !== 'screen-home';
  };
  const armGuard = () => {
    if (guardArmed) return;
    try {
      history.pushState({ cccGuard: true }, '');
      guardArmed = true;
    } catch {}
  };

  const setOpen = (open) => {
    screen.classList.toggle('nav-open', open);
    if (open) {
      armGuard();
      nav.querySelector('.active')?.scrollIntoView({ block: 'center' });
    }
  };
  bar.addEventListener('click', () => setOpen(!screen.classList.contains('nav-open')));
  shade.addEventListener('click', () => setOpen(false));
  // learn.js handles the click first (bubbling to #screen-learn), then the drawer closes.
  nav.addEventListener('click', (e) => {
    if (e.target.closest('[data-lesson], [data-view]')) setTimeout(() => setOpen(false), 0);
  });

  new MutationObserver(() => {
    label();
    if (isDeep()) armGuard();
  }).observe(nav, { childList: true, subtree: true });

  document.addEventListener('click', () => {
    setTimeout(() => {
      if (isDeep()) armGuard();
    }, 0);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && screen.classList.contains('nav-open')) setOpen(false);
  });

  window.addEventListener('exam:switched', () => {
    setOpen(false);
    label();
  });

  window.addEventListener('popstate', () => {
    guardArmed = false;
    const cmd = document.getElementById('cmdModal');
    const keys = document.getElementById('keysModal');
    if ((cmd && !cmd.hidden) || (keys && !keys.hidden)) {
      if (typeof closeModals === 'function') closeModals();
      if (isDeep()) armGuard();
      return;
    }
    const exMenu = document.getElementById('topExamMenu');
    const scMenu = document.getElementById('topScaleMenu');
    if ((exMenu && !exMenu.hidden) || (scMenu && !scMenu.hidden)) {
      if (typeof closeExamMenu === 'function') closeExamMenu();
      if (typeof closeScaleMenu === 'function') closeScaleMenu();
      if (isDeep()) armGuard();
      return;
    }
    if (screen.classList.contains('nav-open')) {
      setOpen(false);
      if (isDeep()) armGuard();
      return;
    }
    const activeSc = document.querySelector('.screen.active')?.id || 'screen-home';
    if (activeSc === 'screen-learn' && typeof learn !== 'undefined' && learn.view !== 'overview') {
      learn.view = 'overview';
      if (typeof renderLearn === 'function') renderLearn({ animateView: true });
      armGuard();
      return;
    }
    if (activeSc !== 'screen-home' && typeof show === 'function') {
      if (typeof examActive === 'function' && examActive()) {
        if (typeof pauseExam === 'function' && !exam.pausedAt) pauseExam();
      }
      show('home');
    }
  });

  label();
})();
