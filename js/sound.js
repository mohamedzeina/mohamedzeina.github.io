/* ═══════════════════════════════════════════════════
   UI SOUNDS (on by default; the speaker button or "sound off" mutes)
   Small synthesized blips, no audio files: a click per key typed in the
   terminal, a tick on section switches,
   a two-tone beep when the boot gate opens, a chime for a found secret.
   The boot loader gets a tick per log line, a hum that rises while you
   hold, the ACCESS GRANTED beep and a glitch-and-whoosh as it opens.
   Browsers allow sound only after the visitor's first key press or tap,
   so a fresh visit's log types out silently until then.
   The SOUND button in the status bar (or "sound on|off" in the terminal)
   toggles them; the choice is remembered in localStorage.
   window.mzSound.play(name) is a no-op while sound is off.
═══════════════════════════════════════════════════ */

(() => {
  const KEY = 'mz.sound';
  let on = false;
  on = true;
  try { on = localStorage.getItem(KEY) !== 'off'; } catch {}
  let ctx = null;

  // Browsers start audio only after a user gesture; every call here follows one.
  function audio() {
    // Before any gesture the browser would refuse (and warn); stay quiet instead.
    if (!ctx && navigator.userActivation && !navigator.userActivation.hasBeenActive) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, { at = 0, dur = 0.08, type = 'square', vol = 0.04, slide } = {}) {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + at;
    const osc = a.createOscillator();
    const gain = a.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(slide, t + dur);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(a.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  // A burst of filtered noise; the band sweeps from f0 to f1 (a whoosh, or a crackle).
  function noise({ at = 0, dur = 0.3, f0 = 400, f1 = 3000, q = 1.2, vol = 0.05 } = {}) {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + at;
    const buf = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = a.createBufferSource();
    src.buffer = buf;
    const band = a.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = q;
    band.frequency.setValueAtTime(f0, t);
    band.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const gain = a.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + Math.min(0.04, dur / 4));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(band).connect(gain).connect(a.destination);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  // The hold-to-boot hum: one oscillator that follows the bar (0–1) while it moves.
  let humOsc = null, humGain = null;
  function hum(p, holding) {
    if (!humOsc && p <= 0.002) return; // nothing to play until the bar moves
    const a = on && audio();
    if (!a) return;
    if (!humOsc) {
      humOsc = a.createOscillator();
      humGain = a.createGain();
      humOsc.type = 'sawtooth';
      const soft = a.createBiquadFilter();
      soft.type = 'lowpass';
      soft.frequency.value = 900;
      humGain.gain.value = 0;
      humOsc.connect(soft).connect(humGain).connect(a.destination);
      humOsc.start();
    }
    const t = a.currentTime;
    humOsc.frequency.setTargetAtTime(90 + p * 360, t, 0.03);
    humGain.gain.setTargetAtTime(p > 0.002 ? (holding ? 0.03 : 0.015) : 0, t, 0.05);
  }
  function humStop() {
    if (!humOsc) return;
    const t = ctx.currentTime;
    humGain.gain.setTargetAtTime(0, t, 0.04);
    humOsc.stop(t + 0.3);
    humOsc = humGain = null;
  }

  const SOUNDS = {
    tick: () => tone(1800, { dur: 0.035, slide: 900, vol: 0.025 }),
    key: () => tone(620, { dur: 0.02, vol: 0.015 }),
    // one keystroke: a short, slightly random click so fast typing doesn't drone
    type: () => tone(1400 + Math.random() * 500, { dur: 0.018, vol: 0.012, type: 'triangle' }),
    erase: () => tone(900, { dur: 0.02, vol: 0.01, type: 'triangle' }),
    enter: () => { tone(520, { dur: 0.04, vol: 0.02 }); tone(780, { at: 0.035, dur: 0.05, vol: 0.016, type: 'triangle' }); },
    boot: () => { tone(880, { dur: 0.12, type: 'sine', vol: 0.06 }); tone(1320, { at: 0.12, dur: 0.16, type: 'sine', vol: 0.06 }); },
    chime: () => [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, { at: i * 0.07, dur: 0.18, type: 'triangle', vol: 0.05 })),
    off: () => tone(660, { dur: 0.09, type: 'sine', vol: 0.04, slide: 330 }),
    // boot loader
    log: () => tone(2400 + Math.random() * 600, { dur: 0.012, vol: 0.008, type: 'triangle' }),
    ok: () => tone(1180, { dur: 0.05, type: 'sine', vol: 0.025 }),
    glitch: () => { noise({ dur: 0.16, f0: 2500, f1: 600, q: 6, vol: 0.05 }); tone(110, { dur: 0.12, slide: 55, vol: 0.04 }); },
    open: () => { noise({ dur: 0.75, f0: 300, f1: 5000, q: 0.9, vol: 0.06 }); tone(70, { dur: 0.5, type: 'sine', vol: 0.09, slide: 40 }); tone(660, { at: 0.18, dur: 0.35, type: 'sine', vol: 0.03, slide: 1320 }); },
  };

  const btn = document.getElementById('snd-toggle');
  function paint() {
    if (!btn) return;
    btn.setAttribute('aria-pressed', String(on));
    btn.querySelector('.snd-state').textContent = on ? 'ON' : 'OFF';
  }

  window.mzSound = {
    get on() { return on; },
    play(name) { if (on) SOUNDS[name]?.(); },
    hum, humStop,
    set(next = !on) {
      on = next;
      try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch {}
      paint();
      if (on) SOUNDS.boot(); else SOUNDS.off();
      return on;
    },
  };

  paint();
  btn?.addEventListener('click', () => window.mzSound.set());
})();
