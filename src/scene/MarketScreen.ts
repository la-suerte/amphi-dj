import * as THREE from 'three';
import { MARKET, QUALITY, TIMELINE as T } from '../constants';
import { clamp, seg, smooth } from '../util/math';
import { canvasTexture, hex } from '../util/textures';

/** 0..1 chart level. Exactly 1 at the drop, so the line sits on the top of the plot. */
export function marketLevel(t: number): number {
  if (t >= T.drop) return 1;
  if (t <= 0) return MARKET.start;
  let base: number;
  if (t <= T.car.stop) base = MARKET.start * (1 - smooth(t / T.car.stop));
  else if (t <= T.dj.exit) base = 0;
  else base = smooth((t - T.dj.exit) / (T.drop - T.dj.exit));
  return clamp(base + noise(t) * MARKET.noise);
}

/** One smooth brightness pulse centred on the drop. Smaller and slower while reduce-flashing is on. */
export function chartBump(t: number, reduce: boolean): number {
  const amp = reduce ? MARKET.bumpSoft : MARKET.bump;
  const out = reduce ? MARKET.bumpOutSoft : MARKET.bumpOut;
  const up = smooth(seg(t, T.drop - MARKET.bumpIn, T.drop));
  const down = 1 - smooth(seg(t, T.drop, T.drop + out));
  return amp * up * down;
}

function nrand(i: number): number {
  let a = (i + MARKET.seed) | 0;
  a = Math.imul(a ^ (a >>> 16), 0x7feb352d);
  a = Math.imul(a ^ (a >>> 15), 0x846ca68b);
  return ((a ^ (a >>> 16)) >>> 0) / 4294967296 * 2 - 1;
}

function noise(t: number): number {
  const d = Math.min(t, Math.abs(t - T.car.stop), T.drop - t);
  const gate = smooth(clamp(d / MARKET.noiseClear));
  const x = t * MARKET.noiseHz;
  const i = Math.floor(x);
  const u = smooth(x - i);
  return (nrand(i) * (1 - u) + nrand(i + 1) * u) * gate;
}

const openPrice = (): number => MARKET.low + (MARKET.high - MARKET.low) * MARKET.start;

/** Stock chart as a canvas texture. Redraws from t only (replay-safe), slower on ?q=low. */
export class MarketScreen {
  readonly texture: THREE.CanvasTexture;
  private ctx: CanvasRenderingContext2D;
  private bucket = -1;

  constructor() {
    this.texture = canvasTexture(MARKET.w, MARKET.h, () => {});
    this.ctx = (this.texture.image as HTMLCanvasElement).getContext('2d')!;
    this.ctx.imageSmoothingEnabled = false;
    this.draw(0);
  }

  reset(): void {
    this.bucket = -1;
  }

  update(t: number): void {
    if (t >= T.drop) return;
    const hz = QUALITY.name === 'low' ? MARKET.hzLow : MARKET.hz;
    const b = Math.floor(Math.max(0, t) * hz);
    if (b === this.bucket) return;
    this.bucket = b;
    this.draw(t);
  }

  dispose(): void {
    this.texture.dispose();
  }

  private draw(t: number): void {
    const g = this.ctx;
    const w = MARKET.w;
    const h = MARKET.h;
    const plotL = Math.round(w * 0.05);
    const plotR = Math.round(w * 0.95);
    const plotT = Math.round(h * 0.36);
    const plotB = Math.round(h * 0.93);
    const end = Math.min(Math.max(t, 0), T.drop);
    const step = QUALITY.name === 'low' ? MARKET.stepLow : MARKET.step;
    const rising = end >= T.dj.exit;
    const price = MARKET.low + (MARKET.high - MARKET.low) * marketLevel(end);
    const pct = ((price - openPrice()) / openPrice()) * 100;

    g.imageSmoothingEnabled = false;
    g.fillStyle = hex(MARKET.bg);
    g.fillRect(0, 0, w, h);
    g.strokeStyle = hex(MARKET.grid);
    g.lineWidth = 3;
    g.beginPath();
    for (let i = 0; i <= 4; i++) {
      const y = plotT + ((plotB - plotT) * i) / 4;
      g.moveTo(plotL, y);
      g.lineTo(plotR, y);
      const x = plotL + ((plotR - plotL) * i) / 4;
      g.moveTo(x, plotT);
      g.lineTo(x, plotB);
    }
    g.stroke();

    const mapX = (s: number) => plotL + (plotR - plotL) * (s / T.drop);
    const mapY = (lv: number) => plotB - (plotB - plotT) * lv;
    const strokeTo = (from: number, until: number, color: string) => {
      g.beginPath();
      let n = 0;
      for (let s = from; s <= until + 1e-4; s += step) {
        const tt = Math.min(s, until);
        const x = mapX(tt);
        const y = mapY(marketLevel(tt));
        if (n++ === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
        if (tt >= until) break;
      }
      g.strokeStyle = color;
      g.stroke();
    };
    g.lineWidth = Math.max(8, Math.round(h * 0.03));
    g.lineJoin = 'round';
    g.lineCap = 'round';
    if (!rising) strokeTo(0, end, hex(MARKET.red));
    else {
      strokeTo(0, T.dj.exit, hex(MARKET.red));
      strokeTo(T.dj.exit, end, hex(MARKET.green));
    }
    g.fillStyle = rising ? hex(MARKET.green) : hex(MARKET.red);
    g.beginPath();
    g.arc(mapX(end), mapY(marketLevel(end)), 9, 0, Math.PI * 2);
    g.fill();

    g.textBaseline = 'middle';
    g.fillStyle = hex(MARKET.text);
    g.font = `900 ${Math.round(h * 0.2)}px Arial Black, Arial, sans-serif`;
    g.textAlign = 'left';
    g.fillText('AFIB', plotL, h * 0.16);
    g.textAlign = 'right';
    g.font = `700 ${Math.round(h * 0.16)}px Arial Black, Arial, sans-serif`;
    g.fillText(price.toFixed(2), plotR, h * 0.13);
    g.fillStyle = pct >= 0 ? hex(MARKET.green) : hex(MARKET.red);
    g.font = `700 ${Math.round(h * 0.11)}px Arial Black, Arial, sans-serif`;
    g.fillText((pct >= 0 ? '+' : '') + pct.toFixed(1) + '%', plotR, h * 0.27);

    const ath = smooth(seg(t, T.drop - MARKET.athIn, T.drop - 0.08));
    if (ath > 0.02) {
      g.globalAlpha = ath;
      g.strokeStyle = hex(MARKET.ath);
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(plotL, plotT);
      g.lineTo(plotR, plotT);
      g.stroke();
      g.fillStyle = hex(MARKET.ath);
      g.font = `900 ${Math.round(h * 0.15)}px Arial Black, Arial, sans-serif`;
      g.textAlign = 'center';
      g.fillText('ALL-TIME HIGH', (plotL + plotR) / 2, plotT + h * 0.12);
      g.globalAlpha = 1;
    }
    this.texture.needsUpdate = true;
  }
}
