// Drawing only: the world's state and the current screen in, pixels out. A pseudo-3D
// chase view: the camera sits behind the aircraft, the sea and the islands project with
// perspective, the rings glow ahead, and the cockpit panel underneath carries lit
// instruments — altimeter, airspeed, artificial horizon, compass, fuel and throttle —
// plus the HUD's altitude, speed and heading. The 1280x720 playfield is scaled to fit
// the window and centred, the margin filled with the backdrop colour.
import { FIELD, FOCAL, FUEL, LEGS, PALETTE, FONT, RING, RUNWAY } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const PANEL = { width: 680, top: 150, line: 32, bottom: 76 };

function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align = 'left', bold = false) {
    const key = `${size}|${bold ? 1 : 0}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  /** Project a world point to the playfield; null when it is behind the camera. */
  function project(world, x, alt, zAbs) {
    const relZ = zAbs - world.state.distance;
    if (relZ < 40) return null;
    const s = FOCAL / relZ;
    return {
      x: FIELD.planeScreenX + (x - world.state.plane.x) * s,
      y: FIELD.horizonY - (alt - world.state.plane.alt) * s,
      s,
      relZ,
    };
  }

  function ellipse(x, y, rx, ry, fill) {
    context.fillStyle = fill;
    context.beginPath();
    context.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawSky(world, t) {
    const grad = context.createLinearGradient(0, 0, 0, FIELD.horizonY + 30);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(0.62, PALETTE.skyMid);
    grad.addColorStop(1, PALETTE.skyHorizon);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.horizonY + 30);
    // Golden-hour sun, drifting with heading so turning the plane moves the sky.
    const sunX = 960 - ((world.state.plane.heading % 360) - 180) * 1.6;
    const sunY = 128 + Math.sin(t * 0.1) * 4;
    const glow = context.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
    glow.addColorStop(0, 'rgba(255, 243, 196, 0.95)');
    glow.addColorStop(0.25, 'rgba(255, 179, 71, 0.55)');
    glow.addColorStop(1, 'rgba(255, 179, 71, 0)');
    context.fillStyle = glow;
    context.fillRect(sunX - 200, sunY - 200, 400, 400);
    ellipse(sunX, sunY, 34, 34, PALETTE.sunCore);
    // Two far mountain ridges, parallaxed by heading.
    drawRidge(world, 0.35, 26, '#7a6a9e', 0.55);
    drawRidge(world, 0.7, 44, '#5d5178', 0.8);
  }

  function drawRidge(world, parallax, height, color, alpha) {
    const shift = (world.state.plane.heading % 360) * parallax * 4;
    context.globalAlpha = alpha;
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(-20, FIELD.horizonY + 2);
    for (let x = -20; x <= FIELD.width + 20; x += 20) {
      const peak = Math.sin((x + shift) * 0.011) * height * 0.6
        + Math.sin((x + shift) * 0.027 + 2) * height * 0.4;
      context.lineTo(x, FIELD.horizonY + 2 - Math.max(0, peak));
    }
    context.lineTo(FIELD.width + 20, FIELD.horizonY + 2);
    context.closePath();
    context.fill();
    context.globalAlpha = 1;
  }

  function drawSea(world, t) {
    const grad = context.createLinearGradient(0, FIELD.horizonY, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.seaNear);
    grad.addColorStop(1, PALETTE.seaDeep);
    context.fillStyle = grad;
    context.fillRect(0, FIELD.horizonY, FIELD.width, FIELD.height - FIELD.horizonY);
    // Sun glitter: short bright dashes on the water under the sun.
    const sunX = 960 - ((world.state.plane.heading % 360) - 180) * 1.6;
    context.fillStyle = PALETTE.seaGlitter;
    for (let i = 0; i < 26; i += 1) {
      const y = FIELD.horizonY + 14 + i * 15;
      const spread = 30 + i * 7;
      const x = sunX + Math.sin(i * 12.9 + t * 0.7) * spread * 0.5;
      context.globalAlpha = 0.5 - i * 0.014;
      context.fillRect(x - spread / 2, y, spread, 2);
    }
    context.globalAlpha = 1;
  }

  function drawCloud(world, cloud, storm) {
    const p = project(world, cloud.x, cloud.alt, cloud.z);
    if (!p || p.x < -260 || p.x > FIELD.width + 260 || p.y < -80 || p.y > FIELD.height + 80 || p.relZ < 150) return;
    const r = 150 * p.s * cloud.scale;
    if (r < 2) return;
    // A cloud about to pass the camera fades instead of whitewashing the frame.
    context.save();
    context.globalAlpha = clamp(p.relZ / 600, 0.15, 1) * (storm ? 1 : 0.92);
    const puffs = storm
      ? [[0, 0, 1], [-0.8, 0.25, 0.7], [0.8, 0.3, 0.75], [0.2, -0.4, 0.6]]
      : [[0, 0, 1], [-0.85, 0.2, 0.68], [0.85, 0.22, 0.72], [0.15, -0.45, 0.62], [-0.4, -0.35, 0.55]];
    for (const [dx, dy, k] of puffs) {
      ellipse(p.x + dx * r, p.y + dy * r, r * k, r * k * 0.55, storm ? PALETTE.storm : PALETTE.cloud);
    }
    if (storm) {
      context.strokeStyle = 'rgba(255, 220, 90, 0.9)';
      context.lineWidth = Math.max(1.5, r * 0.06);
      context.beginPath();
      context.moveTo(p.x - r * 0.2, p.y + r * 0.3);
      context.lineTo(p.x - r * 0.05, p.y + r * 0.75);
      context.lineTo(p.x - r * 0.25, p.y + r * 0.75);
      context.stroke();
    }
    context.restore();
  }

  function drawIsland(world, island) {
    const relZ = island.z - world.state.distance;
    if (relZ < 60 || relZ > 13000) return;
    const base = project(world, island.x, 0, island.z);
    if (!base || base.x < -500 || base.x > FIELD.width + 500) return;
    const rx = island.radius * base.s;
    if (rx < 2) return;
    const ry = rx * 0.3;
    // Beach ring, green top, then the mountain cone.
    ellipse(base.x, base.y, rx, ry, PALETTE.islandSand);
    ellipse(base.x, base.y - ry * 0.22, rx * 0.88, ry * 0.82, island.volcano ? '#5a7a3a' : PALETTE.islandGreen);
    const peak = project(world, island.x, island.peak, island.z);
    const footL = base.x - rx * 0.62;
    const footR = base.x + rx * 0.62;
    context.fillStyle = island.volcano ? PALETTE.volcanoRock : PALETTE.mountainRock;
    context.beginPath();
    context.moveTo(footL, base.y - ry * 0.2);
    context.lineTo(footR, base.y - ry * 0.2);
    context.lineTo(peak.x, peak.y);
    context.closePath();
    context.fill();
    if (island.peak > 480) {
      // Snow cap on the tall peaks.
      const capY = peak.y + (base.y - peak.y) * 0.22;
      context.fillStyle = PALETTE.mountainSnow;
      context.beginPath();
      context.moveTo(peak.x - rx * 0.16, capY);
      context.lineTo(peak.x + rx * 0.16, capY);
      context.lineTo(peak.x, peak.y);
      context.closePath();
      context.fill();
    }
    if (island.volcano) {
      // Glowing crater and a smoke curl.
      ellipse(peak.x, peak.y + 2, Math.max(2, rx * 0.09), Math.max(1, rx * 0.03), PALETTE.volcanoGlow);
      context.globalAlpha = 0.5;
      ellipse(peak.x + 8, peak.y - rx * 0.16, rx * 0.14, rx * 0.08, '#c9ccd4');
      context.globalAlpha = 1;
    }
  }

  function drawRunway(world, t) {
    const runway = world.runway;
    const corners = [
      project(world, -RUNWAY.width / 2, 46, runway.z0),
      project(world, RUNWAY.width / 2, 46, runway.z0),
      project(world, RUNWAY.width / 2, 46, runway.z1),
      project(world, -RUNWAY.width / 2, 46, runway.z1),
    ];
    if (corners.some((c) => c === null)) return;
    if (corners[0].relZ > 12000) {
      // Far away: a beacon column marks the runway so the pilot can find it.
      const beam = project(world, 0, 300, runway.z0);
      if (beam) {
        context.strokeStyle = `rgba(255, 217, 77, ${0.5 + 0.3 * Math.sin(t * 3)})`;
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(beam.x, beam.y);
        context.lineTo(beam.x, beam.y - 130);
        context.stroke();
      }
      return;
    }
    context.fillStyle = '#2b2f38';
    context.beginPath();
    context.moveTo(corners[0].x, corners[0].y);
    for (const c of corners.slice(1)) context.lineTo(c.x, c.y);
    context.closePath();
    context.fill();
    context.strokeStyle = 'rgba(255,255,255,0.85)';
    context.lineWidth = 2;
    context.stroke();
    // Centreline dashes and threshold bars.
    for (let d = 0; d < RUNWAY.length; d += 260) {
      const a = project(world, 0, 46, runway.z0 + d);
      const b = project(world, 0, 46, runway.z0 + d + 130);
      if (!a || !b) continue;
      context.strokeStyle = '#ffffff';
      context.lineWidth = Math.max(1, 5 * a.s);
      context.beginPath();
      context.moveTo(a.x, a.y);
      context.lineTo(b.x, b.y);
      context.stroke();
    }
    for (const side of [-1, 1]) {
      const a = project(world, side * RUNWAY.width * 0.32, 46, runway.z0 + 40);
      const b = project(world, side * RUNWAY.width * 0.48, 46, runway.z0 + 40);
      if (a && b) {
        context.strokeStyle = '#ffffff';
        context.lineWidth = Math.max(2, 6 * a.s);
        context.beginPath();
        context.moveTo(a.x, a.y);
        context.lineTo(b.x, b.y);
        context.stroke();
      }
    }
    // Green threshold lights that blink the approach in.
    const blink = 0.6 + 0.4 * Math.sin(t * 4);
    for (const side of [-1, 1]) {
      const p = project(world, side * RUNWAY.width * 0.5, 48, runway.z0);
      if (p) ellipse(p.x, p.y, 5, 5, `rgba(125, 255, 154, ${blink})`);
    }
  }

  function drawRing(world, ring, isNext, t) {
    const p = project(world, ring.x, ring.alt, ring.z);
    if (!p || p.relZ > 12000 || p.relZ < 90) return;
    const rx = Math.min(ring.radius * p.s, 380);
    if (rx < 3) return;
    // A ring about to pass the camera fades out instead of filling the screen.
    const nearFade = clamp(p.relZ / 600, 0.1, 1);
    const ry = rx * 0.94;
    const pulse = isNext ? 0.75 + 0.25 * Math.sin(t * 5) : 0.55;
    context.save();
    context.globalAlpha = pulse * nearFade;
    context.strokeStyle = PALETTE.ringGlow;
    context.lineWidth = Math.min(Math.max(3, rx * 0.22), 30);
    context.beginPath();
    context.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
    context.stroke();
    context.globalAlpha = nearFade;
    context.strokeStyle = isNext ? PALETTE.ringNext : PALETTE.ringGold;
    context.lineWidth = Math.min(Math.max(2, rx * 0.09), 12);
    context.beginPath();
    context.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = 'rgba(10, 30, 60, 0.22)';
    context.beginPath();
    context.ellipse(p.x, p.y, rx * 0.86, ry * 0.86, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
    if (isNext && rx > 26) {
      text('NEXT RING', p.x, p.y - ry - 12, 15, PALETTE.ringNext, 'center', true);
    }
  }

  function drawBalloon(world, balloon) {
    const p = project(world, balloon.x, balloon.alt, balloon.z);
    if (!p || p.relZ > 9000 || p.relZ < 150) return;
    const r = 120 * p.s;
    if (r < 3) return;
    // A balloon about to pass the camera fades instead of engulfing the frame.
    context.save();
    context.globalAlpha = clamp(p.relZ / 500, 0.2, 1);
    const colors = [PALETTE.balloonRed, PALETTE.balloonBlue, '#f2c94c', '#7dff9a'];
    const color = colors[Math.floor(balloon.hue * colors.length) % colors.length];
    ellipse(p.x, p.y, r, r * 1.15, color);
    context.fillStyle = 'rgba(0,0,0,0.18)';
    context.beginPath();
    context.ellipse(p.x, p.y, r * 0.34, r * 1.15, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(60,40,20,0.7)';
    context.lineWidth = Math.max(1, r * 0.05);
    context.beginPath();
    context.moveTo(p.x - r * 0.5, p.y + r * 0.9);
    context.lineTo(p.x - r * 0.2, p.y + r * 1.45);
    context.moveTo(p.x + r * 0.5, p.y + r * 0.9);
    context.lineTo(p.x + r * 0.2, p.y + r * 1.45);
    context.stroke();
    context.fillStyle = '#6b4a2a';
    context.fillRect(p.x - r * 0.22, p.y + r * 1.42, r * 0.44, r * 0.4);
    context.restore();
  }

  function drawPlaneShadow(world) {
    const ground = world.groundHeightAt(world.state.plane.x, world.state.distance);
    const p = project(world, world.state.plane.x, ground, world.state.distance + 80);
    if (!p) return;
    const heightAbove = Math.max(0, world.state.plane.alt - ground);
    const alpha = clamp(0.34 - heightAbove / 2200, 0.04, 0.34);
    const rx = clamp(150 - heightAbove * 0.05, 40, 150) * p.s * 1.4;
    context.globalAlpha = alpha;
    ellipse(p.x, p.y, rx, rx * 0.24, '#06283d');
    context.globalAlpha = 1;
  }

  function drawPlane(world, t) {
    const plane = world.state.plane;
    const cx = FIELD.planeScreenX;
    const cy = FIELD.planeScreenY + Math.sin(t * 2.2) * 2;
    const blink = Math.floor(t * 2) % 2 === 0;
    context.save();
    context.translate(cx, cy);
    context.rotate(plane.bank * 0.9);
    // Main wings, swept back, with red tips.
    context.fillStyle = PALETTE.planeWing;
    context.beginPath();
    context.moveTo(-150, 6);
    context.lineTo(-34, -16);
    context.lineTo(34, -16);
    context.lineTo(150, 6);
    context.lineTo(138, 20);
    context.lineTo(-138, 20);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.planeAccent;
    context.beginPath();
    context.moveTo(-150, 6);
    context.lineTo(-128, 2);
    context.lineTo(-120, 16);
    context.lineTo(-138, 20);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(150, 6);
    context.lineTo(128, 2);
    context.lineTo(120, 16);
    context.lineTo(138, 20);
    context.closePath();
    context.fill();
    // Fuselage tapering away from the viewer (nose up-screen), red cheatline.
    const body = context.createLinearGradient(0, -118, 0, 46);
    body.addColorStop(0, '#c8d4de');
    body.addColorStop(0.5, PALETTE.planeBody);
    body.addColorStop(1, '#9fb0bd');
    context.fillStyle = body;
    context.beginPath();
    context.moveTo(-16, 44);
    context.lineTo(-24, -40);
    context.lineTo(-12, -118);
    context.lineTo(12, -118);
    context.lineTo(24, -40);
    context.lineTo(16, 44);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.planeAccent;
    context.fillRect(-24, -58, 48, 7);
    // Canopy glint and tail.
    ellipse(0, -84, 10, 20, 'rgba(120, 200, 255, 0.85)');
    context.fillStyle = PALETTE.planeWing;
    context.beginPath();
    context.moveTo(-52, 30);
    context.lineTo(-14, 22);
    context.lineTo(14, 22);
    context.lineTo(52, 30);
    context.lineTo(46, 40);
    context.lineTo(-46, 40);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.planeAccent;
    context.beginPath();
    context.moveTo(-7, 44);
    context.lineTo(-4, -6);
    context.lineTo(4, -6);
    context.lineTo(7, 44);
    context.closePath();
    context.fill();
    // Navigation lights: red port, green starboard.
    if (blink) {
      ellipse(-152, 12, 5, 5, '#ff3b30');
      ellipse(152, 12, 5, 5, '#39ff6a');
    }
    // Invulnerability blink: the whole aircraft flashes after a hit.
    context.restore();
    if (plane.invulnerable > 0 && Math.floor(plane.invulnerable * 10) % 2 === 0) {
      context.globalAlpha = 0.35;
      context.fillStyle = '#ffffff';
      context.fillRect(cx - 160, cy - 130, 320, 190);
      context.globalAlpha = 1;
    }
  }

  function drawDial(x, y, radius, label, valueText, fraction, color) {
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.stroke();
    context.strokeStyle = color;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(x, y, radius - 6, -Math.PI * 0.75, -Math.PI * 0.75 + fraction * Math.PI * 1.5);
    context.stroke();
    const angle = -Math.PI * 0.75 + fraction * Math.PI * 1.5;
    context.strokeStyle = '#ffffff';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + Math.cos(angle) * (radius - 12), y + Math.sin(angle) * (radius - 12));
    context.stroke();
    text(label, x, y + radius + 16, 12, PALETTE.muted, 'center', true);
    text(valueText, x, y + 5, 16, PALETTE.hudText, 'center', true);
  }

  function drawArtificialHorizon(world, x, y, radius) {
    const plane = world.state.plane;
    context.save();
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.clip();
    context.translate(x, y);
    context.rotate(-plane.bank * 0.9);
    const pitchOffset = clamp(plane.verticalSpeed / 12, -radius * 0.6, radius * 0.6);
    context.translate(0, pitchOffset);
    context.fillStyle = '#3f7fd0';
    context.fillRect(-radius, -radius * 2, radius * 2, radius * 2);
    context.fillStyle = '#8a5a2b';
    context.fillRect(-radius, 0, radius * 2, radius * 2);
    context.strokeStyle = '#ffffff';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(-radius, 0);
    context.lineTo(radius, 0);
    context.stroke();
    context.restore();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = PALETTE.hudAmber;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(x - 14, y);
    context.lineTo(x + 14, y);
    context.stroke();
    text('ATTITUDE', x, y + radius + 16, 12, PALETTE.muted, 'center', true);
  }

  function drawCockpitPanel(world, t) {
    const plane = world.state.plane;
    const state = world.state;
    // Panel body.
    const grad = context.createLinearGradient(0, 592, 0, FIELD.height);
    grad.addColorStop(0, '#1a2233');
    grad.addColorStop(1, PALETTE.panel);
    context.fillStyle = grad;
    context.fillRect(0, 592, FIELD.width, FIELD.height - 592);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, 592, FIELD.width, 2);
    drawArtificialHorizon(world, 92, 656, 42);
    const knots = Math.round((plane.speed * 0.592) / 1.0);
    drawDial(238, 656, 42, 'AIRSPEED KT', String(knots), clamp(plane.speed / 1100, 0, 1), PALETTE.hudGreen);
    drawDial(384, 656, 42, 'ALTITUDE FT', String(Math.round(plane.alt)), clamp(plane.alt / 1500, 0, 1), PALETTE.hudAmber);
    // Throttle bar.
    text('THR', 500, 624, 12, PALETTE.muted, 'left', true);
    context.fillStyle = '#0a0f1a';
    context.fillRect(500, 632, 26, 68);
    const thrH = 68 * plane.throttle;
    context.fillStyle = plane.throttle > 0.9 ? PALETTE.hudAmber : PALETTE.hudGreen;
    context.fillRect(500, 632 + 68 - thrH, 26, thrH);
    // Fuel gauge.
    text('FUEL', 552, 624, 12, PALETTE.muted, 'left', true);
    context.fillStyle = '#0a0f1a';
    context.fillRect(552, 632, 150, 18);
    context.fillStyle = state.fuel < FUEL.lowWarning ? PALETTE.hudRed : PALETTE.hudGreen;
    context.fillRect(552, 632, 150 * (state.fuel / 100), 18);
    text(`${Math.round(state.fuel)}%`, 710, 647, 14, PALETTE.hudText, 'left', true);
    // Hull plates.
    text('HULL', 552, 678, 12, PALETTE.muted, 'left', true);
    for (let i = 0; i < 3; i += 1) {
      context.fillStyle = i < state.hull ? PALETTE.hudGreen : '#3a2a2a';
      context.beginPath();
      context.arc(606 + i * 30, 672, 10, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = PALETTE.panelEdge;
      context.lineWidth = 2;
      context.stroke();
    }
    // Centre: combo and timer.
    text(state.combo > 1 ? `COMBO x${state.combo}` : 'FLY THE RINGS', 890, 640, 20, state.combo > 1 ? PALETTE.ringGold : PALETTE.muted, 'center', true);
    const minutes = Math.floor(state.elapsed / 60);
    const seconds = Math.floor(state.elapsed % 60).toString().padStart(2, '0');
    text(`TIME ${minutes}:${seconds}`, 890, 668, 16, PALETTE.hudText, 'center');
    text(state.lowFuel && Math.floor(t * 2) % 2 === 0 ? 'LOW FUEL!' : '', 890, 694, 14, PALETTE.hudRed, 'center', true);
    // Right: controls reminder.
    text('ARROWS / WASD — FLY', 1090, 632, 13, PALETTE.muted, 'center');
    text('SHIFT — BOOST   Q/E — THROTTLE', 1090, 652, 13, PALETTE.muted, 'center');
    text('P — PAUSE   M — SOUND', 1090, 672, 13, PALETTE.muted, 'center');
    text('MOUSE — STEER   CLICK — BOOST', 1090, 692, 13, PALETTE.muted, 'center');
  }

  function drawCompass(world) {
    const heading = Math.round(world.state.plane.heading);
    const points = [['N', 0], ['NE', 45], ['E', 90], ['SE', 135], ['S', 180], ['SW', 225], ['W', 270], ['NW', 315]];
    context.fillStyle = 'rgba(10, 16, 30, 0.72)';
    context.fillRect(440, 12, 400, 44);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.strokeRect(440, 12, 400, 44);
    for (const [label, deg] of points) {
      let diff = ((deg - heading + 540) % 360) - 180;
      if (Math.abs(diff) > 130) continue;
      const x = 640 + diff * 1.5;
      text(label, x, 42, 14, Math.abs(diff) < 4 ? PALETTE.hudAmber : PALETTE.hudText, 'center', Math.abs(diff) < 4);
    }
    context.fillStyle = PALETTE.hudAmber;
    context.beginPath();
    context.moveTo(640, 12);
    context.lineTo(634, 4);
    context.lineTo(646, 4);
    context.closePath();
    context.fill();
    text(`HDG ${heading.toString().padStart(3, '0')}°`, 640, 72, 14, PALETTE.hudAmber, 'center', true);
  }

  function drawHud(world, t, screen) {
    const state = world.state;
    const plane = state.plane;
    text(`SCORE ${Math.floor(state.score)}`, 24, 40, 30, PALETTE.hudText, 'left', true);
    text(`BEST ${Math.floor(state.best ?? 0)}`, 24, 66, 15, PALETTE.muted, 'left', true);
    text(`${LEGS[state.leg].name}`, 24, 92, 15, PALETTE.hudAmber, 'left', true);
    text(`RINGS ${state.ringsCollected} / ${RING.count}`, 24, 114, 15, PALETTE.hudText, 'left', true);
    drawCompass(world);
    text(`SPD ${Math.round(plane.speed * 0.592)} KT`, 1256, 40, 24, PALETTE.hudText, 'right', true);
    text(`ALT ${Math.round(plane.alt)} FT`, 1256, 68, 24, PALETTE.hudText, 'right', true);
    const vs = Math.round(plane.verticalSpeed * 60);
    text(`V/S ${vs >= 0 ? '+' : ''}${vs} FPM`, 1256, 94, 15, vs < -600 ? PALETTE.hudRed : PALETTE.muted, 'right', true);
    // Warnings: never on the win screen — a gentle touchdown is not a pull-up.
    if (screen === SCREEN_PLAY && plane.alt < 140 && plane.verticalSpeed < -40 && Math.floor(t * 3) % 2 === 0) {
      text('PULL UP!', 640, 150, 44, PALETTE.hudRed, 'center', true);
    }
    if (state.message && state.messageTimer > 0) {
      context.globalAlpha = clamp(state.messageTimer, 0, 1);
      text(state.message, 640, 196, 30, PALETTE.ringGold, 'center', true);
      context.globalAlpha = 1;
    }
    // Next-ring distance readout.
    const ring = world.nextRing();
    if (ring) {
      const dist = Math.max(0, Math.round(ring.z - state.distance));
      text(`NEXT RING ${dist} FT`, 640, 560, 16, PALETTE.ringNext, 'center', true);
    } else if (state.leg === 2 && !state.won) {
      const dist = Math.max(0, Math.round(world.runway.z0 - state.distance));
      text(dist > 0 ? `RUNWAY ${dist} FT — DESCEND AND LINE UP` : 'LAND NOW — GENTLE AND CENTRED', 640, 560, 16, PALETTE.hudGreen, 'center', true);
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(8, 12, 22, 0.82)';
    context.fillRect(x - 8, y - 8, PANEL.width + 16, height + 16);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 72, 46, PALETTE.hudText, 'center', true);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 34, 22, PALETTE.ringGold, 'center', true);
  }

  function drawVignette() {
    const grad = context.createRadialGradient(640, 360, 380, 640, 360, 780);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.28)');
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  /** Paint one frame: the world, then the HUD or a panel for the screen the game is on. */
  function draw(world, screen, best, t, muted) {
    const state = world.state;
    state.best = best;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#0b1220';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (state.shake > 0) {
      const mag = state.shake * 9;
      context.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }
    // Camera roll follows the bank, so turning tilts the whole world.
    context.save();
    context.translate(FIELD.planeScreenX, FIELD.horizonY);
    context.rotate(-state.plane.bank * 0.38);
    context.translate(-FIELD.planeScreenX, -FIELD.horizonY);
    drawSky(world, t);
    drawSea(world, t);
    const cloudsFar = world.clouds.filter((c) => c.z - state.distance > 6000);
    const cloudsNear = world.clouds.filter((c) => c.z - state.distance <= 6000);
    for (const cloud of cloudsFar) drawCloud(world, cloud, false);
    const islandsSorted = [...world.islands].sort((a, b) => b.z - a.z);
    for (const island of islandsSorted) drawIsland(world, island);
    if (state.leg === 2 || state.distance > world.runway.z0 - 9000) drawRunway(world, t);
    const ringsSorted = [...world.rings].filter((r) => !r.passed).sort((a, b) => b.z - a.z);
    for (const ring of ringsSorted) drawRing(world, ring, ring === world.nextRing(), t);
    const obstacles = [
      ...world.balloons.filter((b) => b.active).map((b) => ({ z: b.z, draw: () => drawBalloon(world, b) })),
      ...world.storms.filter((s) => s.active).map((s) => ({ z: s.z, draw: () => drawCloud(world, s, true) })),
    ].sort((a, b) => b.z - a.z);
    for (const obstacle of obstacles) obstacle.draw();
    for (const cloud of cloudsNear) drawCloud(world, cloud, false);
    drawPlaneShadow(world);
    context.restore();
    drawPlane(world, t);
    drawVignette();

    if (screen === SCREEN_TITLE) {
      const lines = [
        'Fly the island ring rally: thread every golden ring,',
        'mind your fuel, dodge balloons and storm cells,',
        'then land gently on the runway to finish the sortie.',
        '',
        `BEST SCORE ${Math.floor(best)}`,
        'ARROWS / WASD fly · SHIFT boost · Q / E throttle · P pause · M sound',
      ];
      drawPanel('CLOUDHARBOUR', lines, 'Press SPACE or CLICK to fly', PALETTE.ringGold);
      text('ISLAND RING RALLY', FIELD.width / 2, 268, 20, PALETTE.hudAmber, 'center', true);
      return;
    }
    drawHud(world, t, screen);
    drawCockpitPanel(world, t);
    if (muted) text('SOUND OFF (M)', 1256, 580, 13, PALETTE.muted, 'right');
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The islands will wait for you.', ''], 'Press P to keep flying');
    } else if (screen === SCREEN_OVER) {
      const lines = [
        `${state.overReason}`,
        `Score ${Math.floor(state.score)}   ·   Rings ${state.ringsCollected} / ${RING.count}`,
        `Best combo x${state.bestCombo}   ·   Best score ${Math.floor(best)}`,
        '',
      ];
      drawPanel('SORTIE OVER', lines, 'Press SPACE or CLICK to fly again', PALETTE.hudRed);
    } else if (screen === SCREEN_WIN) {
      const lines = [
        'You landed on the runway — sortie complete!',
        `Rings ${state.ringsCollected} / ${RING.count}   ·   Best combo x${state.bestCombo}`,
        `Landing bonus +${state.landedBonus}   ·   Fuel left ${Math.round(state.fuel)}%   ·   Hull ${state.hull}/3`,
        `FINAL SCORE ${Math.floor(state.score)}   ·   Best ${Math.floor(best)}`,
        '',
      ];
      drawPanel('MISSION COMPLETE', lines, 'Press SPACE or CLICK to fly again', PALETTE.hudGreen);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
