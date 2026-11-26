import * as THREE from 'three';
import { COLORS, DESK } from '../constants';
import { canvasTexture, hex } from '../util/textures';

function box(mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

/** Lecturer's desk with an "AFIB" banner; the generic DJ controller and laptop pop in via setAppear(). */
export class Desk {
  readonly group = new THREE.Group();
  private gear = new THREE.Group();
  private leds: { mat: THREE.MeshBasicMaterial; base: THREE.Color; phase: number }[] = [];

  constructor() {
    const wood = new THREE.MeshLambertMaterial({ color: COLORS.deskWood });
    const { x, z } = DESK;
    this.group.add(
      box(wood, 3, 0.08, 1, x, 0.95, z),
      box(wood, 3, 0.9, 0.06, x, 0.5, z + 0.47),
      box(wood, 0.06, 0.9, 1, x - 1.47, 0.5, z),
      box(wood, 0.06, 0.9, 1, x + 1.47, 0.5, z),
    );
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 0.55),
      new THREE.MeshLambertMaterial({
        map: canvasTexture(104, 22, (g) => {
          g.fillStyle = hex(COLORS.concertBg);
          g.fillRect(0, 0, 104, 22);
          g.fillStyle = hex(COLORS.ledOrange);
          g.font = 'bold 18px Arial, sans-serif';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText('AFIB', 52, 12);
        }),
      }),
    );
    banner.position.set(x, 0.52, z + 0.505);
    this.group.add(banner);

    // gear (positions relative to the desk top centre)
    this.gear.position.set(x, 0.99, z);
    const dark = new THREE.MeshLambertMaterial({ color: COLORS.deskGear });
    const mid = new THREE.MeshLambertMaterial({ color: COLORS.deskGearLight });
    this.gear.add(box(dark, 1.1, 0.07, 0.5, 0.1, 0.035, -0.3));
    for (const jx of [-0.2, 0.4]) {
      const jog = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 12), mid);
      jog.position.set(jx, 0.08, -0.3);
      this.gear.add(jog);
    }
    for (let i = 0; i < 8; i++) {
      const orange = i % 2 === 0;
      const base = new THREE.Color(orange ? COLORS.ledOrange : COLORS.ledBlue);
      const mat = new THREE.MeshBasicMaterial({ color: base.clone() });
      this.leds.push({ mat, base, phase: i * 0.8 });
      this.gear.add(box(mat, 0.06, 0.02, 0.04, -0.35 + i * 0.1, 0.08, -0.12));
    }
    for (let i = 0; i < 4; i++) this.gear.add(box(mid, 0.03, 0.03, 0.14, 0.05 + i * 0.12, 0.08, -0.42));
    // laptop: screen faces the DJ (towards -z), back faces the audience
    const silver = new THREE.MeshLambertMaterial({ color: COLORS.laptopLid });
    this.gear.add(box(silver, 0.6, 0.03, 0.4, -1.0, 0.015, -0.3));
    const lid = box(silver, 0.6, 0.4, 0.02, -1.0, 0.2, -0.1);
    lid.rotation.x = 0.3;
    this.gear.add(lid);
    this.group.add(this.gear);
    this.setAppear(0);
  }

  setAppear(a: number): void {
    this.gear.visible = a > 0.001;
    this.gear.scale.setScalar(Math.max(0.001, a));
  }

  update(t: number, beat: number): void {
    for (const l of this.leds) {
      const k = 0.5 + 1.6 * beat * (0.5 + 0.5 * Math.sin(l.phase + t * 6));
      l.mat.color.copy(l.base).multiplyScalar(k);
    }
  }
}
