import './style.css';
import * as THREE from 'three';
import { DEBUG, DESK, FAR, FOV, GUN, MAX_DPR, NEAR, QUALITY, TIMELINE } from './constants';
import { AudioEngine } from './audio/Audio';
import { Director } from './game/Director';
import { Inventory } from './game/Inventory';
import { Timeline } from './game/Timeline';
import { Car } from './scene/Car';
import { CameraRig } from './scene/CameraRig';
import { DJ } from './scene/Characters';
import { Teacher } from './scene/Teacher';
import { Crowd } from './scene/Crowd';
import { Desk } from './scene/Desk';
import { ConfettiBurst } from './scene/ConfettiBurst';
import { ConfettiGun } from './scene/ConfettiGun';
import { Confetti, Lasers } from './scene/Effects';
import { Lights } from './scene/Lights';
import { ScreenMedia } from './scene/Media';
import { MarketScreen } from './scene/MarketScreen';
import { Post } from './scene/Post';
import { Room } from './scene/Room';
import { Seats } from './scene/Seats';
import { Debug } from './ui/Debug';
import { Hotbar } from './ui/Hotbar';
import { Overlay } from './ui/Overlay';
import { disposeTree } from './util/dispose';

const app = document.getElementById('app')!;

// ---- renderer: low internal resolution, stretched with nearest-neighbour by CSS (see style.css)
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.info.autoReset = false;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, NEAR, FAR);
const post = new Post(renderer, scene, camera, 320, 180, QUALITY.bloom);

// ---- world
const room = new Room();
const seats = new Seats();
const crowd = new Crowd(seats.slots);
const desk = new Desk();
const car = new Car();
const dj = new DJ();
const teacher = new Teacher();
const lasers = new Lasers();
const confetti = new Confetti();
const lights = new Lights(scene, new THREE.Vector3(DESK.x, 1.4, DESK.djZ));
const burst = new ConfettiBurst();
scene.add(camera, room.group, seats.group, crowd.group, desk.group, car.group, dj.root, teacher.root, lasers.group, confetti.mesh, burst.mesh);

// ---- systems
const audio = new AudioEngine();
const media = new ScreenMedia();
const market = new MarketScreen();
const ui = new Overlay(document.body);
const tl = new Timeline();
const rig = new CameraRig(camera, renderer.domElement);
const inventory = new Inventory();
const hotbar = new Hotbar(document.getElementById('ui')!, inventory);
const gun = new ConfettiGun(camera, burst, audio, rig, crowd, renderer.domElement);
const refresh = inventory.onChange;
inventory.onChange = () => {
  refresh();
  gun.setEquipped(inventory.equippedId === 'confetti-gun');
};
const director = new Director({
  tl, room, car, dj, teacher, desk, crowd, lights, lasers, confetti, burst, gun, inventory, media, market, audio, ui, rig,
});
const debug = DEBUG ? new Debug(document.body) : null;

director.reduceFlashing = ui.reduceFlashing; // default ON
ui.onReduce = (v) => (director.reduceFlashing = v);
ui.onMute = (m) => {
  audio.setMuted(m);
  media.video.muted = m;
};
let started = false;
ui.onStart = () => {
  ui.hideStart();
  started = true;
  hotbar.setHidden(false);
  audio.unlock(); // must happen inside the click
  media.prime(audio, () => tl.start());
  rig.setEnabled(true);
};
ui.onReplay = () => {
  audio.unlock();
  director.restart();
  media.prime(audio, () => tl.start());
};

function resize(): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const k = Math.min(window.devicePixelRatio || 1, MAX_DPR) / QUALITY.pixelSize;
  const iw = Math.max(2, Math.round(w * k));
  const ih = Math.max(2, Math.round(h * k));
  renderer.setSize(iw, ih, false);
  post.setSize(iw, ih);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  // Follow the file so the musical drop and the show drop stay on the same instant.
  if (media.drivesClock) tl.t = media.showTime;
  else if (tl.running && (media.isFallback || media.video.ended)) tl.update(dt);
  director.update(dt);
  rig.update(dt);
  const playing = started && tl.running && tl.t < TIMELINE.endCard;
  gun.setLive(playing);
  gun.setReduce(director.reduceFlashing);
  hotbar.setHidden(!started);
  hotbar.setDim(started && tl.t >= TIMELINE.endCard);
  hotbar.setLocked(tl.t < GUN.unlockAt);
  gun.update(dt);
  burst.update(dt);
  renderer.info.reset();
  post.render(dt);
  debug?.update(renderer, burst.live);
});

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    renderer.setAnimationLoop(null);
    disposeTree(scene);
    gun.dispose();
    media.dispose();
    market.dispose();
    teacher.dispose();
    post.dispose();
    renderer.dispose();
  });
}

