# Cloudharbour — Island Ring Rally

![make.fun](https://make.fun/badge/best-flight-game-20261126-0057.svg)
![rank](https://make.fun/badge/best-flight-game-20261126-0057/Shanumameyra/best-flight-game/rank.svg)
![reward](https://make.fun/badge/best-flight-game-20261126-0057/Shanumameyra/best-flight-game/reward.svg)

A complete, original flight game for the make.fun bounty
[Make the best flight game](https://make.fun/bounty/best-flight-game-20261126-0057).
It runs in a desktop browser from static files with no network request, played with
keyboard and mouse.

## The game

You fly a little red-and-white prop plane over a golden-hour tropical archipelago
in a chase view: sea glittering below, islands and a smoking volcano ahead, clouds
drifting past. Thread all 12 glowing rings, mind your fuel (every ring refuels you),
dodge hot-air balloons and storm cells, then line up on the runway and land gently
to finish the sortie. Three legs — Harbour Rings, Volcano Pass, Runway Landing —
with a rising challenge, combos for consecutive rings, hull plates for hits, and a
landing bonus for fuel and hull left over.

## Controls

- **Arrows / WASD** — steer and climb / descend (mouse steers too)
- **Shift / click** — boost (fast, thirsty)
- **Q / E** — throttle down / up
- **P** — pause · **R** — restart · **M** — sound on/off

The HUD shows altitude, speed, heading (compass tape), rings, leg, score and
messages; the lit cockpit panel underneath carries an artificial horizon, airspeed
and altimeter dials, throttle, fuel gauge and hull plates. Sound is synthesized
live with WebAudio — no audio files.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

`?seed=N` fixes the course; `?shot=start|play|race|end&seed=1` stages the
screenshot scenes.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library (`vendor/makefun-game.ts`).

## Layout

- `game/index.html` — the page
- `game/src/config.js` — tuning numbers and palette
- `game/src/random.js` — seeded RNG (deterministic course)
- `game/src/world.js` — flight model, course, rings, collisions, scoring, landing
- `game/src/render.js` — pseudo-3D chase-view renderer, HUD and cockpit instruments
- `game/src/input.js` — keyboard and pointer input
- `game/src/audio.js` — synthesized WebAudio sound
- `game/src/shots.js` — screenshot scenes (autopilot-flown)
- `game/src/main.js` — boot, loop, screens
- `screenshots/` — real renders of the game's own code
- `shots.json` — the screenshot scene list
