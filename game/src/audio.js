// Lumen Rush — all sound is synthesized with WebAudio: no audio files, no
// network. Short effects (shoot, explosion, pickup, wave start, hit, dash) plus a
// slow generative pad that cycles through four chords. Audio starts only after
// the first user gesture, and M mutes everything.
import { MUSIC } from './config.js';

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.muted = false;
    this.musicOn = false;
    this._padOscillators = [];
    this._padTimer = null;
    this._chordIndex = 0;
    this._noiseBuffer = null;
  }

  /** Create the context on the first gesture; safe to call repeatedly. */
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = MUSIC.padGain;
      this.musicGain.connect(this.master);
      const length = this.ctx.sampleRate;
      this._noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = this._noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    } catch {
      this.ctx = null;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.9, this.ctx.currentTime, 0.02);
    }
  }

  _tone({ type = 'sine', from = 440, to = null, seconds = 0.15, gain = 0.2, when = 0 }) {
    if (!this.ctx || !this.master) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    if (to !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + seconds);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(amp);
    amp.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  _noise({ seconds = 0.3, gain = 0.3, filterFrom = 2400, filterTo = 200, when = 0 }) {
    if (!this.ctx || !this.master || !this._noiseBuffer) return;
    const t0 = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFrom, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, filterTo), t0 + seconds);
    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    src.connect(filter);
    filter.connect(amp);
    amp.connect(this.master);
    src.start(t0);
    src.stop(t0 + seconds + 0.02);
  }

  shoot() {
    this._tone({ type: 'square', from: 880, to: 320, seconds: 0.09, gain: 0.08 });
  }

  explosion(big = false) {
    this._noise({ seconds: big ? 0.55 : 0.3, gain: big ? 0.4 : 0.25, filterFrom: 3200, filterTo: 120 });
    this._tone({ type: 'sine', from: 160, to: 40, seconds: big ? 0.5 : 0.3, gain: 0.25 });
  }

  pickup() {
    this._tone({ type: 'sine', from: 660, to: 990, seconds: 0.12, gain: 0.14 });
    this._tone({ type: 'sine', from: 990, to: 1320, seconds: 0.12, gain: 0.1, when: 0.07 });
  }

  powerup() {
    [523, 659, 784, 1047].forEach((freq, i) => {
      this._tone({ type: 'triangle', from: freq, seconds: 0.16, gain: 0.12, when: i * 0.06 });
    });
  }

  hit() {
    this._noise({ seconds: 0.25, gain: 0.3, filterFrom: 1800, filterTo: 150 });
    this._tone({ type: 'sawtooth', from: 220, to: 55, seconds: 0.3, gain: 0.2 });
  }

  dash() {
    this._noise({ seconds: 0.18, gain: 0.12, filterFrom: 900, filterTo: 4200 });
  }

  waveStart() {
    [262, 330, 392].forEach((freq, i) => {
      this._tone({ type: 'triangle', from: freq, seconds: 0.35, gain: 0.12, when: i * 0.05 });
    });
  }

  gameOver() {
    [392, 330, 262, 196].forEach((freq, i) => {
      this._tone({ type: 'triangle', from: freq, seconds: 0.4, gain: 0.14, when: i * 0.18 });
    });
  }

  /** Start the slow pad: four detuned oscillators per chord, crossfaded every chord. */
  startMusic() {
    if (!this.ctx || this.musicOn) return;
    this.musicOn = true;
    const playChord = () => {
      if (!this.ctx || !this.musicOn) return;
      this._stopPad();
      const chord = MUSIC.chords[this._chordIndex % MUSIC.chords.length];
      this._chordIndex += 1;
      const t0 = this.ctx.currentTime;
      for (const freq of chord) {
        for (const detune of [-4, 3]) {
          const osc = this.ctx.createOscillator();
          osc.type = 'sawtooth';
          osc.frequency.value = freq;
          osc.detune.value = detune;
          const filter = this.ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = 620;
          const amp = this.ctx.createGain();
          amp.gain.setValueAtTime(0, t0);
          amp.gain.linearRampToValueAtTime(0.16, t0 + 2.5);
          amp.gain.setValueAtTime(0.16, t0 + MUSIC.chordSeconds - 2.5);
          amp.gain.linearRampToValueAtTime(0, t0 + MUSIC.chordSeconds);
          osc.connect(filter);
          filter.connect(amp);
          amp.connect(this.musicGain);
          osc.start(t0);
          osc.stop(t0 + MUSIC.chordSeconds + 0.1);
          this._padOscillators.push(osc);
        }
      }
      this._padTimer = window.setTimeout(playChord, MUSIC.chordSeconds * 1000);
    };
    playChord();
  }

  _stopPad() {
    for (const osc of this._padOscillators) {
      try { osc.stop(); } catch { /* already stopped */ }
    }
    this._padOscillators = [];
    if (this._padTimer !== null) {
      window.clearTimeout(this._padTimer);
      this._padTimer = null;
    }
  }

  stopMusic() {
    this.musicOn = false;
    this._stopPad();
  }
}
