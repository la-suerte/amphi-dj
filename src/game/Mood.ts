import { BPM, LASER, ROOM_LIGHT, STROBE, TIMELINE as T } from '../constants';
import type { AudioEngine } from '../audio/Audio';
import type { Mood } from '../types';
import { clamp, damp, inWindows, lerp, seg, smooth } from '../util/math';

const zero = (): Mood => ({ roomLevel: 0, beamLevel: 0, rim: 0, haze: 0, beat: 0, beatPhase: 0, strobe: 0, energy: 0, laser: 0 });

/**
 * Turns time + audio into lighting levels.
 * "Reduce flashing" ON: beat pulse is the fixed BPM pulse (about 2 per second) with a smoothed envelope, no strobe.
 * OFF: beat follows the MP4 bass (BPM pulse if the analyser reads silence) and strobe bursts are enabled.
 */
export class MoodModel {
  private m = zero();
  private beatS = 0;
  private slow = 0;
  private peak = 0.2;

  reset(): void {
    this.m = zero();
    this.beatS = 0;
    this.slow = 0;
    this.peak = 0.2;
  }

  update(t: number, dt: number, audio: AudioEngine, reduce: boolean): Mood {
    const m = this.m;
    const ramp = seg(t, T.ramp, T.drop);
    const d = smooth(seg(t, T.drop, T.drop + 0.35));
    const since = t - T.drop;

    m.roomLevel = lerp(ROOM_LIGHT.dim, ROOM_LIGHT.tense, ramp) * (1 - d);
    m.beamLevel = 0.12 * ramp + d;
    m.rim = 0.2 * ramp + d;
    m.haze = 0.25 * ramp + 0.75 * d;
    m.energy = d;
    m.laser = inWindows(t, LASER.windows);

    m.beatPhase = since >= 0 ? ((since * BPM) / 60) % 1 : 0;
    const pulse = Math.pow(1 - m.beatPhase, 2.5);
    const level = audio.level();
    this.slow = damp(this.slow, level, 3, dt);
    this.peak = Math.max(level, this.peak - dt * 0.05, 0.05);
    let raw: number;
    if (reduce) raw = pulse * (0.65 + 0.35 * clamp(this.slow * 1.8));
    else raw = level > 0.02 ? clamp((level - this.peak * 0.5) / (this.peak * 0.5)) : pulse;
    this.beatS = damp(this.beatS, raw, reduce ? 12 : 35, dt);
    m.beat = since >= 0 ? this.beatS : 0;

    const on = Math.floor(t * STROBE.hz * 2) % 2 === 0 ? 1 : 0;
    m.strobe = reduce ? 0 : inWindows(t, STROBE.windows, 0.02) * on;
    return m;
  }
}
