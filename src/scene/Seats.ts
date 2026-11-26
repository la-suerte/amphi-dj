import * as THREE from 'three';
import { COLORS, TIERS, tierY, rowZ } from '../constants';
import { instancedBox, put } from '../util/instancing';

export interface Slot {
  x: number;
  y: number; // floor height of this row
  z: number;
  row: number;
}

/** Tiered folding seats as three instanced meshes (seat pans, backs, frame legs). */
export class Seats {
  readonly group = new THREE.Group();
  readonly slots: Slot[] = [];

  constructor() {
    for (let r = 0; r < TIERS.rows; r++)
      for (const side of [-1, 1])
        for (let i = 0; i < TIERS.perSide; i++)
          this.slots.push({ x: side * (TIERS.aisle + i * TIERS.pitch), y: tierY(r), z: rowZ(r), row: r });

    const n = this.slots.length;
    const wood = new THREE.MeshLambertMaterial({ color: COLORS.seat });
    const frame = new THREE.MeshLambertMaterial({ color: COLORS.seatFrame });
    const pan = instancedBox(wood, n);
    const back = instancedBox(wood, n);
    const legs = instancedBox(frame, n * 2);
    this.slots.forEach((s, i) => {
      put(pan, i, s.x, s.y + 0.42, s.z, 0.7, 0.08, 0.55);
      put(back, i, s.x, s.y + 0.8, s.z + 0.3, 0.7, 0.55, 0.07);
      put(legs, i * 2, s.x - 0.32, s.y + 0.21, s.z, 0.05, 0.42, 0.5);
      put(legs, i * 2 + 1, s.x + 0.32, s.y + 0.21, s.z, 0.05, 0.42, 0.5);
    });
    this.group.add(pan, back, legs);
  }
}
