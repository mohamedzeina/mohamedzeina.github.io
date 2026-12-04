/* ═══════════════════════════════════════════════════
   BOOT SEQUENCE (first visit of a session)
   The <head> script adds html.booted when the loader should be skipped
   (already booted this session, or reduced motion). window.mzBoot
   resolves once the site is up, so main.js can start its animations then.
═══════════════════════════════════════════════════ */

(() => {
  const root = document.documentElement;
  const el = document.getElementById('boot');
  let finish;
  window.mzBoot = new Promise(r => { finish = r; });

  if (!el || root.classList.contains('booted')) { el?.remove(); finish(); return; }

  const log = el.querySelector('.boot-log');
  const gate = el.querySelector('.boot-gate');
  const meter = el.querySelector('.boot-meter');
  const pct = el.querySelector('.boot-pct');
  const skip = el.querySelector('.boot-skip');

  const CELLS = 24, FILL_MS = 900, DRAIN_MS = 450;
  let holding = false, p = 0, last = 0, done = false, raf = 0;

  const count = id => document.querySelectorAll(`#${id} .md-item`).length;
  const t0 = performance.now();
  const stamp = () => `[${((performance.now() - t0) / 1000).toFixed(3).padStart(7, ' ')}]`;
  const lines = [
    ['', 'MZ-BIOS v3.0 // mohamedzeina.github.io'],
    ['', 'cpu0: sabanci.msc_cs  gpa=3.91  status=graduated'],
    ['ok', `mounted /experience (${count('experience')} entries)`],
    ['ok', `mounted /projects (${count('projects')} entries)`],
    ['ok', 'linked npm registry: iett-mcp, jsnote-zeina'],
    ['ok', 'mavlink: drone.swarm link up'],
    ['ok', 'started open_to_work.service'],
  ];

  function print([kind, text]) {
    const row = document.createElement('div');
    row.className = 'boot-line';
    const tag = kind === 'ok' ? '<span class="boot-ok">[  OK  ]</span>' : `<span class="boot-ts">${stamp()}</span>`;
    row.innerHTML = `${tag} <span></span>`;
    row.lastChild.textContent = text;
    log.appendChild(row);
  }

  // print the log, then open the gate
  let i = 0;
  (function next() {
    if (done) return;
    if (i < lines.length) { print(lines[i++]); setTimeout(next, 90 + Math.random() * 140); return; }
    gate.hidden = false;
    loop();
  })();

  // hold-to-boot meter: fills while held, drains when released
  function render() {
    const n = Math.round(p * CELLS);
    meter.textContent = '█'.repeat(n) + '░'.repeat(CELLS - n);
    pct.textContent = String(Math.round(p * 100)).padStart(3, ' ') + '%';
  }

  function loop(now = performance.now()) {
    const dt = last ? now - last : 0;
    last = now;
    p = Math.min(1, Math.max(0, p + (holding ? dt / FILL_MS : -dt / DRAIN_MS)));
    el.classList.toggle('holding', holding);
    render();
    if (p >= 1) return boot();
    raf = requestAnimationFrame(loop);
  }

  function boot() {
    if (done) return;
    done = true;
    cancelAnimationFrame(raf);
    p = 1; render();
    try { sessionStorage.setItem('mz.booted', '1'); } catch {}
    el.classList.add('leaving');
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('keyup', onKeyUp, true);
    // Hand the page over halfway through the wipe, so the hero rises in as it clears.
    setTimeout(() => { root.classList.add('booted'); finish(); }, 280);
    setTimeout(() => el.remove(), 700);
  }

  // Swallow keys while the loader is up, so ←/→ and Space don't reach the page behind it.
  function onKey(e) {
    e.stopPropagation();
    if (e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); if (!gate.hidden) holding = true; }
    else if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); boot(); }
  }
  function onKeyUp(e) {
    e.stopPropagation();
    if (e.key === ' ' || e.key === 'Spacebar') holding = false;
  }
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('keyup', onKeyUp, true);

  el.addEventListener('pointerdown', e => {
    if (e.target.closest('.boot-skip') || gate.hidden) return;
    holding = true;
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => el.addEventListener(t, () => { holding = false; }));
  el.addEventListener('contextmenu', e => e.preventDefault()); // long-press on touch
  skip.addEventListener('click', boot);

  el.focus({ preventScroll: true });
})();
