// All music and sound effects are synthesised with WebAudio, so there are no audio files to download.
export class Audio {
  constructor(settings) { this.settings = settings; this.ctx = null; }

  /** Browsers only allow audio after a user gesture. */
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.connect(c.destination);
    this.musicBus = c.createGain(); this.musicBus.connect(this.master);
    this.sfx = c.createGain(); this.sfx.connect(this.master);
    const len = c.sampleRate * 2;
    this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.rain = this.loop('highpass', 1200);
    this.river = this.loop('bandpass', 500);
    this.wind = this.loop('lowpass', 250);
    this.engine = c.createOscillator(); this.engine.type = 'sawtooth';
    this.engineGain = c.createGain(); this.engineGain.gain.value = 0;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
    this.engine.connect(f).connect(this.engineGain).connect(this.sfx); this.engine.start();
    this.apply();
    this.beat = 0;
    this.timer = setInterval(() => this.music(), 600);
  }

  loop(type, freq) {
    const c = this.ctx, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = this.noiseBuf; src.loop = true; f.type = type; f.frequency.value = freq; g.gain.value = 0;
    src.connect(f).connect(g).connect(this.sfx); src.start();
    return g;
  }

  apply() {
    if (!this.ctx) return;
    const s = this.settings;
    this.master.gain.value = s.mute ? 0 : s.master;
    this.musicBus.gain.value = s.music;
    this.sfx.gain.value = s.sfx;
  }

  tone(freq, dur, { type = 'sine', vol = 0.2, delay = 0, slide = 0, bus } = {}) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.03, dur / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(bus || this.sfx); o.start(t); o.stop(t + dur + 0.05);
  }
  burst(freq, dur, vol, type = 'lowpass') {
    if (!this.ctx) return;
    const c = this.ctx, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = this.noiseBuf; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    src.connect(f).connect(g).connect(this.sfx); src.start(0, Math.random()); src.stop(c.currentTime + dur);
  }

  step(surface) { this.burst(surface === 'water' ? 1800 : surface === 'road' ? 900 : 500, 0.09, 0.22); }
  splash() { this.burst(2500, 0.45, 0.4); }
  click() { this.tone(660, 0.07, { type: 'triangle', vol: 0.12 }); }
  coin() { this.tone(988, 0.08, { vol: 0.15 }); this.tone(1319, 0.18, { vol: 0.15, delay: 0.07 }); }
  pickup() { this.tone(520, 0.15, { type: 'triangle', slide: 400 }); }
  hurt() { this.tone(180, 0.25, { type: 'sawtooth', slide: -100 }); }
  horn() { this.tone(330, 0.4, { type: 'square', vol: 0.12 }); this.tone(415, 0.4, { type: 'square', vol: 0.12 }); }
  howl() { this.tone(300, 1.4, { type: 'triangle', slide: 250, vol: 0.12 }); }
  thunder() { this.burst(180, 2.8, 0.9); this.burst(600, 0.5, 0.4); }
  bark() { [0, 0.18].forEach((delay) => this.tone(520, 0.1, { type: 'square', vol: 0.1, slide: -220, delay })); }
  talk() { for (let i = 0; i < 6; i++) this.tone(220 + Math.random() * 180, 0.07, { type: 'square', vol: 0.05, delay: i * 0.065 }); }
  fanfare() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.45, { type: 'triangle', vol: 0.22, delay: i * 0.13 })); }

  /** Gentle generative soundtrack: four-chord pad with a sparse pentatonic melody. */
  music() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const chords = [[130.8, 196, 329.6], [110, 164.8, 261.6], [87.3, 174.6, 220], [98, 196, 246.9]];
    const b = this.beat++;
    if (b % 8 === 0) chords[(b / 8) % 4].forEach((f) => this.tone(f, 5, { vol: 0.05, bus: this.musicBus, type: 'triangle' }));
    const scale = [523, 587, 659, 784, 880, 1047];
    if (b % 2 === 0 && Math.random() < 0.6) this.tone(scale[(Math.random() * scale.length) | 0], 1.1, { vol: 0.04, bus: this.musicBus });
  }

  /** Called every frame with what surrounds the listener. */
  ambience({ rain, water, wind, engine, speed, night, forest }) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.rain.gain.setTargetAtTime(rain * 0.25, t, 0.4);
    this.river.gain.setTargetAtTime(water * 0.3, t, 0.5);
    this.wind.gain.setTargetAtTime(wind * 0.3, t, 0.8);
    this.engineGain.gain.setTargetAtTime(engine ? 0.05 + Math.min(speed / 300, 0.08) : 0, t, 0.1);
    this.engine.frequency.setTargetAtTime(45 + Math.abs(speed) * 4.5, t, 0.1);
    if (!rain && Math.random() < 0.004 * (forest ? 3 : 1)) {
      if (night) for (let i = 0; i < 4; i++) this.tone(4200, 0.04, { vol: 0.03, delay: i * 0.08 });
      else { const f = 2000 + Math.random() * 1500; this.tone(f, 0.12, { vol: 0.05, slide: 600 }); this.tone(f, 0.1, { vol: 0.05, delay: 0.16, slide: -400 }); }
    }
  }
}
