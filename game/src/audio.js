// Sound only: every sound is synthesised with WebAudio, no audio files and no
// network. The context is created on the first user gesture (browsers block
// audio before one); until then play() is a silent no-op.

export function createAudio() {
  let context = null;

  function ensure() {
    if (context) return context;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      context = new AC();
    } catch {
      return null;
    }
    return context;
  }

  /** Call from any user gesture so later sounds are allowed to play. */
  function unlock() {
    const ctx = ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(freq, start, length, type, gain) {
    const ctx = ensure();
    if (!ctx || ctx.state !== 'running') return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(0, ctx.currentTime + start);
    amp.gain.linearRampToValueAtTime(gain, ctx.currentTime + start + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + length);
    osc.connect(amp).connect(ctx.destination);
    osc.start(ctx.currentTime + start);
    osc.stop(ctx.currentTime + start + length + 0.05);
  }

  function noise(start, length, filterFreq, gain) {
    const ctx = ensure();
    if (!ctx || ctx.state !== 'running') return;
    const size = Math.floor(ctx.sampleRate * length);
    const buffer = ctx.createBuffer(1, size, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < size; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / size);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const amp = ctx.createGain();
    amp.gain.value = gain;
    source.connect(filter).connect(amp).connect(ctx.destination);
    source.start(ctx.currentTime + start);
  }

  return {
    unlock,
    plant() { tone(180, 0, 0.12, 'sine', 0.25); tone(120, 0.05, 0.14, 'triangle', 0.2); },
    water() { noise(0, 0.35, 900, 0.3); tone(520, 0.1, 0.15, 'sine', 0.08); },
    harvest() { tone(660, 0, 0.12, 'triangle', 0.25); tone(880, 0.09, 0.18, 'triangle', 0.25); },
    coin() { tone(990, 0, 0.1, 'sine', 0.2); tone(1320, 0.07, 0.16, 'sine', 0.18); },
    buy() { tone(440, 0, 0.1, 'triangle', 0.2); tone(550, 0.08, 0.12, 'triangle', 0.2); },
    day() { tone(523, 0, 0.14, 'sine', 0.2); tone(659, 0.12, 0.14, 'sine', 0.2); tone(784, 0.24, 0.22, 'sine', 0.2); },
    season() { tone(392, 0, 0.16, 'triangle', 0.22); tone(523, 0.14, 0.16, 'triangle', 0.22); tone(659, 0.28, 0.2, 'triangle', 0.22); tone(784, 0.42, 0.3, 'triangle', 0.22); },
    error() { tone(140, 0, 0.18, 'sawtooth', 0.12); },
  };
}
