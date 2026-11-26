import * as THREE from 'three';
import { CAR_PATH, COLORS, LIGHT } from '../constants';
import { Beam } from './Beams';

function box(mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

/** Generic low-poly car (no brand, no logos). Local forward is +Z; the driver door is on the local +X side. */
export class Car {
  readonly group = new THREE.Group();
  private curve: THREE.CatmullRomCurve3;
  private length: number;
  private wheels: THREE.Group[] = [];
  private door = new THREE.Group();
  private beams: Beam[] = [];
  private spot: THREE.SpotLight;
  private lastU = 0;
  private tan = new THREE.Vector3();
  private dir = new THREE.Vector3();

  constructor() {
    this.curve = new THREE.CatmullRomCurve3(CAR_PATH.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
    this.length = this.curve.getLength();

    const body = new THREE.MeshLambertMaterial({ color: COLORS.carBody });
    const glass = new THREE.MeshLambertMaterial({ color: COLORS.carGlass, transparent: true, opacity: 0.55 });
    const inside = new THREE.MeshLambertMaterial({ color: COLORS.carInterior });
    const tyre = new THREE.MeshLambertMaterial({ color: 0x15161a });
    const hub = new THREE.MeshLambertMaterial({ color: 0xb8bcc6 });
    const lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff6e0).multiplyScalar(1.6) });
    const tail = new THREE.MeshBasicMaterial({ color: 0xd62020 });
    const g = this.group;

    // body: rear block, front block, low sill where the door opens, closed right wall
    g.add(box(body, 1.7, 0.5, 1.65, 0, 0.5, -0.975), box(body, 1.7, 0.5, 0.85, 0, 0.5, 1.375));
    g.add(box(body, 1.7, 0.2, 1.1, 0, 0.35, 0.4), box(body, 0.05, 0.4, 1.1, -0.825, 0.6, 0.4));
    g.add(box(inside, 1.5, 0.1, 1.0, 0, 0.5, 0.4), box(inside, 0.5, 0.5, 0.5, 0.3, 0.7, -0.4), box(inside, 1.3, 0.5, 0.12, 0, 0.85, -0.2));
    // cabin: roof, pillars, front/rear/right glass
    g.add(box(body, 1.6, 0.07, 1.9, 0, 1.27, -0.15));
    for (const px of [-0.78, 0.78]) for (const pz of [0.8, -1.1]) g.add(box(body, 0.07, 0.5, 0.07, px, 1.0, pz));
    g.add(box(glass, 1.5, 0.5, 0.04, 0, 1.0, 0.8), box(glass, 1.5, 0.5, 0.04, 0, 1.0, -1.1), box(glass, 0.04, 0.5, 1.9, -0.78, 1.0, -0.15));
    // lamps
    for (const s of [-1, 1]) g.add(box(lamp, 0.3, 0.14, 0.04, s * 0.6, 0.62, 1.81), box(tail, 0.3, 0.1, 0.04, s * 0.6, 0.62, -1.81));
    // door, hinged at its front edge
    this.door.position.set(0.85, 0.45, 0.9);
    this.door.add(box(body, 0.05, 0.4, 1.1, 0, 0.2, -0.55), box(glass, 0.04, 0.46, 1.0, 0, 0.52, -0.5));
    g.add(this.door);
    // wheels
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const w = new THREE.Group();
        w.position.set(sx * 0.82, 0.36, sz * 1.05);
        const tg = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 12);
        tg.rotateZ(Math.PI / 2);
        w.add(new THREE.Mesh(tg, tyre), box(hub, 0.3, 0.07, 0.5, 0, 0, 0));
        this.wheels.push(w);
        g.add(w);
      }
    // headlight beams + one real spot light
    for (const s of [-1, 1]) {
      const b = new Beam(0xfff2d0, 11, 1.1, false);
      b.root.position.set(s * 0.6, 0.62, 1.82);
      b.aim(this.dir.set(s * 0.03, -0.08, 1));
      this.beams.push(b);
      g.add(b.root);
    }
    this.spot = new THREE.SpotLight(0xfff2d0, 0, 22, 0.55, 0.5, 1.6);
    this.spot.position.set(0, 0.7, 1.8);
    this.spot.target.position.set(0, 0.3, 8);
    g.add(this.spot, this.spot.target);
    this.place(0, 0, 0);
  }

  /** u = 0..1 progress along the route, headlights 0..1, doorOpen 0..1. */
  place(u: number, headlights: number, doorOpen: number): void {
    this.curve.getPointAt(u, this.group.position);
    this.curve.getTangentAt(u, this.tan);
    this.group.rotation.y = Math.atan2(this.tan.x, this.tan.z);
    const dist = (u - this.lastU) * this.length;
    this.lastU = u;
    for (const w of this.wheels) w.rotation.x += dist / 0.36;
    this.door.rotation.y = -doorOpen * 1.15;
    this.beams.forEach((b, i) => b.set(headlights * 0.9, 1));
    this.spot.intensity = headlights * LIGHT.carSpot;
    this.group.updateMatrixWorld(true);
  }

  /** World position next to the driver door. */
  doorPoint(out: THREE.Vector3): THREE.Vector3 {
    return this.group.localToWorld(out.set(1.3, 0, -0.3));
  }
}
