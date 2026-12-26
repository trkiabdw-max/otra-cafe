/**
 * OTRA (أوترا) — Synthesized Cafe Chime (Web Audio API) & Haptics
 * Zero external audio files needed — crisp warm harmonic cafe bell.
 */

window.OTRA_AUDIO = (() => {
  let audioCtx = null;
  let unlocked = false;

  function getContext() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      audioCtx = new AudioContextClass();
    }
    return audioCtx;
  }

  function unlock() {
    try {
      const ctx = getContext();
      if (!ctx) return false;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }
      // Silent micro-tick to unlock iOS/mobile audio
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      gain.gain.value = 0.0001;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.01);
      unlocked = true;
      return true;
    } catch {
      return false;
    }
  }

  function playNote(ctx, freq, startTime, duration, volume = 0.22, type = 'sine') {
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    // Subtle warm bell harmonic
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, startTime);
    const overtoneGain = ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.18, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

    osc.connect(gain);
    overtone.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    overtone.start(startTime);
    osc.stop(startTime + duration + 0.05);
    overtone.stop(startTime + duration + 0.05);
  }

  /**
   * Warm luxury coffee-house arpeggio chime (D5 -> F#5 -> A5 -> D6)
   */
  function playReadyChime() {
    try {
      const ctx = getContext();
      if (ctx) {
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        const now = ctx.currentTime + 0.04;
        playNote(ctx, 587.33, now + 0.00, 0.9, 0.20, 'sine');  // D5
        playNote(ctx, 739.99, now + 0.16, 0.9, 0.18, 'sine');  // F#5
        playNote(ctx, 880.00, now + 0.32, 1.1, 0.20, 'sine');  // A5
        playNote(ctx, 1174.66, now + 0.50, 1.6, 0.22, 'sine'); // D6

        // Second softer repeat ring
        playNote(ctx, 880.00, now + 1.15, 0.8, 0.13, 'sine');
        playNote(ctx, 1174.66, now + 1.32, 1.5, 0.16, 'sine');
      }
    } catch (err) {
      console.warn('OTRA audio chime skipped:', err);
    }

    // Smartphone vibration alert as requested
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate([300, 100, 300, 100, 500]);
      } catch {
        // Ignore on unsupported devices
      }
    }
  }

  /**
   * Subtle crisp ticket chime for Barista dashboard when a new order lands
   */
  function playNewOrderTick() {
    try {
      const ctx = getContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') return;
      const now = ctx.currentTime + 0.02;
      playNote(ctx, 523.25, now, 0.35, 0.10, 'triangle'); // C5
      playNote(ctx, 783.99, now + 0.09, 0.45, 0.12, 'sine'); // G5
    } catch {
      // Ignore silently
    }
  }

  function playSoftTap() {
    try {
      const ctx = getContext();
      if (!ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      playNote(ctx, 440, now, 0.08, 0.035, 'sine');
    } catch {
      // Ignore silently
    }
  }

  return {
    unlock,
    isUnlocked: () => unlocked,
    playReadyChime,
    playNewOrderTick,
    playSoftTap,
  };
})();
