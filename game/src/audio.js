// Striker Valley — synthesised sound. One clear job: every sound effect is
// built with Web Audio oscillators and noise, so the game ships no audio
// files and makes no network request. The context starts on the first user
// gesture, as browsers require.

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this._noiseBuf = null;
  }

  ensure() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
      } catch { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  toggleMute() { this.muted = !this.muted; return this.muted; }

  _noiseBuffer() {
    if (!this._noiseBuf) {
      const len = this.ctx.sampleRate * 1.2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this._noiseBuf = buf;
    }
    return this._noiseBuf;
  }

  _tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (!this.ensure() || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(this.ctx.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  _noise(dur, vol, filterFreq, when = 0) {
    if (!this.ensure() || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer();
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = filterFreq;
    f.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(f).connect(g).connect(this.ctx.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  /** Short boot thump when the ball is struck. Harder kicks thump harder. */
  kick(power = 0.5) {
    this._tone(140 + power * 60, 0.09, 'sine', 0.25 + power * 0.3, 0, 55);
    this._noise(0.06, 0.10 + power * 0.12, 900);
  }

  /** A pass is a softer, higher tick than a shot. */
  pass() { this._tone(220, 0.06, 'triangle', 0.16, 0, 140); }

  /** Referee whistle: one blast, or three for full time. */
  whistle(blasts = 1) {
    for (let i = 0; i < blasts; i++) {
      const w = i * 0.45;
      this._tone(2350, 0.35, 'square', 0.05, w);
      this._tone(2480, 0.35, 'square', 0.04, w);
    }
  }

  /** Crowd roar that swells and fades after a goal. */
  cheer() {
    this._noise(1.8, 0.5, 700);
    this._noise(1.2, 0.3, 1400, 0.1);
    this._tone(523, 0.5, 'sine', 0.05, 0.05);
    this._tone(659, 0.5, 'sine', 0.05, 0.15);
    this._tone(784, 0.6, 'sine', 0.06, 0.25);
  }

  /** Woodwork rattle when a shot hits the post. */
  post() {
    this._tone(880, 0.18, 'square', 0.12, 0, 620);
    this._tone(1240, 0.12, 'square', 0.07, 0.02);
  }

  click() { this._tone(660, 0.05, 'triangle', 0.12); }
}
