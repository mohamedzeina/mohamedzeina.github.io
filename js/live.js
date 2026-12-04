/* ═══════════════════════════════════════════════════
   LIVE TELEMETRY
   Two public, CORS-enabled APIs, fetched in the browser:
   - GitHub: the most recently pushed repo (this site's own repo is
     skipped), shown in the status bar as "PUSH <repo> · 3h ago".
   - npm: last week's downloads across the published packages, shown
     under the NPM PACKAGES stat.
   - GitHub contributions in the last year, shown under YRS SHIPPING
     (github-contributions-api.jogruber.de reads the public contribution
     calendar; GitHub's own API needs a token for it).
   Results are cached in localStorage for 15 minutes (GitHub allows 60
   unauthenticated requests an hour per visitor). If a request fails,
   the last good value stays, or the static text if there never was one.
═══════════════════════════════════════════════════ */

(() => {
  const USER = 'mohamedzeina';
  const SELF = 'mohamedzeina.github.io';
  const PACKAGES = ['iett-mcp', 'jsnote-zeina'];
  const TTL = 15 * 60 * 1000;
  const KEY = 'mz.live.v2';

  const pushEl = document.getElementById('sys-push');
  const dlEl = document.getElementById('npm-dl');
  const ghEl = document.getElementById('gh-contrib');

  async function fetchJSON(url) {
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(res.status);
    return res.json();
  }

  async function load() {
    let old = null;
    try {
      old = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (old && Date.now() - old.t < TTL) return old;
    } catch {}
    const [repos, dl, contrib] = await Promise.allSettled([
      fetchJSON(`https://api.github.com/users/${USER}/repos?sort=pushed&per_page=5`),
      fetchJSON(`https://api.npmjs.org/downloads/point/last-week/${PACKAGES.join(',')}`),
      fetchJSON(`https://github-contributions-api.jogruber.de/v4/${USER}?y=last`),
    ]);
    const data = { t: Date.now() };
    if (repos.status === 'fulfilled') {
      const r = repos.value.find(x => x.name !== SELF && !x.fork) || repos.value[0];
      if (r) data.push = { repo: r.name, url: r.html_url, at: r.pushed_at };
    }
    if (dl.status === 'fulfilled') {
      data.dl = PACKAGES.reduce((n, p) => n + (dl.value[p]?.downloads || 0), 0);
    }
    if (contrib.status === 'fulfilled') {
      const n = contrib.value.total?.lastYear;
      if (n > 0) data.contrib = n;
    }
    // A failed request (GitHub's 60-an-hour limit, say) keeps the last good value.
    for (const k of ['push', 'dl', 'contrib']) if (data[k] === undefined && old?.[k] !== undefined) data[k] = old[k];
    if (data.push || data.dl || data.contrib) try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {}
    return data;
  }

  function ago(iso) {
    const s = Math.max(0, (Date.now() - new Date(iso)) / 1000);
    if (s < 60) return 'just now';
    const units = [['y', 31536000], ['mo', 2592000], ['d', 86400], ['h', 3600], ['m', 60]];
    for (const [u, n] of units) if (s >= n) return `${Math.floor(s / n)}${u} ago`;
    return 'just now';
  }

  const compact = n => (n >= 10000 ? Math.round(n / 1000) + 'K' : n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'K' : String(n));

  function render(data) {
    if (pushEl && data.push) {
      const a = document.createElement('a');
      a.href = data.push.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.className = 'sys-val sys-link';
      a.title = `Last push: ${new Date(data.push.at).toLocaleString()}`;
      const paint = () => { a.textContent = `${data.push.repo} · ${ago(data.push.at)}`; };
      paint();
      setInterval(paint, 60000);
      pushEl.replaceChildren('PUSH ', a);
    }
    if (dlEl && data.dl) {
      dlEl.textContent = `${compact(data.dl)} DL / WK`;
      dlEl.title = `${data.dl.toLocaleString()} npm downloads in the last 7 days`;
      dlEl.hidden = false;
    }
  }

  function renderContrib(n) {
    if (!ghEl || !n) return;
    ghEl.textContent = `${compact(n)} CONTRIB / YR`;
    ghEl.title = `${n.toLocaleString()} GitHub contributions in the last year`;
    ghEl.hidden = false;
  }

  load().then(d => { render(d); renderContrib(d.contrib); }).catch(() => {});
})();
