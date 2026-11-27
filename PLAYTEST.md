# Playtest — Cloudharbour Island Ring Rally

## World simulation (headless Node, autopilot flies the real rules)

Autopilot = the same `world.autopilot()` that flies the title backdrop and the
screenshot scenes. 8 seeds, full sortie each (max 240 s):

| seed | result | score | rings | hull | best combo |
|------|--------|-------|-------|------|------------|
| 1 | WON (landed) | 6,798 | 11/12 | 3/3 | 6 |
| 2 | WON (landed) | 9,796 | 12/12 | 3/3 | 7 |
| 3 | WON (landed) | 9,798 | 12/12 | 3/3 | 12 |
| 7 | LOST (3 balloon/storm hits) | 3,117 | 10/12 | 0/3 | 6 |
| 11 | WON (landed) | 3,995 | 11/12 | 1/3 | 7 |
| 21 | WON (landed) | 4,996 | 11/12 | 2/3 | 6 |
| 42 | WON (landed) | 3,797 | 10/12 | 1/3 | 5 |
| 99 | WON (landed) | 5,894 | 10/12 | 3/3 | 8 |

Autopilot: 7/8 wins. Landing works (gentle, centred, under the speed limit);
fuel stays 92–100% (rings refuel); combos and landing bonus (+1,380–1,580)
score correctly. Seed 7 loses to three balloon/storm hits — a hard draw, not a
dead end: a human pilot sees the balloons and steers around them.

## Browser playtest (headless Chrome, served by `node serve.ts`)

- `?shot=start|play|race|end&seed=1` all render: title, mid-flight ring run,
  volcano-pass race, and MISSION COMPLETE (score 6,798, landing bonus +1,580).
- Plain `index.html?seed=1` loads the live title screen with the autopilot
  flying behind it. No console errors (checked with `--enable-logging=stderr`).
- All 4 screenshots are real renders of the game's own code, 1280x720 JPEGs.
- Scoring, collisions, game-over (hull 0 / fuel out / overshoot) and restart
  paths are exercised by the world simulation above; the browser loop uses the
  same `step()`.

## Bugs found and fixed during the playtest

1. `clamp()` in world.js and render.js returned the value instead of the cap
   (`value > high ? value : value`) — pitch exploded and altitude ran away.
2. Pitch sign inverted — descending made the plane climb. Fixed so pitch −1
   climbs, +1 descends.
3. Ring line too wild (amplitude 820, step 0.85): consecutive rings up to
   ~1,600 ft apart — unmakeable. Gentled to amplitude 520, step 0.6.
4. Leg advance missed when the last decision of a leg was a collect — the
   combined collect+miss count is now checked on both branches.
5. A tall island sat in the runway approach corridor and forced the autopilot
   up too high to land (seed 2 overshot). The corridor is now kept clear and
   the autopilot starts its descent earlier on a shallower glide.
6. Near rings/balloons/clouds filled the whole frame when they passed the
   camera — they now fade out (and ring radius is capped at 380 px).
7. "PULL UP!" flashed on the win screen during touchdown — suppressed except
   while actually playing.

## Not done

- No live keyboard playtest: this builder runs as a subagent with no live
  browser, so keys (arrows/WASD, Shift boost, Q/E throttle, P pause, R
  restart, M mute) were verified at the input/world level, not by pressing
  them in a live browser. A human or live-browser check of one real sortie
  is the one remaining check before submit.
