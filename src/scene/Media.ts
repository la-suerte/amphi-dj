import * as THREE from 'three';
import { MP4_START_OFFSET_SEC, MP4_URL } from '../constants';
import type { AudioEngine } from '../audio/Audio';
import { canvasTexture } from '../util/textures';

/** Your MP4 as a screen texture, with an animated procedural fallback if the file is missing. */
export class ScreenMedia {
  readonly video = document.createElement('video');
  private videoTex: THREE.VideoTexture;
  private fallbackTex: THREE.CanvasTexture;
  private fallbackCtx: CanvasRenderingContext2D;
  private failed = false;
  private warned = false;
  private lastDraw = 0;

  constructor() {
    const v = this.video;
    v.src = import.meta.env.BASE_URL + MP4_URL;
    v.muted = false;
    v.playsInline = true;
    v.preload = 'auto';
    v.loop = false;
    v.style.display = 'none';
    document.body.appendChild(v);
    v.addEventListener('error', () => this.fail('could not load ' + MP4_URL));

    this.videoTex = new THREE.VideoTexture(v);
    this.videoTex.colorSpace = THREE.SRGBColorSpace;
    this.videoTex.minFilter = THREE.LinearFilter;
    this.videoTex.magFilter = THREE.LinearFilter;
    this.videoTex.generateMipmaps = false;

    this.fallbackTex = canvasTexture(160, 90, () => {});
    this.fallbackTex.magFilter = THREE.LinearFilter;
    this.fallbackTex.minFilter = THREE.LinearFilter;
    this.fallbackCtx = (this.fallbackTex.image as HTMLCanvasElement).getContext('2d')!;
  }

  get isFallback(): boolean {
    return this.failed;
  }

  /** Texture to show on the screen right now. */
  get texture(): THREE.Texture {
    return this.failed ? this.fallbackTex : this.videoTex;
  }

  private fail(why: string): void {
    this.failed = true;
    if (!this.warned) {
      this.warned = true;
      console.warn('[media] ' + why + ': showing the procedural fallback pattern instead.');
    }
  }

  /** True while the file itself is the clock (playing, not the fallback). */
  get drivesClock(): boolean {
    const v = this.video;
    return !this.failed && v.readyState >= 2 && !v.paused && !v.ended;
  }

  /** Seconds into the show, matching the file once playback has started. */
  get showTime(): number {
    return this.video.currentTime - MP4_START_OFFSET_SEC;
  }

  /** Call inside the Start click: unlocks playback and plays from the start offset. */
  prime(audio: AudioEngine, onReady?: () => void): void {
    audio.hookVideo(this.video);
    const start = (): void => {
      const p = this.video.play();
      if (p) {
        p.then(() => onReady?.()).catch(() => {
          this.fail('video play was blocked or the file is missing');
          onReady?.();
        });
      } else {
        onReady?.();
      }
    };
    if (Math.abs(this.video.currentTime - MP4_START_OFFSET_SEC) <= 0.05) {
      start();
      return;
    }
    const onSeeked = (): void => {
      this.video.removeEventListener('seeked', onSeeked);
      start();
    };
    this.video.addEventListener('seeked', onSeeked);
    try {
      this.video.pause();
      this.video.currentTime = MP4_START_OFFSET_SEC;
    } catch {
      this.video.removeEventListener('seeked', onSeeked);
      start();
    }
  }

  /** Resumes the MP4 if the browser paused it (playback itself begins at Start). */
  play(): void {
    if (this.failed || !this.video.paused) return;
    this.video.play().catch(() => this.fail('video play was blocked'));
  }

  pause(): void {
    this.video.pause();
  }

  reset(): void {
    this.video.pause();
    try {
      this.video.currentTime = MP4_START_OFFSET_SEC;
    } catch {
      /* not seekable yet */
    }
  }

  /** Animated blue / violet / amber bars, only drawn while the fallback is on screen. */
  updateFallback(t: number, beat: number): void {
    if (!this.failed || t - this.lastDraw < 0.05) return;
    this.lastDraw = t;
    const g = this.fallbackCtx;
    g.fillStyle = '#0b1233';
    g.fillRect(0, 0, 160, 90);
    for (let i = 0; i < 40; i++) {
      const h = 10 + (0.5 + 0.5 * Math.sin(t * 3 + i * 0.5)) * 55 + beat * 15;
      g.fillStyle = i % 7 === 3 ? '#ffb347' : i % 2 ? '#7a4dff' : '#4a6dff';
      g.fillRect(i * 4, 90 - h, 3, h);
    }
    g.fillStyle = 'rgba(223,232,255,0.8)';
    g.fillRect(0, 44 + Math.sin(t * 2) * 30, 160, 1);
    this.fallbackTex.needsUpdate = true;
  }

  dispose(): void {
    this.video.pause();
    this.video.removeAttribute('src');
    this.video.load();
    this.video.remove();
    this.videoTex.dispose();
    this.fallbackTex.dispose();
  }
}
