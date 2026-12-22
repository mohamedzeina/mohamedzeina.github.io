/* ═══════════════════════════════════════════════════
   COMMAND PALETTE / TERMINAL
   ⌘K, Ctrl+K or "/" opens a small shell. Commands navigate the site
   (cd, open), print things (help, ls, whoami) or act (email, resume).
   Projects and work entries are read from the page, so new ones show up
   here without changes. Suggestions filter as you type: ↑/↓ pick one,
   Tab completes it, Enter runs, Esc closes.
═══════════════════════════════════════════════════ */

(() => {
  const dlg = document.getElementById('cmd');
  const openBtn = document.getElementById('cmd-open');
  if (!dlg) return;

  const out = dlg.querySelector('.cmd-out');
  const input = dlg.querySelector('.cmd-input');
  const list = dlg.querySelector('.cmd-suggest');
  const EMAIL = 'mohamed.zeina.cv@gmail.com';
  const LINKS = {
    github: 'https://github.com/mohamedzeina',
    linkedin: 'https://www.linkedin.com/in/mohamed--zeina',
  };

  /* ─── what the page holds ─── */
  const slug = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const sections = [...document.querySelectorAll('.panel[data-panel]')].map(p => p.dataset.panel);
  const sectionAlias = { work: 'experience', home: 'home', '~': 'home' };
  const entries = [...document.querySelectorAll('.md-item')].map(btn => {
    const nameEl = btn.querySelector('.md-name');
    const name = [...nameEl.childNodes].filter(n => n.nodeType === Node.TEXT_NODE).map(n => n.textContent).join('').trim();
    const panel = btn.closest('.panel').dataset.panel;
    return { name, slug: btn.dataset.slug || slug(name), panel, btn, detail: document.getElementById(btn.getAttribute('aria-controls')) };
  });

  // Resolve a typed section name: exact name or alias first, then a unique prefix
  // ("ab" → about, "wo" → work → experience). Returns { panel } or { options: [...] }.
  function resolveSection(raw = '') {
    const q = raw.toLowerCase().replace(/^\/+|\/+$/g, '');
    if (!q) return { panel: 'home' };
    const names = [...sections, ...Object.keys(sectionAlias)];
    const exact = sectionAlias[q] || (sections.includes(q) ? q : null);
    if (exact) return { panel: exact };
    const panels = [...new Set(names.filter(n => n.startsWith(q)).map(n => sectionAlias[n] || n))];
    return panels.length === 1 ? { panel: panels[0] } : { options: panels };
  }
  // Same for projects and jobs: exact slug, then unique prefix, then unique substring.
  function resolveEntry(raw = '') {
    const q = slug(raw);
    if (!q) return { options: [] };
    const exact = entries.find(e => e.slug === q);
    if (exact) return { hit: exact };
    for (const test of [e => e.slug.startsWith(q), e => e.slug.includes(q)]) {
      const found = entries.filter(test);
      if (found.length === 1) return { hit: found[0] };
      if (found.length > 1) return { options: found.map(e => e.slug) };
    }
    return { options: [] };
  }
  const didYouMean = (cmd, what, options) =>
    line(options.length
      ? `${cmd}: ${what}: did you mean ${options.map(o => `${cmd} ${o}`).join(', ')}?`
      : `${cmd}: ${what}: not found (try: ${cmd === 'open' ? 'ls projects' : 'ls'})`, 'cmd-err');

  /* ─── output ─── */
  function line(text = '', cls = '') {
    const row = document.createElement('div');
    row.className = 'cmd-line' + (cls ? ' ' + cls : '');
    row.textContent = text;
    out.appendChild(row);
    return row;
  }
  function linkLine(label, href) {
    const row = line('', 'cmd-link');
    const a = document.createElement('a');
    a.href = href;
    a.textContent = label;
    if (/^https?:/.test(href)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    row.append('  → ', a);
  }
  function table(rows) {
    const w = Math.max(...rows.map(r => r[0].length)) + 3;
    rows.forEach(([a, b]) => line('  ' + a.padEnd(w) + b, 'cmd-dim'));
  }
  const scrollDown = () => { out.scrollTop = out.scrollHeight; };

  /* ─── resume.txt ───
     A plain-text cut of resume.tex (update both together). */
  // h: heading · t: title · m: meta line under a title · b: bullet · gap: blank line
  const RESUME = [
    ['h', 'MOHAMED ZEINA'],
    ['m', 'software engineer · istanbul, tr · open to work'],
    ['gap'],
    ['h', 'EXPERIENCE'],
    ['t', 'Embedded Systems & Full Stack Engineer (Contract)'],
    ['m', 'Energco, ZAIM Teknopark · Aug 2025 – Apr 2026'],
    ['b', 'sole developer of a multi-drone platform: 5 UAVs, 30 FPS video, live telemetry over WebSockets, failsafe handling'],
    ['b', 'ground control station in React + FastAPI with a live map and remote GPS navigation'],
    ['b', 'YOLOv8 tracking with PID-controlled flight; MAVLink and video on Raspberry Pi'],
    ['t', 'Teaching Assistant, Introduction to Computing'],
    ['m', 'Sabancı University · Sep 2021 – Jan 2024'],
    ['b', 'tutored 50+ students a week in C++; wrote and graded 30+ assignments and exams'],
    ['t', 'Full Stack Software Engineer Intern'],
    ['m', 'Interact Technologies · Jul – Sep 2019'],
    ['b', 'TCP/IP link at 99.9% delivery; GUI load time down 40%'],
    ['gap'],
    ['h', 'EDUCATION'],
    ['t', 'M.Sc. Computer Science & Engineering, Sabancı University'],
    ['m', 'Sep 2021 – Jan 2024 · GPA 3.91 / 4.0'],
    ['t', 'B.Sc. Computer Science & Engineering, Sabancı University'],
    ['m', 'Sep 2016 – Jun 2020 · GPA 3.73 / 4.0 · high honor'],
    ['gap'],
    ['h', 'PROJECTS'],
    ['b', 'TicketHub: 9 event-driven microservices on Kubernetes, Stripe Connect payouts'],
    ['b', 'iett-mcp: MCP server for live Istanbul bus data, on npm'],
    ['b', 'Hearsay: Next.js + Postgres community app (live)'],
    ['b', 'Dispatches: GraphQL + MongoDB + React (live)'],
    ['b', 'JSNote: in-browser JavaScript notebook on esbuild-wasm, on npm'],
    ['gap'],
    ['h', 'SKILLS'],
    ['m', 'TypeScript · Python · C++ · React · Next.js · Node · FastAPI · PostgreSQL · MongoDB · Redis · Docker · Kubernetes · AWS · GKE · MAVLink · OpenCV · YOLOv8 · Raspberry Pi'],
    ['gap'],
    ['m', 'CCNA in progress (expected Jan 2027) · Arabic (native), English (fluent)'],
  ];
  const RESUME_CLASS = { h: 'cmd-ok', t: '', m: 'cmd-dim cmd-in', b: 'cmd-dim cmd-bul', gap: 'cmd-gap' };
  function catResume(pdf) {
    if (pdf) return commands.resume.run();
    RESUME.forEach(([kind, text = '']) => line(kind === 'b' ? '· ' + text : text, RESUME_CLASS[kind]));
    linkLine('resume.pdf (full version)', 'resume.pdf');
    return 'from-top'; // long output: show it from its first line
  }

  /* ─── commands ─── */
  const goto = name => document.querySelector(`a[data-tab="${name}"]`)?.click();
  const later = fn => setTimeout(fn, 380); // let the reply show before the palette closes
  // Opens a mail draft. A named hook so the tests can catch it instead of the OS mail app.
  window.mzCompose = url => { location.href = url; };

  const commands = {
    help: {
      desc: 'list commands',
      run() {
        line('available commands:');
        table(Object.entries(commands).filter(([, c]) => !c.hidden).map(([k, c]) => [k + (c.args ? ' ' + c.args : ''), c.desc]));
        line('tip: Tab completes, ↑/↓ picks, Esc closes', 'cmd-dim');
        line('psst: not every command is listed. try: hint', 'cmd-dim');
      },
    },
    ls: {
      args: '[section]',
      desc: 'list sections, or what is in one',
      run([what]) {
        if (!what) { table(sections.map(s => [s + '/', s === 'home' ? '~' : ''])); return; }
        const { panel, options } = resolveSection(what);
        if (!panel) return didYouMean('ls', what, options);
        const items = entries.filter(e => e.panel === panel);
        if (!items.length) return line(`(${panel} has no entries; try: cd ${panel})`, 'cmd-dim');
        table(items.map(e => [e.slug, e.name]));
        line(`open one with: open ${items[0].slug}`, 'cmd-dim');
      },
    },
    cd: {
      args: '<section>',
      desc: 'go to a section',
      run([where = '']) {
        const { panel, options } = resolveSection(where);
        if (!panel) return didYouMean('cd', where, options);
        line(`→ /${panel}`, 'cmd-ok');
        later(() => { close(); goto(panel); });
      },
    },
    open: {
      args: '<project|job>',
      desc: 'show a project or job',
      run([what]) {
        if (!what) return line('open: which one? try: ls projects', 'cmd-err');
        const { hit, options } = resolveEntry(what);
        if (!hit) {
          const sec = resolveSection(what);
          if (sec.panel && !options.length) return commands.cd.run([sec.panel]);
          return didYouMean('open', what, options);
        }
        line(`→ ${hit.name}`, 'cmd-ok');
        hit.detail?.querySelectorAll('.project-links a[href], .md-detail > a[href]:not(.project-preview)').forEach(a => linkLine(a.textContent.trim().replace(/\s+/g, ' ') || a.href, a.href));
        later(() => { close(); if (hit.panel !== 'projects') goto(hit.panel); hit.btn.click(); });
      },
    },
    whoami: {
      desc: 'who is this',
      run() {
        line('mohamed zeina: software engineer, istanbul');
        line('built a ground station for five drones and an istanbul bus planner for ai assistants.', 'cmd-dim');
        line('studying for the ccna. try: open castle-rysen', 'cmd-dim');
      },
    },
    resume: {
      desc: 'open resume.pdf',
      run() { line('opening resume.pdf…', 'cmd-ok'); window.open('resume.pdf', '_blank', 'noopener'); },
    },
    cat: {
      args: '<file>',
      desc: 'print a file (try: cat resume)',
      run([file = '']) {
        if (/^res/.test(file)) return catResume(file.endsWith('.pdf'));
        line(`cat: ${file || '(nothing)'}: no such file (try: cat resume)`, 'cmd-err');
      },
    },
    email: {
      desc: 'copy the email address',
      async run() {
        try { await navigator.clipboard.writeText(EMAIL); line(`copied ${EMAIL}`, 'cmd-ok'); }
        catch { line(EMAIL); }
        linkLine('write an email', 'mailto:' + EMAIL);
      },
    },
    github: { desc: 'open github', run() { line('opening github…', 'cmd-ok'); window.open(LINKS.github, '_blank', 'noopener'); } },
    linkedin: { desc: 'open linkedin', run() { line('opening linkedin…', 'cmd-ok'); window.open(LINKS.linkedin, '_blank', 'noopener'); } },
    uptime: {
      desc: 'session id and time since load',
      run() {
        line(`up ${window.mzUptime?.() ?? '00:00:00'},  1 user,  session ${window.mzSession ?? 'unknown'}`);
      },
    },
    sound: {
      args: '[on|off]',
      desc: 'turn ui sounds on or off',
      run([v]) {
        if (!window.mzSound) return line('sound: not available', 'cmd-err');
        if (v && v !== 'on' && v !== 'off') return line('sound: say on or off', 'cmd-err');
        const on = window.mzSound.set(v ? v === 'on' : undefined);
        line(`sound ${on ? 'on' : 'off'}`, 'cmd-ok');
      },
    },
    clear: { desc: 'clear the screen', run() { out.replaceChildren(); } },
    reboot: {
      desc: 'replay the full boot sequence',
      run() {
        try { sessionStorage.setItem('mz.reboot', '1'); } catch {}
        line('rebooting…', 'cmd-ok');
        later(() => location.reload());
      },
    },
    exit: { desc: 'close the terminal', run() { close(); } },
    hint: {
      hidden: true,
      run() {
        const found = window.mzSecretsFound?.() || [];
        const clues = {
          matrix: 'red pill or blue pill? type the movie title without “The” anywhere on the page.',
          konami: '↑ ↑ ↓ ↓ … finish the classic Contra code to unlock dev mode. no keyboard? type cheat.',
          sudo: 'ask for root, and ask nicely: sudo …',
        };
        const left = Object.keys(clues).filter(k => !found.includes(k));
        line(`secrets found: ${found.length}/${Object.keys(clues).length}`, 'cmd-ok');
        if (!left.length) return line('you found them all. nice.', 'cmd-dim');
        left.forEach(k => line('  · ' + clues[k], 'cmd-dim'));
      },
    },
    cheat: {
      hidden: true,
      run() {
        const on = window.mzDev?.();
        line(on ? 'cheat activated. +30 lives.' : 'cheat deactivated.', 'cmd-ok');
        if (on) later(close);
      },
    },
    matrix: {
      hidden: true,
      run() {
        const on = window.mzCRT?.();
        if (on) { line('wake up, visitor…', 'cmd-ok'); line('green phosphor on. type matrix again to leave.', 'cmd-dim'); }
        else line('back to the real world.', 'cmd-ok');
      },
    },
    sudo: {
      hidden: true,
      async run(args) {
        if (args.join(' ') !== 'hire mohamed') return line('sudo: nice try. (hint: sudo hire mohamed)', 'cmd-err');
        const pw = line('[sudo] password for recruiter: ');
        for (let i = 0; i < 8; i++) { await new Promise(r => setTimeout(r, 70)); pw.textContent += '•'; }
        line('access granted. opening a draft…', 'cmd-ok');
        window.mzSecret?.('sudo');
        later(() => window.mzCompose(`mailto:${EMAIL}?subject=${encodeURIComponent("Let's talk: a role for you")}`));
      },
    },
  };

  let lateScroll = 0;
  function run(raw) {
    const text = raw.trim();
    if (!text) return;
    clearTimeout(lateScroll);
    const echo = line(text, 'cmd-echo');
    window.mzSound?.play('enter');
    history.unshift(text);
    const [name, ...args] = text.split(/\s+/);
    const cmd = commands[name.toLowerCase()];
    window.mzTrack?.('cmd/' + (cmd ? name.toLowerCase() : 'unknown'), true); // the command's name only, never what was typed
    const result = cmd ? cmd.run(args.map(a => a.toLowerCase())) : line(`zsh: command not found: ${name}  (try: help)`, 'cmd-err');
    if (result === 'from-top') { out.scrollTop += echo.getBoundingClientRect().top - out.getBoundingClientRect().top - 12; return; }
    scrollDown();
    // async commands print a little later
    lateScroll = setTimeout(scrollDown, 700);
  }

  /* ─── suggestions ─── */
  const suggestions = [
    // commands that run on their own (no args, or optional ones like ls [section])
    ...Object.entries(commands).filter(([, c]) => !c.hidden && (!c.args || c.args.startsWith('['))).map(([k, c]) => ({ text: k, desc: c.desc })),
    { text: 'cat resume', desc: 'resume as text, right here' },
    ...sections.filter(s => entries.some(e => e.panel === s)).map(s => ({ text: `ls ${s}`, desc: `list ${s}` })),
    ...sections.map(s => ({ text: `cd ${s}`, desc: 'go to section' })),
    ...entries.map(e => ({ text: `open ${e.slug}`, desc: e.name })),
  ];
  let shown = [], active = 0;
  let picked = false; // the highlight was moved with ↑/↓ since the last edit
  const history = [];
  let hIdx = -1;

  function suggest() {
    const q = input.value.trim().toLowerCase();
    // rank: name starts with the input, then name contains it, then description matches
    const rank = s => (s.text.startsWith(q) ? 0 : s.text.includes(q) ? 1 : s.desc.toLowerCase().includes(q) ? 2 : -1);
    shown = (q
      ? suggestions.map((s, i) => ({ s, i, r: rank(s) })).filter(x => x.r >= 0).sort((a, b) => a.r - b.r || a.i - b.i).map(x => x.s)
      : suggestions).slice(0, 7);
    active = Math.min(active, Math.max(0, shown.length - 1));
    list.replaceChildren(...shown.map((s, i) => {
      const li = document.createElement('li');
      li.id = 'cmd-opt-' + i;
      li.setAttribute('role', 'option');
      li.className = 'cmd-opt' + (i === active ? ' active' : '');
      li.setAttribute('aria-selected', String(i === active));
      const t = document.createElement('span'); t.className = 'cmd-opt-text'; t.textContent = s.text;
      const d = document.createElement('span'); d.className = 'cmd-opt-desc'; d.textContent = s.desc;
      li.append(t, d);
      li.addEventListener('mousedown', e => { e.preventDefault(); input.value = s.text; submit(); });
      return li;
    }));
    list.hidden = !shown.length;
    if (shown.length) input.setAttribute('aria-activedescendant', 'cmd-opt-' + active);
    else input.removeAttribute('aria-activedescendant');
  }

  function submit() {
    // What Enter runs, in order:
    //  1. a suggestion picked with ↑/↓, as picked;
    //  2. what's typed, if it is itself a suggestion ("ls", "cd about");
    //  3. the highlighted suggestion, if it completes what's typed ("cat" → "cat resume",
    //     "cd ab" → "cd about");
    //  4. what's typed, if it starts with a command ("sudo hire mohamed", "sound on");
    //  5. the highlighted suggestion, for anything else ("tick" → "open tickethub");
    //  6. what's typed (prints "command not found").
    const raw = input.value.trim();
    const typed = raw.toLowerCase().replace(/\s+/g, ' ');
    const sel = shown[active];
    let pick = raw;
    if (sel && picked) pick = sel.text;
    else if (suggestions.some(s => s.text === typed)) pick = typed;
    else if (sel && sel.text.startsWith(typed)) pick = sel.text;
    else if (commands[typed.split(' ')[0]]) pick = raw;
    else if (sel) pick = sel.text;
    input.value = '';
    hIdx = -1; active = 0; picked = false;
    run(pick);
    suggest();
  }

  input.addEventListener('input', () => { active = 0; hIdx = -1; picked = false; suggest(); });
  input.addEventListener('keydown', e => {
    if (!e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat) {
      if (e.key.length === 1) window.mzSound?.play('type');
      else if (e.key === 'Backspace' || e.key === 'Delete') window.mzSound?.play('erase');
    }
    if (e.key === 'Enter') { e.preventDefault(); submit(); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'Tab') {
      e.preventDefault();
      if (shown[active]) { input.value = shown[active].text + (shown[active].text.endsWith(' ') ? '' : ' '); active = 0; picked = false; suggest(); }
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const dir = e.key === 'ArrowDown' ? 1 : -1;
      // with an empty prompt, ↑ walks back through what you ran
      if (!input.value && dir < 0 && history.length) { hIdx = Math.min(history.length - 1, hIdx + 1); input.value = history[hIdx]; suggest(); return; }
      if (!shown.length) return;
      active = (active + dir + shown.length) % shown.length;
      picked = true;
      suggest();
    } else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); out.replaceChildren(); }
  });

  /* ─── open / close ─── */
  let lastFocus = null;
  function open(prefill = '') {
    if (!dlg.hidden) return;
    lastFocus = document.activeElement;
    dlg.hidden = false;
    document.body.classList.add('cmd-on');
    if (!out.childElementCount) {
      line('mz-shell 1.0. type help, or pick a suggestion.', 'cmd-dim');
    }
    input.value = prefill;
    active = 0;
    suggest();
    requestAnimationFrame(() => input.focus());
  }
  function close() {
    if (dlg.hidden) return;
    dlg.hidden = true;
    document.body.classList.remove('cmd-on');
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
  }

  document.addEventListener('keydown', e => {
    if (!document.documentElement.classList.contains('booted')) return;
    const typing = e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable]');
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); dlg.hidden ? open() : close(); }
    else if (e.key === '/' && !typing && dlg.hidden) { e.preventDefault(); open(); }
  });
  dlg.addEventListener('mousedown', e => { if (e.target === dlg) close(); }); // click the backdrop
  openBtn?.addEventListener('click', () => open());
  dlg.querySelectorAll('.cmd-close, .cmd-esc').forEach(button => button.addEventListener('click', close));

  // the hero's code block hints at it
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  document.querySelectorAll('.cmd-key').forEach(k => { k.textContent = mac ? '⌘K' : 'Ctrl K'; });
})();
