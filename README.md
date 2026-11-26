# Duration extended: a 30-second amphitheatre concert

A short browser game: a car drives into a university amphitheatre, "Maître DJ" walks to the lecturer's desk, and when he starts mixing your own MP4 plays on the big screen and the room becomes a concert.

Stack: Vite + TypeScript + three.js `0.170.0` (pinned). No React, no physics, no CDN.

## Install and run

Requires Node 18 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
```

Useful URL flags: `?debug` (FPS, draw calls, and the live gun-particle count), `?q=low` (chunkier pixels, no bloom, fewer beams, students and confetti, a smaller confetti-gun pool, and a slower chart redraw).

Other scripts: `npm run build` (output in `dist/`), `npm run preview` (serve the build), `npm run typecheck` (strict TypeScript check).

## Replace the MP4

1. Put your file at `public/media/set.mp4` (same name, H.264 + AAC plays everywhere).
2. Playback starts with the show, from `MP4_START_OFFSET_SEC` (0 is the start of the file). `MP4_DROP_SEC` in `src/constants.ts` is the musical drop inside the file, and the show drop uses that same time. The original show drops at 18 s, so a track whose drop is at 0:46 should have its first 28 s cut off.
3. If the file is missing or cannot play, the screen shows an animated blue / violet / amber pattern with a synth kick, and the console prints a warning.

Keep the file reasonably small (under about 50 MB) so it is preloaded before the drop.

## Deploy to GitHub and Vercel

```bash
git init
git add .
git commit -m "Amphitheatre concert"
git branch -M main
git remote add origin https://github.com/<you>/<repo>.git
git push -u origin main
```

On vercel.com choose "Add New... Project", import the repo. Vite is detected automatically (build `npm run build`, output `dist`), so no configuration is needed. Every push redeploys.

GitHub's file limit is 100 MB. If your MP4 is larger, host it elsewhere or use Git LFS.

## What to tweak first (all in `src/constants.ts`)

| Want to change | Constant |
| --- | --- |
| Every time on the clock | `TIMELINE` (car, doors, dj, countdown, drop, endCard) |
| Chunkiness of the pixel look | `PIXEL_SIZE` (1 turns pixelation off) |
| Which part of your MP4 plays, and when the drop hits | `MP4_START_OFFSET_SEC`, `MP4_DROP_SEC` |
| Beam, rim and room light colours | `COLORS.beamBlue`, `beamViolet`, `beamAmber`, `beamHot` |
| Brightness of lights | `LIGHT`, `ROOM_LIGHT`, `BLOOM` |
| Tempo used when the audio analyser reads silence | `BPM` |
| Strobe and laser moments | `STROBE.windows`, `LASER.windows` |
| Camera | `ENABLE_MOVEMENT`, `CAMERA`, `FOV`, `NEAR` |
| Walking | `MOVEMENT` |
| The AFIB chart | `MARKET` and the timeline moments below |
| The teacher | `TEACHER` |
| Crowd | `CROWD`, `QUALITY.studentFill` |
| Hotbar | `INVENTORY`, `ITEMS` |
| Confetti gun | `GUN` |

## The market chart

Until the drop, the projection screen is a fictional **AFIB** chart (`src/scene/MarketScreen.ts`). It is a pure function of the clock:

- From 0 s to `TIMELINE.car.stop` the line falls (drawn red) from `MARKET.start` down to the bottom of the plot.
- It stays on the bottom until `TIMELINE.dj.exit`, then rises (drawn green).
- At `TIMELINE.drop` the level is exactly 1, so the line sits on the top of the plot. Move `TIMELINE.drop` (and the rise start, `TIMELINE.dj.exit`) to change when that happens.
- `MARKET.low` and `MARKET.high` are the prices drawn at the bottom and the top. `MARKET.noise` is the size of the wiggle; it is seeded (`MARKET.seed`) and fades out at the bottom and at the drop.
- In the last `MARKET.athIn` seconds the screen paints **ALL-TIME HIGH**. At the drop the screen brightness eases up and back down once (`MARKET.bump`, `bumpIn`, `bumpOut`). With "Reduce flashing" on, that pulse uses the smaller `bumpSoft` / `bumpOutSoft` values. It is one smooth bump, not a strobe.
- `?q=low` redraws the canvas at `MARKET.hzLow` instead of `MARKET.hz`. The 3-2-1 countdown is a DOM overlay, so it stays on top of the chart. After the drop the screen is the MP4, or the blue/violet fallback if the file is missing.

## The teacher

A generic cartoon lecturer stands to the left of the desk (`TEACHER.x`, `TEACHER.z` in `src/constants.ts`) from the first frame. Change `TEACHER.hair`, `skin`, `cardigan`, `shirt`, `tie`, `trousers`, `frame` and `lens` to restyle them. `scale` changes their size. They are built with the same blocky character helper as Maître DJ (`buildCharacter` in `src/scene/Characters.ts`): hair style `short`, top `shirt`, glasses on.

While the chart falls they sway with a hand on their head. From `TIMELINE.dj.exit` they look up and turn their head toward the DJ (the crowd still watches the DJ, not the teacher). From `TIMELINE.drop` they dance on the same beat as the DJ (`beat` / `beatPhase`). `TEACHER.sway`, `pump`, `nod`, `danceSway` and `lookMax` tune that.

## Controls and safety

- **Desktop:** click the picture to capture the mouse, then look around. WASD or the arrow keys walk. If the browser refuses pointer lock, drag to look instead. The on-screen hint switches to say so.
- **Phone:** the left thumb stick walks, and dragging on the picture looks.
- You can walk the front of the room (from one metre inside the screen wall up to the first tier) and up the centre aisle. The camera steps up with each tier. Circles block the desk, the DJ, the teacher and the car.
- The view stops drifting toward the action while you are walking, and for `MOVEMENT.hintHold` seconds after you stop. Set `ENABLE_MOVEMENT` to `false` for look-only.
- "Reduce flashing" is ON by default: no strobe, the light pulse stays under 3 per second, and the chart's top-of-screen bump is only a soft glow. Turn it off for the strobe bursts and for lights that follow the music's bass.
- Mute button top right. The device pixel ratio is capped at 1.5.

## Inventory and confetti gun

After Start, a one-slot hotbar sits at the bottom centre (bottom-right on a narrow screen, so it stays clear of the lower third and the countdown). Press **1** or click the slot to equip the confetti gun. The same control puts it away. The slot is a button with a pixel icon of the cannon.

- **Desktop:** with the gun equipped, left click fires, and so does Space. A look-drag does not fire: the pointer has to move less than `GUN.dragPx` and the press has to be shorter than `GUN.dragMs`. Firing does not start a look-drag. Esc (which releases pointer lock) leaves the gun equipped.
- **Phone:** the Fire button appears on the right only while the gun is equipped. Dragging on the picture still looks, and the left stick still walks.
- The slot stays locked until `GUN.unlockAt` seconds. It is hidden on the start screen, and it stays up, dimmed, under the end card.
- Each shot spawns `GUN.burstCount` flakes (`GUN.burstLow` on `?q=low`) from a pool of `GUN.poolSize` (`GUN.poolLow` on `?q=low`). They arc with gravity, slow down, spin, fade, and settle on the floor or a tier. `GUN.cooldown` is the gap between shots. Colours are `CONFETTI_COLORS`.
- "Reduce flashing" (default ON) disables the muzzle glow. With it off, one short glow plays per shot. `?q=low` also skips that glow and the nearby students raising their arms (`GUN.cheerRadius`).
- Replay unequips the gun, deletes every flake, and resets the cooldown.

The timed show is still a pure function of the clock. The gun's confetti is the one exception: it moves with `dt`, which is why Replay has to clear it by hand.

To add another item, append an `{ id, label, key }` entry to `ITEMS` and raise `INVENTORY.slots`. The hotbar grows a slot for it. Giving that item a behaviour means handling its id where the confetti gun checks `equippedId`.

## Project layout

```
src/
  constants.ts        all colours, timings, tuning
  main.ts             renderer, wiring, loop
  game/               Timeline (clock), Director (poses everything from t), Mood (light levels), Inventory
  scene/              Room, Doors, Seats, Crowd, Characters (DJ), Teacher, Car, Desk, Lights, Beams, Effects, ConfettiGun, ConfettiBurst, Media, MarketScreen, CameraRig, Post
  audio/Audio.ts      hum, engine, analyser, synth kick, confetti pop
  ui/                 Overlay (all DOM UI), Hotbar, Debug
  util/               math, textures, instancing, path, dispose
```

## Troubleshooting

- **No sound:** audio only starts after the Start click. Check the Mute button and your system volume.
- **Screen shows the blue/violet pattern:** `public/media/set.mp4` is missing or the browser cannot decode it. Re-encode with H.264 + AAC.
- **Video seems out of sync:** set `MP4_DROP_SEC` to the drop time in the file. Playback starts with the show.
- **Low frame rate:** open with `?q=low`, raise `PIXEL_SIZE`, or lower `BLOOM.strength`.
- **Blank page after deploy:** run `npm run build` locally and check the console; `vite.config.ts` uses `base: './'` so it works at any path.
- **`npm install` fails:** use Node 18+, delete `node_modules` and `package-lock.json`, retry.
- **Everything too dark or too bright:** tune `LIGHT.hemi`, `LIGHT.key` and `ROOM_LIGHT` first.
