// The 3D view of Ground Control. flight.js owns the simulation and loads this once the
// page is up; if that fails, its 2D map stays. One unit is one metre: x east, y up, z south.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Vector3, Vector4, Group, Mesh,
  BufferGeometry, BufferAttribute, BoxGeometry, CylinderGeometry, SphereGeometry, CircleGeometry, TorusGeometry,
  ShaderMaterial, MeshLambertMaterial, MeshBasicMaterial, LineBasicMaterial, LineSegments,
  HemisphereLight, DirectionalLight, DoubleSide, mergeGeometries,
} from './vendor/three-0.188.0.min.js';

const { sin, cos, PI, exp, hypot } = Math;
const TEAL = '#64ffda', LIME = '#d4ff4d', VOID = '#050b16';
const OVERVIEW = { x: 250, y: 12, z: 172, yaw: -0.38, pitch: 0.8, dist: 520 };
const TRAIL = 41;
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const rest = () => new Promise(done => setTimeout(done)); // let the page respond
const turn = angle => Math.atan2(sin(angle), cos(angle)); // shortest way round

// Land past the 500 × 320 m map fades out, so there is no visible edge.
// Built in slices to keep the page responsive on slow phones.
async function buildTerrain(ground) {
  // Every 2 m on the map itself, then wider and wider steps out into the haze.
  const margin = [3, 7, 13, 21, 31, 45, 63, 87, 117, 155, 205, 265];
  const axis = size => [...margin.map(m => -m).reverse(), ...Array.from({ length: size / 2 + 1 }, (_, i) => i * 2), ...margin.map(m => size + m)];
  const xs = axis(500), zs = axis(320), cols = xs.length, rows = zs.length;
  const position = new Float32Array(cols * rows * 3);
  const level = new Float32Array(cols * rows);
  let began = performance.now();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c, x = xs[c], z = zs[r];
      level[i] = ground(x, z);
      position.set([x, Math.max(0, level[i]), z], i * 3);
    }
    if (performance.now() - began > 8) {
      await rest();
      began = performance.now();
    }
  }
  const index = new Uint32Array((cols - 1) * (rows - 1) * 6);
  let n = 0;
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c, b = a + cols;
      index.set([a, b, a + 1, a + 1, b, b + 1], n);
      n += 6;
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('level', new BufferAttribute(level, 1));
  geometry.setIndex(new BufferAttribute(index, 1));
  await rest();
  geometry.computeVertexNormals();
  await rest();
  return geometry;
}

// Dark overhead, with a thin glow along the horizon. Land fades into the same colours.
const SKY = `
  vec3 sky(vec3 direction) {
    float h = direction.y;
    float glow = h > 0.0 ? exp(-h * 9.0) : exp(h * 16.0);
    return mix(vec3(0.0015, 0.0033, 0.008), vec3(0.008, 0.075, 0.095), glow * 0.85);
  }`;
const skyMaterial = () => new ShaderMaterial({
  depthWrite: false,
  side: DoubleSide,
  vertexShader: `
    varying vec3 vDirection;
    void main() {
      vDirection = position;
      gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0);
    }`,
  fragmentShader: `
    varying vec3 vDirection;
    ${SKY}
    void main() {
      gl_FragColor = vec4(sky(normalize(vDirection)), 1.0);
      #include <colorspace_fragment>
    }`,
});

// Contours, coastline, grid and the rings under each drone are drawn per pixel,
// so they stay sharp at any zoom and follow the slope.
const terrainMaterial = count => new ShaderMaterial({
  uniforms: {
    time: { value: 0 },
    drones: { value: Array.from({ length: count }, () => new Vector4()) }, // x, z, radius, selected
    probe: { value: new Vector4() }, // x, z, radius, visible
    teal: { value: new Color(TEAL) },
    lime: { value: new Color(LIME) },
  },
  vertexShader: `
    attribute float level;
    varying float vLevel;
    varying vec3 vNormal, vPlace;
    void main() {
      vLevel = level;
      vNormal = normal;
      vPlace = position;
      gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform float time;
    uniform vec4 drones[${count}], probe;
    uniform vec3 teal, lime;
    varying float vLevel;
    varying vec3 vNormal, vPlace;
    ${SKY}
    // Anti-aliased lines at whole numbers of v, dropped where they would blur together.
    float lines(float v, float width) {
      float w = max(fwidth(v), 1e-5);
      float d = abs(fract(v - 0.5) - 0.5) / w;
      return (1.0 - smoothstep(width - 0.5, width + 0.5, d)) * (1.0 - smoothstep(0.25, 0.6, w));
    }
    float ring(vec2 p, vec4 spot) {
      float d = distance(p, spot.xy);
      float w = fwidth(d);
      return 1.0 - smoothstep(w * 0.6, w * 1.6, abs(d - spot.z));
    }
    void main() {
      vec2 p = vPlace.xz;
      vec3 n = normalize(vNormal);
      float sun = max(dot(n, normalize(vec3(-0.55, 0.62, -0.5))), 0.0);
      vec3 land = mix(vec3(0.004, 0.021, 0.037), vec3(0.016, 0.075, 0.098), smoothstep(0.0, 42.0, vLevel));
      land *= 0.3 + 1.5 * sun * sun;
      land += vec3(0.022, 0.12, 0.15) * lines(vLevel / 3.0, 0.5);
      land += vec3(0.03, 0.16, 0.18) * lines(vLevel / 15.0, 0.9);

      float swell = sin(p.x * 0.11 + p.y * 0.05 + time * 0.7) + sin(p.y * 0.17 - p.x * 0.06 - time * 0.5)
                  + sin((p.x + p.y) * 0.31 + time * 1.1) * 0.5;
      vec3 sea = vec3(0.0016, 0.006, 0.013) + vec3(0.002, 0.012, 0.017) * smoothstep(1.3, 2.3, swell);
      sea += vec3(0.0, 0.03, 0.035) * exp(vLevel * 0.28);

      float edge = fwidth(vLevel);
      vec3 color = mix(sea, land, smoothstep(-edge, edge, vLevel));
      color += teal * 0.3 * (1.0 - smoothstep(edge * 0.6, edge * 1.9, abs(vLevel)));

      vec2 inside = step(vec2(0.0), p) * step(p, vec2(500.0, 320.0));
      float grid = max(lines(p.x / 50.0, 0.5), lines((p.y - 10.0) / 50.0, 0.5));
      color += teal * 0.045 * grid * inside.x * inside.y;

      for (int i = 0; i < ${count}; i++) {
        vec4 spot = drones[i];
        vec3 tint = mix(teal, lime, spot.w);
        float d = distance(p, spot.xy) / spot.z;
        color += tint * (ring(p, spot) * mix(0.3, 0.75, spot.w) + 0.09 * exp(-d * d * 1.6) * (0.4 + spot.w));
      }
      color += teal * 0.7 * ring(p, probe) * probe.w;

      float away = length((p - vec2(250.0, 160.0)) * vec2(0.8, 1.05));
      float haze = smoothstep(220.0, 760.0, distance(cameraPosition, vPlace)) * smoothstep(0.75, 0.2, normalize(cameraPosition - vPlace).y);
      color = mix(color, sky(normalize(vPlace - cameraPosition)), max(smoothstep(230.0, 400.0, away), haze));
      gl_FragColor = vec4(color, 1.0);
      #include <colorspace_fragment>
    }`,
});

// A quadcopter 28 units across, nose towards -z. Parts share geometry between drones.
function droneParts() {
  const at = (geometry, x, y, z) => geometry.translate(x, y, z);
  const shell = [], trim = [];
  shell.push(at(new BoxGeometry(5.6, 2.4, 9), 0, 0.2, 0), at(new BoxGeometry(4, 1.2, 6), 0, 1.9, 0.6));
  shell.push(at(new SphereGeometry(1.5, 14, 10), 0, -1.7, -4)); // camera
  trim.push(at(new BoxGeometry(3.2, 0.5, 0.6), 0, 0.6, -4.7), at(new CylinderGeometry(0.62, 0.62, 0.7, 12).rotateX(PI / 2), 0, -1.7, -5.4));
  const hubs = [[-8, -8], [8, -8], [-8, 8], [8, 8]];
  for (const [x, z] of hubs) {
    const arm = new CylinderGeometry(0.62, 0.95, hypot(x, z), 8).rotateX(PI / 2);
    shell.push(at(arm.rotateY(Math.atan2(x, z)), x / 2, 0.4, z / 2));
    shell.push(at(new CylinderGeometry(1.35, 1.5, 2.4, 14), x, 0.9, z));
    trim.push(at(new TorusGeometry(5.6, 0.24, 6, 36).rotateX(PI / 2), x, 1.9, z));
  }
  for (const x of [-3, 3]) {
    shell.push(at(new CylinderGeometry(0.32, 0.32, 9, 6).rotateX(PI / 2), x * 1.2, -4, 0.4));
    for (const z of [-2.2, 3]) shell.push(at(new CylinderGeometry(0.28, 0.28, 3.4, 6).rotateZ(x < 0 ? -0.18 : 0.18), x * 1.1, -2.4, z));
  }
  const blades = mergeGeometries([new BoxGeometry(10.4, 0.16, 0.95).rotateZ(0.02), new CylinderGeometry(0.6, 0.6, 0.8, 10)]);
  return { hubs, shell: mergeGeometries(shell), trim: mergeGeometries(trim), blades, disc: new CircleGeometry(5.3, 32).rotateX(-PI / 2) };
}

/* map: the .flight-map element. course: the rings, in flying order. ground(x, z): height in metres, below zero in the water.
   wake(): asks flight.js for frames. lost(): the GPU context died, so go back to 2D. */
export async function createScene({ map, ground, course, count, motion, wake, lost }) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  // Software rendering is fine if it keeps up; render() gives up when it doesn't.
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  await rest();
  const terrain = new Mesh(await buildTerrain(ground), terrainMaterial(count));
  terrain.frustumCulled = false;
  const uniforms = terrain.material.uniforms;
  const scene = new Scene();
  scene.background = new Color(VOID);
  const camera = new PerspectiveCamera(35, 500 / 320, 2, 1600);
  const sun = new DirectionalLight('#dffcff', 3.2);
  sun.position.set(-0.55, 0.9, -0.3);
  const dome = new Mesh(new SphereGeometry(1200, 24, 24), skyMaterial());
  dome.frustumCulled = false;
  dome.renderOrder = -1;
  scene.add(dome, terrain, new HemisphereLight('#a8e8ff', '#0a2a38', 2.2), sun);

  const parts = droneParts();
  const shellMaterial = new MeshLambertMaterial({ color: '#7f97ab' });
  const trailSpots = new Float32Array(TRAIL * 2 * 3);
  const models = Array.from({ length: count }, () => {
    const color = new Color(TEAL);
    const trim = new MeshBasicMaterial({ color });
    const blur = new MeshBasicMaterial({ color, transparent: true, opacity: 0.13, depthWrite: false, side: DoubleSide });
    const body = new Group();
    body.rotation.order = 'YXZ';
    body.add(new Mesh(parts.shell, shellMaterial), new Mesh(parts.trim, trim));
    const rotors = parts.hubs.map(([x, z]) => {
      const rotor = new Mesh(parts.blades, trim);
      rotor.position.set(x, 2.4, z);
      const disc = new Mesh(parts.disc, blur);
      disc.position.set(x, 2.5, z);
      body.add(rotor, disc);
      return rotor;
    });

    // A flat ribbon, because WebGL lines are one pixel wide everywhere.
    const ribbon = new BufferGeometry();
    ribbon.setAttribute('position', new BufferAttribute(trailSpots.slice(), 3));
    const tint = new Float32Array(TRAIL * 2 * 4).fill(1);
    const strip = [];
    for (let j = 0; j < TRAIL; j++) {
      tint[j * 8 + 3] = tint[j * 8 + 7] = 0.8 * (1 - j / (TRAIL - 1)) ** 1.4;
      if (j) strip.push(j * 2 - 2, j * 2 - 1, j * 2, j * 2, j * 2 - 1, j * 2 + 1);
    }
    ribbon.setAttribute('color', new BufferAttribute(tint, 4));
    ribbon.setIndex(strip);
    const trail = new Mesh(ribbon, new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide }));
    trail.frustumCulled = false;

    // The tether shows height above the ground.
    const line = new BufferGeometry();
    line.setAttribute('position', new BufferAttribute(new Float32Array(6), 3));
    const tether = new LineSegments(line, new LineBasicMaterial({ transparent: true, opacity: 0.45 }));
    tether.frustumCulled = false;
    scene.add(body, trail, tether);
    return { body, rotors, trim, blur, trail, tether, vx: 0, vz: 0, ax: 0, az: 0, pitch: 0, roll: 0 };
  });

  const hoop = new TorusGeometry(11, 0.45, 8, 56), glow = new TorusGeometry(11, 1.5, 8, 56);
  const rings = course.map(({ x, y, altitude, heading }) => {
    const ring = new Group();
    ring.position.set(x, altitude, y);
    ring.rotation.y = -heading;
    ring.visible = false;
    ring.add(new Mesh(hoop, new MeshBasicMaterial({ transparent: true })),
      new Mesh(glow, new MeshBasicMaterial({ transparent: true, depthWrite: false })));
    scene.add(ring);
    return ring;
  });

  // One orbit camera serves all three views; only its goal changes.
  const view = { ...OVERVIEW };
  let following = false, chasing = false, yawBy = 0, pitchBy = 0, settled = false, slow = false;
  let ratio = Math.min(devicePixelRatio, 2), pace = 16;
  const teal = new Color(TEAL), lime = new Color(LIME);
  const spot = new Vector3(), ray = new Vector3();

  const reset = document.createElement('button');
  reset.type = 'button';
  reset.className = 'map-reset';
  reset.textContent = 'Reset view';
  reset.hidden = true;
  const north = map.querySelector('.map-north i');
  const scale = map.querySelector('.map-scale');
  scale.textContent = 'Grid 50 m';

  function goal(drone, body) {
    if (chasing) {
      return { x: drone.x, y: drone.altitude + 8, z: drone.y, yaw: yawBy - body.heading, pitch: clamp(0.2 + pitchBy, 0.05, 1.45), dist: 48 };
    }
    const base = following ? { ...OVERVIEW, x: drone.x, y: drone.altitude * 0.6, z: drone.y, dist: 270, pitch: 0.62 } : OVERVIEW;
    return { ...base, yaw: base.yaw + yawBy, pitch: clamp(base.pitch + pitchBy, 0.15, 1.5) };
  }

  function moveCamera(to, dt) {
    const snap = motion.matches ? 1 : 1 - exp(-dt * (chasing ? 5 : 3.5));
    let gap = 0;
    for (const key in view) {
      const by = key === 'yaw' ? turn(to.yaw - view.yaw) : to[key] - view[key];
      view[key] += by * snap;
      gap = Math.max(gap, Math.abs(by) * (1 - snap) * (key === 'yaw' || key === 'pitch' ? 200 : 1));
    }
    settled = gap < 0.05;
    const flat = view.dist * cos(view.pitch);
    camera.position.set(view.x + flat * sin(view.yaw), view.y + view.dist * sin(view.pitch), view.z + flat * cos(view.yaw));
    camera.position.y = Math.max(camera.position.y, Math.max(0, ground(camera.position.x, camera.position.z)) + 6);
    camera.lookAt(view.x, view.y, view.z);
    camera.updateMatrixWorld();
    if (north) north.style.transform = `rotate(${view.yaw}rad)`;
  }

  // Multicopters lean into acceleration and against drag; dt is simulated time.
  function lean(model, drone, dt) {
    if (model.heading === undefined) Object.assign(model, { heading: drone.heading, x: drone.x, z: drone.y });
    if (dt) {
      const ease = 1 - exp(-dt * 6);
      const vx = (drone.x - model.x) / dt, vz = (drone.y - model.z) / dt;
      const ax = (vx - model.vx) * ease / dt, az = (vz - model.vz) * ease / dt;
      model.vx += (vx - model.vx) * ease;
      model.vz += (vz - model.vz) * ease;
      model.heading += turn(drone.heading - model.heading) * (1 - exp(-dt * 9));
      const fx = (ax + 0.13 * model.vx) / 9.8, fz = (az + 0.13 * model.vz) / 9.8;
      const forward = fx * sin(model.heading) - fz * cos(model.heading);
      const right = fx * cos(model.heading) + fz * sin(model.heading);
      model.pitch += (clamp(forward, -0.5, 0.5) - model.pitch) * ease;
      model.roll += (clamp(right, -0.5, 0.5) - model.roll) * ease;
      model.rotors.forEach((rotor, i) => { rotor.rotation.y += (i % 3 ? 31 : -31) * dt; });
    }
    model.x = drone.x;
    model.z = drone.y;
  }

  function pose(model, drone, active, i) {
    const { body } = model;
    const { x, y: z, altitude } = drone;
    body.position.set(x, altitude, z);
    body.rotation.set(-model.pitch, -model.heading, -model.roll);
    // Oversized from afar to stay readable, closer to life-size in the chase view.
    const size = clamp(camera.position.distanceTo(body.position) / 520, 0.28, 1);
    body.scale.setScalar(size);
    const color = active ? lime : teal;
    model.trim.color.copy(color);
    model.blur.color.copy(color);
    model.trail.material.color.copy(color);
    model.tether.material.color.copy(color);

    const floor = Math.max(0, ground(x, z));
    const line = model.tether.geometry.attributes.position;
    line.array.set([x, altitude, z, x, floor, z]);
    line.needsUpdate = true;
    uniforms.drones.value[i].set(x, z, 11 * size, active ? 1 : 0);

    const points = [{ x, y: z, altitude }, ...drone.trail];
    const ribbon = model.trail.geometry.attributes.position;
    let px = 1, pz = 0;
    for (let j = 0; j < TRAIL; j++) {
      const a = points[Math.max(0, j - 1)], b = points[Math.min(TRAIL - 1, j + 1)];
      const dx = a.x - b.x, dz = a.y - b.y, length = hypot(dx, dz);
      if (length > 0.01) { px = -dz / length; pz = dx / length; }
      const half = (active ? 1.4 : 1) * size * (chasing ? 0.55 : 1), p = points[j];
      ribbon.array.set([p.x + px * half, p.altitude, p.y + pz * half, p.x - px * half, p.altitude, p.y - pz * half], j * 6);
    }
    ribbon.needsUpdate = true;
  }

  // Only while flying: the next ring is lime, the one after it teal, the rest faint.
  function poseRings(next, time) {
    rings.forEach((ring, i) => {
      ring.visible = chasing && i >= next;
      if (!ring.visible) return;
      const [line, halo] = ring.children.map(mesh => mesh.material);
      line.color.copy(i === next ? lime : teal);
      halo.color.copy(line.color);
      line.opacity = i === next ? 1 : i === next + 1 ? 0.6 : 0.22;
      halo.opacity = i === next ? 0.22 + 0.08 * sin(time * 5) : 0.05;
    });
  }

  function resize() {
    if (!map.clientWidth) return;
    renderer.setPixelRatio(ratio);
    renderer.setSize(map.clientWidth, map.clientHeight, false);
    wake();
  }

  // Drag sideways or up to orbit. On touch, vertical swipes still scroll the page.
  let drag;
  map.addEventListener('pointerdown', e => {
    if (e.button !== 0 || e.target.closest('button')) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    map.setPointerCapture(e.pointerId);
    map.classList.add('dragging');
  });
  map.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    yawBy = turn(yawBy - (e.clientX - drag.x) * 0.008);
    if (e.pointerType === 'mouse') pitchBy = clamp(pitchBy + (e.clientY - drag.y) * 0.006, -0.7, 1.2);
    drag.x = e.clientX;
    drag.y = e.clientY;
    reset.hidden = false;
    wake();
  });
  map.addEventListener('lostpointercapture', () => {
    drag = null;
    map.classList.remove('dragging');
  });
  reset.addEventListener('click', () => {
    following = false;
    yawBy = pitchBy = 0;
    if (reset === document.activeElement) map.querySelector('.aircraft[aria-pressed=true]').focus({ preventScroll: true });
    reset.hidden = true;
    wake();
  });

  const resizing = new ResizeObserver(resize);
  canvas.addEventListener('webglcontextlost', () => {
    resizing.disconnect();
    canvas.remove();
    reset.remove();
    map.classList.remove('is-3d', 'dragging');
    if (north) north.style.transform = '';
    scale.textContent = '50 m';
    lost();
  }, { once: true });

  // One shader at a time, off the main thread where the browser can.
  const { body, trail, tether } = models[0];
  for (const part of [dome, terrain, ...body.children.slice(0, 2), body.children.at(-1), trail, tether]) {
    await renderer.compileAsync(part, camera, scene);
    await rest();
  }
  map.querySelector('canvas').after(canvas);
  map.append(reset);
  map.classList.add('is-3d');
  resizing.observe(map);

  return {
    get moving() { return !settled || Boolean(drag); },
    follow() {
      following = true;
      reset.hidden = false;
      wake();
    },
    chase(on) {
      if (on === chasing) return;
      chasing = on;
      yawBy = pitchBy = 0;
      following = true; // afterwards, watch the drone fly back to its route
      reset.hidden = on;
      map.classList.toggle('chasing', on);
    },
    /* elapsed: real seconds, for the camera. dt: simulated seconds, zero while paused. */
    render({ aircraft, selected, time, elapsed, dt, next }) {
      if (!map.clientWidth) return;
      if (elapsed) {
        pace += (elapsed * 1000 - pace) * 0.04;
        if (pace > 40 && ratio <= 0.75 && !slow) { // still too slow: back to 2D, via webglcontextlost
          slow = true;
          renderer.forceContextLoss();
        } else if (pace > 40 && ratio > 0.75) { // struggling: trade sharpness for speed
          ratio = Math.max(0.75, ratio * 0.7);
          pace = 16;
          resize();
        }
      }
      aircraft.forEach((drone, i) => lean(models[i], drone, dt));
      moveCamera(goal(aircraft[selected], models[selected]), elapsed);
      uniforms.time.value = time;
      aircraft.forEach((drone, i) => pose(models[i], drone, i === selected, i));
      poseRings(next, time);
      renderer.render(scene, camera);
    },
    /* Where a drone's button goes, in percent. Out of view, it waits at the nearest edge. */
    place({ x, y, altitude }) {
      spot.set(x, altitude, y).applyMatrix4(camera.matrixWorldInverse);
      const behind = spot.z > -camera.near;
      spot.applyMatrix4(camera.projectionMatrix);
      let { x: u, y: v } = spot;
      if (behind) { u = -u; v = -v; }
      const over = Math.max(Math.abs(u) / 0.9, Math.abs(v) / 0.7);
      const away = behind || over > 1.12;
      if (behind || over > 1) { u /= over || 1; v /= over || 1; }
      return { left: 50 + 50 * u, top: 50 - 50 * v, away };
    },
    /* The point on the ground under the cursor, or null. fx and fy run from 0 to 1. */
    probe(fx, fy) {
      const mark = uniforms.probe.value;
      mark.w = 0;
      if (fx === undefined) { wake(); return null; }
      ray.set(fx * 2 - 1, 1 - fy * 2, 0.5).unproject(camera).sub(camera.position).normalize();
      for (let t = 4, step = 4; t < 1200; t += step) {
        spot.copy(camera.position).addScaledVector(ray, t);
        const height = Math.max(0, ground(spot.x, spot.z));
        if (spot.y - height < 0.3) {
          if (spot.x < 0 || spot.x > 500 || spot.z < 0 || spot.z > 320) break;
          mark.set(spot.x, spot.z, clamp(t / 130, 0.6, 4), 1);
          wake();
          return { x: spot.x, y: spot.z, height };
        }
        step = Math.max(0.3, (spot.y - height) * 0.6);
      }
      wake();
      return null;
    },
  };
}
