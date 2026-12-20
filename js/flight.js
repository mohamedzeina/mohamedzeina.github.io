// Local simulation. The map spans 500 × 320 metres, with north pointing up.
(() => {
  const station = document.querySelector('.station');
  const map = station.querySelector('.flight-map');
  const canvas = map.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const toggle = station.querySelector('.flight-toggle');
  const fields = station.querySelectorAll('dd');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const { sin, cos, PI } = Math;
  let selected = 2, time = 0, paused = motion.matches, visible = false, frame, last;
  station.hidden = false;

  // Draw the fictional strait once, then reuse it under the moving tracks.
  const terrain = document.createElement('canvas');
  terrain.width = canvas.width;
  terrain.height = canvas.height;
  const pen = terrain.getContext('2d');
  pen.scale(2, 2);
  ctx.scale(2, 2);
  pen.fillStyle = '#071523';
  pen.fillRect(0, 0, 500, 320);
  for (const bank of [-1, 1]) {
    for (let d = 0; d < 450; d += 10) {
      pen.beginPath();
      pen.moveTo(250 + bank * 300, -5);
      for (let y = -5; y <= 325; y++) {
        const mid = 342 - 0.6 * y + 27 * sin(y / 38) + 8 * sin(y / 16);
        const width = 47 + 13 * cos(y / 29) + 4 * sin(y / 6 + bank);
        const ridge = 20 * sin(y / 34 + d / 48) + 9 * sin(y / 15 - d / 31) + 2 * sin(y / 3 + d / 10);
        pen.lineTo(mid + bank * (width + d + ridge), y);
      }
      pen.lineTo(250 + bank * 300, 325);
      if (!d) { pen.fillStyle = '#10283a'; pen.fill(); }
      pen.strokeStyle = !d ? '#347184' : d % 50 ? '#17384b' : '#214659';
      pen.stroke();
    }
  }
  for (let x = 0; x <= 500; x += 50) {
    for (let y = 10; y <= 320; y += 50) {
      pen.strokeStyle = '#81c8ea18';
      pen.strokeRect(x, y, 50, 50);
      pen.fillStyle = '#89bec087';
      pen.fillRect(x - 2, y, 5, 1);
      pen.fillRect(x, y - 2, 1, 5);
    }
  }

  // Each aircraft flies a separate loop. Heading and speed follow the track tangent.
  const routes = [
    [117, 72, 52, 29, 0.20, 2.4],
    [371, 80, 45, 30, -0.24, 0.7],
    [246, 161, 59, 38, 0.19, -1.2],
    [117, 232, 49, 30, -0.20, 3.6],
    [366, 245, 56, 29, 0.21, 1.7],
  ];
  const id = i => String(i + 1).padStart(2, '0');
  const mode = station.querySelector('.flight-mode button');
  const status = station.querySelector('.flight-mode span');
  const pad = document.getElementById('flight-pad');
  const keys = new Map([...pad.querySelectorAll('button')].map(b => [b.dataset.key, b]));
  const held = new Map();
  let manual = false;
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

  function orbit(i, t) {
    const [cx, cy, rx, ry, rate, phase] = routes[i];
    const angle = phase + t * rate;
    const east = -rx * rate * sin(angle), north = -ry * rate * cos(angle);
    return {
      x: cx + rx * cos(angle), y: cy + ry * sin(angle),
      heading: Math.atan2(east, north), speed: Math.hypot(east, north),
      altitude: 46 + i * 9 + 3 * sin(angle),
    };
  }

  function pilot(drone, dt) {
    const axis = (a, b) => Number(held.has(a)) - Number(held.has(b));
    const forward = axis('w', 's'), right = axis('d', 'a');
    drone.heading += axis('arrowright', 'arrowleft') * PI / 2 * dt;
    drone.altitude = clamp(drone.altitude + axis('arrowup', 'arrowdown') * 8 * dt, 5, 120);
    const step = 32 * dt / Math.max(1, Math.hypot(forward, right));
    const { x, y, heading } = drone;
    drone.x = clamp(x + step * (forward * sin(heading) + right * cos(heading)), 42, 430);
    drone.y = clamp(y + step * (right * sin(heading) - forward * cos(heading)), 42, 278);
    drone.speed = Math.hypot(drone.x - x, drone.y - y) / dt;
  }

  function advance(dt) {
    time += dt;
    aircraft.forEach((drone, i) => {
      if (manual && i === selected) {
        pilot(drone, dt);
      } else {
        const target = orbit(i, time);
        const dx = target.x - drone.x, dy = target.y - drone.y;
        const distance = Math.hypot(dx, dy);
        // Intercept the moving patrol route instead of teleporting back to it.
        if (distance > 32 * dt) {
          drone.heading = Math.atan2(dx, -dy);
          drone.speed = 32;
          drone.x += dx * 32 * dt / distance;
          drone.y += dy * 32 * dt / distance;
        } else {
          drone.x = target.x;
          drone.y = target.y;
          drone.heading = target.heading;
          drone.speed = target.speed;
        }
        drone.altitude += clamp(target.altitude - drone.altitude, -8 * dt, 8 * dt);
      }
      if (time - drone.trail[0].t >= 0.25) {
        drone.trail.unshift({ x: drone.x, y: drone.y, t: time });
        drone.trail.pop();
      }
    });
  }

  function release(key) {
    held.delete(key);
    keys.get(key)?.classList.remove('held');
  }
  function stop() {
    held.forEach((_, key) => release(key));
  }
  function setManual(on) {
    stop();
    manual = on;
    pad.hidden = !on;
    mode.setAttribute('aria-expanded', String(on));
    mode.textContent = on ? 'Return to auto' : 'Manual control';
    if (on) {
      paused = false;
      aircraft[selected].speed = 0;
    }
    sync();
    if (on) station.scrollIntoView({ block: 'nearest' });
  }
  mode.addEventListener('click', () => setManual(!manual));
  for (const [key, button] of keys) {
    button.addEventListener('pointerdown', e => {
      if (e.button !== 0 || paused) return;
      button.setPointerCapture(e.pointerId);
      held.set(key, e.pointerId);
      button.classList.add('held');
    });
    button.addEventListener('lostpointercapture', e => {
      if (held.get(key) === e.pointerId) release(key);
    });
    button.addEventListener('contextmenu', e => e.preventDefault());
  }
  const keyboard = new Map();
  window.addEventListener('keydown', e => {
    if (!manual || !visible || e.altKey || e.metaKey || e.ctrlKey ||
        !document.getElementById('cmd').hidden || !document.getElementById('keys').hidden ||
        e.target.closest('input, textarea, select, [contenteditable]')) return;
    if (e.key === 'Escape') { setManual(false); mode.focus(); return; }
    const key = [' ', 'Enter'].includes(e.key) && e.target.dataset.key ? e.target.dataset.key : e.key.toLowerCase();
    if (!keys.has(key)) return;
    e.preventDefault();
    e.stopPropagation();
    if (paused || e.repeat) return;
    keyboard.set(e.code, key);
    held.set(key, e.code);
    keys.get(key).classList.add('held');
  }, true);
  window.addEventListener('keyup', e => {
    const key = keyboard.get(e.code);
    if (key && held.get(key) === e.code) release(key);
    keyboard.delete(e.code);
  });
  window.addEventListener('blur', stop);
  document.addEventListener('focusin', e => {
    if (!station.contains(e.target)) stop();
  });

  const aircraft = routes.map((_, i) => {
    const button = map.querySelector('template').content.firstElementChild.cloneNode(true);
    const icon = button.querySelector('svg');
    button.setAttribute('aria-label', 'Drone ' + id(i));
    button.querySelector('span').textContent = id(i);
    button.addEventListener('click', () => {
      stop();
      selected = i;
      if (manual) aircraft[i].speed = 0;
      draw();
    });
    map.append(button);
    const trail = Array.from({ length: 40 }, (_, j) => {
      const t = -j / 4;
      const { x, y } = orbit(i, t);
      return { x, y, t };
    });
    return { button, icon, trail, ...orbit(i, 0) };
  });

  function draw() {
    ctx.drawImage(terrain, 0, 0, 500, 320);
    aircraft.forEach(({ button, icon, x, y, heading, altitude, speed, trail }, i) => {
      const active = i === selected;
      button.style.left = x / 5 + '%';
      button.style.top = y / 3.2 + '%';
      icon.style.transform = 'rotate(' + heading + 'rad)';
      if (button.getAttribute('aria-pressed') !== String(active)) button.setAttribute('aria-pressed', active);

      // Fade the last ten seconds of flight into the terrain.
      ctx.lineWidth = active ? 2.5 : 1.7;
      ctx.strokeStyle = active ? '#d4ff4d' : '#64ffda';
      ctx.lineCap = 'round';
      let px = x, py = y;
      for (let j = 1; j <= 40; j++) {
        const point = trail[j - 1];
        ctx.globalAlpha = (41 - j) / 48;
        ctx.beginPath();
        ctx.moveTo(px, py);
        px = point.x;
        py = point.y;
        ctx.lineTo(px, py);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      if (active) {
        const label = (paused ? 'PAUSED' : manual ? 'MANUAL' : 'AUTO') + ' · UAV ' + id(i);
        if (status.textContent !== label) status.textContent = label;
        const data = ['UAV ' + id(i), Math.round(altitude) + ' m',
          speed.toFixed(1) + ' m/s', (Math.round(heading * 180 / PI) % 360 + 360) % 360 + '°'];
        data.forEach((value, j) => {
          if (fields[j].textContent !== value) fields[j].textContent = value;
        });
      }
    });
  }

  function tick(now) {
    const elapsed = now - last;
    if (elapsed >= 32) {
      advance(Math.min(elapsed, 100) / 1000);
      last = now;
      draw();
    }
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (paused || !visible || document.hidden) stop();
    keys.forEach(button => { button.disabled = paused; });
    draw();
    toggle.classList.toggle('paused', paused);
    toggle.setAttribute('aria-label', paused ? 'Play simulation' : 'Pause simulation');
    if (!paused && visible && !document.hidden) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  // Local grid coordinates in metres from the southwest corner.
  const hint = station.querySelector('.station-foot span');
  const instruction = hint.textContent;
  function clearProbe() {
    map.classList.remove('tracking');
    hint.textContent = instruction;
  }
  map.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || e.target.closest('button')) return clearProbe();
    const box = map.getBoundingClientRect();
    const x = e.clientX - box.left, y = e.clientY - box.top;
    map.style.setProperty('--x', x + 'px');
    map.style.setProperty('--y', y + 'px');
    map.classList.add('tracking');
    hint.textContent = Math.round(500 * x / box.width) + ' m E · ' + Math.round(320 * (1 - y / box.height)) + ' m N';
  });
  map.addEventListener('pointerleave', clearProbe);
  toggle.addEventListener('click', () => { paused = !paused; sync(); });
  motion.addEventListener('change', () => { paused = motion.matches; sync(); });
  document.addEventListener('visibilitychange', sync);
  document.querySelectorAll('#home a[href="#experience"]').forEach(link => {
    link.addEventListener('click', () => document.getElementById('exp-tab-1').click());
  });
  sync();
  window.mzBoot.then(() => {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible && manual && station.closest('.panel').hidden) return setManual(false);
      sync();
    }).observe(map);
  });
})();
