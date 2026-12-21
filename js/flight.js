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
  let selected = 2, time = 0, paused = motion.matches, visible = false, frame = 0, last = 0;
  let scene = null; // the 3D view, once js/flight3d.js has loaded
  station.hidden = false;

  // The strait: a wandering channel with ridged contours d metres back from each shore.
  const channel = y => 342 - 0.6 * y + 27 * sin(y / 38) + 8 * sin(y / 16);
  const reach = (y, bank) => 47 + 13 * cos(y / 29) + 4 * sin(y / 6 + bank);
  const ridge = (y, d) => 20 * sin(y / 34 + d / 48) + 9 * sin(y / 15 - d / 31) + 2 * sin(y / 3 + d / 10);

  // Ground height in metres, below zero in the water. Inverts the contours above.
  function ground(x, y) {
    const offset = x - channel(y);
    const shore = Math.abs(offset) - reach(y, offset < 0 ? -1 : 1);
    let low = shore - 31, high = shore + 31;
    for (let i = 0; i < 12; i++) {
      const d = (low + high) / 2;
      if (d + ridge(y, d) < shore) low = d; else high = d;
    }
    const hill = 0.76 + 0.24 * sin(x / 47 + 1.3) * cos(y / 39);
    return low < 0 ? low * 0.4 : 42 * hill * (1 - Math.exp(-low / 85));
  }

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
        pen.lineTo(channel(y) + bank * (reach(y, bank) + d + ridge(y, d)), y);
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

  // A lap: down the strait, over the western hills and back. Rings are 11 m in radius.
  const course = [
    [channel(165), 165, 40], [channel(215), 215, 27], [channel(268), 268, 20],
    [115, 240, 46], [76, 152, 55], [130, 74, 56], [238, 52, 48],
    [channel(62), 62, 33], [channel(115), 115, 25],
  ].map(([x, y, altitude]) => ({ x, y, altitude }));
  course.forEach((ring, i) => {
    const from = course.at(i - 1), to = course[(i + 1) % course.length];
    ring.heading = Math.atan2(to.x - from.x, from.y - to.y);
  });
  const BEST = 'mz.lap';
  let best = null;
  try { best = Number(localStorage.getItem(BEST)) || null; } catch {}
  const lap = { next: 0, clock: null, result: '' };
  const hud = map.querySelector('.course');
  const [lapStatus, guide, lapTime] = hud.children;

  function resetLap() {
    Object.assign(lap, { next: 0, clock: null, result: '' });
  }
  // The first ring starts the clock and the last one stops it. It runs on simulated time.
  function race(drone, dt) {
    if (lap.clock !== null) lap.clock += dt;
    const ring = course[lap.next];
    if (Math.hypot(ring.x - drone.x, ring.y - drone.y, ring.altitude - drone.altitude) > 12) return;
    if (!lap.next) lap.clock = 0;
    lap.next++;
    if (lap.next < course.length) return;
    const time = Number(lap.clock.toFixed(1));
    const record = !best || time < best;
    if (record) {
      best = time;
      try { localStorage.setItem(BEST, String(best)); } catch {}
    }
    Object.assign(lap, { next: 0, clock: null, result: (record ? 'New best · ' : 'Lap · ') + time.toFixed(1) + ' s' });
  }
  function drawHud(drone) {
    hud.hidden = !manual;
    if (!manual) return;
    const ring = course[lap.next];
    const recent = lap.result && (lap.clock === null || lap.clock < 4);
    const text = recent ? lap.result : lap.clock === null ? 'Fly to ring 1' : 'Ring ' + (lap.next + 1) + ' / ' + course.length;
    if (lapStatus.textContent !== text) lapStatus.textContent = text; // announced, so only on change
    const climb = Math.round(ring.altitude - drone.altitude);
    guide.firstElementChild.style.transform = 'rotate(' + (Math.atan2(ring.x - drone.x, drone.y - ring.y) - drone.heading) + 'rad)';
    guide.lastElementChild.textContent = Math.round(Math.hypot(ring.x - drone.x, ring.y - drone.y)) + ' m' +
      (Math.abs(climb) < 4 ? '' : climb > 0 ? ' · climb ' + climb : ' · drop ' + -climb);
    lapTime.textContent = lap.clock !== null ? lap.clock.toFixed(1) + ' s' : best ? 'Best ' + best.toFixed(1) + ' s' : '0.0 s';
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
      drone.altitude = Math.max(drone.altitude, ground(drone.x, drone.y) + 5); // clear the hills
      if (manual && i === selected) race(drone, dt);
      if (time - drone.trail[0].t >= 0.25) {
        drone.trail.unshift({ x: drone.x, y: drone.y, altitude: drone.altitude, t: time });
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
    resetLap();
    scene?.chase(on);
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
      if (i !== selected) resetLap();
      selected = i;
      if (manual) aircraft[i].speed = 0;
      else scene?.follow();
      draw();
    });
    map.append(button);
    const trail = Array.from({ length: 40 }, (_, j) => {
      const t = -j / 4;
      const { x, y, altitude } = orbit(i, t);
      return { x, y, altitude, t };
    });
    return { button, icon, trail, ...orbit(i, 0) };
  });

  // Fade the last ten seconds of flight into the terrain.
  function drawTrail(px, py, trail, active) {
    ctx.lineWidth = active ? 2.5 : 1.7;
    ctx.strokeStyle = active ? '#d4ff4d' : '#64ffda';
    ctx.lineCap = 'round';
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
  }

  // Rings on the 2D map: the next one is lime, with the altitude to fly at.
  function drawCourse() {
    course.forEach(({ x, y, altitude }, i) => {
      const next = i === lap.next;
      ctx.globalAlpha = next ? 1 : i > lap.next ? 0.45 : 0.15;
      ctx.strokeStyle = ctx.fillStyle = next ? '#d4ff4d' : '#64ffda';
      ctx.lineWidth = next ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 11, 0, 2 * PI);
      ctx.stroke();
      if (next) {
        ctx.font = '600 11px "JetBrains Mono", monospace';
        ctx.fillText(altitude + ' m', x + 15, y + 4);
      }
    });
    ctx.globalAlpha = 1;
  }

  // elapsed is real time and moves the camera; dt is simulated time, zero while paused.
  function draw(elapsed = 0, dt = 0) {
    if (scene) {
      scene.render({ aircraft, selected, time, elapsed, dt, next: lap.next });
    } else {
      ctx.drawImage(terrain, 0, 0, 500, 320);
      if (manual) drawCourse();
    }
    drawHud(aircraft[selected]);
    aircraft.forEach((drone, i) => {
      const { button, icon, x, y, heading, altitude, speed, trail } = drone;
      const active = i === selected;
      const spot = scene ? scene.place(drone) : { left: x / 5, top: y / 3.2, away: false };
      button.style.left = spot.left + '%';
      button.style.top = spot.top + '%';
      button.classList.toggle('away', spot.away);
      icon.style.transform = 'rotate(' + heading + 'rad)';
      if (button.getAttribute('aria-pressed') !== String(active)) button.setAttribute('aria-pressed', active);

      if (!scene) drawTrail(x, y, trail, active);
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
    frame = 0;
    const elapsed = now - last;
    if (elapsed >= (scene ? 14 : 32)) {
      const dt = Math.min(elapsed, 100) / 1000;
      if (!paused) advance(dt);
      last = now;
      draw(dt, paused ? 0 : dt);
    }
    run();
  }
  // Request a frame while anything moves. force: at least one, to show a change made while paused.
  function run(force) {
    if (frame || !visible || document.hidden) return;
    if (!force && paused && !scene?.moving) { last = 0; return; }
    last = last || performance.now() - 40;
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    frame = last = 0;
    if (paused || !visible || document.hidden) stop();
    keys.forEach(button => { button.disabled = paused; });
    draw();
    toggle.classList.toggle('paused', paused);
    toggle.setAttribute('aria-label', paused ? 'Play simulation' : 'Pause simulation');
    run();
  }
  // Local grid coordinates in metres from the southwest corner.
  const hint = station.querySelector('.station-foot span');
  const instruction = () => scene ? 'Select a drone or drag to orbit' : 'Select a drone';
  function clearProbe() {
    map.classList.remove('tracking');
    scene?.probe();
    hint.textContent = instruction();
  }
  map.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || e.buttons || e.target.closest('button')) return clearProbe();
    const box = map.getBoundingClientRect();
    const x = e.clientX - box.left, y = e.clientY - box.top;
    if (scene) {
      const spot = scene.probe(x / box.width, y / box.height);
      hint.textContent = spot
        ? Math.round(spot.x) + ' m E · ' + Math.round(320 - spot.y) + ' m N · ' + Math.round(spot.height) + ' m up'
        : instruction();
      return;
    }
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
  // Swap in the 3D view the first time the map is seen. Without WebGL, on Save-Data,
  // on slow devices or if anything fails to load, the 2D map stays. Phones wait for a first tap or scroll,
  // because starting WebGL would hold up the page on slower ones.
  let requested = navigator.connection?.saveData;
  function load3D() {
    if (requested) return;
    requested = true;
    const idle = window.requestIdleCallback || setTimeout;
    const start = () => idle(async () => {
      try {
        const { createScene } = await import(new URL(map.dataset.scene, document.baseURI));
        scene = await createScene({
          map, ground, course, motion, count: aircraft.length,
          wake: () => run(true),
          lost: () => { scene = null; clearProbe(); sync(); },
        });
        clearProbe();
        if (manual) scene.chase(true);
        sync();
      } catch { /* keep the 2D map */ }
    });
    if (document.readyState === 'complete') return start();
    // Let the page finish first, but don't let a stalled third-party script block 3D.
    const timer = setTimeout(go, 3000);
    addEventListener('load', go);
    function go() {
      clearTimeout(timer);
      removeEventListener('load', go);
      start();
    }
  }

  let engaged = matchMedia('(hover: hover)').matches;
  if (!engaged) {
    const engage = () => {
      ['pointerup', 'scroll', 'keydown'].forEach(type => removeEventListener(type, engage, true));
      engaged = true;
      if (visible) load3D();
    };
    ['pointerup', 'scroll', 'keydown'].forEach(type => addEventListener(type, engage, { capture: true, passive: true }));
  }

  sync();
  window.mzBoot.then(() => {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && engaged) load3D();
      if (!visible && manual && station.closest('.panel').hidden) return setManual(false);
      sync();
    }).observe(map);
  });
})();
