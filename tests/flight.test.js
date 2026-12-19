const positions = page => page.$$eval('.aircraft', buttons => buttons.map(b => b.style.left));

module.exports = {
  async 'manual: steering, altitude, hover, selection and escape restore navigation'({ open, sleep, assert }) {
    const page = await open('/');
    await page.click('.flight-mode button');
    const data = () => page.$$eval('.flight-data dd', list => list.map(d => d.textContent));
    const before = await data();
    const start = await positions(page);
    await page.keyboard.down('w');
    await page.keyboard.down('ArrowRight');
    await page.keyboard.down('ArrowUp');
    await sleep(460);
    const flying = await data();
    assert.equal(flying[2], '32.0 m/s');
    assert.notEqual(flying[3], before[3]);
    assert.notEqual(flying[1], before[1]);
    assert.notEqual((await positions(page))[2], start[2]);
    for (const k of ['w','ArrowRight','ArrowUp']) await page.keyboard.up(k);
    await sleep(150);
    assert.equal((await data())[2], '0.0 m/s');
    await page.click('[aria-label="Drone 01"]');
    await sleep(150);
    assert.deepEqual((await data()).slice(0, 3).filter((_, i) => i !== 1), ['UAV 01','0.0 m/s']);
    await page.keyboard.press('Escape');
    assert.ok(await page.$eval('#flight-pad', el => el.hidden));
    await page.keyboard.press('ArrowRight');
    await page.waitForSelector('#about', { visible: true });
  },

  async 'manual: phone hold and release, pause and return to auto'({ open, sleep, assert }) {
    const page = await open('/', { width: 390, height: 844, mobile: true, reducedMotion: true });
    await page.tap('.flight-mode button');
    await sleep(250);
    const box = await (await page.$('[data-key="w"]')).boundingBox();
    const start = await positions(page);
    await page.touchscreen.touchStart(box.x + box.width/2, box.y + box.height/2);
    await sleep(450);
    await page.touchscreen.touchEnd();
    await sleep(150);
    const end = await positions(page);
    assert.notEqual(start[2], end[2]);
    await sleep(200);
    assert.equal((await positions(page))[2], end[2]);
    await page.tap('.flight-toggle');
    assert.ok(await page.$eval('[data-key="w"]', el => el.disabled));
    await page.tap('.flight-mode button');
    await page.tap('.flight-toggle');
    await sleep(200);
    assert.notEqual((await positions(page))[2], end[2]);
  },

  async 'flight: select by keyboard, pause and resume, inspect map, open Energco'({ open, sleep, assert }) {
    const page = await open('/#experience');
    await page.click('#exp-tab-2');
    await page.keyboard.press('h');
    await sleep(900);
    await page.click('.flight-toggle');
    const frozen = await positions(page);
    assert.equal(frozen.length, 5);
    await page.focus('[aria-label="Drone 04"]');
    await page.keyboard.press('Enter');
    assert.equal(await page.$eval('.flight-data dd', el => el.textContent), 'UAV 04');
    await page.hover('.flight-map');
    assert.match(await page.$eval('.station-foot span', el => el.textContent), /m E .* m N/);
    await sleep(200);
    assert.deepEqual(await positions(page), frozen);
    await page.click('.flight-toggle');
    await sleep(250);
    assert.notDeepEqual(await positions(page), frozen);
    await page.click('.station-foot a');
    await page.waitForSelector('#exp-1', { visible: true });
    assert.equal(await page.$eval('#exp-tab-1', el => el.getAttribute('aria-selected')), 'true');
  },

  async 'flight: reduced motion, touch selection and responsive widths'({ open, sleep, assert }) {
    const page = await open('/', { mobile: true, width: 390, height: 844, reducedMotion: true });
    const frozen = await positions(page);
    await page.tap('[aria-label="Drone 02"]');
    assert.equal(await page.$eval('.flight-data dd', el => el.textContent), 'UAV 02');
    for (const width of [320, 390, 768, 900, 901, 1024, 1081, 1440]) {
      await page.setViewport({ width, height: 844, isMobile: true, hasTouch: true });
      await sleep(80);
      const fits = await page.$eval('.station', station => {
        const box = station.getBoundingClientRect();
        return box.width > 0 && box.left >= 0 && box.right <= innerWidth && station.scrollWidth <= station.clientWidth;
      });
      assert.ok(fits, 'station fits at ' + width);
    }
    assert.deepEqual(await positions(page), frozen);
  },
};
