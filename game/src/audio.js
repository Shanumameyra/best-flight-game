// Self-contained sound: every effect is a WebAudio oscillator or filtered noise burst
// built at run time, so the game ships no audio files and makes no network request.
// The engine hum follows throttle; the ring chime, the crash thud, the low-fuel beep and
// the landing fanfare are short one-shot phrases. M silences everything.

export function createAudio() {
  let context = null;
  let master = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (started) return;
    started = true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(context.destination);
      engineOsc = context.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 52;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      engineGain = context.createGain();
      engineGain.gain.value = 0.0;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(master);
      engineOsc.start();
    } catch {
      context = null;
    }
  }

  function tone(frequency, duration, type, volume, when = 0, slideTo = null) {
    if (!context || !master || muted) return;
    try {
      const start = context.currentTime + when;
      const osc = context.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(frequency, start);
      if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain);
      gain.connect(master);
      osc.start(start);
      osc.stop(start + duration + 0.05);
    } catch {
      // Sound is garnish: a failed note never stops the game.
    }
  }

  function noiseBurst(duration, volume, lowpass) {
    if (!context || !master || muted) return;
    try {
      const start = context.currentTime;
      const length = Math.max(1, Math.floor(context.sampleRate * duration));
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = context.createBufferSource();
      source.buffer = buffer;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const gain = context.createGain();
      gain.gain.value = volume;
      source.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      source.start(start);
    } catch {
      // Sound is garnish: a failed burst never stops the game.
    }
  }

  return {
    /** Call once from a user gesture so the browser lets audio start. */
    unlock() {
      ensure();
      if (context && context.state === 'suspended') context.resume().catch(() => {});
    },
    setMuted(value) {
      muted = value;
      if (master && context) master.gain.value = muted ? 0 : 0.5;
    },
    isMuted() {
      return muted;
    },
    /** Engine hum follows throttle (0..1) and whether the engine is alive. */
    engine(throttle, alive, boosting) {
      if (!context || !engineOsc || !engineGain) return;
      try {
        const target = !alive ? 0 : boosting ? 0.085 : 0.035 + throttle * 0.04;
        engineGain.gain.setTargetAtTime(muted ? 0 : target, context.currentTime, 0.1);
        engineOsc.frequency.setTargetAtTime(46 + throttle * 42 + (boosting ? 26 : 0), context.currentTime, 0.1);
      } catch {
        // Ignore.
      }
    },
    ring(combo) {
      const base = 660 + Math.min(combo, 8) * 40;
      tone(base, 0.16, 'sine', 0.32);
      tone(base * 1.5, 0.24, 'sine', 0.28, 0.07);
      tone(base * 2, 0.3, 'sine', 0.16, 0.14);
    },
    miss() {
      tone(220, 0.22, 'triangle', 0.18, 0, 160);
    },
    crash() {
      noiseBurst(0.5, 0.5, 420);
      tone(90, 0.5, 'sine', 0.4, 0, 38);
    },
    splash() {
      noiseBurst(0.7, 0.4, 900);
      tone(180, 0.4, 'sine', 0.2, 0, 60);
    },
    lowFuel() {
      tone(880, 0.12, 'square', 0.12);
      tone(880, 0.12, 'square', 0.12, 0.18);
    },
    legClear() {
      tone(523, 0.18, 'triangle', 0.3);
      tone(659, 0.18, 'triangle', 0.3, 0.14);
      tone(784, 0.32, 'triangle', 0.3, 0.28);
    },
    landed() {
      const notes = [523, 659, 784, 1047, 1319];
      notes.forEach((note, index) => tone(note, 0.35, 'triangle', 0.3, index * 0.16));
    },
  };
}
