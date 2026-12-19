// Flight model: throttle, pitch, banked turns, stall, fuel, wind,
// checkpoint rings and the landing judgement. Pure state in, events out.
import { CHECKPOINTS, RUNWAY, START, TUNING } from './config.js';
import { buildingAt } from './world.js';

export function createFlight() {
  return {
    x: START.x, z: START.z, alt: START.alt, heading: START.heading,
    pitch: 0.02, roll: 0, speed: START.speed, throttle: TUNING.cruiseThrottle,
    fuel: 100, verticalSpeed: 0, time: 0, score: 0,
    checkpoint: 0, rings: [], ringBest: Infinity, message: '', messageUntil: 0,
    outcome: null, landing: null, wind: 0, stalled: false, shake: 0,
  };
}

export function headingDegrees(heading) {
  return ((heading * 180 / Math.PI) % 360 + 360) % 360;
}

export function bearingTo(state, tx, tz) {
  return Math.atan2(tx - state.x, tz - state.z);
}

export function distanceTo(state, tx, tz) {
  return Math.hypot(tx - state.x, tz - state.z);
}

export function nextTarget(state) {
  if (state.checkpoint < CHECKPOINTS.length) {
    const c = CHECKPOINTS[state.checkpoint];
    return { x: c.ring.x, z: c.ring.z, alt: c.ring.alt, label: c.leg, city: c.city };
  }
  return { x: RUNWAY.x, z: (RUNWAY.zNear + RUNWAY.zFar) / 2, alt: 0, label: 'Land ' + RUNWAY.name, city: 'RUNWAY' };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const approach = (v, target, step) => v + clamp(target - v, -step, step);

export function stepFlight(state, input, dt) {
  if (state.outcome) return [];
  const events = [];
  state.time += dt;

  // Throttle and fuel: full power is fast and thirsty; empty tanks glide.
  state.throttle = clamp(state.throttle + input.throttle * dt * 0.55, 0, 1);
  if (state.fuel > 0) state.fuel = Math.max(0, state.fuel - dt * TUNING.fuelBurn * (0.35 + state.throttle * 1.15));
  const power = state.fuel > 0 ? state.throttle : 0;

  // Banked turn: roll in, the nose follows; roll out and it settles.
  const rollTarget = input.roll * TUNING.maxRoll;
  state.roll = approach(state.roll, rollTarget, TUNING.rollRate * dt);
  const turnAuthority = clamp(state.speed / 130, 0.45, 1.25);
  state.heading += Math.sin(state.roll) * TUNING.turnRate * turnAuthority * dt;

  // Pitch, with a stall that drops the nose until speed returns.
  state.stalled = state.speed < TUNING.stallSpeed && state.alt > 30;
  const pitchTarget = state.stalled ? -0.3 : input.pitch * TUNING.maxPitch;
  state.pitch = approach(state.pitch, pitchTarget, TUNING.pitchRate * dt);
  state.shake = state.stalled ? Math.min(1, state.shake + dt * 3) : Math.max(0, state.shake - dt * 2);

  // Speed trades against climb; drag grows with speed, flaps add drag.
  const thrust = power * 62;
  const drag = 8 + state.speed * 0.16 + (input.flaps ? 16 : 0);
  const gravityTrade = -Math.sin(state.pitch) * 95;
  state.speed = clamp(state.speed + (thrust - drag + gravityTrade) * dt, TUNING.minSpeed, TUNING.maxSpeed);

  // A gentle crosswind that veers by leg, so headings need correcting.
  state.wind = Math.sin(state.time * 0.11 + state.checkpoint * 1.7) * 7;
  const forward = state.speed * 0.92;
  state.x += (Math.sin(state.heading) * forward + state.wind * 0.35) * dt;
  state.z += Math.cos(state.heading) * forward * dt;
  const lift = clamp((state.speed - 58) / 70, 0, 1);
  state.verticalSpeed = Math.sin(state.pitch) * state.speed * 0.85 - (1 - lift) * 26;
  state.alt += state.verticalSpeed * dt;
  state.alt = Math.min(state.alt, 1500);

  // Checkpoint ring: proximity scores, centred passes score most.
  if (state.checkpoint < CHECKPOINTS.length) {
    const c = CHECKPOINTS[state.checkpoint];
    const d = Math.hypot(state.x - c.ring.x, state.z - c.ring.z, state.alt - c.ring.alt);
    // Score the closest approach, not first contact with the rim:
    // track the best distance inside the ring, settle as you leave it.
    if (d < c.ring.radius) state.ringBest = Math.min(state.ringBest, d);
    if ((d >= c.ring.radius && state.ringBest < c.ring.radius) || state.ringBest < 22) {
      const centred = 1 - state.ringBest / c.ring.radius;
      state.ringBest = Infinity;
      const points = Math.round(TUNING.ringScore + centred * TUNING.centreBonus);
      state.score += points;
      state.rings.push({ city: c.city, points, centred });
      state.checkpoint += 1;
      state.message = centred > 0.72 ? `${c.city} RING — CENTRED! +${points}` : `${c.city} RING +${points}`;
      state.messageUntil = state.time + 3.2;
      events.push({ type: 'ring', city: c.city, points, centred });
    }
  }

  // Buildings are solid; the ground is judged as a landing or a crash.
  const hit = buildingAt(state.x, state.z, state.alt);
  if (hit) {
    state.outcome = 'crashed';
    state.landing = { grade: 'Into the rooftops', detail: 'A city block ended the flight. Climb earlier over the roofs.' };
    events.push({ type: 'crash' });
    return events;
  }
  if (state.alt <= 7) {
    state.alt = 7;
    judgeTouchdown(state);
    events.push({ type: state.outcome === 'landed' ? 'landed' : 'crash' });
  }
  return events;
}

function judgeTouchdown(state) {
  const onStrip = Math.abs(state.x - RUNWAY.x) < RUNWAY.width / 2
    && state.z > RUNWAY.zNear && state.z < RUNWAY.zFar;
  const headingError = Math.abs(((headingDegrees(state.heading) + 540) % 360) - 180);
  const aligned = headingError < 28 || headingError > 332;
  const gentle = state.verticalSpeed > -190;
  if (state.checkpoint < CHECKPOINTS.length) {
    state.outcome = 'crashed';
    state.landing = { grade: 'Down too soon', detail: 'The route was not finished: thread every ring before landing.' };
  } else if (!onStrip) {
    state.outcome = 'crashed';
    state.landing = { grade: 'Off the runway', detail: 'Touchdown outside the strip. Line up on the centreline lights.' };
  } else if (!aligned || state.speed > 138 || !gentle) {
    state.outcome = 'crashed';
    state.landing = {
      grade: state.speed > 138 ? 'Too fast to stop' : 'Hard arrival',
      detail: 'Come in slower, wings level, sinking gently onto the numbers.',
    };
  } else {
    state.outcome = 'landed';
    const centre = 1 - Math.abs(state.x - RUNWAY.x) / (RUNWAY.width / 2);
    const softness = clamp(1 + state.verticalSpeed / 190, 0, 1);
    const speedScore = clamp(1 - Math.abs(state.speed - 88) / 60, 0, 1);
    const quality = centre * 0.4 + softness * 0.35 + speedScore * 0.25;
    const bonus = Math.round(400 + quality * 900 + state.fuel * 4);
    state.score += bonus;
    state.landing = {
      grade: quality > 0.8 ? 'Feather landing' : quality > 0.55 ? 'Firm and tidy' : 'Down, with a bounce',
      detail: `Touchdown ${Math.round(state.speed)} kt, ${Math.abs(Math.round(state.x - RUNWAY.x))} m off centre. Landing bonus +${bonus}.`,
      quality, bonus,
    };
  }
}

export function landingChecklist(state) {
  const headingError = Math.abs(((headingDegrees(state.heading) + 540) % 360) - 180);
  return [
    { label: 'Speed under 120 kt', ok: state.speed < 120 },
    { label: 'Lined up on RWY 36', ok: headingError < 28 || headingError > 332 },
    { label: 'Gentle descent', ok: state.verticalSpeed > -190 && state.verticalSpeed < 60 },
    { label: 'Fuel in reserve', ok: state.fuel > 8 },
  ];
}
