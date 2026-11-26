import * as THREE from 'three';
import { CAMERA, ENABLE_MOVEMENT, GUN, MOVEMENT, ROOM, TIERS, rowZ, tierY } from '../constants';
import { clamp, damp, lerp, lerpAngle } from '../util/math';

export interface Solid {
  x: number;
  z: number;
  r: number;
}

const tier0 = rowZ(0) - 0.5;

export class CameraRig {
  private yaw: number = CAMERA.yaw;
  private pitch: number = CAMERA.pitch;
  private ty: number = CAMERA.yaw;
  private tp: number = CAMERA.pitch;
  private aim: THREE.Vector3 | null = null;
  private lastInput = -1e9;
  private lastMove = -1e9;
  private dragging = false;
  private pressed = false;
  private slop = 0;
  private px = 0;
  private py = 0;
  private keys = new Set<string>();
  private x: number = CAMERA.start[0];
  private z: number = CAMERA.start[2];
  private y: number = CAMERA.start[1];
  private solids: Solid[] = [];
  private enabled = false;
  private locked = false;
  private stickX = 0;
  private stickY = 0;
  private stickId = -1;
  private coarse = window.matchMedia('(pointer: coarse)').matches;
  private note: HTMLElement;
  private pad: HTMLElement;
  private knob: HTMLElement;

  constructor(private camera: THREE.PerspectiveCamera, dom: HTMLElement) {
    camera.rotation.order = 'YXZ';
    camera.position.set(CAMERA.start[0], CAMERA.start[1], CAMERA.start[2]);
    dom.style.touchAction = 'none';
    this.note = document.createElement('div');
    this.note.className = 'move-hint';
    this.pad = document.createElement('div');
    this.pad.className = 'stick';
    this.knob = document.createElement('div');
    this.pad.append(this.knob);
    document.body.append(this.note, this.pad);
    this.bindLook(dom);
    this.bindStick();
    if (ENABLE_MOVEMENT) {
      window.addEventListener('keydown', (e) => {
        if (!this.enabled) return;
        this.keys.add(e.key.toLowerCase());
        if (e.key.startsWith('Arrow')) e.preventDefault();
      });
      window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
      window.addEventListener('blur', () => this.keys.clear());
    }
  }

  setSolids(s: Solid[]): void {
    this.solids = s;
  }

  setEnabled(on: boolean): void {
    if (!ENABLE_MOVEMENT) return;
    this.enabled = on;
    this.note.textContent = this.hintText();
    this.note.classList.toggle('show', on);
    this.pad.classList.toggle('show', on && this.coarse);
  }

  setHint(v: THREE.Vector3 | null): void {
    if (!v) this.aim = null;
    else (this.aim ??= new THREE.Vector3()).copy(v);
  }

  holdHint(): void { this.lastMove = performance.now(); }

  reset(): void {
    this.yaw = this.ty = CAMERA.yaw;
    this.pitch = this.tp = CAMERA.pitch;
    this.x = CAMERA.start[0]; this.z = CAMERA.start[2]; this.y = CAMERA.start[1];
    this.aim = null;
    this.lastMove = -1e9;
    this.stickX = this.stickY = 0;
    this.knob.style.transform = 'translate(0px,0px)';
    this.camera.position.set(this.x, this.y, this.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }

  update(dt: number): void {
    if (ENABLE_MOVEMENT) {
      if (this.enabled) this.applyMove(dt);
      this.y = damp(this.y, this.floorAt(this.z) + CAMERA.eye, MOVEMENT.heightDamp, dt);
      this.camera.position.set(this.x, this.y, this.z);
    }
    this.applyLook(dt);
  }

  private hintText(): string {
    if (this.coarse) return 'Joystick to move · drag to look · tap 1 for the confetti gun';
    return 'WASD to move · drag to look · 1 for the confetti gun';
  }

  private refuseLock(): void {
    if (this.enabled) this.note.textContent = this.hintText();
  }

  private bindLook(dom: HTMLElement): void {
    const sens = CAMERA.dragSens;
    const look = (dx: number, dy: number) => {
      this.ty += dx * sens;
      this.tp += dy * sens;
      this.lastInput = performance.now();
    };
    dom.addEventListener('pointerdown', (e) => {
      if (this.locked) return;
      this.pressed = true;
      this.dragging = false;
      this.slop = 0;
      this.px = e.clientX;
      this.py = e.clientY;
      dom.setPointerCapture(e.pointerId);
    });
    dom.addEventListener('pointermove', (e) => {
      if (this.locked || !this.pressed) return;
      const dx = e.clientX - this.px;
      const dy = e.clientY - this.py;
      this.px = e.clientX;
      this.py = e.clientY;
      this.slop += Math.hypot(dx, dy);
      if (this.slop < GUN.dragPx) return;
      this.dragging = true;
      look(dx, dy);
    });
    const up = () => {
      this.pressed = false;
      this.dragging = false;
    };
    dom.addEventListener('pointerup', up);
    dom.addEventListener('pointercancel', up);
    dom.addEventListener('click', () => {
      if (!this.enabled || this.coarse || document.pointerLockElement === dom) return;
      const req = dom.requestPointerLock();
      if (req && typeof (req as Promise<void>).catch === 'function') (req as Promise<void>).catch(() => this.refuseLock());
    });
    document.addEventListener('pointerlockerror', () => this.refuseLock());
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === dom;
      if (this.locked) {
        this.dragging = false;
        this.pressed = false;
      }
    });
    document.addEventListener('mousemove', (e) => {
      if (this.locked) look(e.movementX, e.movementY);
    });
  }

  private bindStick(): void {
    const end = (e: PointerEvent) => {
      if (e.pointerId !== this.stickId) return;
      this.stickId = -1;
      this.stickX = this.stickY = 0;
      this.knob.style.transform = 'translate(0px,0px)';
    };
    this.pad.addEventListener('pointerdown', (e) => {
      this.stickId = e.pointerId;
      this.pad.setPointerCapture(e.pointerId);
      this.placeKnob(e);
    });
    this.pad.addEventListener('pointermove', (e) => { if (e.pointerId === this.stickId) this.placeKnob(e); });
    this.pad.addEventListener('pointerup', end);
    this.pad.addEventListener('pointercancel', end);
  }

  private placeKnob(e: PointerEvent): void {
    const r = this.pad.getBoundingClientRect();
    const lim = MOVEMENT.stick;
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
    const m = Math.hypot(dx, dy) || 1;
    const k = Math.min(lim, m) / m;
    dx *= k; dy *= k;
    this.stickX = dx / lim; this.stickY = dy / lim;
    this.knob.style.transform = `translate(${dx}px,${dy}px)`;
    this.lastMove = performance.now();
  }

  private applyMove(dt: number): void {
    const on = (k: string) => (this.keys.has(k) ? 1 : 0);
    const ix = on('d') + on('arrowright') - on('a') - on('arrowleft') + this.stickX;
    const iz = on('w') + on('arrowup') - on('s') - on('arrowdown') - this.stickY;
    const len = Math.hypot(ix, iz);
    if (len < 0.02) return;
    this.lastMove = performance.now();
    const scale = (MOVEMENT.speed * dt) / Math.max(1, len);
    const dx = (-Math.sin(this.yaw) * iz + Math.cos(this.yaw) * ix) * scale;
    const dz = (-Math.cos(this.yaw) * iz - Math.sin(this.yaw) * ix) * scale;
    const nx = this.x + dx;
    const nz = this.z + dz;
    if (!this.blocked(nx, nz)) { this.x = nx; this.z = nz; }
    else if (!this.blocked(nx, this.z)) this.x = nx;
    else if (!this.blocked(this.x, nz)) this.z = nz;
  }

  private blocked(x: number, z: number): boolean {
    if (z < ROOM.frontZ + MOVEMENT.frontInset || z > ROOM.backZ - MOVEMENT.back) return true;
    if (Math.abs(x) > (z <= tier0 ? ROOM.halfW - MOVEMENT.wall : MOVEMENT.aisleHalf)) return true;
    for (const c of this.solids) {
      if (c.r <= 0) continue;
      const dx = x - c.x, dz = z - c.z, min = c.r + MOVEMENT.playerR;
      if (dx * dx + dz * dz < min * min) return true;
    }
    return false;
  }

  private floorAt(z: number): number {
    if (z <= tier0) return 0;
    return tierY(Math.min(TIERS.rows, Math.max(0, Math.floor((z - tier0) / TIERS.depth))));
  }

  private applyLook(dt: number): void {
    const now = performance.now();
    const idle = now - this.lastInput > CAMERA.idleSec * 1000;
    const recent = now - this.lastMove < MOVEMENT.hintHold * 1000;
    const p = this.camera.position;
    if (this.aim && idle && !this.dragging && !this.locked && !recent) {
      const dx = this.aim.x - p.x, dz = this.aim.z - p.z;
      const k = 1 - Math.exp(-dt * CAMERA.autoRate);
      this.ty = lerpAngle(this.ty, Math.atan2(-dx, -dz), k);
      this.tp = lerp(this.tp, Math.atan2(this.aim.y - p.y, Math.hypot(dx, dz)), k);
    }
    if (ENABLE_MOVEMENT && (this.ty > Math.PI || this.ty < -Math.PI)) {
      const w = Math.atan2(Math.sin(this.ty), Math.cos(this.ty));
      this.yaw += w - this.ty; this.ty = w;
    } else if (!ENABLE_MOVEMENT) this.ty = clamp(this.ty, -CAMERA.maxYaw, CAMERA.maxYaw);
    this.tp = clamp(this.tp, CAMERA.minPitch, CAMERA.maxPitch);
    this.yaw = damp(this.yaw, this.ty, CAMERA.damping, dt);
    this.pitch = damp(this.pitch, this.tp, CAMERA.damping, dt);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }
}
