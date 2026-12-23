/** Generative ambient sound — fully synthesised, off until the user turns it on. */
class CosmicAudio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private fx!: GainNode;
  private reverb!: ConvolverNode;
  private droneNodes: AudioScheduledSourceNode[] = [];
  private lastBlip = 0;
  enabled = false;

  // background music: a track in public/music, looped, starting with the first keystroke
  private music: HTMLAudioElement | null = null;
  private musicWanted = false;
  private musicFade = 0;
  private static MUSIC_SRC = `${import.meta.env.BASE_URL}music/theme.mp3`;
  private static MUSIC_VOL = 0.45;

  /** call on every keystroke: the first one starts the music (if sound is on) */
  startMusic() {
    if (this.musicWanted) return;
    this.musicWanted = true;
    this.syncMusic();
  }

  private syncMusic() {
    const play = this.enabled && this.musicWanted;
    if (play && !this.music) {
      this.music = new Audio(CosmicAudio.MUSIC_SRC);
      this.music.loop = true;
      this.music.volume = 0;
      this.music.addEventListener('error', () => (this.music = null), { once: true }); // no file: stay silent
    }
    const el = this.music;
    if (!el) return;
    if (play) el.play().catch(() => {});
    this.fadeMusic(el, play ? CosmicAudio.MUSIC_VOL : 0, play ? 3000 : 700, () => !play && el.pause());
  }

  private fadeMusic(el: HTMLAudioElement, to: number, ms: number, done: () => void) {
    clearInterval(this.musicFade);
    const from = el.volume;
    const t0 = performance.now();
    this.musicFade = window.setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      el.volume = from + (to - from) * k;
      if (k === 1) {
        clearInterval(this.musicFade);
        done();
      }
    }, 50);
  }

  private build() {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(ctx.destination);

    this.reverb = ctx.createConvolver();
    const len = ctx.sampleRate * 5;
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    this.reverb.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.7;
    this.reverb.connect(wet).connect(this.master);

    this.fx = ctx.createGain();
    this.fx.gain.value = 0.6;
    this.fx.connect(this.master);
    this.fx.connect(this.reverb);

    // drone: detuned low partials through a breathing low-pass
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    lp.Q.value = 2;
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.05;
    lfoGain.gain.value = 260;
    lfo.connect(lfoGain).connect(lp.frequency);
    lfo.start();
    this.droneNodes.push(lfo);
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.16;
    lp.connect(droneGain);
    droneGain.connect(this.master);
    droneGain.connect(this.reverb);
    [55, 82.4, 110.2, 164.8, 54.7].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = i % 2 ? 'triangle' : 'sine';
      o.frequency.value = f;
      o.detune.value = (i - 2) * 6;
      const g = ctx.createGain();
      g.gain.value = i === 3 ? 0.18 : 0.35;
      o.connect(g).connect(lp);
      o.start();
      this.droneNodes.push(o);
    });
    // faint cosmic noise bed
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const ns = ctx.createBufferSource();
    ns.buffer = nb;
    ns.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 900;
    bp.Q.value = 0.6;
    const ng = ctx.createGain();
    ng.gain.value = 0.012;
    ns.connect(bp).connect(ng).connect(this.master);
    ns.start();
    this.droneNodes.push(ns);
  }

  async setEnabled(on: boolean) {
    if (on && !this.ctx) this.build();
    const ctx = this.ctx;
    if (!ctx) return;
    this.enabled = on;
    if (on) await ctx.resume();
    const t = ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setValueAtTime(this.master.gain.value, t);
    this.master.gain.linearRampToValueAtTime(on ? 0.5 : 0, t + (on ? 2.5 : 0.6));
    if (!on) window.setTimeout(() => !this.enabled && ctx.suspend(), 800);
    this.syncMusic();
  }

  private tone(freq: number, at: number, dur: number, gain: number, type: OscillatorType = 'sine') {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(this.fx);
    o.start(at);
    o.stop(at + dur + 0.05);
  }

  blip(index = 0) {
    if (!this.enabled || !this.ctx) return;
    const now = performance.now();
    if (now - this.lastBlip < 90) return;
    this.lastBlip = now;
    const scale = [523.3, 587.3, 659.3, 784, 880, 1046.5];
    this.tone(scale[index % scale.length], this.ctx.currentTime, 0.6, 0.05);
  }

  burst() {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(196, t, 1.6, 0.09, 'triangle');
    this.tone(392, t + 0.03, 1.2, 0.05);
    this.tone(1174.7, t + 0.06, 0.9, 0.03);
  }

  /** whoosh + a rising pentatonic chime for every emerging body */
  genesis(count: number, firstAt: number, stagger: number) {
    if (!this.enabled || !this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2.4, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / d.length) * Math.PI);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 3;
    bp.frequency.setValueAtTime(160, t);
    bp.frequency.exponentialRampToValueAtTime(2400, t + 1.4);
    bp.frequency.exponentialRampToValueAtTime(300, t + 2.4);
    const g = ctx.createGain();
    g.gain.value = 0.18;
    src.connect(bp).connect(g).connect(this.fx);
    src.start(t);
    const penta = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3, 784, 880];
    for (let i = 0; i < Math.min(count, 24); i++) this.tone(penta[i % penta.length], t + firstAt + i * stagger, 1.4, 0.04);
  }
}

export const audio = new CosmicAudio();
