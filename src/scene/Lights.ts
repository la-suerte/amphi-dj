import * as THREE from 'three';
import { COLORS, LIGHT, QUALITY } from '../constants';
import { Beam } from './Beams';
import type { Mood } from '../types';
import { clamp, lerp } from '../util/math';

interface Rig {
  beam: Beam;
  kind: 'v' | 'ceil';
  base: number; // main angle (radians)
  psi: number; // tilt towards the audience for "v" beams
  amp: number; // sweep amplitude
  speed: number;
  phase: number;
}

/** House lights, DJ rim light, and the festival beam rig (V-fan from the floor + crossing beams from a truss). */
export class Lights {
  readonly group = new THREE.Group();
  private hemi = new THREE.HemisphereLight(0xc8d0ee, 0x3a3026, 0);
  private keys: THREE.DirectionalLight[] = [];
  private rim = new THREE.SpotLight(COLORS.beamAmber, 0, 0, 0.75, 0.7, 2);
  private fill = new THREE.PointLight(COLORS.beamBlue, 0, 0, 2);
  private rigs: Rig[] = [];
  private fog = new THREE.FogExp2(COLORS.concertBg, 0);
  private bgPre = new THREE.Color(COLORS.preShowBg);
  private bgConcert = new THREE.Color(COLORS.concertBg);
  private bg = new THREE.Color();
  private dir = new THREE.Vector3();

  constructor(private scene: THREE.Scene, djTarget: THREE.Vector3) {
    scene.background = this.bg.copy(this.bgPre);
    scene.fog = this.fog; // always present, density 0 until the haze ramps up (avoids shader recompiles)
    this.group.add(this.hemi);
    for (const [x, z] of [[-4, 2], [4, -2]]) {
      const d = new THREE.DirectionalLight(0xfff1dc, 0);
      d.position.set(x, 8, z);
      this.keys.push(d);
      this.group.add(d);
    }
    this.rim.position.set(1.2, 3.4, -9.3);
    this.rim.target.position.copy(djTarget);
    this.fill.position.set(0, 2.6, -3.4);
    this.group.add(this.rim, this.rim.target, this.fill);
    this.buildRigs();
    scene.add(this.group);
  }

  private buildRigs(): void {
    const fix = new THREE.MeshLambertMaterial({ color: COLORS.spotFixture });
    const truss = new THREE.Mesh(new THREE.BoxGeometry(15, 0.18, 0.18), fix);
    truss.position.set(0, 7.4, -8.6);
    this.group.add(truss);
    const s = QUALITY.beamScale;
    const col = (i: number) => (i % 3 === 2 ? COLORS.beamAmber : i % 2 ? COLORS.beamViolet : COLORS.beamBlue);

    const nC = Math.max(4, Math.round(8 * s));
    for (let i = 0; i < nC; i++) {
      const x = lerp(-5.5, 5.5, i / (nC - 1));
      this.add('ceil', new THREE.Vector3(x, 7.25, -8.6), col(i), -x * 0.06, 0, 0.35, 0.5 + i * 0.05, i * 0.9, 1.6, fix);
    }
    const nV = Math.max(3, Math.round(6 * s));
    for (const side of [-1, 1])
      for (let i = 0; i < nV; i++) {
        const color = i === 0 ? COLORS.beamAmber : i % 2 ? COLORS.beamViolet : COLORS.beamBlue;
        const base = side * (0.12 + (i * 0.85) / (nV - 1));
        this.add('v', new THREE.Vector3(side * (0.3 + i * 0.45), 0.12, -8.7), color, base, 0.42, 0.12, 0.6, i * 0.7 + (side > 0 ? 0.5 : 0), 1.25, fix);
      }
  }

  private add(kind: Rig['kind'], origin: THREE.Vector3, color: number, base: number, psi: number, amp: number, speed: number, phase: number, radius: number, fix: THREE.Material): void {
    const beam = new Beam(color, LIGHT.beamLength, radius);
    beam.root.position.copy(origin);
    const fx = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.38), fix);
    fx.position.copy(origin);
    this.group.add(beam.root, fx);
    this.rigs.push({ beam, kind, base, psi, amp, speed, phase });
  }

  update(m: Mood, t: number): void {
    const lvl = m.beamLevel;
    this.hemi.intensity = LIGHT.hemi * m.roomLevel + LIGHT.hemiConcert * lvl + m.strobe * LIGHT.strobeBoost;
    for (const k of this.keys) k.intensity = LIGHT.key * m.roomLevel;
    this.rim.intensity = LIGHT.rim * m.rim * (0.7 + 0.3 * m.beat);
    this.fill.intensity = LIGHT.fill * lvl * (0.6 + 0.4 * m.beat);

    for (const r of this.rigs) {
      const sw = Math.sin(t * r.speed + r.phase) * r.amp;
      if (r.kind === 'v') {
        const phi = r.base + sw * (r.base < 0 ? -1 : 1);
        this.dir.set(Math.sin(phi), Math.cos(phi) * Math.cos(r.psi), Math.cos(phi) * Math.sin(r.psi));
      } else {
        const a = r.base + sw;
        const e = -0.38 + Math.sin(t * 0.7 + r.phase) * 0.08;
        this.dir.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
      }
      r.beam.aim(this.dir);
      r.beam.set(lvl * (0.55 + 0.45 * m.beat), 0.6 + m.beat);
    }

    this.fog.density = LIGHT.fogMax * m.haze;
    this.bg.lerpColors(this.bgPre, this.bgConcert, clamp(m.haze));
  }
}
