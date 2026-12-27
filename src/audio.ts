/** Wszystkie dźwięki powstają na żywo w Web Audio, bez plików. Muzyka to losowe frazy w skali lidyjskiej. */
type Sound = 'roll' | 'wind' | 'gale' | 'gain' | 'build' | 'card' | 'trade' | 'click' | 'turn' | 'goal' | 'win' | 'storm' | 'no';

const LYDIAN = [0, 2, 4, 6, 7, 9, 11];
const note = (step: number, base = 220) =>
  base * Math.pow(2, (LYDIAN[((step % 7) + 7) % 7] + 12 * Math.floor(step / 7)) / 12);

class Audio {
  private ctx: AudioContext | null = null;
  private sfx!: GainNode;
  private music!: GainNode;
  private noise!: AudioBuffer;
  private timer = 0;
  private volume = { sfx: 1, music: 1 };

  /** Przeglądarka pozwala grać dopiero po geście użytkownika, więc startujemy przy pierwszym kliknięciu. */
  unlock() {
    if (this.ctx) return;
    const ctx = new AudioContext();
    this.ctx = ctx;
    const out = ctx.createDynamicsCompressor();
    out.connect(ctx.destination);
    this.sfx = ctx.createGain();
    this.music = ctx.createGain();
    this.sfx.connect(out);
    this.music.connect(out);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.apply();
    this.breeze();
    this.phrase();
  }

  set(sound: boolean, music: boolean) {
    this.volume = { sfx: sound ? 0.5 : 0, music: music ? 0.2 : 0 };
    this.apply();
  }

  private apply() {
    if (!this.ctx) return;
    this.sfx.gain.setTargetAtTime(this.volume.sfx, this.ctx.currentTime, 0.05);
    this.music.gain.setTargetAtTime(this.volume.music, this.ctx.currentTime, 0.4);
  }

  private pluck(freq: number, at: number, vol: number, dur: number, out: AudioNode, type: OscillatorType = 'triangle') {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vol, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    g.connect(out);
    for (const [mul, v] of [[1, 1], [2.003, 0.25]] as const) {
      const o = ctx.createOscillator();
      const og = ctx.createGain();
      o.type = type;
      o.frequency.value = freq * mul;
      og.gain.value = v;
      o.connect(og).connect(g);
      o.start(at);
      o.stop(at + dur + 0.05);
    }
  }

  private gust(at: number, dur: number, vol: number, from: number, to: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.6;
    f.frequency.setValueAtTime(from, at);
    f.frequency.exponentialRampToValueAtTime(to, at + dur * 0.5);
    f.frequency.exponentialRampToValueAtTime(from, at + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + dur * 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(f).connect(g).connect(this.sfx);
    src.start(at, Math.random());
    src.stop(at + dur);
  }

  private knock(at: number, freq: number, vol: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(freq, at);
    o.frequency.exponentialRampToValueAtTime(freq * 0.45, at + 0.09);
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.14);
    o.connect(g).connect(this.sfx);
    o.start(at);
    o.stop(at + 0.15);
  }

  private breeze() {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 420;
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = 0.09;
    depth.gain.value = 220;
    lfo.connect(depth).connect(f.frequency);
    const g = ctx.createGain();
    g.gain.value = 0.22;
    src.connect(f).connect(g).connect(this.music);
    src.start();
    lfo.start();
  }

  private phrase() {
    const ctx = this.ctx!;
    const beat = 0.42;
    const t0 = ctx.currentTime + 0.1;
    const root = [0, 0, 3, 4, 1][Math.floor(Math.random() * 5)];
    this.pluck(note(root, 110), t0, 0.5, 4, this.music, 'sine');
    this.pluck(note(root + 4, 110), t0 + beat * 2, 0.32, 3.4, this.music, 'sine');
    let step = root + 7;
    for (let i = 0; i < 8; i++) {
      if (Math.random() < 0.38) continue;
      step += Math.floor(Math.random() * 5) - 2;
      step = Math.max(3, Math.min(14, step));
      this.pluck(note(step), t0 + i * beat, 0.2 + Math.random() * 0.14, 1.9, this.music);
    }
    this.timer = window.setTimeout(() => this.phrase(), beat * (8 + Math.floor(Math.random() * 3) * 2) * 1000);
  }

  stop() {
    clearTimeout(this.timer);
    void this.ctx?.close();
    this.ctx = null;
  }

  play(s: Sound, i = 0) {
    if (!this.ctx || !this.volume.sfx) return;
    const t = this.ctx.currentTime + 0.01;
    const run = (steps: number[], gap: number, vol = 0.32, base = 440) =>
      steps.forEach((n, k) => this.pluck(note(n, base), t + k * gap, vol, 0.7, this.sfx));
    switch (s) {
      case 'click': return this.knock(t, 700, 0.14);
      case 'no': return this.knock(t, 170, 0.35);
      case 'roll':
        for (let k = 0; k < 9; k++) this.knock(t + k * k * 0.0105, 420 + Math.random() * 380, 0.26);
        return;
      case 'wind': return this.gust(t, 1.7, 0.75, 320, 1150);
      case 'gale':
        this.gust(t, 2.6, 1.4, 180, 1700);
        return this.gust(t + 0.35, 2.2, 0.9, 260, 900);
      case 'gain': return this.pluck(note(7 + (i % 6), 440), t, 0.24, 0.5, this.sfx);
      case 'build':
        this.knock(t, 260, 0.6);
        this.knock(t + 0.13, 320, 0.55);
        this.knock(t + 0.26, 390, 0.5);
        return this.pluck(note(4, 440), t + 0.36, 0.22, 0.8, this.sfx);
      case 'card': return run([2, 5, 8], 0.07, 0.22);
      case 'trade': return run([4, 2, 4], 0.09, 0.24);
      case 'turn': return run([0, 4], 0.13, 0.22, 330);
      case 'goal': return run([0, 2, 4, 7], 0.1, 0.34);
      case 'win': return run([0, 2, 4, 7, 6, 7, 9, 11], 0.14, 0.36);
      case 'storm':
        this.gust(t, 1.2, 1.3, 70, 160);
        return this.knock(t + 0.1, 80, 0.7);
    }
  }
}

export const audio = new Audio();
