#!/usr/bin/env node
/* Browser tests for the site. Run: npm test  (or: npm test -- terminal  to run matching files)

   Serves the repo on a free local port the way GitHub Pages does (missing
   paths get 404.html), drives Chrome with puppeteer-core, and answers the
   live-data APIs (GitHub, npm, contributions) with fixtures so runs are
   offline-safe and never hit GitHub's 60-an-hour limit. Mail drafts are
   recorded, never opened: don't click mailto: links in a test, since the
   browser passes those straight to the OS mail app.

   Chrome: set CHROME_PATH, or it tries the usual macOS and Linux paths. */

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const puppeteer = require('puppeteer-core');

const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.png': 'image/png', '.pdf': 'application/pdf', '.txt': 'text/plain', '.xml': 'application/xml' };

function serve() {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(ROOT, p);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/html' });
      return res.end(fs.readFileSync(path.join(ROOT, '404.html')));
    }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r(server)));
}

function chromePath() {
  const tries = [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  const hit = tries.find(p => p && fs.existsSync(p));
  if (!hit) throw new Error('Chrome not found: set CHROME_PATH');
  return hit;
}

// What the live-data APIs answer during tests. A test can override any of them.
const HOUR = 3600e3;
const FIXTURES = {
  'api.github.com': () => [
    { name: 'mohamedzeina.github.io', html_url: 'https://github.com/mohamedzeina/mohamedzeina.github.io', pushed_at: new Date(Date.now() - 0.1 * HOUR).toISOString(), fork: false },
    { name: 'iett-mcp', html_url: 'https://github.com/mohamedzeina/iett-mcp', pushed_at: new Date(Date.now() - 3 * HOUR).toISOString(), fork: false },
  ],
  'api.npmjs.org': () => ({ 'iett-mcp': { downloads: 1000 }, 'jsnote-zeina': { downloads: 400 } }),
  'github-contributions-api.jogruber.de': () => ({ total: { lastYear: 1787 }, contributions: [] }),
};

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  const filter = process.argv[2];
  const files = fs.readdirSync(__dirname).filter(f => f.endsWith('.test.js') && (!filter || f.includes(filter))).sort();
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await puppeteer.launch({ executablePath: chromePath(), headless: 'new',
    args: ['--enable-unsafe-swiftshader'] }); // WebGL for the 3D tests on machines without a GPU
  let passed = 0, failed = 0;
  const t0 = Date.now();

  for (const file of files) {
    const tests = require(path.join(__dirname, file));
    console.log(`\n${file}`);
    for (const [name, fn] of Object.entries(tests)) {
      const context = await browser.createBrowserContext();
      const pages = [];
      const ctx = {
        base, assert, sleep,
        /* Open a page. Options: width, height, mobile, reducedMotion, boot (show the boot
           loader; default false), webgl (load the 3D flight map; default false, so other
           tests get the 2D map on every machine), stall (a host that never answers), storage ({ key: value } in localStorage before load),
           api ({ host: () => body | { status } } overriding FIXTURES). */
        async open(url = '/', o = {}) {
          const page = await context.newPage();
          page.errors = [];
          page.on('pageerror', e => page.errors.push(e.message));
          await page.setViewport({ width: o.width || 1280, height: o.height || 800, deviceScaleFactor: 1, isMobile: !!o.mobile, hasTouch: !!o.mobile });
          if (o.reducedMotion) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
          const api = { ...FIXTURES, ...o.api };
          await page.setRequestInterception(true);
          page.on('request', req => {
            const host = new URL(req.url()).host;
            if (host === o.stall) return;
            if (api[host]) {
              const body = api[host]();
              if (body && body.status) return req.respond({ status: body.status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' });
              return req.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
            }
            // GoatCounter: a stand-in that records what would be counted in window.__gc
            if (host === 'gc.zgo.at') return req.respond({ status: 200, contentType: 'text/javascript',
              body: 'window.goatcounter = Object.assign(window.goatcounter || {}, { count: o => (window.__gc = window.__gc || []).push(o) });' });
            if (host.endsWith('127.0.0.1') || req.url().startsWith(base) || req.url().startsWith('data:')) return req.continue();
            return req.abort(); // nothing else leaves the machine
          });
          await page.evaluateOnNewDocument((skip, storage, webgl) => {
            const { getContext } = HTMLCanvasElement.prototype;
            HTMLCanvasElement.prototype.getContext = function (type, options) {
              if (!type.startsWith('webgl')) return getContext.call(this, type, options);
              return webgl ? getContext.call(this, type, options) : null;
            };
            if (skip) sessionStorage.setItem('mz.skipboot', '1');
            for (const [k, v] of Object.entries(storage)) localStorage.setItem(k, v);
            window.__opened = [];
            window.open = u => { window.__opened.push(String(u)); return null; };
          }, !o.boot, o.storage || {}, !!o.webgl);
          await page.goto(base + url, { waitUntil: o.stall ? 'domcontentloaded' : 'networkidle0' });
          // Never hand a mailto: to the OS mail app; record it instead (see window.mzCompose).
          await page.evaluate(() => { window.__mail = []; window.mzCompose = u => window.__mail.push(u); }).catch(() => {});
          if (!o.boot) await sleep(600);
          pages.push(page);
          return page;
        },
        /* Run a terminal command: opens the terminal if needed, types, presses Enter.
           Returns { echo, out } for the lines it printed. */
        async cmd(page, text, { wait = 900 } = {}) {
          if (await page.evaluate(() => document.getElementById('cmd').hidden)) {
            // the keyboard, not a click: a section switch's view transition swallows clicks
            await page.keyboard.down('Meta'); await page.keyboard.press('k'); await page.keyboard.up('Meta');
            await page.waitForFunction(() => !document.getElementById('cmd').hidden && document.activeElement?.classList.contains('cmd-input'), { timeout: 3000 });
          }
          const before = await page.evaluate(() => document.querySelectorAll('.cmd-out .cmd-line').length);
          if (text) await page.keyboard.type(text);
          await page.keyboard.press('Enter');
          await sleep(wait);
          return page.evaluate(n => {
            const lines = [...document.querySelectorAll('.cmd-out .cmd-line')].slice(n);
            return { echo: lines.find(l => l.classList.contains('cmd-echo'))?.textContent, out: lines.map(l => l.textContent).join('\n') };
          }, before);
        },
        state: page => page.evaluate(() => ({
          hash: location.hash || '#home',
          crt: document.documentElement.classList.contains('crt'),
          dev: document.documentElement.classList.contains('dev'),
          cmdOpen: !document.getElementById('cmd').hidden,
          keysOpen: !document.getElementById('keys').hidden,
          opened: window.__opened.slice(),
        })),
      };
      const started = Date.now();
      try {
        await fn(ctx);
        const errors = pages.flatMap(p => p.errors);
        assert.deepEqual(errors, [], 'page errors');
        passed++;
        console.log(`  ✓ ${name} (${((Date.now() - started) / 1000).toFixed(1)}s)`);
      } catch (e) {
        failed++;
        console.log(`  ✗ ${name}\n      ${String(e.message).split('\n').join('\n      ')}`);
      }
      await context.close();
    }
  }

  await browser.close();
  server.close();
  console.log(`\n${passed} passed, ${failed} failed (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
  process.exit(failed ? 1 : 0);
}

main().catch(e => { console.error(e); process.exit(1); });
