const assert = require('node:assert/strict');
const labels = page => page.$$eval('.aircraft', list => list.map(b => [parseFloat(b.style.left), parseFloat(b.style.top)]));
const moved = (a, b) => Math.max(...a.flatMap((p, i) => [Math.abs(p[0] - b[i][0]), Math.abs(p[1] - b[i][1])]));
const data = page => page.$$eval('.flight-data dd', list => list.map(d => d.textContent));

async function open3D(open, options) {
  const page = await open('/', { webgl: true, ...options });
  if (options?.mobile) {
    assert.equal(await page.$('.flight-map.is-3d'), null, 'phones wait for a tap');
    await page.tap('.hero-name');
  }
  await page.waitForSelector('.flight-map.is-3d', { timeout: 10000 });
  return page;
}
async function drag(page, dx, dy) {
  const box = await (await page.$('.flight-map')).boundingBox();
  const x = box.x + box.width * 0.4, y = box.y + box.height * 0.12;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 5 });
  await page.mouse.up();
}

module.exports = {
  async '3d: orbit while paused, follow a drone, reset, and read the ground'({ open, sleep }) {
    const page = await open3D(open);
    await page.click('.flight-toggle');
    await sleep(1500);
    const still = await labels(page);
    const before = await data(page);
    await sleep(300);
    assert.ok(moved(still, await labels(page)) < 0.1, 'labels rest while paused');

    await drag(page, 120, 10);
    await sleep(1500);
    assert.ok(moved(still, await labels(page)) > 3, 'dragging orbits the camera');
    assert.deepEqual(await data(page), before, 'orbiting leaves the simulation alone');
    await page.click('.map-reset');
    await sleep(2500);
    assert.ok(moved(still, await labels(page)) < 0.5, 'reset restores the view');
    assert.ok(await page.$eval('.map-reset', b => b.hidden));

    await page.focus('[aria-label="Drone 04"]');
    await page.keyboard.press('Enter');
    await sleep(2500);
    assert.equal((await data(page))[0], 'UAV 04');
    const [left, top] = (await labels(page))[3];
    assert.ok(Math.abs(left - 50) < 5 && Math.abs(top - 50) < 20, 'the camera centres the selected drone');
    for (const p of await labels(page)) assert.ok(p.every(n => n >= 0 && n <= 100), 'every drone stays selectable');

    await page.click('.map-reset');
    await sleep(1500);
    await page.hover('.flight-map');
    assert.match(await page.$eval('.station-foot span', el => el.textContent), /m E · \d+ m N · \d+ m up/);
  },

  async '3d: manual flight uses the chase camera and cannot enter the ground'({ open, sleep }) {
    const page = await open3D(open);
    await page.click('[aria-label="Drone 01"]');
    await page.click('.flight-mode button');
    assert.ok(await page.$('.flight-map.chasing'));
    await page.keyboard.down('w');
    await sleep(400);
    assert.equal((await data(page))[2], '32.0 m/s');
    await page.keyboard.up('w');
    await page.keyboard.down('ArrowDown');
    await sleep(6000);
    const altitude = parseInt((await data(page))[1], 10);
    assert.ok(altitude > 8 && altitude < 45, 'rests above the hillside: ' + altitude + ' m');
    await page.keyboard.up('ArrowDown');
    await page.keyboard.press('Escape');
    assert.equal(await page.$('.flight-map.chasing'), null);
  },

  async '3d: a lost graphics context falls back to the 2D map'({ open, sleep }) {
    const page = await open3D(open);
    await page.evaluate(() => document.querySelectorAll('.flight-map canvas')[1].getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
    await page.waitForFunction(() => !document.querySelector('.flight-map.is-3d'));
    assert.equal(await page.$$eval('.flight-map canvas', list => list.length), 1);
    const start = await labels(page);
    await sleep(300);
    assert.ok(moved(start, await labels(page)) > 0, 'drones keep flying');
  },

  async '3d: starts even if the analytics script never answers'({ open }) {
    const page = await open3D(open, { stall: 'gc.zgo.at' });
    assert.equal(await page.evaluate(() => document.readyState), 'interactive', 'the page is still waiting');
  },

  async '3d: a device that cannot keep up goes back to the 2D map'({ open, sleep }) {
    const page = await open3D(open);
    await page.evaluate(() => {
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = f => setTimeout(() => raf(f), 80);
    });
    await page.waitForFunction(() => !document.querySelector('.flight-map.is-3d'), { timeout: 15000 });
    const start = await labels(page);
    await sleep(500);
    assert.ok(moved(start, await labels(page)) > 0, 'drones keep flying');
  },

  async '3d: phones with reduced motion get a still view that fits and draws nothing when idle'({ open, sleep }) {
    const page = await open3D(open, { mobile: true, width: 390, height: 844, reducedMotion: true });
    await page.tap('[aria-label="Drone 02"]');
    await sleep(300);
    const followed = await labels(page);
    assert.ok(Math.abs(followed[1][0] - 50) < 5, 'the camera jumps instead of gliding');
    for (const width of [320, 390, 768, 1024]) {
      await page.setViewport({ width, height: 844, isMobile: true, hasTouch: true });
      await sleep(150);
      assert.ok(await page.$eval('.station', s => s.scrollWidth <= s.clientWidth && s.getBoundingClientRect().right <= innerWidth), 'fits at ' + width);
    }
    await page.evaluate(() => {
      window.__draws = 0;
      const { drawElements } = WebGL2RenderingContext.prototype;
      WebGL2RenderingContext.prototype.drawElements = function (...args) { window.__draws++; return drawElements.apply(this, args); };
    });
    await sleep(500);
    assert.equal(await page.evaluate(() => window.__draws), 0);
  },
};
