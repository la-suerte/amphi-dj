import * as THREE from 'three';
import { CONFETTI_COLORS, GUN, QUALITY, TIERS, rowZ, tierY } from '../constants';

const STRIDE = 10;
const tier0 = rowZ(0) - 0.5;

function groundY(z: number): number {
  if (z <= tier0) return 0;
  const r = Math.min(TIERS.rows, Math.max(0, Math.floor((z - tier0) / TIERS.depth)));
  return tierY(r);
}

/** Pooled player confetti. One instanced mesh, integrated with dt. */
export class ConfettiBurst {
  readonly mesh: THREE.InstancedMesh;
  live = 0;
  private pool: number;
  private burstN: number;
  private data: Float32Array;
  private cr: Float32Array;
  private cg: Float32Array;
  private cb: Float32Array;
  private head = 0;
  private tmp = new THREE.Object3D();
  private col = new THREE.Color();
  private fwd = new THREE.Vector3();
  private right = new THREE.Vector3();
  private up = new THREE.Vector3();
  private dir = new THREE.Vector3();
  private worldUp = new THREE.Vector3(0, 1, 0);

  constructor() {
    this.pool = QUALITY.name === 'low' ? GUN.poolLow : GUN.poolSize;
    this.burstN = QUALITY.name === 'low' ? GUN.burstLow : GUN.burstCount;
    this.mesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 0.62),
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
      this.pool,
    );
    this.mesh.frustumCulled = false;
    this.data = new Float32Array(this.pool * STRIDE);
    this.cr = new Float32Array(this.pool);
    this.cg = new Float32Array(this.pool);
    this.cb = new Float32Array(this.pool);
    for (let i = 0; i < this.pool; i++) {
      this.data[i * STRIDE + 8] = -1;
      this.col.setHex(CONFETTI_COLORS[i % CONFETTI_COLORS.length]).multiplyScalar(1.15);
      this.cr[i] = this.col.r;
      this.cg[i] = this.col.g;
      this.cb[i] = this.col.b;
      this.mesh.setColorAt(i, this.col);
      this.hide(i);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  spawn(pos: THREE.Vector3, forward: THREE.Vector3): void {
    this.fwd.copy(forward);
    if (this.fwd.lengthSq() < 1e-8) this.fwd.set(0, 0, -1);
    this.fwd.normalize();
    this.right.crossVectors(this.fwd, this.worldUp);
    if (this.right.lengthSq() < 1e-8) this.right.set(1, 0, 0);
    this.right.normalize();
    this.up.crossVectors(this.right, this.fwd).normalize();
    const d = this.data;
    for (let k = 0; k < this.burstN; k++) {
      const i = this.head;
      this.head = (this.head + 1) % this.pool;
      const o = i * STRIDE;
      const ax = (Math.random() * 2 - 1) * GUN.cone;
      const ay = (Math.random() * 2 - 1) * GUN.cone;
      this.dir.copy(this.fwd).addScaledVector(this.right, ax).addScaledVector(this.up, ay).normalize();
      const sp = GUN.speed + (Math.random() * 2 - 1) * GUN.speedJitter;
      d[o] = pos.x;
      d[o + 1] = pos.y;
      d[o + 2] = pos.z;
      d[o + 3] = this.dir.x * sp;
      d[o + 4] = this.dir.y * sp;
      d[o + 5] = this.dir.z * sp;
      d[o + 6] = Math.random() * 6.2832;
      d[o + 7] = (Math.random() * 2 - 1) * GUN.spin;
      d[o + 8] = 0;
      d[o + 9] = GUN.life * (1 - GUN.lifeJitter + Math.random() * GUN.lifeJitter * 2);
    }
  }

  clear(): void {
    for (let i = 0; i < this.pool; i++) {
      this.data[i * STRIDE + 8] = -1;
      this.hide(i);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.live = 0;
    this.head = 0;
  }

  update(dt: number): void {
    const d = this.data;
    let live = 0;
    let dirty = false;
    let tint = false;
    for (let i = 0; i < this.pool; i++) {
      const o = i * STRIDE;
      let age = d[o + 8];
      if (age < 0) continue;
      const life = d[o + 9];
      age += dt;
      if (age >= life) {
        d[o + 8] = -1;
        this.hide(i);
        dirty = true;
        continue;
      }
      d[o + 8] = age;
      let vx = d[o + 3];
      let vy = d[o + 4];
      let vz = d[o + 5];
      const air = Math.exp(-GUN.drag * dt);
      vx *= air;
      vz *= air;
      vy = vy * air - GUN.gravity * dt;
      let px = d[o] + vx * dt;
      let py = d[o + 1] + vy * dt;
      const pz = d[o + 2] + vz * dt;
      const gy = groundY(pz);
      if (py <= gy) {
        py = gy;
        vy = 0;
        const g = Math.exp(-GUN.groundDrag * dt);
        vx *= g;
        vz *= g;
      }
      d[o] = px;
      d[o + 1] = py;
      d[o + 2] = pz;
      d[o + 3] = vx;
      d[o + 4] = vy;
      d[o + 5] = vz;
      const spin = d[o + 6] + d[o + 7] * dt;
      d[o + 6] = spin;
      const start = life * GUN.fade;
      const fade = age > start ? Math.max(0, 1 - (age - start) / (life - start || 1)) : 1;
      const s = GUN.piece * fade;
      this.tmp.position.set(px, py, pz);
      this.tmp.rotation.set(spin, spin * 0.6, 0);
      this.tmp.scale.set(s, s * 0.65, 1);
      this.tmp.updateMatrix();
      this.mesh.setMatrixAt(i, this.tmp.matrix);
      this.col.setRGB(this.cr[i] * fade, this.cg[i] * fade, this.cb[i] * fade);
      this.mesh.setColorAt(i, this.col);
      dirty = true;
      tint = true;
      live++;
    }
    this.live = live;
    if (dirty) this.mesh.instanceMatrix.needsUpdate = true;
    if (tint && this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  private hide(i: number): void {
    this.tmp.scale.setScalar(0);
    this.tmp.updateMatrix();
    this.mesh.setMatrixAt(i, this.tmp.matrix);
  }
}
