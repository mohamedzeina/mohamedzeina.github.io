// Flies a whole lap with the real controls, steering only by what the panel shows.
module.exports = {
  async 'course: fly a lap by the guide, keep the best time, reset on leaving'({ open, sleep, assert }) {
    const page = await open('/');
    assert.ok(await page.$eval('.course', el => el.hidden));
    await page.click('.flight-mode button');
    assert.equal(await page.$eval('.course [role=status]', el => el.textContent), 'Fly to ring 1');
    const seen = await page.evaluate(() => new Promise(done => {
      const [status, guide] = document.querySelector('.course').children;
      const down = new Set(), seen = [];
      const hold = (key, on) => {
        if (on === down.has(key)) return;
        on ? down.add(key) : down.delete(key);
        document.body.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { key, code: key, bubbles: true }));
      };
      const finish = () => { clearInterval(pilot); clearTimeout(limit); [...down].forEach(k => hold(k, false)); done(seen); };
      const limit = setTimeout(finish, 70000);
      const pilot = setInterval(() => {
        if (seen.at(-1) !== status.textContent) seen.push(status.textContent);
        if (/New best/.test(status.textContent)) return finish();
        const turn = parseFloat(guide.firstElementChild.style.transform.slice(7));
        const off = Math.atan2(Math.sin(turn), Math.cos(turn));
        const text = guide.lastElementChild.textContent;
        hold('ArrowRight', off > 0.08);
        hold('ArrowLeft', off < -0.08);
        hold('ArrowUp', /climb/.test(text));
        hold('ArrowDown', /drop/.test(text));
        hold('w', Math.abs(off) < 0.5);
      }, 25);
    }));
    assert.deepEqual(seen.slice(0, 9), ['Fly to ring 1', ...Array.from({ length: 8 }, (_, i) => 'Ring ' + (i + 2) + ' / 9')]);
    assert.match(seen[9] || '', /^New best · \d+\.\d s$/);
    console.log('      ' + seen[9]);
    const best = await page.evaluate(() => Number(localStorage.getItem('mz.lap')));
    assert.ok(best > 15 && best < 60);
    await page.keyboard.press('Escape');
    assert.ok(await page.$eval('.course', el => el.hidden));
    await page.click('.flight-mode button');
    await sleep(100);
    assert.equal(await page.$eval('.course strong', el => el.textContent), 'Best ' + best.toFixed(1) + ' s');
  },
};
