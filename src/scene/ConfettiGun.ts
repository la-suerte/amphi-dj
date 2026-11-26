import * as THREE from 'three';
import { FOV, GUN, QUALITY } from '../constants';
import type { AudioEngine } from '../audio/Audio';
import { damp } from '../util/math';
import type { CameraRig } from './CameraRig';
import type { ConfettiBurst } from './ConfettiBurst';
import type { Crowd } from './Crowd';

function part(color: number, w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshBasicMaterial({ color, fog: false, depthTest: false, depthWrite: false }),
  );
  m.position.set(x, y, z);
  m.renderOrder = GUN.order;
  m.frustumCulled = false;
  return m;
}

/** Blocky party cannon parented to the camera. Slide, sway and recoil are dt-driven. */
export class ConfettiGun {
  readonly root = new THREE.Group();
  private sway = new THREE.Group();
  private muzzle = new THREE.Object3D();
  private glow: THREE.Mesh;
  private glowMat: THREE.MeshBasicMaterial;
  private equipped = false;
  private live = false;
  private reduce = true;
  private slide = 0;
  private recoil = 0;
  private glowAmt = 0;
  private cool = 0;
  private time = 0;
  private coarse = window.matchMedia('(pointer: coarse)').matches;
  private btn: HTMLButtonElement;
  private wpos = new THREE.Vector3();
  private forward = new THREE.Vector3();

  constructor(
    private camera: THREE.PerspectiveCamera,
    private burst: ConfettiBurst,
    private audio: AudioEngine,
    private rig: CameraRig,
    private crowd: Crowd,
    dom: HTMLElement,
  ) {
    this.sway.add(
      part(GUN.body, 0.09, 0.07, 0.16, 0, 0, 0.02),
      part(GUN.barrel, 0.055, 0.055, 0.18, 0, 0.02, -0.14),
      part(GUN.accent, 0.09, 0.09, 0.035, 0, 0.02, -0.24),
      part(GUN.grip, 0.045, 0.11, 0.045, 0, -0.07, 0.05),
      part(GUN.body, 0.06, 0.07, 0.06, 0, 0.01, 0.12),
    );
    this.muzzle.position.set(0, 0.02, -0.28);
    this.glowMat = new THREE.MeshBasicMaterial({
      color: GUN.muzzle,
      fog: false,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      opacity: 0,
    });
    this.glow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.04), this.glowMat);
    this.glow.position.copy(this.muzzle.position);
    this.glow.renderOrder = GUN.order + 1;
    this.glow.frustumCulled = false;
    this.sway.add(this.muzzle, this.glow);
    this.sway.scale.setScalar(GUN.modelScale);
    this.root.add(this.sway);
    this.root.visible = false;
    camera.add(this.root);
    this.btn = document.createElement('button');
    this.btn.type = 'button';
    this.btn.className = 'fire';
    this.btn.textContent = 'Fire';
    this.btn.setAttribute('aria-label', 'Fire confetti');
    this.btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.tryFire();
    });
    document.body.append(this.btn);
    this.bindFire(dom);
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'Space' || e.repeat) return;
      const t = e.target;
      if (t instanceof HTMLElement && t.closest('#mute, #go, #replay, .fire, input')) return;
      e.preventDefault();
      this.tryFire();
    });
  }

  setEquipped(on: boolean): void {
    this.equipped = on;
  }

  /** False on the start screen and under the end card, so a shot cannot start there. */
  setLive(on: boolean): void {
    this.live = on;
  }

  setReduce(on: boolean): void {
    this.reduce = on;
  }

  reset(): void {
    this.cool = 0;
    this.recoil = 0;
    this.glowAmt = 0;
    this.slide = 0;
    this.equipped = false;
    this.glowMat.opacity = 0;
    this.root.visible = false;
    this.btn.classList.remove('show');
  }

  dispose(): void {
    this.btn.remove();
  }

  update(dt: number): void {
    this.cool = Math.max(0, this.cool - dt);
    this.time += dt;
    const show = this.equipped && this.live;
    this.slide = damp(this.slide, show ? 1 : 0, GUN.slideRate, dt);
    this.recoil = damp(this.recoil, 0, GUN.recoilRate, dt);
    this.glowAmt = this.reduce ? 0 : damp(this.glowAmt, 0, GUN.glowRate, dt);
    const dist = -GUN.viewZ;
    const halfH = Math.tan((FOV * Math.PI) / 360) * dist;
    const halfW = halfH * this.camera.aspect;
    this.root.position.set(halfW * GUN.viewX, -halfH * GUN.viewY - (1 - this.slide) * halfH, GUN.viewZ);
    this.sway.position.set(0, Math.sin(this.time * GUN.swayHz) * GUN.sway * this.slide, this.recoil * GUN.recoil);
    this.sway.rotation.x = -this.recoil * GUN.recoilPitch;
    this.root.visible = this.slide > 0.02;
    const allowGlow = !this.reduce && QUALITY.name !== 'low';
    this.glowMat.opacity = allowGlow ? this.glowAmt * GUN.glow : 0;
    this.btn.classList.toggle('show', show && this.coarse && this.slide > 0.5);
  }

  private tryFire(): void {
    if (!this.live || !this.equipped || this.cool > 0) return;
    this.cool = GUN.cooldown;
    this.recoil = 1;
    if (!this.reduce && QUALITY.name !== 'low') this.glowAmt = 1;
    this.audio.pop();
    this.rig.holdHint();
    this.camera.updateWorldMatrix(true, true);
    this.muzzle.getWorldPosition(this.wpos);
    this.forward.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
    this.burst.spawn(this.wpos, this.forward);
    if (QUALITY.name !== 'low') this.crowd.cheerAt(this.wpos.x, this.wpos.y, this.wpos.z, GUN.cheerRadius, GUN.cheerTime);
  }

  /** A click fires only when it was not a look-drag. Touch uses the Fire button instead. */
  private bindFire(dom: HTMLElement): void {
    let down = false;
    let moved = 0;
    let at = 0;
    let x = 0;
    let y = 0;
    const release = () => {
      if (!down) return;
      const tap = moved < GUN.dragPx && performance.now() - at < GUN.dragMs;
      down = false;
      if (tap) this.tryFire();
    };
    dom.addEventListener('pointerdown', (e) => {
      if (this.coarse || e.button !== 0) return;
      down = true;
      moved = 0;
      at = performance.now();
      x = e.clientX;
      y = e.clientY;
    });
    dom.addEventListener('pointermove', (e) => {
      if (!down || document.pointerLockElement) return;
      moved += Math.hypot(e.clientX - x, e.clientY - y);
      x = e.clientX;
      y = e.clientY;
    });
    document.addEventListener('mousemove', (e) => {
      if (down && document.pointerLockElement === dom) moved += Math.hypot(e.movementX, e.movementY);
    });
    dom.addEventListener('pointerup', (e) => {
      if (e.button === 0) release();
    });
    document.addEventListener('mouseup', (e) => {
      if (e.button === 0 && document.pointerLockElement === dom) release();
    });
    dom.addEventListener('pointercancel', () => {
      down = false;
    });
  }
}
