import * as THREE from 'three';
import { COLORS } from '../constants';
import { canvasTexture, hex, mulberry } from '../util/textures';
import { lerp } from '../util/math';

const box = new THREE.BoxGeometry(1, 1, 1);
type Mat = THREE.Material | THREE.Material[];

function part(mat: Mat, w: number, h: number, d: number, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(box, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  return m;
}

/** Flat 32x32 face: ginger brows, trimmed beard, amused smirk. Generic cartoon features. */
function faceTexture(): THREE.CanvasTexture {
  const ginger = hex(COLORS.djHair);
  return canvasTexture(32, 32, (g) => {
    g.fillStyle = hex(COLORS.skin);
    g.fillRect(0, 0, 32, 32);
    g.fillStyle = ginger;
    g.fillRect(0, 0, 32, 5);
    g.fillRect(0, 5, 4, 12);
    g.fillRect(28, 5, 4, 12);
    g.fillRect(2, 17, 28, 15);
    g.fillStyle = hex(COLORS.skinShade);
    g.fillRect(15, 14, 3, 4);
    g.fillStyle = '#7a2f22';
    g.fillRect(11, 22, 10, 2);
    g.fillRect(21, 21, 2, 2);
    g.fillRect(23, 20, 2, 2);
    g.fillStyle = '#ffffff';
    g.fillRect(7, 11, 6, 4);
    g.fillRect(19, 11, 6, 4);
    g.fillStyle = '#2a1a12';
    g.fillRect(10, 12, 3, 3);
    g.fillRect(22, 12, 3, 3);
    g.fillStyle = ginger;
    g.fillRect(6, 8, 7, 2);
    g.fillRect(19, 6, 7, 2);
  });
}

/** Black denim with small white speckles and a few tiny stars. */
function speckleTexture(): THREE.CanvasTexture {
  return canvasTexture(64, 64, (g) => {
    g.fillStyle = hex(COLORS.djJacket);
    g.fillRect(0, 0, 64, 64);
    const r = mulberry(11);
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 110; i++) g.fillRect(Math.floor(r() * 64), Math.floor(r() * 64), r() < 0.2 ? 2 : 1, r() < 0.2 ? 2 : 1);
    for (let i = 0; i < 8; i++) {
      const x = 2 + Math.floor(r() * 60);
      const y = 2 + Math.floor(r() * 60);
      g.fillRect(x - 1, y, 3, 1);
      g.fillRect(x, y - 1, 1, 3);
    }
  });
}

export interface CharacterOptions {
  skin: number;
  hair: number;
  hairStyle: 'quiff' | 'short';
  top: 'hoodie' | 'shirt';
  topColor: number;
  outerColor: number;
  outerMap?: THREE.Texture;
  trousers: number;
  shoes: number;
  face: THREE.Texture;
  glasses: boolean;
  frame: number;
  lens: number;
  lensOpacity: number;
  tie: number;
  scale: number;
}

export interface CharacterRig {
  root: THREE.Group;
  bob: THREE.Group;
  head: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  faceMat: THREE.MeshLambertMaterial;
}

/** Blocky big-headed character. Front is local +Z. The hoodie + quiff path matches the original DJ. */
export function buildCharacter(o: CharacterOptions): CharacterRig {
  const skin = new THREE.MeshLambertMaterial({ color: o.skin });
  const hair = new THREE.MeshLambertMaterial({ color: o.hair });
  const outer = new THREE.MeshLambertMaterial(o.outerMap ? { map: o.outerMap } : { color: o.outerColor });
  const cloth = new THREE.MeshLambertMaterial({ color: o.topColor });
  const pants = new THREE.MeshLambertMaterial({ color: o.trousers });
  const shoe = new THREE.MeshLambertMaterial({ color: o.shoes });
  const faceMat = new THREE.MeshLambertMaterial({ map: o.face });
  const root = new THREE.Group();
  const bob = new THREE.Group();
  const head = new THREE.Group();
  const legL = new THREE.Group();
  const legR = new THREE.Group();
  const armL = new THREE.Group();
  const armR = new THREE.Group();

  head.position.set(0, 1.78, 0);
  head.add(part([skin, skin, hair, skin, faceMat, hair], 0.64, 0.64, 0.64));
  if (o.hairStyle === 'quiff') {
    head.add(
      part(hair, 0.68, 0.14, 0.68, 0, 0.38, 0),
      part(hair, 0.68, 0.34, 0.06, 0, 0.12, -0.33),
      part(hair, 0.6, 0.18, 0.08, 0, -0.26, 0.33),
      part(hair, 0.04, 0.3, 0.5, -0.33, -0.05, 0.05),
      part(hair, 0.04, 0.3, 0.5, 0.33, -0.05, 0.05),
    );
    const quiff = part(hair, 0.5, 0.2, 0.3, 0, 0.52, 0.16);
    quiff.rotation.x = -0.35;
    head.add(quiff);
  } else {
    head.add(
      part(hair, 0.68, 0.18, 0.66, 0, 0.36, -0.02),
      part(hair, 0.66, 0.2, 0.1, 0, 0.16, -0.32),
      part(hair, 0.1, 0.16, 0.42, -0.32, 0.1, -0.02),
      part(hair, 0.1, 0.16, 0.42, 0.32, 0.1, -0.02),
    );
  }
  if (o.glasses) {
    const frame = new THREE.MeshLambertMaterial({ color: o.frame });
    const lens = new THREE.MeshLambertMaterial({ color: o.lens, transparent: true, opacity: o.lensOpacity });
    head.add(
      part(frame, 0.22, 0.14, 0.04, -0.13, 0.04, 0.34),
      part(frame, 0.22, 0.14, 0.04, 0.13, 0.04, 0.34),
      part(lens, 0.16, 0.09, 0.02, -0.13, 0.04, 0.36),
      part(lens, 0.16, 0.09, 0.02, 0.13, 0.04, 0.36),
      part(frame, 0.08, 0.035, 0.04, 0, 0.07, 0.34),
    );
  }

  if (o.top === 'hoodie') {
    bob.add(
      part(cloth, 0.62, 0.7, 0.36, 0, 1.1, 0),
      part(outer, 0.66, 0.7, 0.08, 0, 1.1, -0.19),
      part(outer, 0.2, 0.7, 0.08, -0.23, 1.1, 0.19),
      part(outer, 0.2, 0.7, 0.08, 0.23, 1.1, 0.19),
      part(cloth, 0.46, 0.14, 0.3, 0, 1.5, -0.05),
    );
  } else {
    const tie = new THREE.MeshLambertMaterial({ color: o.tie });
    bob.add(
      part(cloth, 0.58, 0.7, 0.32, 0, 1.1, 0.02),
      part(outer, 0.66, 0.68, 0.1, 0, 1.08, -0.18),
      part(outer, 0.16, 0.68, 0.32, -0.26, 1.08, 0.02),
      part(outer, 0.16, 0.68, 0.32, 0.26, 1.08, 0.02),
      part(tie, 0.08, 0.42, 0.03, 0, 1.02, 0.19),
      part(tie, 0.12, 0.1, 0.04, 0, 1.28, 0.19),
      part(cloth, 0.16, 0.1, 0.06, -0.1, 1.42, 0.16),
      part(cloth, 0.16, 0.1, 0.06, 0.1, 1.42, 0.16),
    );
  }
  bob.add(head);
  for (const [arm, s] of [[armL, -1], [armR, 1]] as const) {
    arm.position.set(s * 0.4, 1.42, 0);
    arm.add(part(outer, 0.18, 0.62, 0.18, 0, -0.3, 0), part(skin, 0.16, 0.14, 0.16, 0, -0.68, 0));
    bob.add(arm);
  }
  for (const [leg, s] of [[legL, -1], [legR, 1]] as const) {
    leg.position.set(s * 0.16, 0.75, 0);
    leg.add(part(pants, 0.24, 0.7, 0.26, 0, -0.35, 0), part(shoe, 0.26, 0.12, 0.36, 0, -0.72, 0.05));
    root.add(leg);
  }
  root.add(bob);
  root.scale.setScalar(o.scale);
  return { root, bob, head, legL, legR, armL, armR, faceMat };
}

export interface DJPose {
  walk: number;
  mix: number;
  raise: number;
  beat: number;
}

/** "Maître DJ": same blocky cartoon as before. Front is local +Z. */
export class DJ {
  readonly root: THREE.Group;
  private bob: THREE.Group;
  private head: THREE.Group;
  private legL: THREE.Group;
  private legR: THREE.Group;
  private armL: THREE.Group;
  private armR: THREE.Group;
  private phase = 0;

  constructor() {
    const rig = buildCharacter({
      skin: COLORS.skin,
      hair: COLORS.djHair,
      hairStyle: 'quiff',
      top: 'hoodie',
      topColor: COLORS.djHoodie,
      outerColor: COLORS.djJacket,
      outerMap: speckleTexture(),
      trousers: COLORS.trousers,
      shoes: COLORS.shoes,
      face: faceTexture(),
      glasses: false,
      frame: 0,
      lens: 0,
      lensOpacity: 1,
      tie: 0,
      scale: 0.9,
    });
    this.root = rig.root;
    this.bob = rig.bob;
    this.head = rig.head;
    this.legL = rig.legL;
    this.legR = rig.legR;
    this.armL = rig.armL;
    this.armR = rig.armR;
  }

  update(dt: number, t: number, p: DJPose): void {
    this.phase += dt * p.walk * 6.5;
    const sw = Math.sin(this.phase) * p.walk;
    this.legL.rotation.x = sw * 0.65;
    this.legR.rotation.x = -sw * 0.65;
    const up = -2.5 + p.beat * 0.35;
    const baseL = lerp(-sw * 0.55, -1.1 + Math.sin(t * 7.3) * 0.07, p.mix);
    const baseR = lerp(sw * 0.55, -1.1 + Math.sin(t * 6.1 + 1) * 0.07, p.mix);
    this.armL.rotation.x = lerp(baseL, up, p.raise);
    this.armR.rotation.x = lerp(baseR, up, p.raise);
    this.armL.rotation.z = -0.2 * p.raise;
    this.armR.rotation.z = 0.2 * p.raise;
    this.bob.position.y = Math.abs(Math.sin(this.phase)) * 0.04 * p.walk + p.beat * 0.03 * p.mix;
    this.head.rotation.x = p.beat * 0.12;
    this.head.rotation.z = Math.sin(t * 1.3) * 0.04;
  }
}
