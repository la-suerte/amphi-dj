import * as THREE from 'three';
import { COLORS, ROOM, DOORS, SCREEN, TIERS, tierY, rowZ } from '../constants';
import { canvasTexture, hex, mulberry } from '../util/textures';
import { instancedBox, put } from '../util/instancing';
import { Doors } from './Doors';

function oakTexture(): THREE.CanvasTexture {
  const rnd = mulberry(3);
  const base = new THREE.Color(COLORS.wallPanel);
  // 4 vertical slats of 0.2 m per tile; UVs on wall shapes are in metres.
  return canvasTexture(32, 32, (g) => {
    for (let i = 0; i < 4; i++) {
      const c = base.clone().multiplyScalar(0.9 + rnd() * 0.2);
      g.fillStyle = '#' + c.getHexString();
      g.fillRect(i * 8, 0, 8, 32);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(i * 8, 0, 1, 32);
    }
  }, [1.25, 0.125]);
}

function carpetTexture(): THREE.CanvasTexture {
  const rnd = mulberry(5);
  const base = new THREE.Color(COLORS.carpet);
  return canvasTexture(16, 16, (g) => {
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        g.fillStyle = '#' + base.clone().multiplyScalar(0.93 + rnd() * 0.14).getHexString();
        g.fillRect(x, y, 1, 1);
      }
  }, [36, 16]);
}

function ceilingTexture(): THREE.CanvasTexture {
  return canvasTexture(32, 32, (g) => {
    g.fillStyle = hex(COLORS.offWhite);
    g.fillRect(0, 0, 32, 32);
    g.fillStyle = '#d3d0c8';
    g.fillRect(0, 0, 32, 1);
    g.fillRect(0, 0, 1, 32);
  }, [(ROOM.halfW * 2) / 0.6, (ROOM.backZ - ROOM.frontZ) / 0.6]);
}

function rectShape(w: number, h: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0).lineTo(w / 2, 0).lineTo(w / 2, h).lineTo(-w / 2, h).closePath();
  return s;
}

/** Walls, floor, tiers, ceiling with track spots, speakers, projection screen and the world outside the doors. */
export class Room {
  readonly group = new THREE.Group();
  readonly doors = new Doors();
  private screenMat: THREE.MeshBasicMaterial;
  private idleMap: THREE.CanvasTexture;
  private cones: THREE.Mesh[] = [];
  private lensMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  constructor() {
    const W = ROOM.halfW * 2;
    const L = ROOM.backZ - ROOM.frontZ;
    const midZ = (ROOM.frontZ + ROOM.backZ) / 2;
    const wallMat = new THREE.MeshLambertMaterial({ map: oakTexture() });
    const carpetMat = new THREE.MeshLambertMaterial({ map: carpetTexture() });

    // front wall with two door notches
    const fs = new THREE.Shape();
    const a = DOORS.cx - DOORS.halfW;
    const b = DOORS.cx + DOORS.halfW;
    const dh = DOORS.height;
    fs.moveTo(-ROOM.halfW, 0).lineTo(-b, 0).lineTo(-b, dh).lineTo(-a, dh).lineTo(-a, 0);
    fs.lineTo(a, 0).lineTo(a, dh).lineTo(b, dh).lineTo(b, 0).lineTo(ROOM.halfW, 0);
    fs.lineTo(ROOM.halfW, ROOM.height).lineTo(-ROOM.halfW, ROOM.height).closePath();
    const front = new THREE.Mesh(new THREE.ShapeGeometry(fs), wallMat);
    front.position.z = ROOM.frontZ;
    const back = new THREE.Mesh(new THREE.ShapeGeometry(rectShape(W, ROOM.height)), wallMat);
    back.position.z = ROOM.backZ;
    back.rotation.y = Math.PI;
    const left = new THREE.Mesh(new THREE.ShapeGeometry(rectShape(L, ROOM.height)), wallMat);
    left.position.set(-ROOM.halfW, 0, midZ);
    left.rotation.y = Math.PI / 2;
    const right = new THREE.Mesh(new THREE.ShapeGeometry(rectShape(L, ROOM.height)), wallMat);
    right.position.set(ROOM.halfW, 0, midZ);
    right.rotation.y = -Math.PI / 2;
    this.group.add(front, back, left, right);

    // front floor + tiers (each tier is a solid block up to the floor level of its row; the last one is the camera platform)
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, rowZ(0) - 0.5 - ROOM.frontZ), carpetMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, (ROOM.frontZ + rowZ(0) - 0.5) / 2);
    this.group.add(floor);
    for (let r = 0; r <= TIERS.rows; r++) {
      const h = tierY(r);
      const z0 = rowZ(r) - 0.5;
      const z1 = r === TIERS.rows ? ROOM.backZ : rowZ(r) + 0.5;
      const t = new THREE.Mesh(new THREE.BoxGeometry(W, h, z1 - z0), carpetMat);
      t.position.set(0, h / 2, (z0 + z1) / 2);
      this.group.add(t);
    }

    // ceiling + two rows of black track spotlights
    const ceil = new THREE.Mesh(
      new THREE.PlaneGeometry(W, L),
      new THREE.MeshLambertMaterial({ map: ceilingTexture() }),
    );
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, ROOM.height, midZ);
    this.group.add(ceil);
    this.buildTrackLights();

    this.buildSpeakers();

    // screen: frame + plane (map is swapped by setScreen)
    this.idleMap = canvasTexture(4, 4, (g) => {
      g.fillStyle = hex(COLORS.offWhite);
      g.fillRect(0, 0, 4, 4);
    });
    this.screenMat = new THREE.MeshBasicMaterial({ map: this.idleMap });
    this.screenMat.color.setScalar(0.55);
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(SCREEN.w + 0.3, SCREEN.h + 0.3, 0.06),
      new THREE.MeshLambertMaterial({ color: 0xdad7cf }),
    );
    frame.position.set(0, SCREEN.y, ROOM.frontZ + 0.04);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), this.screenMat);
    screen.position.set(0, SCREEN.y, ROOM.frontZ + 0.08);
    this.group.add(frame, screen);

    // the world outside the doors
    const sky = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 40),
      new THREE.MeshBasicMaterial({ color: COLORS.outsideBackdrop, fog: false }),
    );
    sky.position.set(0, 12, ROOM.frontZ - 30);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 40),
      new THREE.MeshBasicMaterial({ color: COLORS.outsideGround, fog: false }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, 0, ROOM.frontZ - 20);
    this.group.add(sky, ground, this.doors.group);
  }

  private buildTrackLights(): void {
    const black = new THREE.MeshLambertMaterial({ color: COLORS.spotFixture });
    const rows = [-4, 2.5];
    const perRow = 9;
    const fixtures = instancedBox(black, rows.length * perRow);
    const lensGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.02, 8);
    const lenses = new THREE.InstancedMesh(lensGeo, this.lensMat, rows.length * perRow);
    lenses.frustumCulled = false;
    const tilt = -(Math.PI / 2 + 0.6); // fixtures aim down and towards the screen
    const tip = new THREE.Vector3();
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler(tilt, 0, 0);
    let k = 0;
    for (const z of rows) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(14, 0.08, 0.12), black);
      rail.position.set(0, ROOM.height - 0.12, z);
      this.group.add(rail);
      for (let i = 0; i < perRow; i++) {
        const x = -6.4 + i * 1.6;
        put(fixtures, k, x, ROOM.height - 0.3, z, 0.18, 0.24, 0.18, tilt, 0, 0);
        tip.set(0, 0.13, 0).applyEuler(e).add(new THREE.Vector3(x, ROOM.height - 0.3, z));
        m.compose(tip, q.setFromEuler(e), new THREE.Vector3(1, 1, 1));
        lenses.setMatrixAt(k, m);
        k++;
      }
    }
    this.group.add(fixtures, lenses);
  }

  private buildSpeakers(): void {
    const mat = new THREE.MeshLambertMaterial({ color: COLORS.speaker });
    const coneMat = new THREE.MeshLambertMaterial({ color: 0x3b3d45 });
    for (const s of [-1, 1]) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.0, 0.5), mat);
      box.position.set(s * 5.4, 6.2, ROOM.frontZ + 0.25);
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 12), coneMat);
      cone.rotation.x = Math.PI / 2;
      cone.position.set(s * 5.4, 6.0, ROOM.frontZ + 0.53);
      this.cones.push(cone);
      this.group.add(box, cone);
    }
  }

  /** map = null shows the plain white projection screen. level multiplies the brightness. */
  setScreen(map: THREE.Texture | null, level: number): void {
    const m = map ?? this.idleMap;
    if (this.screenMat.map !== m) this.screenMat.map = m;
    this.screenMat.color.setScalar(level);
  }

  update(beat: number, roomLevel: number): void {
    for (const c of this.cones) c.scale.y = 1 + beat * 0.9;
    this.lensMat.color.setRGB(1, 0.95, 0.8).multiplyScalar(0.15 + 1.2 * roomLevel);
  }
}
