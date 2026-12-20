/* ═══════════════════════════════════════════════════
   MOHAMED ZEINA / PORTFOLIO v2 / MAIN
═══════════════════════════════════════════════════ */

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ─── analytics (GoatCounter: no cookies, no personal data) ───
   mzTrack('/#projects') counts a page view; mzTrack('cmd/cat', true) an
   event. GoatCounter's script loads async at the end of <body> and skips
   localhost; until it's there (or if a blocker stops it) this does nothing. */
window.mzTrack = (path, event = false) => {
  try { window.goatcounter?.count?.({ path, title: event ? path : document.title, event }); } catch {}
};
// outbound links, the resume and the contact brief, by where they go (never what was typed)
document.addEventListener('click', e => {
  const a = e.target.closest?.('a[href]');
  if (!a) return;
  const href = a.getAttribute('href');
  if (/resume\.pdf$/.test(href)) window.mzTrack('click/resume.pdf', true);
  else if (a.id === 'brief-send') window.mzTrack('contact/brief-' + (document.getElementById('brief-kind')?.value || 'none'), true);
  else if (href.startsWith('mailto:')) window.mzTrack('contact/mailto', true);
  else if (/^https?:/.test(href) && !href.includes(location.host)) window.mzTrack('out/' + new URL(href).host.replace(/^www\./, ''), true);
}, true);

// Show Istanbul time even when the visitor is in another time zone.
const sysTime = document.getElementById('sys-time');
if (sysTime) {
  const clock = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit',
  });
  const tick = () => {
    const time = clock.format(new Date());
    if (sysTime.textContent !== time) sysTime.textContent = time;
  };
  tick();
  setInterval(tick, 1000);
}

/* ─── session id and uptime ───
   A made-up id that lasts for the tab (it survives a reload), and the
   time since this page loaded. Both are for flavor; cmd.js prints them
   for "uptime". */
window.mzSession = (() => {
  let id;
  try { id = sessionStorage.getItem('mz.session'); } catch {}
  if (!id) {
    const hex = () => Math.floor(Math.random() * 0x10000).toString(16).toUpperCase().padStart(4, '0');
    id = `0x${hex()}-${hex()}`;
    try { sessionStorage.setItem('mz.session', id); } catch {}
  }
  return id;
})();
window.mzUptime = () => {
  const s = Math.floor(performance.now() / 1000);
  return [s / 3600, (s % 3600) / 60, s % 60].map(n => String(Math.floor(n)).padStart(2, '0')).join(':');
};

/* ─── custom cursor (desktop only) ───────────────── */
const cursorDot = document.getElementById('cursor-dot');
const cursorRing = document.getElementById('cursor-ring');
const supportsHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

if (cursorDot && cursorRing && supportsHover && !reducedMotion) {
  let mouseX = window.innerWidth / 2;
  let mouseY = window.innerHeight / 2;
  let ringX = mouseX;
  let ringY = mouseY;
  let active = false;

  window.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
    if (!active) {
      document.body.classList.add('cursor-active');
      active = true;
    }
  });

  window.addEventListener('mouseleave', () => {
    document.body.classList.remove('cursor-active');
    active = false;
  });

  function tick() {
    cursorDot.style.transform = `translate(${mouseX}px, ${mouseY}px) translate(-50%, -50%)`;
    ringX += (mouseX - ringX) * 0.18;
    ringY += (mouseY - ringY) * 0.18;
    cursorRing.style.transform = `translate(${ringX}px, ${ringY}px) translate(-50%, -50%)`;
    requestAnimationFrame(tick);
  }
  tick();

  // expand on interactive elements (delegated, so hidden/re-shown panels work)
  const interactive = 'a, button';
  document.addEventListener('mouseover', (e) => {
    document.body.classList.toggle('cursor-hover', !!e.target.closest(interactive));
  });
}


/* ─── contact ─── */
(() => {
  const address = document.getElementById('email-address');
  const copy = document.querySelector('.btn-copy');
  const label = copy.querySelector('.copy-label');
  const icon = copy.querySelector('use');
  let reset;
  copy.addEventListener('click', async () => {
    window.mzTrack('contact/copy-email', true);
    try {
      await navigator.clipboard.writeText(address.textContent);
      label.textContent = 'Copied';
      icon.setAttribute('href', '#i-check');
      copy.classList.add('copied');
    } catch {
      window.getSelection().selectAllChildren(address);
      copy.classList.remove('copied');
      icon.setAttribute('href', '#i-copy');
      label.textContent = 'Address selected';
    }
    clearTimeout(reset);
    reset = setTimeout(() => {
      label.textContent = 'Copy';
      icon.setAttribute('href', '#i-copy');
      copy.classList.remove('copied');
    }, 2000);
  });

  const send = document.getElementById('brief-send');
  const note = document.getElementById('brief-note');
  const topic = document.getElementById('brief-kind');
  function update() {
    const subject = topic.value === 'hi' ? 'Hi Mohamed' : topic.selectedOptions[0].text;
    const body = ['Hi Mohamed,', '', note.value.trim()].join('\n');
    send.href = address.href + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  }
  topic.addEventListener('change', update);
  note.addEventListener('input', update);
  note.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); send.click(); }
  });
  update();
})();

/* ─── list / detail switchers (experience, projects) ─ */
let selectProject;
document.querySelectorAll('.md').forEach(md => {
  const items = [...md.querySelectorAll('.md-item')];
  const details = items.map(it => document.getElementById(it.getAttribute('aria-controls')));

  const picker = md.querySelector('.project-picker select');
  if (picker) {
    let group;
    items.forEach((item, i) => {
      const other = item.previousElementSibling?.matches('.project-divider');
      if (!i || other) {
        group = document.createElement('optgroup');
        group.label = other ? 'Other projects' : 'Featured projects';
        picker.append(group);
      }
      const label = item.querySelector('.md-name').textContent;
      group.append(new Option(String(i + 1).padStart(2, '0') + ' / ' + label, item.dataset.slug));
    });
    picker.addEventListener('change', () => choose(picker.selectedIndex));
    picker.previousElementSibling.addEventListener('click', () => choose((picker.selectedIndex + items.length - 1) % items.length));
    picker.nextElementSibling.addEventListener('click', () => choose((picker.selectedIndex + 1) % items.length));

    selectProject = slug => {
      const i = items.findIndex(item => item.dataset.slug === slug);
      select(Math.max(0, i));
      revealProject();
      return i >= 0 ? items[i].querySelector('.md-name').textContent : null;
    };
  }

  function choose(i, focus = false) {
    if (picker) show('projects/' + items[i].dataset.slug);
    else select(i);
    if (focus) {
      items[i].focus();
      items[i].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }

  function select(i) {
    if (picker) picker.selectedIndex = i;
    items.forEach((it, j) => {
      const on = i === j;
      it.classList.toggle('active', on);
      it.setAttribute('aria-selected', String(on));
      it.tabIndex = on ? 0 : -1;
      if (details[j]) {
        details[j].hidden = !on;
        if (!on) {
          details[j].querySelector('video')?.pause();
          details[j].querySelector('details')?.removeAttribute('open');
        }
      }
    });
    // Details stay in layout now, so restart the entrance animation by hand.
    const d = details[i];
    if (d) {
      d.style.animation = 'none';
      void d.offsetWidth;
      d.style.animation = '';
    }
  }

  items.forEach((it, i) => {
    it.addEventListener('click', () => choose(i));
    it.addEventListener('keydown', e => {
      const n = items.length;
      if (list.getAttribute('aria-orientation') === 'horizontal' && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        choose((i + (e.key === 'ArrowLeft' ? -1 : 1) + n) % n, true);
        return;
      }
      const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: n - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      choose((to + n) % n, true);
    });
  });
  select(0);

  // Keep a long list inside the panel: cap its height to the space left below the
  // section header, and fade whichever edge still hides items.
  const list = md.querySelector('.md-list');
  const panel = md.closest('.panel');
  const narrow = window.matchMedia('(max-width: 900px)');

  // Direct links and history changes don't focus a tab. Keep the selected row
  // clear of the list fades without scrolling the surrounding project panel.
  function revealProject() {
    if (!picker || !list.clientHeight || list.scrollHeight <= list.clientHeight) return;
    const active = items[picker.selectedIndex];
    const top = active.offsetTop - items[0].offsetTop;
    const bottom = top + active.offsetHeight;
    if (top < list.scrollTop + 40 || bottom > list.scrollTop + list.clientHeight - 56) {
      list.scrollTop = top - (list.clientHeight - active.offsetHeight) / 2;
    }
  }

  // Items' resting extent along the list. offsetTop/Left ignore transforms, so the
  // entrance animation (items sliding up from 20px lower) can't make a list look too long.
  function contentLength(horizontal) {
    const first = items[0], last = items[items.length - 1];
    return horizontal
      ? last.offsetLeft + last.offsetWidth - first.offsetLeft
      : last.offsetTop + last.offsetHeight - first.offsetTop;
  }

  const isHorizontal = () => getComputedStyle(list).flexDirection === 'row';

  function updateFades() {
    const horizontal = isHorizontal();
    const size = horizontal ? list.clientWidth : list.clientHeight;
    const cs = getComputedStyle(list);
    const padding = horizontal
      ? parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight)
      : parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const overflows = contentLength(horizontal) > size - padding + 1;
    if (!horizontal) list.dataset.scroll = String(overflows);
    const pos = horizontal ? list.scrollLeft : list.scrollTop;
    const total = horizontal ? list.scrollWidth : list.scrollHeight;
    list.dataset.moreStart = String(overflows && pos > 4);
    list.dataset.moreEnd = String(overflows && pos + size < total - 8);
  }

  function fit() {
    if (!panel || panel.hidden) return;
    list.setAttribute('aria-orientation', isHorizontal() ? 'horizontal' : 'vertical');
    if (narrow.matches) {
      list.style.maxHeight = '';
    } else {
      // Measure against the container's top, not the list's position on screen: the panel
      // centres short content, so the list moves once it is capped.
      const container = md.closest('.container') || panel;
      const cs = getComputedStyle(panel);
      const above = list.getBoundingClientRect().top - container.getBoundingClientRect().top;
      const room = panel.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - above;
      list.style.maxHeight = Math.max(260, Math.floor(room)) + 'px';
      revealProject();
    }
    updateFades();
  }

  list.addEventListener('scroll', updateFades, { passive: true });
  list.addEventListener('animationend', updateFades);
  // Re-measure when the panel is shown or resized, when the header above the list changes
  // height, and once web fonts have loaded (they change the header's height).
  if (panel) {
    const ro = new ResizeObserver(fit);
    ro.observe(panel);
    ro.observe(md.closest('.container') || md);
  }
  document.fonts?.ready.then(fit);
  narrow.addEventListener('change', fit);
});


// Small, local examples of project behavior.
const checkout = document.querySelector('.checkout');
const stages = checkout.querySelectorAll('li');
const nextStage = checkout.querySelector('button');
nextStage.addEventListener('click', () => {
  const step = (Number(checkout.dataset.stage) + 1) % stages.length;
  checkout.dataset.stage = step;
  stages.forEach((line, i) => { line.hidden = step !== i; });
  checkout.querySelector('.demo-label span').textContent = (step + 1) + ' / ' + stages.length;
  checkout.querySelector('.ticket-stub span').textContent = ['LEFT', 'HELD', 'SOLD'][step];
  nextStage.textContent = ['Reserve →', 'Simulate payment →', 'Replay ↻'][step];
});

const seats = document.getElementById('seat-count');
const [decrease, increase] = document.querySelectorAll('.seat-stepper button');
function updateTotal() {
  const count = seats.valueAsNumber;
  decrease.disabled = count <= Number(seats.min);
  increase.disabled = count >= Number(seats.max);
  document.querySelector('.notebook output').textContent =
    seats.value && seats.validity.valid ? String(count * 25) : 'Enter 1–99';
}
decrease.addEventListener('click', () => { seats.stepDown(); updateTotal(); });
increase.addEventListener('click', () => { seats.stepUp(); updateTotal(); });
seats.addEventListener('input', updateTotal);
updateTotal();

/* ─── heading reveals: words rise through a mask ─── */
// Each word (or inline element, like the hero's dot) gets a clipping wrapper; CSS animates
// the inner span up whenever its panel opens. <br>s are kept, so line breaks still hold.
document.querySelectorAll('.hero-name, .sec-title').forEach(h => {
  let i = 0;
  const wrap = node => {
    const outer = document.createElement('span');
    const inner = document.createElement('span');
    outer.className = 'rv';
    inner.style.setProperty('--i', i++);
    inner.append(node);
    outer.append(inner);
    return outer;
  };
  [...h.childNodes].forEach(n => {
    if (n.nodeType === Node.TEXT_NODE) {
      const parts = n.textContent.split(/(\s+)/).filter(Boolean);
      n.replaceWith(...parts.map(t => (/^\s+$/.test(t) ? document.createTextNode(t) : wrap(document.createTextNode(t)))));
    } else if (n.nodeName !== 'BR') {
      n.replaceWith(wrap(n.cloneNode(true)));
    }
  });
});


/* ─── tabbed sections (one view, no page scroll) ──── */
const panels = [...document.querySelectorAll('.panel[data-panel]')];
panels.forEach(p => p.setAttribute('tabindex', '-1')); // focus targets for keyboard paging
const order = panels.map(p => p.dataset.panel);
const tabLinks = document.querySelectorAll('[data-tab]');
const pagerPos = document.getElementById('pager-pos');
const pagerPrev = document.getElementById('pager-prev');
const pagerNext = document.getElementById('pager-next');
const baseTitle = document.title;
const aliases = { hero: 'home', work: 'experience' };
let current = null;

function resolve(hash) {
  const name = (hash || '').replace(/^#/, '');
  if (name.startsWith('projects/')) return name;
  const key = aliases[name] || name;
  return order.includes(key) ? key : null;
}

function show(route, push = true, focus = false, target = null) {
  const name = route.startsWith('projects/') ? 'projects' : route;
  if (!order.includes(name)) return;
  const samePanel = name === current;
  if (samePanel && (name !== 'projects' || (push && location.hash === '#' + route))) return;
  const from = order.indexOf(current);
  if (current === 'projects') {
    document.getElementById('tour-viewer').close();
    document.querySelectorAll('.net-dialog[open], #net-viewer[open]').forEach(dialog => dialog.close());
    document.querySelectorAll('#projects video').forEach(video => video.pause());
  }
  const project = name === 'projects' && selectProject(route.slice('projects/'.length));
  if (!project) route = name;
  current = name;
  document.title = name === 'home' ? baseTitle : `${project || name} // Mohamed Zeina`;
  const url = name === 'home' ? location.pathname + location.search : '#' + route;
  if (push) history.pushState({ panel: name }, '', url);
  else if (name === 'projects' && location.hash !== url) history.replaceState({ panel: name }, '', url);
  if (samePanel) return;
  if (from >= 0) window.mzSound?.play('tick');
  if (from >= 0) window.mzTrack(name === 'home' ? '/' : '/#' + name);

  const swap = () => panels.forEach(p => {
    const on = p.dataset.panel === name;
    p.hidden = !on;
    if (on) p.scrollTop = 0;
    // Keyboard paging moves focus into the new panel, so the tab or pager button that was
    // focused before doesn't keep its focus ring (arrow keys make browsers show it).
    if (on && focus) p.focus({ preventScroll: true });
    if (on && target) target.scrollIntoView({ block: 'center', behavior: 'instant' });
  });
  // Switch panels inside a view transition (see "panel transitions" in the CSS): the old
  // panel glitches out and the new one wipes in from the side you're heading towards.
  if (from >= 0 && document.startViewTransition && !reducedMotion && !document.hidden) {
    document.documentElement.dataset.dir = order.indexOf(name) > from ? 'next' : 'prev';
    const vt = document.startViewTransition(swap);
    vt.ready.catch(() => {});
    vt.finished.catch(() => {});
  } else {
    swap();
  }
  tabLinks.forEach(t => {
    const on = t.dataset.tab === name;
    t.classList.toggle('active', on && !t.classList.contains('nav-logo'));
    if (on) t.setAttribute('aria-current', 'page');
    else t.removeAttribute('aria-current');
    if (on && t.closest('.nav-links')) t.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });

  const idx = order.indexOf(name);
  const pad = n => String(n).padStart(2, '0');
  if (pagerPos) pagerPos.textContent = `${pad(idx)} / ${pad(order.length - 1)}`;
  if (pagerPrev) pagerPrev.disabled = idx === 0;
  if (pagerNext) pagerNext.disabled = idx === order.length - 1;

  document.body.classList.remove('cursor-hover');
}

function step(dir, focus = false) {
  const idx = order.indexOf(current) + dir;
  if (idx >= 0 && idx < order.length) show(order[idx], true, focus);
}

// any in-page link pointing at a panel switches tabs instead of scrolling
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const name = resolve(a.getAttribute('href'));
  if (!name) return;
  e.preventDefault();
  const demo = a.hasAttribute('data-drone-demo') ? document.querySelector('.station') : null;
  show(name, true, !!demo || a.matches('.skill-group a'), demo);
});

pagerPrev?.addEventListener('click', () => step(-1));
pagerNext?.addEventListener('click', () => step(1));

/* ─── keyboard shortcuts (? lists them) ───────────── */
const keysDlg = document.getElementById('keys');
const keysOpen = () => keysDlg && !keysDlg.hidden;
let keysFocus = null;
function toggleKeys(on = !keysOpen()) {
  if (!keysDlg) return;
  if (on) { keysFocus = document.activeElement; keysDlg.hidden = false; keysDlg.querySelector('.keys-box').focus(); }
  else { keysDlg.hidden = true; if (keysFocus && document.contains(keysFocus)) keysFocus.focus({ preventScroll: true }); }
}
keysDlg?.addEventListener('mousedown', e => { if (e.target === keysDlg) toggleKeys(false); });
keysDlg?.querySelector('.keys-close')?.addEventListener('click', () => toggleKeys(false));
document.getElementById('keys-open')?.addEventListener('click', () => toggleKeys(true));

document.addEventListener('keydown', e => {
  if (!document.documentElement.classList.contains('booted')) return;
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable]')) return;
  if (e.key === '?') { e.preventDefault(); toggleKeys(); return; }
  if (e.key === 'Escape' && keysOpen()) { e.preventDefault(); toggleKeys(false); return; }
  if (e.shiftKey) return;

  // 0 / h: home, 1–5: sections in nav order; any of them also closes the overlay
  const n = e.key === 'h' ? 0 : /^[0-9]$/.test(e.key) ? Number(e.key) : -1;
  if (n >= 0 && n < order.length) {
    e.preventDefault();
    if (keysOpen()) toggleKeys(false);
    show(order[n], true, true);
  } else if (e.key === 'ArrowRight') { e.preventDefault(); if (keysOpen()) toggleKeys(false); step(1, true); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); if (keysOpen()) toggleKeys(false); step(-1, true); }
});

window.addEventListener('popstate', () => show(resolve(location.hash) || 'home', false));

show(resolve(location.hash) || 'home', false);

/* ─── secrets ───
   Three easter eggs: "matrix", the Konami code, "sudo hire mohamed".
   Finding one is remembered (localStorage), ticked off in the ? overlay,
   and announced with a toast the first time. */
window.mzSecrets = ['matrix', 'konami', 'sudo'];
const secretsFound = () => { try { return JSON.parse(localStorage.getItem('mz.secrets') || '[]'); } catch { return []; } };
function paintSecrets() {
  const found = secretsFound();
  const countEl = document.getElementById('secrets-count');
  if (countEl) countEl.textContent = `${found.length}/${window.mzSecrets.length}`;
  document.querySelectorAll('.keys-secrets li[data-secret]').forEach(li => {
    const on = found.includes(li.dataset.secret);
    li.classList.toggle('found', on);
    li.textContent = on ? li.dataset.reveal : '???';
  });
}
window.mzSecret = id => {
  const found = secretsFound();
  if (found.includes(id)) return;
  found.push(id);
  try { localStorage.setItem('mz.secrets', JSON.stringify(found)); } catch {}
  paintSecrets();
  window.mzSound?.play('chime');
  window.mzTrack('secret/' + id, true);
  const t = document.createElement('div');
  t.className = 'secret-toast';
  t.setAttribute('role', 'status');
  t.textContent = found.length === window.mzSecrets.length
    ? `ALL ${found.length} SECRETS FOUND · NICE`
    : `SECRET FOUND · ${found.length}/${window.mzSecrets.length} · ${matchMedia('(hover: none)').matches ? 'terminal: hint' : 'press ? to see'}`;
  document.body.appendChild(t);
  t.addEventListener('animationend', () => t.remove());
};
window.mzSecretsFound = secretsFound;
paintSecrets();

// For whoever opens DevTools.
console.log(
  '%c[mz/]%c  hey, you opened the console. you\'re one of us.\n\n' +
  '  secrets on this site:\n' +
  '    · type "matrix" anywhere\n' +
  '    · ↑ ↑ ↓ ↓ ← → ← → B A (on a phone: cheat, in the terminal)\n' +
  '    · ⌘K, then: sudo hire mohamed\n\n' +
  '  source: https://github.com/mohamedzeina/mohamedzeina.github.io',
  'color:#64ffda;font:700 20px monospace', 'color:#7d8aa3;font:12px monospace'
);

/* ─── easter egg: green-phosphor CRT ───
   Type "matrix" anywhere, or in the terminal.
   Toggles html.crt until reload; the flash hides the swap. */
window.mzCRT = (on = !document.documentElement.classList.contains('crt')) => {
  if (on) window.mzSecret('matrix');
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) { root.classList.toggle('crt', on); return on; }
  const flash = document.createElement('div');
  flash.className = 'crt-flash';
  document.body.appendChild(flash);
  setTimeout(() => root.classList.toggle('crt', on), 140);
  flash.addEventListener('animationend', () => flash.remove());
  return on;
};
/* ─── easter egg: Konami code → cheat / dev mode ───
   ↑↑↓↓←→←→BA shows a "cheat activated" banner and turns on a dev view:
   dashed outlines on every box, a layout grid, and a HUD with FPS,
   viewport, the open section and whatever the pointer is over.
   The code again (or the HUD's exit button) turns it off. */
window.mzDev = (() => {
  const root = document.documentElement;
  let hud, grid, raf = 0, frames = 0, last = 0, fps = 0;
  const describe = el => {
    if (!(el instanceof Element) || hud?.contains(el)) return '';
    const cls = [...el.classList].slice(0, 2).map(c => '.' + c).join('');
    const r = el.getBoundingClientRect();
    return `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${cls}  ${Math.round(r.width)}×${Math.round(r.height)}`;
  };
  let hovered = '';
  const onOver = e => { const d = describe(e.target); if (d) hovered = d; };
  function paint(t) {
    frames++;
    if (t - last >= 500) {
      fps = Math.round((frames * 1000) / (t - last));
      frames = 0; last = t;
      const panel = document.querySelector('.panel[data-panel]:not([hidden])')?.dataset.panel || 'home';
      hud.querySelector('.dev-stats').textContent =
        `FPS ${fps} · ${innerWidth}×${innerHeight} · /${panel}\n${hovered || (matchMedia('(hover: none)').matches ? 'tap something' : 'hover something')}`;
    }
    raf = requestAnimationFrame(paint);
  }
  function banner(on) {
    const b = document.createElement('div');
    b.className = 'dev-banner';
    b.setAttribute('role', 'status');
    const t = document.createElement('strong'); t.textContent = on ? '★ CHEAT ACTIVATED ★' : 'CHEAT DEACTIVATED';
    const s = document.createElement('span'); s.textContent = on ? '+30 LIVES · DEV MODE ON' : 'back to normal mode';
    b.append(t, s);
    document.body.appendChild(b);
    setTimeout(() => b.remove(), 2400);
  }
  function set(on) {
    root.classList.toggle('dev', on);
    if (on) {
      grid = document.createElement('div'); grid.className = 'dev-grid';
      hud = document.createElement('div'); hud.className = 'dev-hud';
      const head = document.createElement('div'); head.className = 'dev-head';
      const title = document.createElement('span'); title.textContent = 'DEV MODE · LIVES 30';
      const x = document.createElement('button'); x.type = 'button'; x.textContent = 'exit'; x.addEventListener('click', () => set(false));
      head.append(title, x);
      const stats = document.createElement('pre'); stats.className = 'dev-stats'; stats.textContent = `FPS -- · ${innerWidth}×${innerHeight}\n${matchMedia('(hover: none)').matches ? 'tap something' : 'hover something'}`;
      hud.append(head, stats);
      document.body.append(grid, hud);
      document.addEventListener('mouseover', onOver);
      last = performance.now(); frames = 0;
      raf = requestAnimationFrame(paint);
    } else {
      cancelAnimationFrame(raf);
      document.removeEventListener('mouseover', onOver);
      hud?.remove(); grid?.remove(); hud = grid = null;
    }
    banner(on);
    if (on) setTimeout(() => window.mzSecret('konami'), 2400);
    return on;
  }
  return (on = !root.classList.contains('dev')) => set(on);
})();
{
  const KONAMI = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];
  let keys = [], typed = '';
  // Capture phase, so it runs before the ←/→ section shortcuts: once ↑↑↓↓ is in,
  // the arrows that follow belong to the code and don't switch sections.
  window.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey || !document.documentElement.classList.contains('booted')) return;
    if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable]')) return;
    const k = e.key.toLowerCase();
    // the longest run of recent keys that starts the code
    keys = [...keys, k];
    while (keys.length && KONAMI.slice(0, keys.length).join() !== keys.join()) keys.shift();
    if (keys.length > 4 && k.startsWith('arrow')) { e.preventDefault(); e.stopImmediatePropagation(); }
    typed = (typed + (k.length === 1 ? k : ' ')).slice(-6);
    if (typed === 'matrix') { typed = ''; window.mzCRT(); }
    if (keys.length === KONAMI.length) { keys = []; window.mzDev(); }
  }, true);
}

/* ─── tab title while you're away ───
   Switching to another tab shows "connection idle"; coming back flashes
   "reconnected" for a moment, then the section's own title returns. */
{
  let saved = null, timer = 0;
  document.addEventListener('visibilitychange', () => {
    clearTimeout(timer);
    if (document.hidden) {
      if (saved === null) saved = document.title;
      document.title = '[mz/] connection idle_';
    } else if (saved !== null) {
      const back = saved;
      saved = null;
      document.title = '[mz/] reconnected ✓';
      timer = setTimeout(() => { document.title = back; }, 1400);
    }
  });
}
