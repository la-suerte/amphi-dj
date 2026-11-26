import * as THREE from 'three';
import { COLORS, DOORS, ROOM } from '../constants';

function box(mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

/** Two white double doors in the front wall (left and right of the screen). Only the right one opens. */
export class Doors {
  readonly group = new THREE.Group();
  private leaves: { pivot: THREE.Group; dir: number }[] = [];

  constructor() {
    const white = new THREE.MeshLambertMaterial({ color: COLORS.offWhite });
    const glass = new THREE.MeshLambertMaterial({ color: COLORS.doorGlass });
    const metal = new THREE.MeshLambertMaterial({ color: COLORS.doorMetal });
    const z = ROOM.frontZ + 0.04;
    const w = DOORS.halfW - 0.02;

    for (const cx of [-DOORS.cx, DOORS.cx]) {
      for (const dir of [1, -1]) {
        const pivot = new THREE.Group();
        pivot.position.set(cx - dir * DOORS.halfW, 0, z);
        pivot.add(box(white, w, DOORS.height, 0.06, (dir * w) / 2, DOORS.height / 2, 0));
        pivot.add(box(glass, 0.34, 0.9, 0.02, (dir * w) / 2, 2.0, 0.035));
        pivot.add(box(metal, 0.5, 0.04, 0.04, (dir * w) / 2, 1.1, 0.05));
        this.group.add(pivot);
        if (cx > 0) this.leaves.push({ pivot, dir });
      }
      this.group.add(box(white, DOORS.halfW * 2 + 0.2, 0.14, 0.12, cx, DOORS.height + 0.07, z));
      for (const s of [-1, 1]) this.group.add(box(white, 0.1, DOORS.height, 0.12, cx + s * (DOORS.halfW + 0.05), DOORS.height / 2, z));
    }
  }

  /** 0 closed, 1 fully open (swings outwards, away from the room). */
  setOpen(v: number): void {
    for (const l of this.leaves) l.pivot.rotation.y = l.dir * v * DOORS.openAngle;
  }
}
