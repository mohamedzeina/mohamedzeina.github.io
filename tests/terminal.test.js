// The ⌘K terminal: what Enter runs for each kind of input, and the bits around it.

// [typed, what should run (string or RegExp), check on { out, hash, opened, crt, dev }]
const ENTER_CASES = [
  ['cat', 'cat resume', s => s.out.includes('MOHAMED ZEINA')],
  ['ca', 'cat resume', s => s.out.includes('MOHAMED ZEINA')],
  ['cat r', 'cat resume', s => s.out.includes('MOHAMED ZEINA')],
  ['cat resume', 'cat resume', s => s.out.includes('MOHAMED ZEINA')],
  ['CAT', 'cat resume', s => s.out.includes('MOHAMED ZEINA')],
  ['cat foo', 'cat foo', s => s.out.includes('no such file')],
  ['cat resume.pdf', 'cat resume.pdf', s => s.opened.includes('resume.pdf')],
  ['cd', 'cd home', s => s.hash === '#home'],
  ['cd ab', 'cd about', s => s.hash === '#about'],
  ['cd   about', 'cd about', s => s.hash === '#about'],
  ['cd pro', 'cd projects', s => s.hash === '#projects'],
  ['cd work', 'cd work', s => s.hash === '#experience'],
  ['cd xyz', 'cd xyz', s => s.out.includes('not found')],
  ['open hea', 'open hearsay', s => s.hash === '#projects/hearsay'],
  ['open tick', 'open tickethub', s => s.hash === '#projects/tickethub'],
  ['op', /^open \S+/, () => true],
  ['l', 'ls', s => s.out.includes('projects/')],
  ['ls', 'ls', s => s.out.includes('projects/')],
  ['ls pro', 'ls projects', s => s.out.includes('tickethub')],
  ['ls work', 'ls work', s => s.out.includes('open one with')],
  ['hel', 'help', s => s.out.includes('available commands')],
  ['who', 'whoami', s => s.out.includes('software engineer')],
  ['up', 'uptime', s => s.out.includes('session 0x')],
  ['em', 'email', s => s.out.includes('write an email')],
  ['gi', 'github', s => s.opened.some(u => u.includes('github.com'))],
  ['li', 'linkedin', s => s.opened.some(u => u.includes('linkedin'))],
  ['res', 'resume', s => s.opened.includes('resume.pdf')],
  ['sound on', 'sound on', s => s.out.includes('sound on')],
  ['sound off', 'sound off', s => s.out.includes('sound off')],
  ['sound loud', 'sound loud', s => s.out.includes('say on or off')],
  ['sudo', 'sudo', s => s.out.includes('nice try')],
  ['hint', 'hint', s => s.out.includes('secrets found')],
  ['matrix', 'matrix', s => s.crt],
  ['matrix', 'matrix', s => !s.crt],
  ['tick', 'open tickethub', s => s.hash === '#projects/tickethub'],
  ['xyzzy', 'xyzzy', s => s.out.includes('command not found')],
];

module.exports = {
  async 'Enter runs the right command for each input'({ open, cmd, state, assert }) {
    const page = await open('/');
    const bad = [];
    for (const [typed, want, check] of ENTER_CASES) {
      await page.evaluate(() => { window.__opened.length = 0; });
      const r = await cmd(page, typed);
      const s = { ...r, ...(await state(page)) };
      const ran = want instanceof RegExp ? want.test(r.echo || '') : r.echo === want;
      if (!ran || !check(s)) bad.push(`"${typed}" ran "${r.echo}" (want ${want}); hash ${s.hash}; out: ${s.out.slice(0, 80).replace(/\n/g, ' / ')}`);
    }
    assert.deepEqual(bad, []);
  },

  async '↑/↓ picks a suggestion, Tab completes, ↑ on an empty prompt recalls history'({ open, cmd, sleep, assert }) {
    const page = await open('/');
    await page.click('#cmd-open'); await sleep(250);
    await page.keyboard.type('ls');
    await page.keyboard.press('ArrowDown');
    let r = await cmd(page, '');
    assert.match(r.echo, /^ls \w+/, 'arrow-picked suggestion runs');

    await page.keyboard.type('ca');
    await page.keyboard.press('Tab');
    assert.equal(await page.$eval('.cmd-input', i => i.value), 'cat resume ');
    r = await cmd(page, '');
    assert.equal(r.echo, 'cat resume');

    await page.keyboard.press('ArrowUp');
    assert.equal(await page.$eval('.cmd-input', i => i.value), 'cat resume');
  },

  async 'clicking a suggestion runs it'({ open, sleep, assert }) {
    const page = await open('/');
    await page.click('#cmd-open'); await sleep(250);
    await page.keyboard.type('who');
    await page.click('.cmd-opt');
    await sleep(300);
    const echo = await page.evaluate(() => [...document.querySelectorAll('.cmd-echo')].pop()?.textContent);
    assert.equal(echo, 'whoami');
  },

  async 'cat resume shows from its first line, even right after another command'({ open, cmd, sleep, assert }) {
    for (const width of [1280, 390]) {
      const page = await open('/', { width, height: 844, mobile: width < 500 });
      await cmd(page, 'help', { wait: 100 }); // its delayed scroll must not win
      await cmd(page, 'cat resume', { wait: 1000 });
      const top = await page.evaluate(() => {
        const out = document.querySelector('.cmd-out');
        const echo = [...out.querySelectorAll('.cmd-echo')].pop();
        return echo.getBoundingClientRect().top - out.getBoundingClientRect().top;
      });
      assert.ok(top >= 0 && top < 40, `echo line ${top}px from the top at ${width}px`);
      assert.ok(await page.evaluate(() => [...document.querySelectorAll('.cmd-line')].pop().textContent.includes('resume.pdf')));
      await page.close();
    }
  },

  async '⌘K and / open it, Esc closes it, keys typed inside do not trigger shortcuts'({ open, sleep, state, assert }) {
    const page = await open('/');
    await page.keyboard.down('Meta'); await page.keyboard.press('k'); await page.keyboard.up('Meta');
    await sleep(200);
    assert.ok((await state(page)).cmdOpen, '⌘K opens');
    await page.keyboard.type('5h?');
    const s = await state(page);
    assert.equal(s.hash, '#home', 'digits typed in the terminal do not switch sections');
    assert.ok(!s.keysOpen);
    await page.keyboard.press('Escape'); await sleep(200);
    assert.ok(!(await state(page)).cmdOpen, 'Esc closes');
    await page.keyboard.press('/'); await sleep(200);
    assert.ok((await state(page)).cmdOpen, '/ opens');
    const closeIcon = () => page.$eval('.cmd-close svg', svg => getComputedStyle(svg).opacity);
    assert.equal(await closeIcon(), '0');
    await page.hover('.cmd-close');
    assert.equal(await closeIcon(), '1');
    await page.mouse.move(0, 0);
    assert.equal(await closeIcon(), '0');
    await page.click('.cmd-close');
    assert.ok(!(await state(page)).cmdOpen, 'red × closes');
  },
};
