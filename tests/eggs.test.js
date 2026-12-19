// Easter eggs (matrix, the Konami code, cheat, sudo) and the secrets counter.

const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];

async function press(page, sleep, keys) {
  for (const k of keys) { await page.keyboard.press(k); await sleep(90); }
  await sleep(700);
}

const secrets = page => page.evaluate(() => [
  document.getElementById('secrets-count').textContent,
  ...[...document.querySelectorAll('.keys-secrets li')].map(li => li.textContent),
]);

module.exports = {
  async 'typing matrix toggles the CRT theme'({ open, sleep, state, assert }) {
    const page = await open('/');
    await page.keyboard.type('matrix'); await sleep(700);
    assert.ok((await state(page)).crt);
    await page.keyboard.type('matrix'); await sleep(700);
    assert.ok(!(await state(page)).crt);
  },

  async 'the Konami code turns on dev mode without switching sections'({ open, sleep, state, assert }) {
    const page = await open('/#about');
    await press(page, sleep, KONAMI);
    const s = await state(page);
    assert.ok(s.dev, 'dev mode on');
    assert.ok(!s.crt, 'and not the CRT');
    assert.equal(s.hash, '#about', 'its ←/→ did not page between sections');
    assert.ok(await page.$('.dev-hud'), 'HUD shown');
    await page.click('.dev-head button'); await sleep(300);
    assert.ok(!(await state(page)).dev, 'exit button turns it off');
    assert.equal(await page.$('.dev-hud'), null);
  },

  async 'plain arrows still page; a broken Konami sequence frees them'({ open, sleep, state, assert }) {
    const page = await open('/#about');
    await press(page, sleep, ['ArrowRight']);
    assert.equal((await state(page)).hash, '#experience');
    await press(page, sleep, ['ArrowLeft']);
    assert.equal((await state(page)).hash, '#about');
    await press(page, sleep, ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowRight']);
    const s = await state(page);
    assert.equal(s.hash, '#experience');
    assert.ok(!s.dev);
    await press(page, sleep, ['ArrowUp', ...KONAMI]); // an extra ↑ first still counts
    assert.ok((await state(page)).dev);
  },

  async 'cheat in the terminal does what the Konami code does (for phones)'({ open, cmd, state, assert }) {
    const page = await open('/', { width: 390, height: 844, mobile: true });
    await cmd(page, 'cheat');
    const s = await state(page);
    assert.ok(s.dev);
    assert.ok(!s.cmdOpen, 'terminal closes so the banner shows');
  },

  async 'found secrets are counted, remembered and announced once'({ open, cmd, sleep, assert }) {
    let page = await open('/');
    assert.deepEqual(await secrets(page), ['0/3', '???', '???', '???']);
    await page.keyboard.type('matrix'); await sleep(400);
    assert.match(await page.$eval('.secret-toast', t => t.textContent), /SECRET FOUND · 1\/3/);
    await press(page, sleep, KONAMI);
    await sleep(2600); // the konami secret is counted once the banner fades
    const r = await cmd(page, 'hint');
    assert.match(r.out, /secrets found: 2\/3/);
    assert.match(r.out, /sudo/, 'hint gives the clue for the one left');
    const storage = await page.evaluate(() => localStorage.getItem('mz.secrets'));
    assert.deepEqual(JSON.parse(storage).sort(), ['konami', 'matrix']);

    page = await open('/', { storage: { 'mz.secrets': storage } });
    const list = await secrets(page);
    assert.equal(list[0], '2/3', 'remembered after reload');
    assert.match(list[1], /^matrix/);
    await page.keyboard.type('matrix'); await sleep(400);
    assert.equal(await page.$('.secret-toast'), null, 'no toast for one already found');
  },

  async 'sudo hire mohamed asks for a password, then opens a mail draft'({ open, cmd, sleep, assert }) {
    const page = await open('/');
    const r = await cmd(page, 'sudo hire mohamed', { wait: 1200 });
    assert.match(r.out, /password for recruiter/);
    assert.match(r.out, /access granted/);
    assert.ok(JSON.parse(await page.evaluate(() => localStorage.getItem('mz.secrets'))).includes('sudo'));
    const mail = await page.evaluate(() => window.__mail);
    assert.equal(mail.length, 1, 'one draft');
    assert.match(decodeURIComponent(mail[0]), /^mailto:mohamed\.zeina\.cv@gmail\.com\?subject=Let's talk: a role for you$/);
  },

  async 'the boot log and the console both hint at the secrets'({ open, sleep, assert }) {
    const logs = [];
    const page = await open('/', { boot: true });
    page.on('console', m => logs.push(m.text()));
    await page.evaluate(() => sessionStorage.setItem('mz.reboot', '1'));
    await page.reload({ waitUntil: 'networkidle0' });
    await page.waitForSelector('.boot-gate:not([hidden])', { timeout: 15000 });
    const boot = await page.$$eval('.boot-line', ls => ls.map(l => l.textContent).join('\n'));
    assert.match(boot, /\/dev\/matrix/);
    assert.match(boot, /cheat_codes/);
    assert.ok(logs.some(l => l.includes('[mz/]') && l.includes('matrix')), 'console banner');
  },
};
