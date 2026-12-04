/* ═══════════════════════════════════════════════════
   HERO DRONE SWARM
   Boids on a 2D canvas: lime leaders wander, teal drones flock and
   follow them, everything veers away from the cursor, and a click
   drops a waypoint the swarm converges on. Runs only while the hero
   is shown and the tab is visible; reduced motion gets one still frame.
═══════════════════════════════════════════════════ */

(() => {
  const canvas = document.getElementById('swarm');
  const panel = canvas?.closest('.panel');
  if (!canvas || !panel) return;

  const ctx = canvas.getContext('2d');
  const hud = document.getElementById('swarm-hud');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COLORS = { drone: '100, 255, 218', lead: '212, 255, 77' };

  let w = 0, h = 0, dpr = 1, drones = [], raf = 0, last = 0, running = false;
  const pointer = { x: -1e4, y: -1e4 };
  let waypoint = null; // { x, y, until }

  let seed = 42;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function populate() {
    const n = Math.round(Math.min(110, Math.max(36, (w * h) / 14000)));
    seed = 42;
    drones = Array.from({ length: n }, (_, i) => {
      const a = rnd() * Math.PI * 2;
      return {
        x: rnd() * w, y: rnd() * h,
        vx: Math.cos(a), vy: Math.sin(a),
        lead: i % 12 === 0,
        phase: rnd() * Math.PI * 2,
      };
    });
    if (hud) hud.textContent = `SWARM ${String(n).padStart(3, '0')} UNITS · ${drones.filter(d => d.lead).length} LEADS · LINK OK`;
  }

  function resize() {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const changed = Math.abs(r.width - w) > 40 || Math.abs(r.height - h) > 40;
    w = r.width; h = r.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (changed || !drones.length) populate();
    if (still || !running) frame(0, true);
  }

  function steer(d, k, t) {
    let sx = 0, sy = 0, ax = 0, ay = 0, cx = 0, cy = 0, n = 0, lead = null, leadD = Infinity;
    for (const o of drones) {
      if (o === d) continue;
      const dx = o.x - d.x, dy = o.y - d.y, dist2 = dx * dx + dy * dy;
      if (dist2 < 24 * 24 && dist2 > 0) { sx -= dx / dist2; sy -= dy / dist2; }
      if (dist2 < 80 * 80) { ax += o.vx; ay += o.vy; cx += o.x; cy += o.y; n++; }
      if (o.lead && !d.lead && dist2 < leadD) { leadD = dist2; lead = o; }
    }
    let fx = sx * 26, fy = sy * 26;                       // separation
    if (n) {
      fx += (ax / n - d.vx) * 0.05 + (cx / n - d.x) * 0.0009; // alignment + cohesion
      fy += (ay / n - d.vy) * 0.05 + (cy / n - d.y) * 0.0009;
    }
    if (lead && leadD < 260 * 260) { fx += (lead.x - d.x) * 0.0006; fy += (lead.y - d.y) * 0.0006; }
    if (d.lead) {                                          // leaders wander
      const a = Math.sin(t * 0.0004 + d.phase) * 0.03;
      fx += -d.vy * a; fy += d.vx * a;
    }
    if (waypoint) { fx += (waypoint.x - d.x) * 0.0012; fy += (waypoint.y - d.y) * 0.0012; }

    const pdx = d.x - pointer.x, pdy = d.y - pointer.y, p2 = pdx * pdx + pdy * pdy;
    if (p2 < 130 * 130) { const s = (1 - Math.sqrt(p2) / 130) * 0.6; const m = Math.sqrt(p2) || 1; fx += (pdx / m) * s; fy += (pdy / m) * s; }

    d.vx += fx * k; d.vy += fy * k;
    const sp = Math.hypot(d.vx, d.vy) || 1;
    const max = d.lead ? 1.25 : 1.6, min = 0.55;
    const c = sp > max ? max / sp : sp < min ? min / sp : 1;
    d.vx *= c; d.vy *= c;
  }

  function frame(now, once = false) {
    const k = once ? 1 : Math.min(3, last ? (now - last) / 16.67 : 1);
    last = now;
    if (waypoint && now > waypoint.until) { waypoint = null; if (hud) delete hud.dataset.wp; }

    // fade the last frame toward transparent: cheap trails over the CSS grid
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = once ? 'rgba(0,0,0,1)' : 'rgba(0,0,0,0.14)';
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';

    for (const d of drones) {
      if (!once) {
        steer(d, k, now);
        d.x += d.vx * k; d.y += d.vy * k;
        const pad = 20;
        if (d.x < -pad) d.x = w + pad; else if (d.x > w + pad) d.x = -pad;
        if (d.y < -pad) d.y = h + pad; else if (d.y > h + pad) d.y = -pad;
      }
      const col = d.lead ? COLORS.lead : COLORS.drone;
      // heading tick (also the whole trail in the still frame)
      const len = once ? 22 : 7;
      ctx.strokeStyle = `rgba(${col}, ${once ? 0.35 : 0.5})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - d.vx * len, d.y - d.vy * len);
      ctx.stroke();
      ctx.fillStyle = `rgba(${col}, 0.95)`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.lead ? 2.6 : 1.6, 0, Math.PI * 2);
      ctx.fill();
    }

    if (waypoint) {
      const life = Math.max(0, (waypoint.until - now) / 2600);
      const r = 10 + (1 - life) * 18;
      ctx.strokeStyle = `rgba(${COLORS.lead}, ${0.7 * life})`;
      ctx.lineWidth = 1;
      ctx.strokeRect(waypoint.x - r, waypoint.y - r, r * 2, r * 2);
      ctx.beginPath();
      ctx.moveTo(waypoint.x - 4, waypoint.y); ctx.lineTo(waypoint.x + 4, waypoint.y);
      ctx.moveTo(waypoint.x, waypoint.y - 4); ctx.lineTo(waypoint.x, waypoint.y + 4);
      ctx.stroke();
    }

    if (running) raf = requestAnimationFrame(frame);
  }

  function start() {
    if (still || running || panel.hidden || document.hidden) return;
    running = true; last = 0;
    raf = requestAnimationFrame(frame);
  }
  function stop() { running = false; cancelAnimationFrame(raf); }
  const sync = () => (panel.hidden || document.hidden ? stop() : start());

  // Pointer events land on the panel: the canvas sits under the hero's content.
  panel.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect();
    pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top;
  });
  panel.addEventListener('pointerleave', () => { pointer.x = pointer.y = -1e4; });
  panel.addEventListener('click', e => {
    if (still || e.target.closest('a, button, input, .hero-codeblock, .hero-info')) return;
    const r = canvas.getBoundingClientRect();
    waypoint = { x: e.clientX - r.left, y: e.clientY - r.top, until: performance.now() + 2600 };
    if (hud) hud.dataset.wp = `WP ${Math.round(waypoint.x)},${Math.round(waypoint.y)}`;
  });

  new ResizeObserver(() => { resize(); sync(); }).observe(canvas);
  new MutationObserver(sync).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  document.addEventListener('visibilitychange', sync);

  (window.mzBoot || Promise.resolve()).then(() => { resize(); sync(); });
})();
