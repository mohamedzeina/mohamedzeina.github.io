// Status bar, live data, sound, fonts and layout at different widths.

const countTones = page => page.evaluate(() => {
  window.__tones = 0;
  const make = AudioContext.prototype.createOscillator;
  AudioContext.prototype.createOscillator = function () { window.__tones++; return make.call(this); };
});
const tones = page => page.evaluate(() => window.__tones);

module.exports = {
  async 'homepage links open the relevant work and project panels'({ open, assert }) {
    const page = await open('/#experience', { reducedMotion: true });
    await page.click('#exp-tab-2');
    await page.click('.nav-logo');
    for (const [href, id] of [['#experience', 'exp-1'], ['#projects/iett-mcp', 'proj-7'], ['#projects/castle-rysen', 'proj-9']]) {
      await page.click('#home .hero-content a[href="' + href + '"]');
      await page.waitForSelector('#' + id, { visible: true });
      assert.equal(await page.evaluate(() => location.hash), href);
      await page.goBack();
    }
  },

  async 'search and sharing metadata describe the portfolio and reference a local preview'({ open, assert }) {
    const page = await open('/');
    const result = await page.evaluate(async () => {
      const meta = key => document.querySelector(`meta[name="${key}"], meta[property="${key}"]`).content;
      const image = new Image();
      image.src = new URL(meta('og:image')).pathname;
      await image.decode();
      const person = JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)['@graph'][0];
      return {
        consistent: ['og:', 'twitter:'].every(prefix =>
          meta(prefix + 'title') === document.title && meta(prefix + 'description') === meta('description') &&
          meta(prefix + 'image') === meta('og:image') && meta(prefix + 'image:alt').length > 0),
        size: [image.naturalWidth, image.naturalHeight],
        title: person.jobTitle,
      };
    });
    assert.deepEqual(result, { consistent: true, size: [1200, 630], title: 'Software Engineer' });
  },

  async 'contact: copy email and select it if clipboard access fails'({ open, assert }) {
    const page = await open('/#contact');
    const address = await page.$eval('#email-address', a => a.textContent);
    await page.evaluate(() => {
      navigator.clipboard.writeText = async text => { window.copiedText = text; };
    });
    await page.click('.btn-copy');
    assert.equal(await page.evaluate(() => window.copiedText), address);
    assert.equal(await page.$eval('.copy-label', e => e.textContent), 'Copied');
    await page.evaluate(() => {
      navigator.clipboard.writeText = async () => { throw new Error('denied'); };
    });
    await page.click('.btn-copy');
    assert.equal(await page.evaluate(() => getSelection().toString()), address);
    assert.equal(await page.$('.btn-copy.copied'), null);
  },

  async 'contact: mobile draft uses the selected topic and keeps the direct link separate'({ open, assert }) {
    const page = await open('/#contact', { width: 320, height: 700, mobile: true, reducedMotion: true });
    await page.tap('#brief summary');
    await page.select('#brief-kind', 'full_time');
    const message = 'C++ & AI #2?';
    await page.type('#brief-note', message);
    const draft = new URL(await page.$eval('#brief-send', a => a.href));
    assert.equal(draft.searchParams.get('subject'), 'Full-time role');
    assert.equal(draft.searchParams.get('body'), 'Hi Mohamed,\n\n' + message);
    assert.equal(await page.$eval('#email-address', a => a.href), 'mailto:' + draft.pathname);
    assert.ok(await page.$eval('#contact', el => el.scrollWidth <= el.clientWidth));
  },

  async 'live data: last push, npm downloads and contributions render'({ open, sleep, assert }) {
    const page = await open('/');
    await sleep(500);
    const [push, dl, gh] = await page.evaluate(() => ['sys-push', 'npm-dl', 'gh-contrib'].map(id => document.getElementById(id).textContent));
    assert.equal(push, 'PUSH iett-mcp · 3h ago', 'skips the site repo itself');
    assert.equal(dl, '1.4K DL / WK');
    assert.equal(gh, '1.8K CONTRIB / YR');
  },

  async 'live data: a failed request keeps the last good value'({ open, sleep, assert }) {
    const stale = { t: Date.now() - 3600e3, push: { repo: 'jsnote', url: 'https://github.com/mohamedzeina/jsnote', at: new Date(Date.now() - 7200e3).toISOString() }, dl: 900, contrib: 1500 };
    const page = await open('/', { storage: { 'mz.live.v2': JSON.stringify(stale) }, api: { 'api.github.com': () => ({ status: 403 }) } });
    await sleep(500);
    const [push, dl] = await page.evaluate(() => ['sys-push', 'npm-dl'].map(id => document.getElementById(id).textContent));
    assert.equal(push, 'PUSH jsnote · 2h ago', 'old push kept');
    assert.equal(dl, '1.4K DL / WK', 'npm still refreshed');
  },

  async 'status bar never overflows, even with a long repo name'({ open, sleep, assert }) {
    const page = await open('/');
    await page.evaluate(() => { document.getElementById('sys-push').innerHTML = 'PUSH <a class="sys-val sys-link">supermarket-compare · 59m ago</a>'; });
    const bad = [];
    for (const w of [1600, 1440, 1280, 1181, 1180, 1024, 901, 900, 800, 769, 768, 600, 390, 320]) {
      await page.setViewport({ width: w, height: 800 });
      await sleep(80);
      const r = await page.evaluate(() => {
        const bar = document.querySelector('.sys-bar-inner');
        return { over: bar.scrollWidth > bar.clientWidth, tall: bar.getBoundingClientRect().height > 30 };
      });
      if (r.over || r.tall) bad.push(`${w}px: ${JSON.stringify(r)}`);
    }
    assert.deepEqual(bad, []);
  },

  async 'home: both actions precede the flight map on phones and availability opens Contact'({ open, assert }) {
    const page = await open('/', { width: 390, height: 844, mobile: true });
    for (const width of [320, 390, 480]) {
      await page.setViewport({ width, height: 844, isMobile: true, hasTouch: true });
      const fits = await page.evaluate(() => {
        const [projects, contact] = [...document.querySelectorAll('.hero-actions a')].map(a => a.getBoundingClientRect());
        return projects.top === contact.top && contact.right <= innerWidth &&
          contact.bottom <= document.querySelector('.station').getBoundingClientRect().top;
      });
      assert.ok(fits, 'actions fit at ' + width);
    }
    await page.tap('.availability');
    await page.waitForSelector('#contact', { visible: true });
  },

  async 'session id survives a reload; uptime counts'({ open, sleep, assert }) {
    const page = await open('/');
    const id = await page.evaluate(() => window.mzSession);
    assert.match(id, /^0x[0-9A-F]{4}-[0-9A-F]{4}$/);
    await sleep(1200);
    assert.notEqual(await page.evaluate(() => window.mzUptime()), '00:00:00');
    await page.reload({ waitUntil: 'networkidle0' });
    assert.equal(await page.evaluate(() => window.mzSession), id);
  },

  async 'sound: silent while off; the toggle, typing and Enter make sound once on'({ open, sleep, assert }) {
    const page = await open('/', { width: 1440, storage: { 'mz.sound': 'off' } });
    await countTones(page);
    await page.keyboard.press('2'); await sleep(1000);
    await page.click('#cmd-open'); await sleep(250);
    await page.keyboard.type('help');
    assert.equal(await tones(page), 0, 'nothing while off');
    await page.keyboard.press('Escape'); await sleep(200);

    await page.click('#snd-toggle'); await sleep(200);
    assert.deepEqual(await page.$eval('#snd-toggle', b => [b.getAttribute('aria-pressed'), b.textContent.trim()]), ['true', 'SOUND ON']);
    assert.equal(await page.evaluate(() => localStorage.getItem('mz.sound')), 'on');
    const base = await tones(page);
    assert.ok(base > 0, 'turning it on plays a beep');

    await page.click('#cmd-open'); await sleep(250);
    await page.keyboard.type('helo');
    assert.equal(await tones(page) - base, 4, 'one click per key');
    await page.keyboard.press('Shift'); await page.keyboard.press('ArrowDown');
    assert.equal(await tones(page) - base, 4, 'modifier and arrow keys stay silent');
    await page.keyboard.press('Backspace');
    await page.keyboard.press('Enter'); await sleep(100);
    assert.equal(await tones(page) - base, 7, 'backspace one, Enter two');

    const r = await page.evaluate(() => [...document.querySelectorAll('.cmd-echo')].pop().textContent);
    assert.equal(r, 'help');
  },

  async 'fonts come from the site, in every subset used'({ open, sleep, assert }) {
    const page = await open('/');
    await page.evaluate(() => document.fonts.ready);
    const loaded = await page.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family));
    assert.ok(loaded.filter(f => f === 'JetBrains Mono').length >= 1);
    assert.ok(loaded.filter(f => f === 'Space Grotesk').length >= 1);
    assert.ok(await page.evaluate(() => document.fonts.check('700 20px "Space Grotesk"', 'İETT Sabancı')), 'Turkish letters covered');
    const foreign = await page.evaluate(() => performance.getEntriesByType('resource').map(r => r.name).filter(n => /font|woff/.test(n) && !n.startsWith(location.origin)));
    assert.deepEqual(foreign, [], 'no third-party font requests');
  },

  async 'CSS and JS links carry an up-to-date content hash'({ assert }) {
    const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
    const root = path.resolve(__dirname, '..');
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const stale = [];
    for (const [, file, v] of html.matchAll(/"((?:css|js)\/[\w-]+\.(?:css|js))\?v=([0-9a-f]+)"/g)) {
      const hash = crypto.createHash('sha1').update(fs.readFileSync(path.join(root, file))).digest('hex').slice(0, 8);
      if (hash !== v) stale.push(file);
    }
    assert.deepEqual(stale, [], 'run: sh scripts/stamp.sh');
    const unversioned = [...html.matchAll(/(?:href|src)="((?:css|js)\/[^"?]+)"/g)].map(m => m[1]);
    assert.deepEqual(unversioned, [], 'links without ?v=');
  },

  async 'sound opt-in persists on reboot; the boot hum, granted beep and opening whoosh play'({ open, sleep, assert }) {
    const page = await open('/', { boot: true, storage: { 'mz.sound': 'on' } });
    await page.evaluateOnNewDocument(() => {
      window.__made = { osc: 0, noise: 0 };
      const o = AudioContext.prototype.createOscillator, n = AudioContext.prototype.createBufferSource;
      AudioContext.prototype.createOscillator = function () { window.__made.osc++; return o.call(this); };
      AudioContext.prototype.createBufferSource = function () { window.__made.noise++; return n.call(this); };
    });
    await page.evaluate(() => sessionStorage.setItem('mz.reboot', '1'));
    await page.reload({ waitUntil: 'networkidle0' });
    assert.deepEqual(await page.$eval('#snd-toggle', b => [b.getAttribute('aria-pressed'), b.textContent.trim()]), ['true', 'SOUND ON']);
    await page.waitForSelector('.boot-gate:not([hidden])', { timeout: 15000 });
    // (Before the first key press a real browser blocks audio; sound.js checks
    // navigator.userActivation and stays quiet. Headless Chrome reports it as active.)
    await sleep(300);
    const made = () => page.evaluate(() => ({ ...window.__made }));
    const start = await made();
    await page.keyboard.down('Space');
    await sleep(600);
    { const m = await made(); assert.equal(m.osc - start.osc, 1, `one hum oscillator while holding: ${JSON.stringify([start, m])}`); }
    await page.waitForSelector('.boot.granted', { timeout: 3000 });
    await page.keyboard.up('Space');
    await sleep(1200);
    const after = await made();
    assert.ok(after.osc - start.osc >= 1 + 2 + 1 + 5, `hum, granted beep, glitch and open tones: ${after.osc - start.osc}`);
    assert.equal(after.noise - start.noise, 3, 'two glitch crackles and the opening whoosh');
  },

  async 'phones get the sound button as an icon'({ open, assert }) {
    const page = await open('/', { width: 390, height: 844, mobile: true });
    const r = await page.$eval('#snd-toggle', b => ({ shown: getComputedStyle(b).display !== 'none', w: b.getBoundingClientRect().width, label: b.getAttribute('aria-label') }));
    assert.ok(r.shown && r.w < 40, JSON.stringify(r));
    assert.equal(r.label, 'Sound');
  },

  async 'analytics: section views, command names (never what was typed), secrets and outbound links'({ open, cmd, sleep, assert }) {
    const page = await open('/');
    const counted = () => page.evaluate(() => (window.__gc || []).map(o => (o.event ? 'event ' : 'view ') + o.path));
    assert.equal(await page.evaluate(() => typeof window.goatcounter?.count), 'function', 'script loaded');
    await page.keyboard.press('4'); await sleep(900);
    await cmd(page, 'cat resume');
    await cmd(page, 'my phone is 0555 123');
    await page.keyboard.press('Escape'); await sleep(200);
    await page.keyboard.type('matrix'); await sleep(400);
    await page.evaluate(() => {
      document.addEventListener('click', e => e.preventDefault()); // stay on the page
      document.querySelector('#proj-1 .project-links a[href^="https://github.com"]').click();
    });
    const got = await counted();
    assert.deepEqual(got, ['view /#projects', 'event cmd/cat', 'event cmd/unknown', 'event secret/matrix', 'event out/github.com']);
    assert.ok(!JSON.stringify(got).includes('0555'), 'typed text is never sent');
  },
};
