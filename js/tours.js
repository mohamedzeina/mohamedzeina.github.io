// Product tours load media only when a visitor opens the project.
(() => {
  const viewer = document.getElementById('tour-viewer');
  const title = viewer.querySelector('strong');
  const content = viewer.querySelector('.tour-content');
  const [previous, next, close] = viewer.querySelectorAll('button');
  let step;
  previous.onclick = () => step(-1);
  next.onclick = () => step(1);
  close.onclick = () => viewer.close();
  viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });
  viewer.addEventListener('close', () => { content.replaceChildren(); });
  viewer.addEventListener('keydown', e => {
    e.stopPropagation(); // Keep the portfolio pager and terminal out of the dialog.
    if (e.target.tagName === 'VIDEO') return;
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });

  function media(button) {
    const video = button.dataset.media.endsWith('.mp4');
    const el = document.createElement(video ? 'video' : 'img');
    if (video) {
      el.controls = el.muted = el.playsInline = true;
      el.setAttribute('aria-label', button.dataset.alt);
    } else {
      el.alt = button.dataset.alt;
    }
    el.src = button.dataset.media;
    return el;
  }

  document.querySelectorAll('.tour').forEach(tour => {
    const project = tour.closest('.md-detail');
    const name = project.querySelector('.project-title').textContent;
    const screen = tour.querySelector('.tour-screen');
    const buttons = [...tour.querySelectorAll('[data-media]')];
    const expand = tour.querySelector('.tour-expand');
    let index = 0;

    function show(i) {
      index = (i + buttons.length) % buttons.length;
      const button = buttons[index];
      screen.querySelector('video')?.pause();
      buttons.forEach((b, j) => b.setAttribute('aria-pressed', String(j === index)));
      const preview = media(button);
      if (preview.tagName === 'IMG') {
        const open = document.createElement('button');
        open.type = 'button';
        open.setAttribute('aria-label', 'Expand ' + button.dataset.alt);
        open.setAttribute('aria-haspopup', 'dialog');
        if (button.dataset.preview === 'thread') {
          open.className = 'thread-frame';
          const frame = document.createElement('span');
          frame.append(preview);
          open.append(frame);
        } else {
          open.append(preview);
        }
        open.onclick = enlarge;
        screen.replaceChildren(open);
      } else {
        screen.replaceChildren(preview);
      }
      if (viewer.open) renderLarge();
    }

    function renderLarge() {
      const current = buttons[index];
      content.querySelector('video')?.pause();
      title.textContent = name + ' / ' + current.firstChild.textContent.trim() + (name === 'Dispatches' ? ' (sample data)' : '');
      const large = media(current);
      if (large.tagName === 'IMG') {
        const zoom = document.createElement('button');
        zoom.type = 'button';
        zoom.setAttribute('aria-label', 'Zoom preview');
        zoom.setAttribute('aria-pressed', 'false');
        zoom.append(large);
        zoom.onclick = () => zoom.setAttribute('aria-pressed', String(zoom.getAttribute('aria-pressed') !== 'true'));
        content.replaceChildren(zoom);
      } else {
        content.replaceChildren(large);
      }
      content.scrollTo(0, 0);
    }

    function enlarge() {
      screen.querySelector('video')?.pause();
      step = delta => show(index + delta);
      renderLarge();
      viewer.showModal();
    }

    expand.onclick = enlarge;
    buttons.forEach((button, i) => { button.onclick = () => show(i); });
    const load = () => { if (!project.hidden && !screen.firstChild) show(index); };
    load();
    new MutationObserver(load).observe(project, { attributes: true, attributeFilter: ['hidden'] });
  });
})();
