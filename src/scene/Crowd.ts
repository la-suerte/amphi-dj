import * as THREE from 'three';
import { COLORS, CROWD, QUALITY, STUDENT_PALETTE as PAL } from '../constants';
import { clamp, damp, lerp, smooth } from '../util/math';
import { canvasTexture, mulberry } from '../util/textures';
import { instancedBox, put } from '../util/instancing';
import type { Slot } from './Seats';

export interface CrowdState {
  beatPhase: number;
  energy: number; // 0 before the drop, 1 in the concert
  lookX: number;
  lookZ: number;
  lookW: number; // 0 = look at the screen, 1 = look at (lookX, lookZ)
}

interface Student {
  x: number; y: number; z: number;
  ph: number; off: number; lag: number; amp: number;
  armsUp: boolean; laptop: boolean; yaw: number; cheer: number;
}

const ARM_OFFSET = new THREE.Matrix4().compose(
  new THREE.Vector3(0, -0.24, 0), new THREE.Quaternion(), new THREE.Vector3(0.14, 0.5, 0.14),
);
const FACE_OFFSET = new THREE.Matrix4().compose(
  new THREE.Vector3(0, -0.04, -0.21),
  new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI),
  new THREE.Vector3(0.2, 0.14, 1),
);

function studentFace(): THREE.CanvasTexture {
  return canvasTexture(16, 16, (g) => {
    g.clearRect(0, 0, 16, 16);
    g.fillStyle = '#1a120c';
    g.fillRect(2, 4, 3, 3);
    g.fillRect(11, 4, 3, 3);
    g.fillStyle = '#fff6ea';
    g.fillRect(3, 5, 1, 1);
    g.fillRect(12, 5, 1, 1);
    g.fillStyle = '#6a3030';
    g.fillRect(6, 11, 4, 1);
  });
}

/** Seated blocky students as 6 instanced meshes (+1 for laptops). Backs of heads face the camera. */
export class Crowd {
  readonly group = new THREE.Group();
  private s: Student[] = [];
  private torso: THREE.InstancedMesh;
  private head: THREE.InstancedMesh;
  private hair: THREE.InstancedMesh;
  private armL: THREE.InstancedMesh;
  private armR: THREE.InstancedMesh;
  private face: THREE.InstancedMesh;
  private pivot = new THREE.Object3D();
  private facePivot = new THREE.Object3D();
  private m = new THREE.Matrix4();

  constructor(slots: Slot[]) {
    const rnd = mulberry(7);
    const pick = <T,>(a: T[]): T => a[Math.floor(rnd() * a.length)];
    for (const sl of slots) {
      if (rnd() > QUALITY.studentFill) continue;
      const laptop = rnd() < CROWD.laptopShare;
      this.s.push({
        x: sl.x, y: sl.y, z: sl.z, ph: rnd() * 6.28, off: rnd() * 0.12, lag: 2 + rnd() * 3,
        amp: 0.6 + rnd() * 0.6, armsUp: !laptop && rnd() < CROWD.armsUpShare, laptop, yaw: 0, cheer: 0,
      });
    }
    const n = this.s.length;
    const lam = (c: number) => new THREE.MeshLambertMaterial({ color: c });
    this.torso = instancedBox(lam(0xffffff), n);
    this.armL = instancedBox(lam(0xffffff), n);
    this.armR = instancedBox(lam(0xffffff), n);
    this.head = instancedBox(lam(0xffffff), n);
    this.hair = instancedBox(lam(0xffffff), n);
    const thigh = instancedBox(lam(0xffffff), n);
    this.facePivot.rotation.order = 'YXZ';
    const faceMat = new THREE.MeshBasicMaterial({ map: studentFace(), alphaTest: 0.45 });
    this.face = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), faceMat, Math.max(n, 1));
    this.face.frustumCulled = false;
    this.face.visible = n > 0;
    const lapN = this.s.filter((q) => q.laptop).length;
    const lap = instancedBox(new THREE.MeshBasicMaterial({ color: new THREE.Color(COLORS.laptopGlow).multiplyScalar(1.3) }), Math.max(1, lapN));
    const c = new THREE.Color();
    let k = 0;
    this.s.forEach((q, i) => {
      const shirt = pick(PAL.shirts);
      this.torso.setColorAt(i, c.setHex(shirt));
      this.armL.setColorAt(i, c.setHex(shirt));
      this.armR.setColorAt(i, c.setHex(shirt));
      this.head.setColorAt(i, c.setHex(pick(PAL.skin)));
      this.hair.setColorAt(i, c.setHex(pick(PAL.hair)));
      thigh.setColorAt(i, c.setHex(pick(PAL.pants)));
      put(thigh, i, q.x, q.y + 0.55, q.z - 0.12, 0.34, 0.14, 0.42);
      if (q.laptop) put(lap, k++, q.x, q.y + 0.92, q.z - 0.2, 0.46, 0.3, 0.03, -0.25);
    });
    for (const m of [this.torso, this.armL, this.armR, this.head, this.hair, thigh]) {
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    this.group.add(this.torso, this.armL, this.armR, this.head, this.hair, this.face, thigh, lap);
  }

  /** Nearby students briefly reuse the arms-up pose. Laptops stay on the keys. */
  cheerAt(x: number, y: number, z: number, radius: number, time: number): void {
    const r2 = radius * radius;
    for (const q of this.s) {
      if (q.laptop) continue;
      const dx = q.x - x;
      const dy = q.y + 1.1 - y;
      const dz = q.z - z;
      if (dx * dx + dy * dy + dz * dz <= r2) q.cheer = Math.max(q.cheer, time);
    }
  }

  update(t: number, dt: number, c: CrowdState): void {
    const e = c.energy;
    for (let i = 0; i < this.s.length; i++) {
      const q = this.s[i];
      if (q.cheer > 0) q.cheer -= dt;
      const b = Math.pow(0.5 + 0.5 * Math.cos(Math.PI * 2 * (c.beatPhase + q.off)), 2);
      const bob = Math.sin(t * 1.1 + q.ph) * 0.006 + e * CROWD.bob * (0.45 + 0.55 * b) * q.amp;
      const sway = e * Math.sin(t * 2 + q.ph) * 0.06;
      const target = clamp(Math.atan2(-(c.lookX - q.x), -(c.lookZ - q.z)), -1.1, 1.1) * c.lookW;
      q.yaw = damp(q.yaw, target, q.lag, dt);
      const pitch = q.laptop ? 0.3 : Math.sin(t * 0.7 + q.ph) * 0.03 + e * 0.1 * b;
      const px = q.x;
      const pz = q.z + 0.1;
      const headY = q.y + 1.22 + bob * 1.2;
      put(this.torso, i, px, q.y + 0.77 + bob, pz, 0.46, 0.5, 0.28, 0, 0, sway);
      put(this.head, i, px, headY, pz, 0.36, 0.36, 0.36, pitch, q.yaw, 0);
      put(this.hair, i, px, headY + 0.09, pz + 0.03, 0.4, 0.26, 0.36, pitch, q.yaw, 0);
      this.arm(this.armL, i, q, -1, px, q.y + 0.96 + bob, pz, t, b, e);
      this.arm(this.armR, i, q, 1, px, q.y + 0.96 + bob, pz, t, b, e);
      this.facePivot.position.set(px, headY, pz);
      this.facePivot.rotation.set(pitch, q.yaw, 0);
      this.facePivot.updateMatrix();
      this.m.multiplyMatrices(this.facePivot.matrix, FACE_OFFSET);
      this.face.setMatrixAt(i, this.m);
    }
    for (const m of [this.torso, this.armL, this.armR, this.head, this.hair, this.face]) m.instanceMatrix.needsUpdate = true;
  }

  private arm(mesh: THREE.InstancedMesh, i: number, q: Student, side: number, x: number, y: number, z: number, t: number, b: number, e: number): void {
    let rx = 0.35;
    let rz = 0;
    if (q.laptop) {
      rx = 1.25 + Math.sin(t * 9 + q.ph + side) * 0.05;
    } else if (q.armsUp || q.cheer > 0) {
      const k = q.cheer > 0 ? 1 : smooth(clamp(e * 1.4 - (q.ph / 6.28) * 0.4));
      rx = lerp(0.35, 0, k);
      rz = side * k * (2.7 + (b - 0.5) * 0.5);
    }
    this.pivot.position.set(x + side * 0.3, y, z);
    this.pivot.rotation.set(rx, 0, rz);
    this.pivot.updateMatrix();
    this.m.multiplyMatrices(this.pivot.matrix, ARM_OFFSET);
    mesh.setMatrixAt(i, this.m);
  }
}
