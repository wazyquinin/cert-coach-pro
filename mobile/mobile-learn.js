// Android only: Learn's lesson list becomes a slide-in drawer, opened from a sticky bar
// that shows where you are. Picking an item closes it. learn.js is unchanged.
(() => {
  const screen = document.getElementById('screen-learn');
  const nav = document.getElementById('learnNav');
  const bar = document.createElement('button');
  bar.className = 'm-learn-bar';
  bar.type = 'button';
  bar.innerHTML = '<span class="m-burger" aria-hidden="true">☰</span><span class="m-where"></span><span class="m-open">Lessons</span>';
  const shade = document.createElement('div');
  shade.className = 'm-shade';
  screen.prepend(bar);
  screen.append(shade);

  const setOpen = (open) => {
    screen.classList.toggle('nav-open', open);
    if (open) nav.querySelector('.active')?.scrollIntoView({ block: 'center' });
  };
  bar.addEventListener('click', () => setOpen(!screen.classList.contains('nav-open')));
  shade.addEventListener('click', () => setOpen(false));
  // learn.js handles the click first (bubbling to #screen-learn), then the drawer closes.
  nav.addEventListener('click', (e) => {
    if (e.target.closest('[data-lesson], [data-view]')) setTimeout(() => setOpen(false), 0);
  });

  // Keep the bar label in sync with the active item.
  const label = () => {
    const a = nav.querySelector('.active');
    let t = 'Curriculum';
    if (a) {
      const c = a.cloneNode(true);
      c.querySelectorAll('.ln-due, .ln-check, .ln-flag, .ln-quiz, .ln-pct').forEach((x) => x.remove());
      t = c.textContent.replace(/\s+/g, ' ').trim();
    }
    bar.querySelector('.m-where').textContent = t;
  };
  new MutationObserver(label).observe(nav, { childList: true, subtree: true });
  label();
})();
