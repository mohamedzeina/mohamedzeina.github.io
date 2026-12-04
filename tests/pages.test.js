// The 404 page's shell, and how overlays fit on a phone.

module.exports = {
  async '404: shows the path, and its shell takes you home without the boot loader'({ open, sleep, assert }) {
    const page = await open('/some/old-page', { boot: true });
    assert.equal(await page.$eval('#path', e => e.textContent), '/some/old-page');
    await page.keyboard.type('cat');
    await page.keyboard.press('Enter');
    assert.match(await page.$eval('#log', e => e.textContent), /which file\?/);
    await Promise.all([
      page.waitForNavigation(),
      (async () => { await page.keyboard.type('cd pro'); await page.keyboard.press('Enter'); })(),
    ]);
    await sleep(500);
    const s = await page.evaluate(() => ({ url: location.pathname + location.hash, booted: document.documentElement.classList.contains('booted'), boot: !!document.getElementById('boot') }));
    assert.deepEqual(s, { url: '/#projects', booted: true, boot: false }, 'skipped the loader once');
    await page.reload({ waitUntil: 'networkidle0' });
    assert.ok(await page.$('#boot'), 'and shows it again on the next load');
  },

  async '404: unknown commands and sections say so'({ open, assert }) {
    const page = await open('/nope', { boot: true });
    for (const c of ['xyzzy', 'cd nowhere']) { await page.keyboard.type(c); await page.keyboard.press('Enter'); }
    const log = await page.$eval('#log', e => e.textContent);
    assert.match(log, /command not found: xyzzy/);
    assert.match(log, /no such section: nowhere/);
  },

  async 'phone: cheat banner, secret toast and dev HUD fit on screen without wrapping'({ open, sleep, assert }) {
    const page = await open('/#projects', { width: 390, height: 844, mobile: true });
    await page.evaluate(() => window.mzDev(true));
    await sleep(800);
    const fit = sel => page.$eval(sel, e => {
      const r = e.getBoundingClientRect();
      return { inside: r.left >= 0 && r.right <= innerWidth, height: Math.round(r.height) };
    });
    const banner = await fit('.dev-banner');
    assert.ok(banner.inside, 'banner inside the screen');
    assert.ok(banner.height < 140, `banner is ${banner.height}px tall (wrapping?)`);
    await sleep(2400);
    const toast = await page.$eval('.secret-toast', e => ({ h: e.getBoundingClientRect().height, r: e.getBoundingClientRect().right, text: e.textContent }));
    assert.ok(toast.h < 40 && toast.r <= 390, `toast fits on one line: ${JSON.stringify(toast)}`);
    assert.match(toast.text, /terminal: hint/, 'phones are told about the terminal, not the ? key');
    const hud = await fit('.dev-hud');
    assert.ok(hud.inside, 'HUD inside the screen');
  },

  async 'tab title says idle while away, reconnected on return, then the section title'({ open, sleep, assert }) {
    const page = await open('/#projects', { reducedMotion: true });
    const title = await page.title();
    assert.equal(title, 'projects // Mohamed Zeina');
    const vis = hidden => page.evaluate(h => {
      Object.defineProperty(document, 'hidden', { value: h, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
    await vis(true);
    assert.equal(await page.title(), '[mz/] connection idle_');
    await vis(false);
    assert.match(await page.title(), /reconnected/);
    await sleep(1600);
    assert.equal(await page.title(), title);
  },

  async 'print: every section and entry is visible, the site chrome is not'({ open, assert }) {
    const page = await open('/#projects');
    await page.emulateMediaType('print');
    const r = await page.evaluate(() => {
      const seen = el => { const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0 && el.getBoundingClientRect().height > 0; };
      return {
        panels: [...document.querySelectorAll('.panel[data-panel]')].filter(p => !seen(p)).map(p => p.dataset.panel),
        details: [...document.querySelectorAll('.md-detail')].filter(d => !seen(d)).map(d => d.id),
        chrome: ['.sys-bar', '.navbar', '.footer', '#cmd', '.md-list', '.brief'].filter(sel => { const el = document.querySelector(sel); return el && seen(el); }),
        bg: getComputedStyle(document.body).backgroundColor,
      };
    });
    assert.deepEqual(r.panels, [], 'hidden panels');
    assert.deepEqual(r.details, [], 'hidden jobs / projects');
    assert.deepEqual(r.chrome, [], 'chrome still showing');
    assert.equal(r.bg, 'rgb(255, 255, 255)');
  },
};
