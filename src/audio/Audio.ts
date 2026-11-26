import { AUDIO, GUN } from '../constants';

/** WebAudio: ambient hum, synthesized engine, analyser on the MP4, master mute / fade. All optional: fails silently. */
export class AudioEngine {
  private ctx?: AudioContext;
  private master?: GainNode;
  private analyser?: AnalyserNode;
  private bins = new Uint8Array(0);
  private hum?: GainNode;
  private eng?: { osc: OscillatorNode; gain: GainNode };
  private hooked = new WeakSet<HTMLMediaElement>();
  private muted = false;
  private fade = 1;
  private humLevel = 1;
  private popBuf?: AudioBuffer;
  private popVoices = 0;
  private popAt = -1;

  /** Call from the Start click (browser autoplay policy). */
  unlock(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    try {
      this.ctx = new AudioContext();
    } catch {
      return;
    }
    const c = this.ctx;
    this.master = c.createGain();
    this.master.connect(c.destination);
    this.analyser = c.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0.55;
    this.analyser.connect(this.master);
    this.bins = new Uint8Array(this.analyser.frequencyBinCount);
    this.makeHum(c);
    this.makeEngine(c);
    this.makePop(c);
    this.applyGain();
    void c.resume();
  }

  private makeHum(c: AudioContext): void {
    const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = last * 3.5;
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 500;
    this.hum = c.createGain();
    this.hum.gain.value = AUDIO.hum;
    src.connect(lp).connect(this.hum).connect(this.master!);
    src.start();
  }

  private makeEngine(c: AudioContext): void {
    const osc = c.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 50;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 320;
    const gain = c.createGain();
    gain.gain.value = 0;
    osc.connect(lp).connect(gain).connect(this.master!);
    osc.start();
    this.eng = { osc, gain };
  }

  /** Routes a <video> through the analyser (same origin, so no CORS issue). Must be called once per element. */
  hookVideo(v: HTMLMediaElement): void {
    if (!this.ctx || !this.analyser || this.hooked.has(v)) return;
    this.hooked.add(v);
    try {
      this.ctx.createMediaElementSource(v).connect(this.analyser);
    } catch (e) {
      console.warn('[audio] could not hook video audio', e);
    }
  }

  setHum(v: number): void {
    this.humLevel = v;
    if (this.hum && this.ctx) this.hum.gain.setTargetAtTime(AUDIO.hum * v, this.ctx.currentTime, 0.2);
  }

  setEngine(level: number, speed: number): void {
    if (!this.eng || !this.ctx) return;
    this.eng.gain.gain.setTargetAtTime(level * AUDIO.engine, this.ctx.currentTime, 0.1);
    this.eng.osc.frequency.setTargetAtTime(48 + speed * 50, this.ctx.currentTime, 0.1);
  }

  /** Bass energy of the MP4 audio, 0..1 (0 when silent or unavailable). */
  level(): number {
    if (!this.analyser) return 0;
    this.analyser.getByteFrequencyData(this.bins);
    let s = 0;
    for (let i = 1; i <= 5; i++) s += this.bins[i];
    return s / (5 * 255);
  }

  private makePop(c: AudioContext): void {
    const n = Math.floor(c.sampleRate * 0.08);
    const buf = c.createBuffer(1, n, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.popBuf = buf;
  }

  /** Short noise burst plus a low thump, through the master gain. Extra shots are dropped. */
  pop(): void {
    if (!this.ctx || !this.master || !this.popBuf) return;
    const c = this.ctx;
    const now = c.currentTime;
    if (now - this.popAt > 0.45) this.popVoices = 0;
    if (this.popVoices >= GUN.popVoices) return;
    this.popVoices++;
    this.popAt = now;
    const src = c.createBufferSource();
    src.buffer = this.popBuf;
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 900;
    const ng = c.createGain();
    ng.gain.setValueAtTime(GUN.popGain, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    src.connect(hp).connect(ng).connect(this.master);
    src.start(now);
    src.stop(now + 0.08);
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(160, now);
    o.frequency.exponentialRampToValueAtTime(55, now + 0.08);
    const og = c.createGain();
    og.gain.setValueAtTime(GUN.thumpGain, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    o.connect(og).connect(this.master);
    o.start(now);
    o.stop(now + 0.12);
    let settled = false;
    o.onended = () => {
      if (settled) return;
      settled = true;
      this.popVoices = Math.max(0, this.popVoices - 1);
    };
  }

  /** Synth kick, used only when the MP4 is missing. */
  kick(): void {
    if (!this.ctx || !this.master) return;
    const c = this.ctx;
    const o = c.createOscillator();
    const g = c.createGain();
    o.frequency.setValueAtTime(150, c.currentTime);
    o.frequency.exponentialRampToValueAtTime(45, c.currentTime + 0.12);
    g.gain.setValueAtTime(0.9, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.25);
    o.connect(g).connect(this.master);
    o.start();
    o.stop(c.currentTime + 0.3);
  }

  setMuted(m: boolean): void {
    this.muted = m;
    this.applyGain();
  }

  setFade(f: number): void {
    this.fade = f;
    this.applyGain();
  }

  private applyGain(): void {
    if (this.master) this.master.gain.value = this.muted ? 0 : this.fade * AUDIO.master;
  }
}
