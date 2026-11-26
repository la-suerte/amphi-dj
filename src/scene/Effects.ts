import * as THREE from 'three';
import { CONFETTI, CONFETTI_COLORS, COLORS, LASER, QUALITY } from '../constants';
import { Beam } from './Beams';
import type { Mood } from '../types';
import { inWindows } from '../util/math';

/** Fan of thin laser beams sweeping over the audience (only during LASER.windows). */
export class Lasers {
  readonly group = new THREE.Group();
  private beams: Beam[] = [];
  private dir = new THREE.Vector3();

  constructor() {
    const n = Math.max(5, Math.round(LASER.count * QUALITY.beamScale));
    const colors = [COLORS.beamViolet, COLORS.beamBlue, COLORS.beamHot];
    for (let i = 0; i < n; i++) {
      const b = new Beam(colors[i % 3], 22, 0.12, false);
      b.root.position.set(0, 2.4, -8.9);
      this.beams.push(b);
      this.group.add(b.root);
    }
  }

  update(t: number, m: Mood): void {
    const on = inWindows(t, LASER.windows) * m.beamLevel;
    const n = this.beams.length;
    this.beams.forEach((b, i) => {
      const a = (i - (n - 1) / 2) * 0.14 + Math.sin(t * 0.9) * 0.35;
      const e = 0.12 + 0.2 * Math.sin(t * 1.7 + i * 0.5);
      this.dir.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
      b.aim(this.dir);
      b.set(on * 3, 1);
    });
  }
}

/** Autumn-coloured confetti: one instanced mesh, positions computed analytically from time. */
export class Confetti {
  readonly mesh: THREE.InstancedMesh;
  private n: number;
  private d: Float32Array; // x, z, y0, speed, sway phase, spin, delay per piece
  private tmp = new THREE.Object3D();

  constructor() {
    this.n = QUALITY.confetti;
    this.mesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.14, 0.09),
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
      this.n,
    );
    this.mesh.frustumCulled = false;
    this.d = new Float32Array(this.n * 7);
    const c = new THREE.Color();
    for (let i = 0; i < this.n; i++) {
      const o = i * 7;
      this.d[o] = (Math.random() - 0.5) * 16;
      this.d[o + 1] = -8 + Math.random() * 14;
      this.d[o + 2] = Math.random() * 8;
      this.d[o + 3] = 0.8 + Math.random() * 1.0;
      this.d[o + 4] = Math.random() * 6.28;
      this.d[o + 5] = 2 + Math.random() * 5;
      this.d[o + 6] = Math.random() * 3;
      this.mesh.setColorAt(i, c.setHex(CONFETTI_COLORS[i % CONFETTI_COLORS.length]).multiplyScalar(1.1));
    }
    this.mesh.visible = false;
  }

  update(t: number): void {
    const a = t - CONFETTI.start;
    this.mesh.visible = a > 0 && t < CONFETTI.end + 3;
    if (!this.mesh.visible) return;
    const o = this.tmp;
    for (let i = 0; i < this.n; i++) {
      const k = i * 7;
      const tau = a - this.d[k + 6];
      if (tau < 0) {
        o.scale.setScalar(0);
      } else {
        const fall = (tau * this.d[k + 3] + this.d[k + 2]) % 8.2;
        o.position.set(this.d[k] + Math.sin(tau * 1.3 + this.d[k + 4]) * 0.6, 7.8 - fall, this.d[k + 1]);
        o.rotation.set(tau * this.d[k + 5], tau * this.d[k + 5] * 0.6, 0);
        o.scale.setScalar(t > CONFETTI.end ? Math.max(0, 1 - (t - CONFETTI.end) / 3) : 1);
      }
      o.updateMatrix();
      this.mesh.setMatrixAt(i, o.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
