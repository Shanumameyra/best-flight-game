// The game's rules and state, with no drawing and no browser in it: the aircraft's flight
// model, the seeded island course, the ring line, balloons and storm clouds, terrain and
// water collisions, fuel and hull, the three legs, scoring and the runway landing.
// step() advances one fixed step and returns what happened as bit flags, so the caller can
// react (sound, announcements) without the world knowing about screens or sound.
// Distances are feet; the plane flies forward along +z and the course is fixed in z.

import {
  ALTITUDE, FUEL, LATERAL_LIMIT, LEGS, LEVEL, PLANE, RING, RUNWAY, SCORE, THROTTLE,
} from './config.js';
import { createRandom } from './random.js';

export const EVENT_RING = 1;
export const EVENT_MISS = 2;
export const EVENT_HIT = 4;
export const EVENT_OVER = 8;
export const EVENT_WIN = 16;
export const EVENT_LEG = 32;
export const EVENT_SPLASH = 64;
export const EVENT_FUEL_LOW = 128;

function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function createWorld(seed) {
  const state = {
    plane: { x: 0, alt: ALTITUDE.cruise, heading: 0, bank: 0, throttle: THROTTLE.start, speed: 700, verticalSpeed: 0 },
    distance: 0,
    score: 0,
    combo: 0,
    bestCombo: 0,
    ringsCollected: 0,
    ringsMissed: 0,
    hull: PLANE.hull,
    fuel: FUEL.max,
    leg: 0,
    level: 1,
    elapsed: 0,
    invulnerable: 0,
    shake: 0,
    engineOut: false,
    lowFuel: false,
    won: false,
    over: false,
    overReason: '',
    landedBonus: 0,
    nextRingIndex: 0,
    legRingsDone: 0,
    message: '',
    messageTimer: 0,
  };
  let islands = [];
  let rings = [];
  let balloons = [];
  let storms = [];
  let clouds = [];
  let runway = { z0: 0, z1: 0, x: 0 };

  function buildCourse(random) {
    islands = [];
    rings = [];
    balloons = [];
    storms = [];
    clouds = [];
    const phase = random() * Math.PI * 2;
    // The ring line weaves gently across the course so every leg asks for real
    // steering without asking for a turn no plane can make between two rings.
    for (let i = 0; i < RING.count; i += 1) {
      const z = RING.firstZ + i * RING.spacing;
      const x = 520 * Math.sin(i * 0.6 + phase) + (random() - 0.5) * 240;
      const alt = 560 + 220 * Math.sin(i * 0.55 + 1.2) + (random() - 0.5) * 80;
      const leg = i < LEGS[0].rings ? 0 : 1;
      rings.push({ x, alt, z, radius: leg === 0 ? RING.radiusLeg1 : RING.radiusLeg2, leg, passed: false, collected: false });
    }
    // Islands along the whole course, one of them a smoking volcano in leg 2.
    // A tall island never sits on the ring line: the rings must stay flyable.
    const courseEnd = RING.firstZ + RING.count * RING.spacing + 4200;
    for (let z = 1400; z < courseEnd; z += 2100 + random() * 900) {
      const volcano = z > 9500 && z < 14500 && random() < 0.45;
      let ix = (random() - 0.5) * 2600;
      let peak = volcano ? 820 + random() * 160 : 140 + random() * 420;
      for (const ring of rings) {
        if (Math.abs(ring.z - z) < 1300 && Math.abs(ring.x - ix) < 700) {
          ix = clamp(ix + (ix >= ring.x ? 750 : -750), -2400, 2400);
          peak = Math.min(peak, 300);
        }
      }
      islands.push({
        x: ix,
        z,
        radius: 520 + random() * 620,
        peak,
        volcano,
        hue: random(),
      });
    }
    // The runway island is wide, flat and dead ahead on the centreline.
    runway = { z0: RING.firstZ + RING.count * RING.spacing + 1300, z1: 0, x: 0 };
    runway.z1 = runway.z0 + RUNWAY.length;
    // No other island crowds the approach corridor: the last stretch before the
    // runway stays low so a descending plane is never forced up over a peak.
    islands = islands.filter((island) => island.z < runway.z0 - 3200);
    islands.push({ x: 0, z: runway.z0 + RUNWAY.length / 2, radius: 1700, peak: 46, volcano: false, hue: 0.5, runway: true });
    // Balloons drift near the ring line; storms guard the volcano pass.
    for (let leg = 0; leg < 2; leg += 1) {
      const spec = LEGS[leg];
      for (let i = 0; i < spec.balloons; i += 1) {
        const ring = rings[leg * LEGS[0].rings + Math.floor(random() * LEGS[0].rings)];
        balloons.push({
          x: clamp(ring.x + (random() - 0.5) * 1100, -LATERAL_LIMIT, LATERAL_LIMIT),
          alt: clamp(ring.alt + (random() - 0.5) * 420, 260, 1050),
          z: ring.z + (random() - 0.5) * 900,
          hue: random(),
          active: true,
        });
      }
      for (let i = 0; i < spec.storms; i += 1) {
        const ring = rings[LEGS[0].rings + Math.floor(random() * LEGS[0].rings)];
        storms.push({
          x: clamp(ring.x + (random() - 0.5) * 900, -LATERAL_LIMIT, LATERAL_LIMIT),
          alt: clamp(ring.alt + (random() - 0.5) * 300, 300, 1000),
          z: ring.z + (random() - 0.5) * 800,
          radius: 210,
          active: true,
        });
      }
    }
    // Ambient clouds recycle ahead of the plane forever.
    for (let i = 0; i < 26; i += 1) {
      clouds.push({
        x: (random() - 0.5) * 5200,
        alt: 750 + random() * 650,
        z: random() * 20000,
        scale: 0.7 + random() * 1.1,
        shade: random(),
      });
    }
  }

  function groundHeightAt(x, z) {
    let height = 0;
    for (let i = 0; i < islands.length; i += 1) {
      const island = islands[i];
      const dx = x - island.x;
      const dz = (z - island.z) * 0.8;
      const d = Math.hypot(dx, dz) / island.radius;
      if (d < 1) {
        const h = island.runway ? island.peak : island.peak * (1 - d * d);
        if (h > height) height = h;
      }
    }
    return height;
  }

  function nextRing() {
    return state.nextRingIndex < rings.length ? rings[state.nextRingIndex] : null;
  }

  function setMessage(text, seconds = 2.2) {
    state.message = text;
    state.messageTimer = seconds;
  }

  function damage(events, splash) {
    if (state.invulnerable > 0 || state.over || state.won) return events;
    state.hull -= 1;
    state.combo = 0;
    state.invulnerable = PLANE.invulnerable;
    state.shake = 1;
    if (state.hull <= 0) {
      state.over = true;
      state.overReason = splash ? 'DITCHED IN THE SEA' : 'AIRCRAFT LOST';
      return events | EVENT_OVER | (splash ? EVENT_SPLASH : EVENT_HIT);
    }
    return events | EVENT_HIT | (splash ? EVENT_SPLASH : 0);
  }

  function reset() {
    const random = createRandom(seed);
    buildCourse(random);
    const plane = state.plane;
    plane.x = 0;
    plane.alt = ALTITUDE.cruise;
    plane.heading = 0;
    plane.bank = 0;
    plane.throttle = THROTTLE.start;
    plane.speed = 700;
    plane.verticalSpeed = 0;
    state.distance = 0;
    state.score = 0;
    state.combo = 0;
    state.bestCombo = 0;
    state.ringsCollected = 0;
    state.ringsMissed = 0;
    state.hull = PLANE.hull;
    state.fuel = FUEL.max;
    state.leg = 0;
    state.level = 1;
    state.elapsed = 0;
    state.invulnerable = 0;
    state.shake = 0;
    state.engineOut = false;
    state.lowFuel = false;
    state.won = false;
    state.over = false;
    state.overReason = '';
    state.landedBonus = 0;
    state.nextRingIndex = 0;
    state.legRingsDone = 0;
    state.message = '';
    state.messageTimer = 0;
  }

  /**
   * One fixed step. `control` is { steer (-1..1), pitch (-1 climb..1 descend),
   * trim (-1..1), boost (bool) }. With `harmless` set (the title screen's backdrop)
   * the plane flies but nothing scores and nothing can hurt it.
   */
  function step(dt, control, harmless) {
    if (state.over || state.won) return 0;
    let events = 0;
    const plane = state.plane;
    state.elapsed += dt;
    state.level = Math.min(LEVEL.max, 1 + Math.floor(state.elapsed / LEVEL.seconds));
    if (state.messageTimer > 0) state.messageTimer -= dt;
    if (state.invulnerable > 0) state.invulnerable = Math.max(0, state.invulnerable - dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 1.8);

    // Throttle and speed: boost is fast and thirsty; an empty tank means a glide.
    plane.throttle = clamp(plane.throttle + control.trim * 0.45 * dt, THROTTLE.min, THROTTLE.max);
    const targetSpeed = state.engineOut
      ? 330
      : control.boost ? THROTTLE.boostSpeed : THROTTLE.baseSpeed + THROTTLE.rangeSpeed * plane.throttle;
    plane.speed += (targetSpeed - plane.speed) * Math.min(1, dt * 0.9);
    if (!harmless) {
      const drain = control.boost ? FUEL.boostDrainPerSecond : FUEL.drainPerSecond;
      state.fuel = Math.max(0, state.fuel - drain * dt * (0.7 + plane.throttle * 0.5));
      if (state.fuel <= 0 && !state.engineOut) {
        state.engineOut = true;
        setMessage('FUEL EMPTY — GLIDING!', 3);
        events |= EVENT_FUEL_LOW;
      }
      if (state.fuel < FUEL.lowWarning && !state.lowFuel) {
        state.lowFuel = true;
        setMessage('LOW FUEL — FLY THROUGH A RING!', 3);
        events |= EVENT_FUEL_LOW;
      } else if (state.fuel >= FUEL.lowWarning) {
        state.lowFuel = false;
      }
    }

    // Steering: bank into the turn, heading follows, the nose follows the bank.
    const steer = clamp(control.steer, -1, 1);
    const targetBank = steer * 0.55;
    plane.bank += (targetBank - plane.bank) * Math.min(1, dt * 6);
    plane.heading = (plane.heading + steer * PLANE.turnRateDeg * dt + 360) % 360;
    plane.x = clamp(plane.x + steer * PLANE.lateralSpeed * dt * (0.55 + plane.throttle * 0.45), -LATERAL_LIMIT, LATERAL_LIMIT);
    const climbInput = clamp(control.pitch, -1, 1);
    // Pitch -1 climbs (vertical speed positive), pitch +1 descends (negative).
    const targetVertical = -climbInput * (climbInput < 0 ? PLANE.climbRate : PLANE.descendRate);
    plane.verticalSpeed += (targetVertical - plane.verticalSpeed) * Math.min(1, dt * 4);
    plane.alt = clamp(plane.alt + plane.verticalSpeed * dt, ALTITUDE.min, ALTITUDE.max);

    state.distance += plane.speed * dt;
    if (!harmless) state.score += plane.speed * dt * SCORE.distancePerFoot;

    // Clouds recycle ahead of the plane so the sky never runs out.
    for (let i = 0; i < clouds.length; i += 1) {
      const cloud = clouds[i];
      if (cloud.z < state.distance - 400) {
        cloud.z += 20000;
        cloud.x = (Math.random() - 0.5) * 5200;
        cloud.alt = 750 + Math.random() * 650;
      }
    }

    // Rings: passing one's plane decides collect or miss.
    const ring = nextRing();
    if (ring && state.distance >= ring.z) {
      const gap = Math.hypot(plane.x - ring.x, plane.alt - ring.alt);
      ring.passed = true;
      if (!harmless && gap < ring.radius) {
        ring.collected = true;
        state.combo += 1;
        state.bestCombo = Math.max(state.bestCombo, state.combo);
        const gained = RING.points * state.combo;
        state.score += gained;
        state.fuel = Math.min(FUEL.max, state.fuel + FUEL.ringBonus);
        state.ringsCollected += 1;
        state.legRingsDone += 1;
        setMessage(`RING! +${gained}${state.combo > 1 ? `  COMBO x${state.combo}` : ''}`, 1.8);
        events |= EVENT_RING;
        if (state.leg < 2 && state.legRingsDone + state.ringsMissed >= LEGS[state.leg].rings) {
          state.leg += 1;
          state.legRingsDone = 0;
          state.ringsMissed = 0;
          events |= EVENT_LEG;
          setMessage(state.leg === 1 ? 'LEG 2 — VOLCANO PASS!' : 'FINAL APPROACH — LINE UP ON THE RUNWAY!', 3.2);
        }
      } else if (!harmless) {
        state.combo = 0;
        state.ringsMissed += 1;
        setMessage('MISSED RING', 1.6);
        events |= EVENT_MISS;
        if (state.leg < 2 && state.legRingsDone + state.ringsMissed >= LEGS[state.leg].rings) {
          state.leg += 1;
          state.legRingsDone = 0;
          state.ringsMissed = 0;
          events |= EVENT_LEG;
          setMessage(state.leg === 1 ? 'LEG 2 — VOLCANO PASS!' : 'FINAL APPROACH — LINE UP ON THE RUNWAY!', 3.2);
        }
      }
      state.nextRingIndex += 1;
    }

    // Balloons and storms: a hit costs a hull plate and pops the balloon.
    if (!harmless) {
      for (let i = 0; i < balloons.length; i += 1) {
        const balloon = balloons[i];
        if (!balloon.active) continue;
        const relZ = balloon.z - state.distance;
        if (relZ > 120 || relZ < -120) continue;
        if (Math.hypot(plane.x - balloon.x, plane.alt - balloon.alt) < 150) {
          balloon.active = false;
          setMessage('BALLOON STRIKE!', 1.8);
          events |= damage(events, false);
        }
      }
      for (let i = 0; i < storms.length; i += 1) {
        const storm = storms[i];
        if (!storm.active) continue;
        const relZ = storm.z - state.distance;
        if (relZ > 140 || relZ < -140) continue;
        if (Math.hypot(plane.x - storm.x, plane.alt - storm.alt) < storm.radius) {
          storm.active = false;
          setMessage('STORM CELL!', 1.8);
          events |= damage(events, false);
        }
      }
    }
    if (state.over) return events;

    // Terrain and sea: the runway island is the only safe ground.
    const ground = groundHeightAt(plane.x, state.distance);
    const inRunwayZone = state.distance >= runway.z0 - 150 && state.distance <= runway.z1;
    if (plane.alt <= ground + 12) {
      if (inRunwayZone && Math.abs(plane.x - runway.x) < RUNWAY.alignLimit && !harmless) {
        const sinkRate = -plane.verticalSpeed;
        if (plane.speed < RUNWAY.maxLandSpeed && sinkRate < RUNWAY.maxSinkRate) {
          state.won = true;
          state.landedBonus = SCORE.landingBase
            + Math.round(state.fuel) * SCORE.landingFuelBonus
            + state.hull * SCORE.landingHullBonus;
          state.score += state.landedBonus;
          return events | EVENT_WIN;
        }
      }
      if (!harmless) {
        const splash = ground <= 1;
        plane.alt = ground + 150;
        plane.verticalSpeed = 180;
        setMessage(splash ? 'SPLASHDOWN!' : 'TERRAIN STRIKE!', 2);
        events |= damage(events, splash);
      } else {
        plane.alt = ground + 150;
        plane.verticalSpeed = 180;
      }
    }
    if (state.over) return events;

    // Overshot the runway without landing: the sortie is over.
    if (!harmless && state.distance > runway.z1 + 500) {
      state.over = true;
      state.overReason = 'OVERSHOT THE RUNWAY';
      return events | EVENT_OVER;
    }
    return events;
  }

  /**
   * The autopilot: steers for the next ring (or the runway centreline on leg 3),
   * climbs and descends to meet it, and sidesteps balloons on the line. The title
   * screen flies on it, and the screenshot scenes are staged with it.
   */
  function autopilot() {
    const plane = state.plane;
    let targetX = 0;
    let targetAlt = ALTITUDE.cruise;
    if (state.leg < 2) {
      const ring = nextRing();
      if (ring) {
        targetX = ring.x;
        targetAlt = ring.alt;
      }
    } else {
      targetX = runway.x;
      const toRunway = runway.z0 - state.distance;
      if (toRunway > 2600) targetAlt = 420;
      else if (toRunway > 0) targetAlt = 58 + Math.max(0, toRunway) * 0.13;
      else targetAlt = 58;
    }
    let steer = clamp((targetX - plane.x) / 300, -1, 1);
    let pitch = clamp((plane.alt - targetAlt) / 120, -1, 1);
    // Climb over high ground ahead instead of flying into the slope.
    // (Not on the last stretch of final approach: the runway island is flat and low.)
    const groundAhead = Math.max(
      groundHeightAt(plane.x, state.distance + 450),
      groundHeightAt(plane.x, state.distance + 950),
    );
    if ((state.leg < 2 || state.distance < runway.z0 - 1200) && plane.alt < groundAhead + 230) pitch = -1;
    // Sidestep a storm cell sitting on the line ahead, like a balloon.
    for (let i = 0; i < storms.length; i += 1) {
      const storm = storms[i];
      if (!storm.active) continue;
      const relZ = storm.z - state.distance;
      if (relZ < 0 || relZ > 1100) continue;
      if (Math.abs(storm.x - plane.x) < 380 && Math.abs(storm.alt - plane.alt) < 300) {
        steer += storm.x > plane.x ? -0.9 : 0.9;
      }
    }
    if (state.leg === 2) {
      // On final approach, cap the descent so the touchdown stays gentle enough to count.
      const toRunway = runway.z0 - state.distance;
      if (toRunway < 1800) pitch = clamp(pitch, -1, 0.32);
    }
    // Sidestep a balloon sitting on the line ahead.
    for (let i = 0; i < balloons.length; i += 1) {
      const balloon = balloons[i];
      if (!balloon.active) continue;
      const relZ = balloon.z - state.distance;
      if (relZ < 0 || relZ > 1000) continue;
      if (Math.abs(balloon.x - plane.x) < 320 && Math.abs(balloon.alt - plane.alt) < 260) {
        steer += balloon.x > plane.x ? -0.9 : 0.9;
        pitch += balloon.alt > plane.alt ? 0.5 : -0.5;
      }
    }
    return { steer: clamp(steer, -1, 1), pitch: clamp(pitch, -1, 1), trim: 0, boost: false };
  }

  reset();
  return {
    state, reset, step, autopilot, groundHeightAt, nextRing,
    get islands() { return islands; },
    get rings() { return rings; },
    get balloons() { return balloons; },
    get storms() { return storms; },
    get clouds() { return clouds; },
    get runway() { return runway; },
  };
}
