/* ═══════════════════════════════════════════════════
   UI SOUNDS (off by default)
   Small synthesized blips, no audio files: a click per key typed in the
   terminal, a tick on section switches,
   a two-tone beep when the boot gate opens, a chime for a found secret.
   The SOUND button in the status bar (or "sound on|off" in the terminal)
   toggles them; the choice is remembered in localStorage.
   window.mzSound.play(name) is a no-op while sound is off.
═══════════════════════════════════════════════════ */

(() => {
  const KEY = 'mz.sound';
  let on = false;
  try { on = localStorage.getItem(KEY) === 'on'; } catch {}
  let ctx = null;

  // Browsers start audio only after a user gesture; every call here follows one.
  function audio() {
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
