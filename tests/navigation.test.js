// Boot loader, sections and keyboard shortcuts.

const booted = page => page.evaluate(() => document.documentElement.classList.contains('booted') && !document.getElementById('boot'));

module.exports = {
  async 'mobile navigation fits all five links and keeps manual flight above the map'({ open, assert }) {
    const page = await open('/', { width: 320, height: 700, mobile: true, reducedMotion: true });
    for (const width of [320, 360, 375, 390, 430, 480, 768, 900]) {
      await page.setViewport({ width, height: width === 320 ? 568 : width <= 375 ? 667 : 844, isMobile: true, hasTouch: true });
      const fits = await page.$eval('.nav-links', nav => {
        const boxes = [...nav.querySelectorAll('a')].map(a => a.getBoundingClientRect());
        return nav.scrollWidth <= nav.clientWidth && boxes.length === 5 &&
          boxes.every(b => b.top === boxes[0].top && b.height >= 44 && b.width >= 44 &&
            b.left >= 0 && b.right <= innerWidth);
      });
      assert.ok(fits, 'visible tap targets at ' + width);
      assert.ok(await page.$eval('.flight-mode button', button =>
        button.getBoundingClientRect().bottom <= Math.min(innerHeight,
          document.querySelector('.flight-map').getBoundingClientRect().top)), 'manual control at ' + width);
    }
    await page.setViewport({ width: 320, height: 700, isMobile: true, hasTouch: true });
    await page.tap('.nav-links [href="#contact"]');
    await page.waitForSelector('#contact', { visible: true });
  },

  async 'work: phone tabs fit, switch roles and open the flight map'({ open, assert }) {
    const page = await open('/#experience', { width: 320, height: 700, mobile: true, reducedMotion: true });
    assert.ok(await page.$eval('.roles .md-list', e => e.scrollWidth <= e.clientWidth));
    await page.tap('#exp-tab-2');
    await page.waitForSelector('#exp-2', { visible: true });
    await page.focus('#exp-tab-2');
    await page.keyboard.press('ArrowRight');
    await page.waitForSelector('#exp-3', { visible: true });
    await page.tap('#exp-tab-1');
    await page.tap('.role-demo');
    await page.waitForSelector('#home', { visible: true });
    assert.ok(await page.$eval('.flight-map', e => {
      const rect = e.getBoundingClientRect();
      return rect.top >= 0 && rect.bottom <= innerHeight;
    }));
  },

  async 'skills open the matching example and update the project picker'({ open, assert }) {
    const page = await open('/#about', { width: 390, height: 844, mobile: true, reducedMotion: true });
    for (const [id, slug] of Object.entries({
      'proj-7': 'iett-mcp', 'proj-5': 'multi-docker-fibonacci', 'proj-1': 'tickethub', 'proj-9': 'castle-rysen', home: null,
    })) {
      const selector = id === 'home' ? '[href="#home"]' : '[href="#projects/' + slug + '"]';
      await page.tap('.skill-group a' + selector);
      await page.waitForSelector('#' + id, { visible: true });
      if (id.startsWith('proj')) {
        const label = await page.$eval('.project-picker select', e => e.selectedOptions[0].text);
        assert.ok(label.endsWith(await page.$eval('#' + id + ' .project-title', e => e.textContent)));
      }
      await page.goBack();
      await page.waitForSelector('#about', { visible: true });
    }
  },

  async 'boot: auto-opens once, muted, with an immediate skip option'({ open, assert }) {
    const page = await open('/', { boot: true });
    assert.ok(await page.$eval('.boot-skip', b => b.offsetHeight >= 44));
    assert.equal(await page.$eval('#snd-toggle', b => b.getAttribute('aria-pressed')), 'false');
    await page.waitForSelector('#boot', { hidden: true, timeout: 2200 });
    assert.ok(await booted(page));
    await page.reload();
    assert.ok(await booted(page));
  },

  async 'boot: reboot restores the full hold-to-boot sequence'({ open, sleep, cmd, assert }) {
    const page = await open('/', { boot: true });
    await page.keyboard.press('Enter');
    await sleep(600);
    await cmd(page, 'reboot');
    await page.waitForSelector('.boot-gate:not([hidden])', { timeout: 15000 });
    await page.keyboard.down('Space');
    await sleep(500);
    const ps = await page.evaluate(() => new Promise(r => {
      const out = [];
      (function f() { out.push(+getComputedStyle(document.querySelector('.boot-track')).getPropertyValue('--p')); out.length < 8 ? requestAnimationFrame(f) : r(out); })();
    }));
    assert.ok(ps.every((p, i) => i === 0 || p >= ps[i - 1]), `bar only moves forward: ${ps}`);
    assert.ok(ps[7] > ps[0], 'bar moves frame to frame');
    await page.waitForSelector('.boot.granted', { timeout: 3000 });
    await page.keyboard.up('Space');
    await sleep(2500);
    assert.ok(await booted(page), 'site is up and the loader is gone');
  },

  async 'boot: Enter skips it; reduced motion never shows it'({ open, sleep, assert }) {
    let page = await open('/', { boot: true });
    await page.keyboard.press('Enter');
    assert.ok(await booted(page), 'Enter skips');
    page = await open('/', { boot: true, reducedMotion: true });
    assert.ok(await booted(page), 'reduced motion skips');
  },

  async 'keys pressed during boot do not switch sections'({ open, sleep, state, assert }) {
    const page = await open('/', { boot: true });
    // open() returns after the short intro may have ended, so replay it and press right away.
    const booting = () => page.evaluate(() => !document.documentElement.classList.contains('booted'));
    await page.evaluate(() => sessionStorage.clear());
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.keyboard.press('3');
    assert.ok(await booting(), 'the key landed during the intro');
    await page.waitForFunction(() => document.documentElement.classList.contains('booted'));
    await sleep(600);
    assert.equal((await state(page)).hash, '#home');
    await page.keyboard.press('3');
    await sleep(900);
    assert.equal((await state(page)).hash, '#education', 'the same key works once the site is up');
  },

  async 'number keys, h, ←/→ and the ? overlay'({ open, sleep, state, assert }) {
    const page = await open('/');
    const focus = () => page.evaluate(() => document.activeElement.dataset?.panel || document.activeElement.id);
    await page.keyboard.press('4'); await sleep(900);
    assert.equal((await state(page)).hash, '#projects');
    assert.equal(await focus(), 'projects', 'focus moves to the panel');
    await page.keyboard.press('h'); await sleep(900);
    assert.equal((await state(page)).hash, '#home');
    await page.keyboard.press('ArrowRight'); await sleep(900);
    assert.equal((await state(page)).hash, '#about');
    await page.keyboard.press('ArrowLeft'); await sleep(900);
    assert.equal((await state(page)).hash, '#home');
    await page.keyboard.press('?'); await sleep(300);
    assert.ok((await state(page)).keysOpen);
    await page.keyboard.press('2'); await sleep(900);
    const s = await state(page);
    assert.equal(s.hash, '#experience', 'a number key works from the overlay');
    assert.ok(!s.keysOpen, 'and closes it');
  },

  async '↑/↓ move through the project list without switching sections'({ open, sleep, state, assert }) {
    const page = await open('/#projects');
    const items = await page.$$eval('[data-panel=projects] .md-item', els => els.map(e => e.id));
    await page.focus('#' + items[0]);
    await page.keyboard.press('ArrowDown'); await sleep(300);
    const sel = await page.$eval('[data-panel=projects] .md-item[aria-selected=true]', e => e.id);
    assert.equal(sel, items[1]);
    assert.equal((await state(page)).hash, '#projects/castle-rysen');
  },

  async 'every section opens from its URL'({ open, assert }) {
    for (const name of ['home', 'about', 'experience', 'education', 'projects', 'contact']) {
      const page = await open('/#' + name, { reducedMotion: true });
      const shown = await page.$$eval('.panel[data-panel]', ps => ps.filter(p => !p.hidden).map(p => p.dataset.panel));
      assert.deepEqual(shown, [name]);
      await page.close();
    }
  },
};
