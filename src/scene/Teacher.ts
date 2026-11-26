import * as THREE from 'three';
import { TEACHER as C, TIMELINE as T } from '../constants';
import { buildCharacter } from './Characters';
import { canvasTexture, hex } from '../util/textures';
import { clamp, damp, lerp, seg, smooth } from '../util/math';

function face(smile: boolean): THREE.CanvasTexture {
  return canvasTexture(32, 32, (g) => {
    g.fillStyle = hex(C.skin);
    g.fillRect(0, 0, 32, 32);
    g.fillStyle = hex(C.hair);
    g.fillRect(0, 0, 32, 4);
    g.fillStyle = '#3a2a22';
    g.fillRect(6, 11, 6, 3);
    g.fillRect(20, 11, 6, 3);
    g.fillStyle = '#1a120e';
    g.fillRect(8, 12, 3, 2);
    g.fillRect(22, 12, 3, 2);
    g.fillStyle = hex(C.skinShade);
    g.fillRect(14, 15, 4, 3);
    g.fillStyle = smile ? '#8a4038' : '#6a4038';
    if (smile) {
      g.fillRect(11, 21, 10, 2);
      g.fillRect(10, 20, 2, 2);
      g.fillRect(20, 20, 2, 2);
    } else {
      g.fillRect(11, 23, 10, 2);
      g.fillRect(10, 22, 2, 2);
      g.fillRect(20, 22, 2, 2);
    }
    g.fillStyle = hex(C.hair);
    g.fillRect(5, smile ? 8 : 9, 7, 2);
    g.fillRect(20, smile ? 8 : 9, 7, 2);
    if (!smile) {
      g.fillRect(5, 8, 4, 1);
      g.fillRect(23, 8, 4, 1);
    }
  });
}

export interface TeacherState {
  beat: number;
  beatPhase: number;
  djX: number;
  djZ: number;
}

/** Lecturer beside the desk: worried while the chart falls, then dancing on the drop. */
export class Teacher {
  readonly root: THREE.Group;
  private bob: THREE.Group;
  private head: THREE.Group;
  private armL: THREE.Group;
  private armR: THREE.Group;
  private faceMat: THREE.MeshLambertMaterial;
  private concern: THREE.CanvasTexture;
  private smile: THREE.CanvasTexture;
  private headYaw = 0;

  constructor() {
    this.concern = face(false);
    this.smile = face(true);
    const rig = buildCharacter({
      skin: C.skin,
      hair: C.hair,
      hairStyle: 'short',
      top: 'shirt',
      topColor: C.shirt,
      outerColor: C.cardigan,
      trousers: C.trousers,
      shoes: C.shoes,
      face: this.concern,
      glasses: true,
      frame: C.frame,
      lens: C.lens,
      lensOpacity: C.lensOpacity,
      tie: C.tie,
      scale: C.scale,
    });
    this.root = rig.root;
    this.bob = rig.bob;
    this.head = rig.head;
    this.armL = rig.armL;
    this.armR = rig.armR;
    this.faceMat = rig.faceMat;
    this.root.position.set(C.x, 0, C.z);
    this.root.rotation.y = C.yaw;
  }

  reset(): void {
    this.headYaw = 0;
    this.faceMat.map = this.concern;
  }

  dispose(): void {
    this.concern.dispose();
    this.smile.dispose();
  }

  update(dt: number, t: number, s: TeacherState): void {
    const worry = 1 - smooth(seg(t, T.dj.exit, T.dj.exit + C.relief));
    const dance = smooth(seg(t, T.drop, T.drop + C.danceIn));
    const pleased = t >= T.dj.exit ? this.smile : this.concern;
    if (this.faceMat.map !== pleased) this.faceMat.map = pleased;

    const sway = Math.sin(t * C.swayHz);
    const groove = Math.sin(s.beatPhase * Math.PI * 2);
    this.bob.rotation.z = sway * C.sway * (0.35 + 0.65 * worry) + dance * groove * C.danceSway;
    this.bob.position.y = dance * Math.abs(groove) * 0.05;

    const pulse = (ph: number) => Math.pow(1 - ph, 2);
    const hang = 0.12;
    const idleL = lerp(sway * 0.15, hang, 1 - worry);
    const idleR = lerp(C.worryArmX, hang, 1 - worry);
    this.armL.rotation.x = lerp(idleL, -0.45 - pulse((s.beatPhase + 0.5) % 1) * C.pump, dance);
    this.armR.rotation.x = lerp(idleR, -0.45 - pulse(s.beatPhase) * C.pump, dance);
    this.armL.rotation.z = dance * 0.15;
    this.armR.rotation.z = lerp(C.worryArmZ * worry, -0.15, dance);
    this.armL.rotation.y = 0;
    this.armR.rotation.y = worry * 0.35;

    const dx = s.djX - C.x;
    const dz = s.djZ - C.z;
    const glance = t >= T.dj.exit ? clamp(Math.atan2(dx, dz), -C.lookMax, C.lookMax) : 0;
    this.headYaw = damp(this.headYaw, glance * (1 - dance * 0.55), 6, dt);
    const up = -C.lookUp * (1 - worry) * (1 - dance * 0.35);
    const nod = dance * (s.beat * C.nod - 0.06);
    this.head.rotation.x = C.worryPitch * worry + up + nod;
    this.head.rotation.y = this.headYaw;
    this.head.rotation.z = sway * 0.06 * worry + dance * groove * 0.08;
  }
}
