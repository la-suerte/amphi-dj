import * as THREE from 'three';
import { BPM, DESK, DJ_PATH, MARKET, MOVEMENT, ROOM, TEACHER, TIMELINE as T } from '../constants';
import type { AudioEngine } from '../audio/Audio';
import type { Car } from '../scene/Car';
import type { CameraRig, Solid } from '../scene/CameraRig';
import type { ConfettiBurst } from '../scene/ConfettiBurst';
import type { ConfettiGun } from '../scene/ConfettiGun';
import type { Confetti, Lasers } from '../scene/Effects';
import type { Inventory } from './Inventory';
import type { Crowd } from '../scene/Crowd';
import type { DJ } from '../scene/Characters';
import type { Teacher } from '../scene/Teacher';
import type { Desk } from '../scene/Desk';
import type { Lights } from '../scene/Lights';
import type { MarketScreen } from '../scene/MarketScreen';
import { chartBump } from '../scene/MarketScreen';
import type { ScreenMedia } from '../scene/Media';
import type { Room } from '../scene/Room';
import type { Overlay } from '../ui/Overlay';
import { damp, easeOut, lerpAngle, seg, smooth } from '../util/math';
import { Polyline } from '../util/path';
import { MoodModel } from './Mood';
import type { Timeline } from './Timeline';

export interface Parts {
  tl: Timeline;
  room: Room;
  car: Car;
  dj: DJ;
  teacher: Teacher;
  desk: Desk;
  crowd: Crowd;
  lights: Lights;
  lasers: Lasers;
  confetti: Confetti;
  burst: ConfettiBurst;
  gun: ConfettiGun;
  inventory: Inventory;
  media: ScreenMedia;
  market: MarketScreen;
  audio: AudioEngine;
  ui: Overlay;
  rig: CameraRig;
}

/** Reads the clock and poses every object for this instant. All motion is a function of t, so Replay is just t = 0. */
export class Director {
  reduceFlashing = true;
  private mood = new MoodModel();
  private path = new Polyline(DJ_PATH);
  private fired = new Set<string>();
  private walkS = 0;
  private yaw = 0;
  private lastKick = -1;
  private pos = new THREE.Vector3();
  private tan = new THREE.Vector3();
  private hint = new THREE.Vector3();
  private solids: Solid[] = [
    { x: DESK.x - MOVEMENT.deskOff, z: DESK.z, r: MOVEMENT.deskR },
    { x: DESK.x, z: DESK.z, r: MOVEMENT.deskR },
    { x: DESK.x + MOVEMENT.deskOff, z: DESK.z, r: MOVEMENT.deskR },
    { x: TEACHER.x, z: TEACHER.z, r: MOVEMENT.personR },
    { x: 0, z: 0, r: 0 },
    { x: 0, z: 0, r: 0 },
    { x: 0, z: 0, r: 0 },
  ];

  constructor(private o: Parts) {
    o.dj.root.visible = false;
    o.rig.setSolids(this.solids);
  }

  restart(): void {
    this.o.inventory.unequip();
    this.o.gun.reset();
    this.o.burst.clear();
    this.fired.clear();
    this.walkS = 0;
    this.yaw = 0;
    this.lastKick = -1;
    this.mood.reset();
    this.o.media.reset();
    this.o.market.reset();
    this.o.teacher.reset();
    this.o.rig.reset();
    this.o.tl.restart();
  }

  private once(key: string, cond: boolean, fn: () => void): void {
    if (cond && !this.fired.has(key)) {
      this.fired.add(key);
      fn();
    }
  }

  update(dt: number): void {
    const { tl, room, car, dj, teacher, desk, crowd, lights, lasers, confetti, media, market, audio, ui, rig } = this.o;
    const t = tl.t;
    const m = this.mood.update(t, dt, audio, this.reduceFlashing);
    const since = t - T.drop;

    // ---- car and doors (4-9 s)
    const u = easeOut(seg(t, T.car.start, T.car.stop));
    const head =
      smooth(seg(t, T.car.start - 0.5, T.car.start + 0.5)) *
      (1 - 0.55 * seg(t, T.car.stop, T.car.stop + 1.5)) *
      (1 - seg(t, T.ramp, T.drop - 1));
    room.doors.setOpen(smooth(seg(t, T.doors[0], T.doors[1])));
    car.place(u, head, smooth(seg(t, T.carDoor[0], T.carDoor[1])));
    const driving = t > T.car.start && t < T.car.stop;
    audio.setEngine(driving ? 0.4 + 0.6 * (1 - seg(t, T.car.stop - 1.5, T.car.stop)) : 0, 1 - seg(t, T.car.stop - 2, T.car.stop));
    audio.setHum(1 - seg(t, T.drop - 1, T.drop + 0.3));

    // ---- DJ (9-14 s walk, then mixing, hands up at the drop)
    const walkP = seg(t, T.dj.walkStart, T.dj.walkEnd);
    dj.root.visible = t >= T.dj.exit;
    this.path.at(walkP, this.pos, this.tan);
    dj.root.position.copy(this.pos);
    const faceYaw = walkP < 1 ? Math.atan2(this.tan.x, this.tan.z) : 0;
    this.yaw = lerpAngle(this.yaw, faceYaw, 1 - Math.exp(-dt * 8));
    dj.root.rotation.y = this.yaw;
    this.walkS = damp(this.walkS, walkP > 0 && walkP < 1 ? 1 : 0, 10, dt);
    const raise = seg(t, T.drop, T.drop + 0.5) * (1 - seg(t, T.drop + 2.8, T.drop + 3.6));
    dj.update(dt, t, { walk: this.walkS, mix: seg(t, T.dj.walkEnd - 0.2, T.dj.walkEnd + 0.5), raise, beat: m.beat });
    teacher.update(dt, t, { beat: m.beat, beatPhase: m.beatPhase, djX: dj.root.position.x, djZ: dj.root.position.z });
    this.solids[4].x = dj.root.position.x;
    this.solids[4].z = dj.root.position.z;
    this.solids[4].r = dj.root.visible ? MOVEMENT.personR : 0;
    const cy = Math.cos(car.group.rotation.y);
    const sy = Math.sin(car.group.rotation.y);
    for (const [i, lz] of [[5, -MOVEMENT.carOff], [6, MOVEMENT.carOff]] as const) {
      this.solids[i].x = car.group.position.x + sy * lz;
      this.solids[i].z = car.group.position.z + cy * lz;
      this.solids[i].r = MOVEMENT.carR;
    }
    desk.setAppear(smooth(seg(t, T.dj.equipment, T.dj.equipment + 0.8)));
    desk.update(t, m.beat);

    // ---- crowd: watch the car, then the DJ
    let lx = 0;
    let lz: number = ROOM.frontZ;
    let lw = 0;
    if (t >= T.look.car[0] && t < T.dj.exit) {
      lx = car.group.position.x;
      lz = car.group.position.z;
      lw = 0.9 * smooth(seg(t, T.look.car[0], T.look.car[1]));
    } else if (t >= T.dj.exit) {
      lx = dj.root.position.x;
      lz = dj.root.position.z;
      lw = t < T.drop ? 1 : 0.6;
    }
    crowd.update(t, dt, { beatPhase: m.beatPhase, energy: m.energy, lookX: lx, lookZ: lz, lookW: lw });

    // ---- lights, effects, screen
    lights.update(m, t);
    lasers.update(t, m);
    confetti.update(t);
    room.update(m.beat, m.roomLevel);
    const dropped = t >= T.drop;
    media.updateFallback(t, m.beat);
    if (!dropped) market.update(t);
    const bump = chartBump(t, this.reduceFlashing);
    room.setScreen(dropped ? media.texture : market.texture, (dropped ? 1.1 : MARKET.screen) + bump);
    this.once('drop', dropped, () => media.play());
    if (dropped && media.isFallback && since >= 0) {
      const idx = Math.floor((since * BPM) / 60);
      if (idx !== this.lastKick && t < T.endCard + 3) {
        this.lastKick = idx;
        audio.kick();
      }
    }
    audio.setFade(1 - seg(t, T.endCard + 0.5, T.endCard + 3.5));
    this.once('stop', t >= T.endCard + 3.8, () => media.pause());

    // ---- camera hints (the player can always override by dragging)
    if (t >= 4.3 && t < 8.8) rig.setHint(this.hint.copy(car.group.position).setY(0.9));
    else if (t >= 9.6 && t < 13.8) rig.setHint(this.hint.copy(dj.root.position).setY(1.4));
    else if (t >= 14) rig.setHint(this.hint.set(-1.5, 2.6, -7.2));
    else rig.setHint(null);

    // ---- overlay
    ui.setTitle(smooth(seg(t, T.titleIn[0], T.titleIn[1])) * (1 - smooth(seg(t, T.titleOut[0], T.titleOut[1]))));
    const n = t >= T.countdown && t < T.countdown + 3 ? 3 - Math.floor(t - T.countdown) : null;
    ui.setCountdown(n);
    ui.setLowerThird(t >= T.lowerThird[0] && t < T.lowerThird[1]);
    ui.setEnd(smooth(seg(t, T.endCard, T.endCard + 1.2)));
  }
}
