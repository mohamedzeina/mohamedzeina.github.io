/* ═══════════════════════════════════════════════════
   BOOT SEQUENCE (automatic intro or full terminal replay)
   The <head> script adds html.booted when the loader should be skipped
   (return visits or reduced motion). window.mzBoot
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
  const track = el.querySelector('.boot-track');
  const prompt = el.querySelector('.boot-prompt');
  const pct = el.querySelector('.boot-pct');
  const skip = el.querySelector('.boot-skip');

  const FILL_MS = 1500, DRAIN_MS = 600;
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
    ['ok', 'mavlink: telemetry link up'],
    ['ok', 'mounted /dev/matrix'],
    ['ok', 'loaded cheat_codes: ↑ ↑ ↓ ↓ ← → ← → B A'],
    ['ok', 'started open_to_work.service'],
  ];

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const SPIN = ['|', '/', '-', '\\'];

  // A timestamped line types itself out; a service line spins in [ .. ] until it reports OK.
  async function print([kind, text]) {
    const row = document.createElement('div');
    row.className = 'boot-line';
    const tag = document.createElement('span');
    const body = document.createElement('span');
    row.append(tag, ' ', body);
    log.appendChild(row);
    if (kind === 'ok') {
      tag.className = 'boot-wait';
      body.textContent = text;
      const spins = 4 + Math.floor(Math.random() * 6);
      for (let s = 0; s < spins && !done; s++) { tag.textContent = `[  ${SPIN[s % 4]}   ]`; await sleep(75); }
      tag.className = 'boot-ok';
      tag.textContent = '[  OK  ]';
      window.mzSound?.play('ok');
    } else {
      tag.className = 'boot-ts';
      tag.textContent = stamp();
      for (let c = 1; c <= text.length && !done; c += 2) {
        body.textContent = text.slice(0, c);
        if (c % 6 === 1) window.mzSound?.play('log');
        await sleep(16);
      }
      body.textContent = text;
    }
  }

  const replay = root.classList.contains('replay-boot');

  // Use elapsed time so slow frames never extend the log.
  function intro(now) {
    const messages = ['MZ-BIOS v3.0', 'mounted /experience', 'mounted /projects', 'mavlink: telemetry link up'];
    p = Math.min(1, (now - t0) / 1250);
    while (log.childElementCount < messages.length && log.childElementCount <= p * messages.length) {
      const row = document.createElement('div');
      row.className = 'boot-line';
      const tag = document.createElement('span');
      tag.className = 'boot-ok';
      tag.textContent = '[  OK  ]';
      row.append(tag, ' ', messages[log.childElementCount]);
      log.appendChild(row);
    }
    render();
    if (p >= 1) return boot();
    raf = requestAnimationFrame(intro);
  }

  // Only an explicit reboot waits for a hold.

  (async () => {
    if (!replay) {
      gate.hidden = false;
      prompt.replaceChildren(prompt.querySelector('.prompt-arrow'), ' STARTING PORTFOLIO', prompt.querySelector('.boot-caret'));
      intro(performance.now());
      return;
    }
    await sleep(300);
    for (const line of lines) {
      if (done) return;
      await print(line);
      await sleep(110 + Math.random() * 120);
    }
    if (done) return;
    gate.hidden = false;
    loop();
  })();

  // hold-to-boot meter: fills while held, drains when released
  // The fill is clipped continuously (CSS --p), so it glides across the segments.
  function render() {
    track.style.setProperty('--p', p.toFixed(4));
    pct.textContent = String(Math.round(p * 100)).padStart(3, ' ') + '%';
  }

  function loop(now = performance.now()) {
    const dt = last ? now - last : 0;
    last = now;
    p = Math.min(1, Math.max(0, p + (holding ? dt / FILL_MS : -dt / DRAIN_MS)));
    el.classList.toggle('holding', holding);
    render();
    window.mzSound?.hum(p, holding);
    if (p >= 1) return boot();
    raf = requestAnimationFrame(loop);
  }

  // Exit sequence (classes are styled in the CSS):
  //   granted: the bar turns lime and the prompt reads ACCESS GRANTED (only after a full hold)
  //   glitch:  the log jitters, splits and collapses
  //   seam:    a lime line draws across the middle of the screen
  //   open:    the screen splits along it like shutters, and the site powers on behind
  function boot(fast = false) {
    if (done) return;
    done = true;
    cancelAnimationFrame(raf);
    window.mzSound?.humStop();
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('keyup', onKeyUp, true);

    if (fast || !replay) {
      root.classList.add('booted');
      if (fast) el.remove();
      else {
        el.classList.add('open');
        setTimeout(() => el.remove(), 420);
      }
      finish();
      return;
    }

    const granted = !gate.hidden;
    if (granted) {
      p = 1; render();
      el.classList.add('granted');
      window.mzSound?.play('boot');
      const arrow = prompt.querySelector('.prompt-arrow');
      prompt.replaceChildren(arrow, ' ACCESS GRANTED');
    }
    const at = granted ? 420 : 0;
    const later = (ms, fn) => setTimeout(fn, at + ms);
    later(0, () => { el.classList.add('glitch'); window.mzSound?.play('glitch'); });
    later(200, () => el.classList.add('seam'));
    later(420, () => window.mzSound?.play('open'));
    later(480, () => {
      el.classList.add('open');
      root.classList.add('booted', 'powering');
      finish();
    });
    later(1600, () => { el.remove(); root.classList.remove('powering'); });
  }

  // Swallow keys while the loader is up, so ←/→ and Space don't reach the page behind it.
  function onKey(e) {
    e.stopPropagation();
    if (e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); if (!replay) boot(true); else if (!gate.hidden) holding = true; }
    else if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); boot(true); }
  }
  function onKeyUp(e) {
    e.stopPropagation();
    if (e.key === ' ' || e.key === 'Spacebar') holding = false;
  }
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('keyup', onKeyUp, true);

  el.addEventListener('pointerdown', e => {
    if (!replay || e.target.closest('.boot-skip') || gate.hidden) return;
    holding = true;
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => el.addEventListener(t, () => { holding = false; }));
  el.addEventListener('contextmenu', e => e.preventDefault()); // long-press on touch
  skip.addEventListener('click', () => boot(true));

  el.focus({ preventScroll: true });
})();
