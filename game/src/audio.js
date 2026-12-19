// Small WebAudio engine note and event chimes. Created on the first user
// gesture, silent until then; M mutes. No audio files, no network.
export function createAudio() {
  let ctx = null, engine = null, engineGain = null, muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(filter).connect(engineGain).connect(ctx.destination);
    engine.start();
  }

  function setEngine(throttle, speed, flying) {
    if (!ctx || !engine) return;
    const t = ctx.currentTime;
    engine.frequency.setTargetAtTime(52 + throttle * 68 + speed * 0.12, t, 0.12);
    engineGain.gain.setTargetAtTime(muted || !flying ? 0 : 0.018 + throttle * 0.03, t, 0.15);
  }

  function tone(freq, at, dur, gainValue, type = 'sine') {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    const start = ctx.currentTime + at;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(gainValue, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start); osc.stop(start + dur + 0.05);
  }

  return {
    ensure, setEngine,
    ring(centred) {
      tone(784, 0, 0.35, 0.07);
      tone(988, 0.09, 0.4, 0.07);
      if (centred > 0.72) tone(1319, 0.18, 0.55, 0.08);
    },
    landed() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.13, 0.6, 0.07)); },
    crash() { tone(98, 0, 0.7, 0.12, 'triangle'); tone(65, 0.08, 0.9, 0.1, 'triangle'); },
    toggleMute() { muted = !muted; return muted; },
    isMuted: () => muted,
  };
}
