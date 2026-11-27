// The screenshot scenes behind ?shot=start|play|race|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by the world's own
// autopilot, so the frame is what a real sortie looks like and the same seed always gives
// the same frame. The end scene flies the whole course to the runway; if the autopilot
// has not landed by the time limit, the scene shows the sortie as it stands.
import { STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 3.5;
const PLAY_SECONDS = 12;
const RACE_SECONDS = 14;
const END_LIMIT_SECONDS = 240;

/** Advance the world under the autopilot for `seconds`, stopping early on win or loss. */
function flyFor(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(STEP, world.autopilot(), false);
    if (events & (EVENT_WIN | EVENT_OVER)) break;
  }
}

/**
 * Set `world` to the named scene (start, play, race or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'race' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, world.autopilot(), true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    flyFor(world, PLAY_SECONDS);
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'race') {
    flyFor(world, RACE_SECONDS);
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  flyFor(world, END_LIMIT_SECONDS);
  if (world.state.won) return { screen: SCREEN_WIN, best: world.state.score };
  return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
