module.exports = {
  async 'expanded network supports zoom, nested inspection and Escape without losing diagnostics'({ open, assert }) {
    const page = await open('/#projects/castle-rysen', { reducedMotion: true });
    await page.click('.net-nav button:last-child');
    await page.select('.net-tools select', 'nat');
    await page.click('.net-expand');
    await page.click('[aria-label="Zoom in"]');
    assert.ok(await page.$eval('#net-viewer .net-viewport', el => el.scrollWidth > el.clientWidth && el.scrollLeft > 0));
    await page.click('[aria-label="Fit map"]');
    await page.click('[aria-label="Inspect FS-RTR1"]');
    await page.keyboard.press('Escape');
    await page.waitForSelector('.net-dialog', { hidden: true });
    assert.ok(await page.$eval('#net-viewer', el => el.open));
    await page.keyboard.press('Escape');
    await page.waitForSelector('#proj-9 .net-map', { visible: true });
    assert.equal(await page.$eval('.net-tools select', el => el.value), 'nat');
    assert.ok(await page.$eval('.net-expand', el => el === document.activeElement));
  },

  async 'expanded mobile map fits all devices and returns from subnetting'({ open, assert }) {
    const page = await open('/#projects/castle-rysen', { width: 320, height: 568, mobile: true, reducedMotion: true });
    await page.tap('.net-expand');
    assert.ok(await page.$eval('#net-viewer .net-viewport', el =>
      el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight + 1));
    await page.tap('.net-nav button:nth-child(2)');
    await page.tap('.net-plan summary');
    await page.tap('.net-close');
    await page.waitForSelector('#proj-9 .net-plan details[open]', { visible: true });
  },

  async 'deep links reveal the active project on short screens'({ open, assert }) {
    const page = await open('/#projects/multi-docker-fibonacci', { height: 650, reducedMotion: true });
    await page.waitForFunction(() => document.querySelector('#projects .md-list').scrollTop > 0);
    assert.ok(await page.$eval('#proj-tab-5', item =>
      item.getBoundingClientRect().bottom <= item.parentElement.getBoundingClientRect().bottom + 1));
  },

  async 'project links survive reload, history navigation and unknown slugs'({ open, assert }) {
    const page = await open('/#projects/castle-rysen', { reducedMotion: true });
    const active = () => page.$eval('#projects .md-detail:not([hidden]) h3', e => e.textContent);
    assert.equal(await active(), 'Castle Rysen');
    assert.equal(await page.title(), 'Castle Rysen // Mohamed Zeina');
    assert.deepEqual(await page.$$eval('.project-picker optgroup', groups =>
      groups.map(g => [...g.children].map(o => o.value))), [
      ['tickethub', 'castle-rysen', 'iett-mcp', 'steadio'],
      ['jsnote', 'hearsay', 'noblecart', 'dispatches', 'multi-docker-fibonacci'],
    ]);
    await page.click('#proj-tab-7');
    await page.reload();
    assert.equal(await active(), 'İETT MCP');
    await page.goBack();
    assert.equal(await active(), 'Castle Rysen');
    await page.goForward();
    assert.equal(await active(), 'İETT MCP');
    await page.evaluate(() => { location.hash = '#projects/unknown'; });
    await page.waitForFunction(() => location.hash === '#projects');
    assert.equal(await active(), 'TicketHub');
  },

  async 'Castle Rysen draws links and lets inspection interrupt a ping'({ open, assert }) {
    const page = await open('/#projects');
    await page.click('#proj-tab-9');
    await page.waitForFunction(() => document.querySelector('.net-wires path')?.getTotalLength() > 0);
    assert.ok(await page.$$eval('.net-wires path', paths =>
      paths.length === 26 && paths.every(path => path.getTotalLength() > 0)));
    await page.click('.net-nav button:last-child');
    await page.click('.net-ping');
    await page.waitForSelector('.net-map i:not([hidden])');
    await page.click('[aria-label="Inspect Patron"]');
    assert.equal(await page.$eval('.net-map i', dot => dot.hidden), true);
    assert.match(await page.$eval('.net-dialog p', el => el.textContent), /10.0.18.34/);
    await page.keyboard.press('Escape');
    await page.click('.net-ping');
    await page.waitForSelector('.net-log[data-status="pass"]');
  },

  async 'Castle Rysen replays routing, NAT and isolation on mobile with reduced motion'({ open, assert }) {
    const page = await open('/#projects', { width: 320, height: 844, mobile: true, reducedMotion: true });
    await page.select('.project-picker select', 'castle-rysen');
    const result = () => page.$eval('.net-log strong', el => el.textContent);
    assert.equal(await page.$$eval('.net-map button', nodes => nodes.length), 22);
    await page.tap('[aria-label="Inspect FS-RTR1"]');
    assert.match(await page.$eval('.net-dialog pre', el => el.textContent), /standby 40 priority 105/);
    await page.tap('.net-dialog button');
    await page.tap('.net-nav button:nth-child(2)');
    await page.tap('.net-plan summary');
    assert.match(await page.$eval('.net-plan details p', el => el.textContent), /10.0.18.31/);
    await page.tap('.net-nav button:last-child');
    for (const scenario of ['ospf', 'nat']) {
      await page.select('.net-tools select', scenario);
      await page.tap('.net-mode button:first-child');
      assert.equal(await result(), '0/4 replies');
      await page.tap('.net-mode button:last-child');
      assert.equal(await result(), '4/4 replies');
    }
    await page.select('.net-tools select', 'acl');
    assert.equal(await result(), 'Blocked');
    await page.select('.net-tools select', 'hsrp');
    await page.tap('.net-ping');
    assert.equal(await result(), 'FS-RTR2 active');
    await page.tap('.net-ping');
    assert.equal(await result(), 'FS-RTR1 active');
    assert.ok(await page.$eval('.net-lab', lab => lab.scrollWidth <= lab.clientWidth));
  },

  async 'tours: view images, navigate and zoom without changing panels'({ open, assert }) {
    const page = await open('/#projects');
    await page.click('#proj-tab-2');
    await page.waitForFunction(() => document.querySelector('#proj-2 .tour-screen img')?.naturalWidth > 0);
    await page.click('#proj-2 .tour-expand');
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => document.querySelector('.tour-content img')?.naturalWidth > 0);
    assert.match(await page.$eval('#tour-title', e => e.textContent), /Hearsay .*Post/);
    assert.equal(await page.evaluate(() => location.hash), '#projects/hearsay');
    await page.click('.tour-content button');
    assert.equal(await page.$eval('.tour-content button', e => e.getAttribute('aria-pressed')), 'true');
    await page.keyboard.press('ArrowRight');
    assert.match(await page.$eval('#tour-title', e => e.textContent), /Hearsay .*Replies/);
    await page.waitForFunction(() => document.querySelector('.tour-content img')?.naturalHeight > 0);
    assert.equal(await page.$('.tour-content .thread-frame'), null);
    await page.keyboard.press('Escape');
    await page.waitForSelector('#tour-viewer', { hidden: true });
    assert.ok(await page.$eval('.thread-frame span', frame =>
      frame.clientWidth > frame.clientHeight && frame.querySelector('img').height > frame.clientHeight));
    await page.click('#proj-tab-6');
    await page.waitForSelector('#proj-6 video');
    await page.$eval('#proj-6 video', video => video.play());
    await page.click('#proj-6 [data-media*="cart-drawer"]');
    assert.equal(await page.$('#proj-6 video'), null);
  },

  async 'tours: mobile sample data and all Dispatches screens load'({ open, assert }) {
    const page = await open('/#projects', { width: 320, height: 844, mobile: true, reducedMotion: true });
    await page.select('.project-picker select', 'dispatches');
    assert.match(await page.$eval('#proj-3 .tour-label', e => e.textContent), /Sample data/);
    for (const button of await page.$$('#proj-3 [data-media]')) {
      await button.tap();
      await page.waitForFunction(() => document.querySelector('#proj-3 .tour-screen img')?.naturalWidth > 0);
      assert.equal(await button.evaluate(e => e.getAttribute('aria-pressed')), 'true');
    }
    await page.tap('#proj-3 .tour-expand');
    assert.match(await page.$eval('#tour-title', e => e.textContent), /Profile/);
    await page.tap('[aria-label="Close preview"]');
    assert.ok(!await page.$eval('#tour-viewer', e => e.open));
  },

  async 'checkout walkthrough cycles and engineering notes expand'({ open, assert }) {
    const page = await open('/#projects');
    for (const state of ['HELD', 'SOLD', 'LEFT']) {
      await page.click('.checkout-flow button');
      assert.equal(await page.$eval('.ticket-stub span', e => e.textContent), state);
      assert.equal(await page.$$eval('.checkout li:not([hidden])', els => els.length), 1);
    }
    await page.click('#proj-1 summary');
    assert.ok(await page.$eval('#proj-1 details', e => e.open));
    await page.click('#proj-tab-8');
    assert.ok(!await page.$eval('#proj-1 details', e => e.open));
    await page.evaluate(() => document.querySelector('.project-film').play());
    await page.click('#proj-tab-7');
    assert.ok(await page.$eval('.project-film', e => e.paused));
  },

  async 'mobile project picker stays in sync with tabs and notebook example'({ open, assert }) {
    const page = await open('/#projects', { mobile: true, width: 320, height: 844, reducedMotion: true });
    const selected = () => page.$eval('#projects .md-detail:not([hidden])', e => e.id);
    await page.tap('[aria-label="Previous project"]');
    assert.equal(await selected(), 'proj-5');
    await page.tap('[aria-label="Next project"]');
    assert.equal(await selected(), 'proj-1');
    const ids = await page.$$eval('#projects .md-item', els => els.map(e => [e.dataset.slug, e.getAttribute('aria-controls')]));
    for (const [slug, id] of ids) {
      await page.select('.project-picker select', slug);
      assert.equal(await page.evaluate(() => location.hash), '#projects/' + slug);
      assert.equal(await selected(), id);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 320 &&
        document.querySelector('#projects').scrollWidth <= 320), id);
    }
    await page.select('.project-picker select', 'jsnote');
    await page.tap('[aria-label="Increase seats"]');
    assert.equal(await page.$eval('.notebook output', e => e.textContent), '100');
    await page.tap('[aria-label="Decrease seats"]');
    assert.equal(await page.$eval('.notebook output', e => e.textContent), '75');
    await page.focus('#seat-count');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    assert.ok(await page.$eval('[aria-label="Decrease seats"]', e => e.disabled));
    await page.$eval('.notebook input', e => { e.value = '4'; e.dispatchEvent(new Event('input')); });
    assert.equal(await page.$eval('.notebook output', e => e.textContent), '100');
    // Preserve touch emulation so a width change does not reload the document.
    await page.setViewport({ width: 1280, height: 800, isMobile: true, hasTouch: true });
    assert.equal(await page.$eval('#projects .md-item.active', e => e.id), 'proj-tab-4');
  },
};
