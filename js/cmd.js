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
    return { name, slug: slug(name), panel, btn, detail: document.getElementById(btn.getAttribute('aria-controls')) };
  });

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

  /* ─── commands ─── */
  const goto = name => document.querySelector(`a[data-tab="${name}"]`)?.click();
  const later = fn => setTimeout(fn, 380); // let the reply show before the palette closes

  const commands = {
    help: {
      desc: 'list commands',
      run() {
        line('available commands:');
        table(Object.entries(commands).filter(([, c]) => !c.hidden).map(([k, c]) => [k + (c.args ? ' ' + c.args : ''), c.desc]));
        line('tip: Tab completes, ↑/↓ picks, Esc closes', 'cmd-dim');
      },
    },
    ls: {
      args: '[section]',
      desc: 'list sections, or what is in one',
      run([what]) {
        if (!what) { table(sections.map(s => [s + '/', s === 'home' ? '~' : ''])); return; }
        const panel = sectionAlias[what] || what;
        const items = entries.filter(e => e.panel === panel);
        if (!sections.includes(panel)) return line(`ls: ${what}: no such section`, 'cmd-err');
        if (!items.length) return line(`(${panel} has no entries; try: cd ${what})`, 'cmd-dim');
        table(items.map(e => [e.slug, e.name]));
        line(`open one with: open ${items[0].slug}`, 'cmd-dim');
      },
    },
    cd: {
      args: '<section>',
      desc: 'go to a section',
      run([where = 'home']) {
        const panel = sectionAlias[where] || where.replace(/\/$/, '');
        if (!sections.includes(panel)) return line(`cd: ${where}: no such section`, 'cmd-err');
        line(`→ /${panel}`, 'cmd-ok');
        later(() => { close(); goto(panel); });
      },
    },
    open: {
      args: '<project|job>',
      desc: 'show a project or job',
      run([what]) {
        if (!what) return line('open: which one? try: ls projects', 'cmd-err');
        const q = slug(what);
        const hit = entries.find(e => e.slug === q) || entries.find(e => e.slug.startsWith(q)) || entries.find(e => e.slug.includes(q));
        if (!hit) {
          if (sections.includes(sectionAlias[q] || q)) return commands.cd.run([q]);
          return line(`open: ${what}: not found (try: ls projects)`, 'cmd-err');
        }
        line(`→ ${hit.name}`, 'cmd-ok');
        hit.detail?.querySelectorAll('.project-links a[href], .md-detail > a[href]:not(.project-preview)').forEach(a => linkLine(a.textContent.trim().replace(/\s+/g, ' ') || a.href, a.href));
        later(() => { close(); goto(hit.panel); hit.btn.click(); });
      },
    },
    whoami: {
      desc: 'who is this',
      run() {
        line('mohamed zeina: software engineer, istanbul');
        line('full-stack and embedded. msc cs, sabancı (gpa 3.91).', 'cmd-dim');
        line('builds multi-drone systems, event-driven microservices,', 'cmd-dim');
        line('and mcp servers that ship to npm.', 'cmd-dim');
      },
    },
    resume: {
      desc: 'open resume.pdf',
      run() { line('opening resume.pdf…', 'cmd-ok'); window.open('resume.pdf', '_blank', 'noopener'); },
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
    clear: { desc: 'clear the screen', run() { out.replaceChildren(); } },
    reboot: { desc: 'run the boot sequence again', run() { line('rebooting…', 'cmd-ok'); later(() => location.reload()); } },
    exit: { desc: 'close the terminal', run() { close(); } },
    sudo: {
      hidden: true,
      async run(args) {
        if (args.join(' ') !== 'hire mohamed') return line('sudo: nice try. (hint: sudo hire mohamed)', 'cmd-err');
        const pw = line('[sudo] password for recruiter: ');
        for (let i = 0; i < 8; i++) { await new Promise(r => setTimeout(r, 70)); pw.textContent += '•'; }
        line('access granted. opening a draft…', 'cmd-ok');
        later(() => { location.href = `mailto:${EMAIL}?subject=${encodeURIComponent("Let's talk: a role for you")}`; });
      },
    },
  };

  function run(raw) {
    const text = raw.trim();
    if (!text) return;
    line(text, 'cmd-echo');
    history.unshift(text);
    const [name, ...args] = text.split(/\s+/);
    const cmd = commands[name.toLowerCase()];
    if (cmd) cmd.run(args.map(a => a.toLowerCase()));
    else line(`zsh: command not found: ${name}  (try: help)`, 'cmd-err');
    scrollDown();
    // async commands print a little later
    setTimeout(scrollDown, 700);
  }

  /* ─── suggestions ─── */
  const suggestions = [
    ...Object.entries(commands).filter(([k, c]) => !c.hidden && !c.args).map(([k, c]) => ({ text: k, desc: c.desc })),
    ...sections.map(s => ({ text: `cd ${s}`, desc: 'go to section' })),
    { text: 'ls projects', desc: 'list projects' },
    ...entries.map(e => ({ text: `open ${e.slug}`, desc: e.name })),
  ];
  let shown = [], active = 0;
  const history = [];
  let hIdx = -1;

  function suggest() {
    const q = input.value.trim().toLowerCase();
    shown = (q ? suggestions.filter(s => s.text.includes(q) || s.desc.toLowerCase().includes(q)) : suggestions).slice(0, 7);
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
    // Enter runs what's typed; if it isn't a command, run the highlighted suggestion instead
    const typed = input.value.trim();
    const isCmd = commands[typed.split(/\s+/)[0]?.toLowerCase()];
    const pick = !isCmd && shown[active] ? shown[active].text : typed;
    input.value = '';
    hIdx = -1; active = 0;
    run(pick);
    suggest();
  }

  input.addEventListener('input', () => { active = 0; hIdx = -1; suggest(); });
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); submit(); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'Tab') {
      e.preventDefault();
      if (shown[active]) { input.value = shown[active].text + (shown[active].text.endsWith(' ') ? '' : ' '); suggest(); }
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const dir = e.key === 'ArrowDown' ? 1 : -1;
      // with an empty prompt, ↑ walks back through what you ran
      if (!input.value && dir < 0 && history.length) { hIdx = Math.min(history.length - 1, hIdx + 1); input.value = history[hIdx]; suggest(); return; }
      if (!shown.length) return;
      active = (active + dir + shown.length) % shown.length;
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
  dlg.querySelector('.cmd-esc')?.addEventListener('click', close);

  // the hero's code block hints at it
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  document.querySelectorAll('.cmd-key').forEach(k => { k.textContent = mac ? '⌘K' : 'Ctrl K'; });
})();
