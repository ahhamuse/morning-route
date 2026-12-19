// Instruments and screens: compass tape, altitude and speed tapes,
// throttle and fuel gauges, route map, target marker, title and results.
import { CHECKPOINTS, PALETTE, RUNWAY, VIEW } from './config.js';
import { bearingTo, distanceTo, headingDegrees, landingChecklist, nextTarget } from './flight.js';
import { project } from './render.js';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = PALETTE.panel; ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1.2; ctx.stroke();
}

function text(ctx, value, x, y, size, colour = PALETTE.cream, align = 'left', weight = 600) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px Georgia, "Times New Roman", serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function drawCompass(ctx, state) {
  const cx = VIEW.width / 2, y = 30, w = 430;
  panel(ctx, cx - w / 2, 12, w, 52, 12);
  const heading = headingDegrees(state.heading);
  const target = nextTarget(state);
  const targetHeading = headingDegrees(bearingTo(state, target.x, target.z));
  ctx.save();
  ctx.beginPath(); ctx.roundRect(cx - w / 2 + 6, 16, w - 12, 44, 9); ctx.clip();
  for (let d = -60; d <= 60; d += 5) {
    const deg = ((Math.round((heading + d) / 5) * 5) % 360 + 360) % 360;
    const offset = ((deg - heading + 540) % 360) - 180;
    const x = cx + offset * 3.4;
    const major = deg % 30 === 0;
    ctx.strokeStyle = major ? PALETTE.amber : 'rgba(255,243,214,0.55)';
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath(); ctx.moveTo(x, 46); ctx.lineTo(x, major ? 34 : 40); ctx.stroke();
    if (major) {
      const label = deg === 0 ? 'N' : deg === 90 ? 'E' : deg === 180 ? 'S' : deg === 270 ? 'W' : String(deg / 10);
      text(ctx, label, x, 26, 14, PALETTE.cream, 'center', 700);
    }
  }
  // Target bug on the tape.
  const bugOffset = ((targetHeading - heading + 540) % 360) - 180;
  if (Math.abs(bugOffset) < 62) {
    const bx = cx + bugOffset * 3.4;
    ctx.fillStyle = PALETTE.good;
    ctx.beginPath(); ctx.moveTo(bx, 58); ctx.lineTo(bx - 6, 48); ctx.lineTo(bx + 6, 48); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath(); ctx.moveTo(cx, 12); ctx.lineTo(cx - 7, 2); ctx.lineTo(cx + 7, 2); ctx.closePath(); ctx.fill();
  text(ctx, `${String(Math.round(heading)).padStart(3, '0')}°`, cx, 78, 17, PALETTE.ink, 'center', 700);
  void y;
}

function drawTape(ctx, x, label, value, unit, step, colour) {
  const y0 = 210, h = 300;
  panel(ctx, x, y0, 86, h, 12);
  text(ctx, label, x + 43, y0 + 22, 13, PALETTE.amber, 'center', 700);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 5, y0 + 38, 76, h - 84, 8); ctx.clip();
  const centreY = y0 + h / 2 + 8;
  const base = Math.round(value / step) * step;
  for (let i = -4; i <= 4; i++) {
    const v = base + i * step;
    if (v < 0) continue;
    const y = centreY - (v - value) / step * 34;
    if (y < y0 + 46 || y > y0 + h - 46) continue;
    ctx.strokeStyle = 'rgba(255,243,214,0.6)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x + 12, y); ctx.lineTo(x + 30, y); ctx.stroke();
    text(ctx, String(v), x + 58, y, 14, PALETTE.cream, 'center', 600);
  }
  ctx.restore();
  // Current-value window.
  ctx.beginPath(); ctx.roundRect(x + 8, centreY - 21, 70, 42, 8);
  ctx.fillStyle = colour; ctx.fill();
  text(ctx, String(Math.round(value)), x + 43, centreY - 4, 21, PALETTE.ink, 'center', 800);
  text(ctx, unit, x + 43, centreY + 13, 11, PALETTE.ink, 'center', 700);
}

function drawGauges(ctx, state) {
  panel(ctx, 18, 646, 252, 136, 14);
  text(ctx, 'THROTTLE', 38, 670, 13, PALETTE.amber, 'left', 700);
  text(ctx, `${Math.round(state.throttle * 100)}%`, 248, 670, 17, PALETTE.cream, 'right', 700);
  ctx.fillStyle = 'rgba(255,243,214,0.18)';
  ctx.beginPath(); ctx.roundRect(38, 684, 212, 14, 7); ctx.fill();
  const tg = ctx.createLinearGradient(38, 0, 250, 0);
  tg.addColorStop(0, '#7fe0a8'); tg.addColorStop(0.7, PALETTE.amber); tg.addColorStop(1, PALETTE.red);
  ctx.fillStyle = tg;
  ctx.beginPath(); ctx.roundRect(38, 684, Math.max(8, 212 * state.throttle), 14, 7); ctx.fill();
  text(ctx, 'FUEL', 38, 722, 13, PALETTE.amber, 'left', 700);
  text(ctx, `${Math.round(state.fuel)}%`, 248, 722, 17,
    state.fuel < 18 ? PALETTE.bad : PALETTE.cream, 'right', 700);
  ctx.fillStyle = 'rgba(255,243,214,0.18)';
  ctx.beginPath(); ctx.roundRect(38, 736, 212, 14, 7); ctx.fill();
  ctx.fillStyle = state.fuel < 18 ? PALETTE.bad : '#5fb8d8';
  ctx.beginPath(); ctx.roundRect(38, 736, Math.max(0, 212 * state.fuel / 100), 14, 7); ctx.fill();
  const vs = Math.round(state.verticalSpeed * 2.2);
  text(ctx, `V/S ${vs >= 0 ? '+' : ''}${vs} fpm`, 38, 766, 13, 'rgba(255,243,214,0.85)', 'left', 600);
  text(ctx, `WIND ${state.wind >= 0 ? '→' : '←'} ${Math.abs(Math.round(state.wind))} kt`, 248, 766, 13,
    'rgba(255,243,214,0.85)', 'right', 600);
}

function drawRouteMap(ctx, state) {
  const x = 1006, y = 560, w = 256, h = 222;
  panel(ctx, x, y, w, h, 14);
  text(ctx, 'MORNING ROUTE', x + 18, y + 24, 14, PALETTE.amber, 'left', 700);
  text(ctx, formatTime(state.time), x + w - 18, y + 24, 16, PALETTE.cream, 'right', 700);
  const mapX = (wx) => x + 34 + (wx + 1500) / 4300 * (w - 68);
  const mapY = (wz) => y + h - 30 - (wz + 520) / 7000 * (h - 92);
  const points = [
    { x: 0, z: -420, label: 'START' },
    ...CHECKPOINTS.map((c) => ({ x: c.ring.x, z: c.ring.z, label: c.city })),
    { x: RUNWAY.x, z: RUNWAY.zFar, label: 'RWY 36' },
  ];
  ctx.strokeStyle = 'rgba(255,201,94,0.75)'; ctx.lineWidth = 2.4;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  points.forEach((p, i) => (i === 0 ? ctx.moveTo(mapX(p.x), mapY(p.z)) : ctx.lineTo(mapX(p.x), mapY(p.z))));
  ctx.stroke(); ctx.setLineDash([]);
  points.forEach((p, i) => {
    const done = i > 0 && i <= state.checkpoint;
    const next = i === state.checkpoint + 1;
    ctx.fillStyle = done ? PALETTE.good : next ? PALETTE.amber : 'rgba(255,243,214,0.75)';
    ctx.beginPath(); ctx.arc(mapX(p.x), mapY(p.z), next ? 6 : 4.4, 0, Math.PI * 2); ctx.fill();
    const labelLeft = mapX(p.x) > x + w - 92;
    text(ctx, p.label, mapX(p.x) + (labelLeft ? -9 : 9), mapY(p.z), 10.5,
      'rgba(255,243,214,0.92)', labelLeft ? 'right' : 'left', 700);
  });
  // Plane arrow.
  const px = mapX(state.x), py = mapY(state.z);
  ctx.save(); ctx.translate(px, py); ctx.rotate(state.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawTargetMarker(ctx, cam, state) {
  const target = nextTarget(state);
  const dist = distanceTo(state, target.x, target.z);
  const p = project(cam, target.x, target.alt, target.z);
  const label = `${target.label} · ${dist > 950 ? (dist / 1000).toFixed(1) + ' km' : Math.round(dist) + ' m'}`;
  if (p && p.x > 70 && p.x < VIEW.width - 70 && p.y > 90 && p.y < VIEW.height - 90) {
    ctx.strokeStyle = PALETTE.good; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, 17, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p.x - 26, p.y); ctx.lineTo(p.x - 19, p.y);
    ctx.moveTo(p.x + 19, p.y); ctx.lineTo(p.x + 26, p.y);
    ctx.moveTo(p.x, p.y - 26); ctx.lineTo(p.x, p.y - 19);
    ctx.moveTo(p.x, p.y + 19); ctx.lineTo(p.x, p.y + 26);
    ctx.stroke();
    const labelY = p.y > 330 ? p.y - 74 : p.y + 34;
    panel(ctx, p.x - 104, labelY, 208, 34, 9);
    text(ctx, label, p.x, labelY + 18, 14.5, PALETTE.cream, 'center', 700);
  } else {
    // Edge arrow pointing toward the next ring or the runway.
    const rel = ((bearingTo(state, target.x, target.z) - state.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    const ex = VIEW.width / 2 + Math.sin(rel) * 430;
    const ey = 150 + Math.abs(Math.sin(rel)) * 60;
    ctx.save(); ctx.translate(ex, ey); ctx.rotate(rel);
    ctx.fillStyle = PALETTE.good;
    ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(11, 12); ctx.lineTo(0, 5); ctx.lineTo(-11, 12); ctx.closePath(); ctx.fill();
    ctx.restore();
    panel(ctx, ex - 104, ey + 24, 208, 34, 9);
    text(ctx, label, ex, ey + 42, 14.5, PALETTE.cream, 'center', 700);
  }
}

export function drawHud(ctx, cam, state, mode) {
  drawCompass(ctx, state);
  // Score and leg, top left.
  panel(ctx, 18, 14, 258, 92, 14);
  text(ctx, 'MORNING ROUTE', 36, 38, 19, PALETTE.amber, 'left', 800);
  const leg = state.checkpoint < CHECKPOINTS.length
    ? CHECKPOINTS[state.checkpoint].blurb : 'All rings threaded — land on RWY 36';
  text(ctx, leg, 36, 64, 13.5, 'rgba(255,243,214,0.9)', 'left', 600);
  text(ctx, `SCORE ${state.score}`, 36, 88, 15, PALETTE.cream, 'left', 700);
  // Ring pips, top right.
  panel(ctx, 1046, 14, 216, 92, 14);
  text(ctx, 'CHECKPOINTS', 1064, 38, 13, PALETTE.amber, 'left', 700);
  CHECKPOINTS.forEach((c, i) => {
    const x = 1082 + i * 62, y = 74;
    ctx.strokeStyle = i < state.checkpoint ? PALETTE.good : i === state.checkpoint ? PALETTE.amber : 'rgba(255,243,214,0.45)';
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.stroke();
    text(ctx, c.city.slice(0, 3), x, y + 1, 10, PALETTE.cream, 'center', 800);
  });
  drawTape(ctx, 18, 'ALT', Math.max(0, (state.alt - 7) * 3.1), 'FEET', 200, '#ffd98a');
  drawTape(ctx, VIEW.width - 104, 'SPEED', state.speed, 'KNOTS', 20,
    state.stalled ? '#ff9a86' : '#a8e6c0');
  drawGauges(ctx, state);
  drawRouteMap(ctx, state);
  if (mode === 'flying') drawTargetMarker(ctx, cam, state);

  // Centre flight-path marker.
  ctx.strokeStyle = 'rgba(255,243,214,0.85)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(640, 392, 9, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(612, 392); ctx.lineTo(629, 392);
  ctx.moveTo(651, 392); ctx.lineTo(668, 392);
  ctx.moveTo(640, 380); ctx.lineTo(640, 384);
  ctx.stroke();

  if (state.message && state.time < state.messageUntil) {
    panel(ctx, 440, 104, 400, 46, 12);
    text(ctx, state.message, 640, 128, 19, PALETTE.amber, 'center', 800);
  }
  const warnings = [];
  if (state.stalled) warnings.push(['STALL — nose down, add power', PALETTE.bad]);
  else if (state.fuel <= 0) warnings.push(['TANKS DRY — glide to the runway', PALETTE.bad]);
  else if (state.fuel < 18) warnings.push(['LOW FUEL', PALETTE.warn]);
  if (state.alt < 120 && state.checkpoint < CHECKPOINTS.length && !state.outcome) {
    warnings.push(['LOW — mind the rooftops', PALETTE.warn]);
  }
  warnings.slice(0, 2).forEach(([label, colour], i) => {
    panel(ctx, 490, 160 + i * 42, 300, 36, 10);
    text(ctx, label, 640, 179 + i * 42, 15, colour, 'center', 800);
  });

  // Landing checklist on final approach.
  if (state.checkpoint >= CHECKPOINTS.length && !state.outcome && mode === 'flying') {
    panel(ctx, 118, 128, 252, 150, 14);
    text(ctx, 'LANDING CHECK', 136, 152, 14, PALETTE.amber, 'left', 700);
    landingChecklist(state).forEach((item, i) => {
      text(ctx, item.ok ? '✓' : '·', 140, 182 + i * 24, 16, item.ok ? PALETTE.good : PALETTE.warn, 'left', 800);
      text(ctx, item.label, 162, 182 + i * 24, 14, PALETTE.cream, 'left', 600);
    });
  }
  text(ctx, '←→ / A D bank · ↑↓ pitch · W S throttle · F flaps · P pause · M sound',
    640, 786, 13, 'rgba(23,48,58,0.78)', 'center', 600);
}

export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(10,32,42,0.34)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 56, 92, 560, 618, 20);
  text(ctx, 'MORNING ROUTE', 92, 156, 47, PALETTE.amber, 'left', 800);
  text(ctx, '晨光航线 · a little plane, three cities', 94, 196, 19, PALETTE.cream, 'left', 600);
  const lines = [
    'Dawn patrol in a cream-and-red runabout:',
    'thread the gold ring by the Eiffel Tower,',
    'turn for the Sagrada Família spires, skim',
    'the Amsterdam canals — then land it.',
    '',
    'Centred rings score most. Full throttle',
    'burns fuel; slow flight stalls. The last',
    'decision is always the landing.',
  ];
  lines.forEach((line, i) => text(ctx, line, 94, 238 + i * 27, 18, 'rgba(255,243,214,0.94)', 'left', 500));
  // Route strip.
  const stops = ['PARIS', 'BARCELONA', 'AMSTERDAM', 'RWY 36'];
  stops.forEach((stop, i) => {
    const x = 112 + i * 132, y = 500;
    ctx.strokeStyle = PALETTE.amber; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, 17, 0, Math.PI * 2); ctx.stroke();
    text(ctx, String(i + 1), x, y + 1, 15, PALETTE.cream, 'center', 800);
    text(ctx, stop, x, y + 36, 12, PALETTE.cream, 'center', 700);
    if (i < stops.length - 1) {
      ctx.strokeStyle = 'rgba(255,201,94,0.6)'; ctx.setLineDash([5, 5]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x + 22, y); ctx.lineTo(x + 110, y); ctx.stroke(); ctx.setLineDash([]);
    }
  });
  // Start button (clickable; main.js hit-tests this box).
  ctx.beginPath(); ctx.roundRect(94, 572, 300, 62, 14);
  ctx.fillStyle = PALETTE.amber; ctx.fill();
  text(ctx, 'TAKE OFF  →', 244, 604, 23, PALETTE.ink, 'center', 800);
  text(ctx, 'or press Enter', 420, 604, 16, 'rgba(255,243,214,0.85)', 'left', 600);
  text(ctx, '←→ bank · ↑↓ pitch · W/S throttle · drag mouse to steer',
    94, 672, 15, 'rgba(255,243,214,0.8)', 'left', 600);
  void state;
}

export function drawResults(ctx, state) {
  ctx.fillStyle = 'rgba(10,32,42,0.30)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 330, 108, 620, 560, 20);
  const landed = state.outcome === 'landed';
  text(ctx, landed ? 'ROUTE COMPLETE' : 'FLIGHT OVER', 640, 162, 38,
    landed ? PALETTE.amber : PALETTE.bad, 'center', 800);
  text(ctx, state.landing ? state.landing.grade : '', 640, 206, 24, PALETTE.cream, 'center', 700);
  if (state.landing) {
    wrapText(ctx, state.landing.detail, 640, 244, 500, 19, 26);
  }
  const rows = [
    ['Rings threaded', `${state.rings.length} / ${CHECKPOINTS.length}`],
    ...state.rings.map((r) => [`  ${r.city} ring`, `+${r.points}${r.centred > 0.72 ? '  centred' : ''}`]),
    ['Flight time', formatTime(state.time)],
    ['Fuel remaining', `${Math.round(state.fuel)}%`],
    ['Final score', String(state.score)],
  ];
  rows.forEach(([label, value], i) => {
    const y = 318 + i * 34;
    text(ctx, label, 420, y, 18, 'rgba(255,243,214,0.9)', 'left', i === rows.length - 1 ? 800 : 600);
    text(ctx, value, 860, y, 18, i === rows.length - 1 ? PALETTE.amber : PALETTE.cream, 'right', 800);
  });
  if (landed) {
    const stars = state.score > 3600 ? 3 : state.score > 2600 ? 2 : 1;
    text(ctx, '★ '.repeat(stars) + '☆ '.repeat(3 - stars), 640, 318 + rows.length * 34 + 8, 30, PALETTE.amber, 'center', 800);
  }
  ctx.beginPath(); ctx.roundRect(490, 596, 300, 56, 14);
  ctx.fillStyle = PALETTE.amber; ctx.fill();
  text(ctx, 'FLY AGAIN  (R)', 640, 625, 21, PALETTE.ink, 'center', 800);
}

function wrapText(ctx, value, cx, y, maxWidth, size, lineHeight) {
  ctx.font = `600 ${size}px Georgia, serif`;
  const words = value.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(line + ' ' + word).width > maxWidth && line) {
      text(ctx, line, cx, yy, size, 'rgba(255,243,214,0.9)', 'center', 600);
      line = word; yy += lineHeight;
    } else line = line ? line + ' ' + word : word;
  }
  if (line) text(ctx, line, cx, yy, size, 'rgba(255,243,214,0.9)', 'center', 600);
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(10,32,42,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 470, 320, 340, 150, 18);
  text(ctx, 'PAUSED', 640, 372, 34, PALETTE.amber, 'center', 800);
  text(ctx, 'P to resume · R to restart', 640, 420, 17, PALETTE.cream, 'center', 600);
}
