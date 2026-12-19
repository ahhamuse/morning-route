// Chase-view renderer: a hand-rolled perspective projection over canvas 2D.
// Sky and sun first, then fields, water, cities, landmarks, rings, the
// runway, and finally the little plane the camera follows.
import { CHECKPOINTS, PALETTE, RUNWAY, VIEW } from './config.js';
import { BUILDINGS, CANALS, CLOUDS, SEA, SEINE, TREES, fieldColour, hash2 } from './world.js';

export function makeCamera(state, time, reducedMotion) {
  const shake = reducedMotion ? 0 : state.shake * 5;
  return {
    x: state.x - Math.sin(state.heading) * 70,
    z: state.z - Math.cos(state.heading) * 70,
    y: state.alt + 34,
    heading: state.heading, pitch: state.pitch, roll: state.roll,
    horizon: VIEW.height * 0.47 + state.pitch * 340,
    shakeX: Math.sin(time * 47) * shake, shakeY: Math.cos(time * 39) * shake,
  };
}

export function project(cam, x, y, z) {
  const dx = x - cam.x, dz = z - cam.z;
  const sin = Math.sin(cam.heading), cos = Math.cos(cam.heading);
  const fwd = dx * sin + dz * cos;
  const right = dx * cos - dz * sin;
  if (fwd < 24) return null;
  let sx = VIEW.width / 2 + (right / fwd) * VIEW.focal;
  let sy = cam.horizon - ((y - cam.y) / fwd) * VIEW.focal;
  // The world tilts a little against the bank; the plane banks more.
  const tilt = -cam.roll * 0.5;
  const ox = sx - VIEW.width / 2, oy = sy - cam.horizon;
  sx = VIEW.width / 2 + ox * Math.cos(tilt) - oy * Math.sin(tilt) + cam.shakeX;
  sy = cam.horizon + ox * Math.sin(tilt) + oy * Math.cos(tilt) + cam.shakeY;
  return { x: sx, y: sy, fwd, scale: VIEW.focal / fwd };
}

function polygon(ctx, points, fill, stroke) {
  if (points.some((p) => !p)) return false;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  return true;
}

function drawSky(ctx, cam, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, '#7ec3e8'); g.addColorStop(0.42, '#bfe3f2');
  g.addColorStop(0.62, '#f7e3b8'); g.addColorStop(1, '#f2c98d');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Morning sun, low in the east, with a warm halo.
  const sun = project(cam, cam.x + 5200, 1050, cam.z + 2600);
  if (sun) {
    const halo = ctx.createRadialGradient(sun.x, sun.y, 8, sun.x, sun.y, 260);
    halo.addColorStop(0, 'rgba(255,240,190,0.95)');
    halo.addColorStop(0.25, 'rgba(255,214,140,0.55)');
    halo.addColorStop(1, 'rgba(255,214,140,0)');
    ctx.fillStyle = halo; ctx.fillRect(sun.x - 270, sun.y - 270, 540, 540);
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath(); ctx.arc(sun.x, sun.y, 34, 0, Math.PI * 2); ctx.fill();
  }
  // Distant hills along the horizon.
  ctx.fillStyle = 'rgba(96,138,140,0.55)';
  ctx.beginPath(); ctx.moveTo(0, cam.horizon + 6);
  for (let x = 0; x <= VIEW.width; x += 64) {
    const n = hash2(Math.floor((x + cam.heading * 900) / 64), 7);
    ctx.lineTo(x, cam.horizon - 14 - n * 46);
  }
  ctx.lineTo(VIEW.width, cam.horizon + 6); ctx.closePath(); ctx.fill();
  void time;
}

function drawGround(ctx, cam, state) {
  // Base earth below the horizon, then the patchwork fields.
  ctx.fillStyle = '#7fae62';
  ctx.fillRect(0, cam.horizon - 4, VIEW.width, VIEW.height - cam.horizon + 4);
  const cell = 420, reach = 3000;
  const cells = [];
  const cx0 = Math.floor((state.x - reach) / cell), cx1 = Math.floor((state.x + reach) / cell);
  const cz0 = Math.floor((state.z - reach) / cell), cz1 = Math.floor((state.z + reach) / cell);
  for (let cx = cx0; cx <= cx1; cx++) for (let cz = cz0; cz <= cz1; cz++) {
    const mx = cx * cell + cell / 2, mz = cz * cell + cell / 2;
    const d = Math.hypot(mx - state.x, mz - state.z);
    if (d < reach) cells.push({ cx, cz, d });
  }
  cells.sort((a, b) => b.d - a.d);
  for (const { cx, cz } of cells) {
    const x0 = cx * cell, z0 = cz * cell;
    const pts = [
      project(cam, x0, 0, z0), project(cam, x0 + cell, 0, z0),
      project(cam, x0 + cell, 0, z0 + cell), project(cam, x0, 0, z0 + cell),
    ];
    if (pts.every(Boolean)) polygon(ctx, pts, fieldColour(cx, cz), 'rgba(70,110,60,0.35)');
  }
  // The sea east of Barcelona, only once that leg is in view.
  if (state.z < 1250 || state.z > 4300) return;
  const seaPts = [
    project(cam, SEA.x, 0, SEA.z0), project(cam, SEA.x + 4200, 0, SEA.z0),
    project(cam, SEA.x + 4200, 0, SEA.z1), project(cam, SEA.x, 0, SEA.z1),
  ];
  if (seaPts.every(Boolean)) polygon(ctx, seaPts, '#4f9db8');
}

function ribbon(ctx, cam, line, width, colour) {
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, az] = line[i], [bx, bz] = line[i + 1];
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len * width / 2, nz = dx / len * width / 2;
    const pts = [
      project(cam, ax + nx, 1, az + nz), project(cam, bx + nx, 1, bz + nz),
      project(cam, bx - nx, 1, bz - nz), project(cam, ax - nx, 1, az - nz),
    ];
    if (pts.every(Boolean)) polygon(ctx, pts, colour);
  }
}

function drawWater(ctx, cam, state) {
  if (state.z < 2200) {
    ribbon(ctx, cam, SEINE, 130, '#5fa8bf');
    ribbon(ctx, cam, SEINE, 96, '#74bcd2');
  }
  if (state.z < 3200) return;
  for (const canal of CANALS) {
    ribbon(ctx, cam, canal, 74, '#4f93a8');
    ribbon(ctx, cam, canal, 52, '#67aec2');
  }
}

function drawBuildings(ctx, cam, state) {
  const visible = BUILDINGS
    .map((b) => ({ b, d: Math.hypot(b.x - state.x, b.z - state.z) }))
    .filter(({ d }) => d < 2900)
    .sort((a, b2) => b2.d - a.d);
  for (const { b, d } of visible) {
    const hw = b.w / 2, hd = b.d / 2;
    const corners = [
      [b.x - hw, b.z - hd], [b.x + hw, b.z - hd], [b.x + hw, b.z + hd], [b.x - hw, b.z + hd],
    ];
    const base = corners.map(([x, z]) => project(cam, x, 0, z));
    const top = corners.map(([x, z]) => project(cam, x, b.h, z));
    if (base.some((p) => !p) || top.some((p) => !p)) continue;
    const shade = d > 1900 ? 0.82 : 1;
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      // Only faces turned toward the camera.
      const mx = (corners[i][0] + corners[j][0]) / 2 - cam.x;
      const mz = (corners[i][1] + corners[j][1]) / 2 - cam.z;
      const nx = corners[j][1] - corners[i][1], nz = -(corners[j][0] - corners[i][0]);
      if (mx * nx + mz * nz > 0) continue;
      polygon(ctx, [base[i], base[j], top[j], top[i]], shadeColour(b.wall, shade * (i % 2 ? 0.86 : 1)));
      if (d < 1050) drawWindows(ctx, base[i], base[j], top[j], top[i], b.lit);
    }
    polygon(ctx, top, shadeColour(b.roof, shade), 'rgba(60,50,40,0.25)');
  }
}

function drawWindows(ctx, bl, br, tr, tl, lit) {
  ctx.fillStyle = lit > 0.5 ? 'rgba(255,224,150,0.85)' : 'rgba(52,78,96,0.75)';
  for (let row = 1; row <= 3; row++) for (let col = 1; col <= 3; col++) {
    const u = col / 4, v = row / 4;
    const x = bl.x + (br.x - bl.x) * u + (tl.x - bl.x) * v;
    const y = bl.y + (br.y - bl.y) * u + (tl.y - bl.y) * v;
    const s = Math.max(1.6, Math.abs(tr.x - tl.x) * 0.045);
    ctx.fillRect(x - s / 2, y - s / 2, s, s * 1.35);
  }
}

export function shadeColour(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * factor));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * factor));
  const b = Math.min(255, Math.round((n & 255) * factor));
  return `rgb(${r},${g},${b})`;
}

function drawTrees(ctx, cam, state) {
  const near = TREES
    .map((t) => ({ t, d: Math.hypot(t.x - state.x, t.z - state.z) }))
    .filter(({ d }) => d < 2200).sort((a, b) => b.d - a.d);
  for (const { t } of near) {
    const base = project(cam, t.x, 0, t.z);
    const top = project(cam, t.x, t.h, t.z);
    if (!base || !top) continue;
    const w = Math.max(2, t.h * 0.34 * base.scale);
    ctx.fillStyle = t.tone > 0.5 ? '#3f7d46' : '#4c8a4e';
    ctx.beginPath();
    ctx.moveTo(base.x - w, base.y); ctx.lineTo(top.x, top.y); ctx.lineTo(base.x + w, base.y);
    ctx.closePath(); ctx.fill();
  }
}

function landmarkFrame(cam, x, z, height, width) {
  const base = project(cam, x, 0, z);
  const top = project(cam, x, height, z);
  if (!base || !top || base.fwd > 2350) return null;
  return { base, top, h: base.y - top.y, w: width * base.scale };
}

function drawEiffel(ctx, cam, time) {
  const { x, z } = CHECKPOINTS[0].tower;
  const f = landmarkFrame(cam, x, z, 330, 230);
  if (!f) return;
  const { base, h, w } = f;
  ctx.save();
  // Filled iron silhouette: splayed feet, a great arch, two platforms,
  // then the long taper to the beacon. Lattice lines ride on top.
  const silhouette = ctx.createLinearGradient(base.x - w / 2, 0, base.x + w / 2, 0);
  silhouette.addColorStop(0, '#7a563e');
  silhouette.addColorStop(0.5, '#9a7350');
  silhouette.addColorStop(1, '#6b4a35');
  ctx.fillStyle = silhouette;
  ctx.beginPath();
  ctx.moveTo(base.x - w * 0.5, base.y);
  ctx.quadraticCurveTo(base.x - w * 0.36, base.y - h * 0.3, base.x - w * 0.19, base.y - h * 0.52);
  ctx.quadraticCurveTo(base.x - w * 0.1, base.y - h * 0.78, base.x - w * 0.035, base.y - h * 0.97);
  ctx.lineTo(base.x + w * 0.035, base.y - h * 0.97);
  ctx.quadraticCurveTo(base.x + w * 0.1, base.y - h * 0.78, base.x + w * 0.19, base.y - h * 0.52);
  ctx.quadraticCurveTo(base.x + w * 0.36, base.y - h * 0.3, base.x + w * 0.5, base.y);
  ctx.lineTo(base.x + w * 0.3, base.y);
  ctx.quadraticCurveTo(base.x + w * 0.24, base.y - h * 0.24, base.x, base.y - h * 0.27);
  ctx.quadraticCurveTo(base.x - w * 0.24, base.y - h * 0.24, base.x - w * 0.3, base.y);
  ctx.closePath(); ctx.fill();
  // Platforms with little balustrades.
  ctx.fillStyle = '#5d4230';
  for (const [v, half] of [[0.33, 0.34], [0.52, 0.24], [0.75, 0.13]]) {
    ctx.fillRect(base.x - w * half, base.y - h * v - Math.max(2, h * 0.012), w * half * 2, Math.max(3, h * 0.02));
  }
  // Lattice braces in a paler iron.
  ctx.strokeStyle = 'rgba(70,48,32,0.45)';
  ctx.lineWidth = Math.max(1, w * 0.012);
  for (let i = 0; i < 8; i++) {
    const v0 = 0.05 + i * 0.115, v1 = v0 + 0.115;
    const half = (v) => w * (0.47 - v * 0.43);
    ctx.beginPath();
    ctx.moveTo(base.x - half(v0), base.y - h * v0);
    ctx.lineTo(base.x + half(v1), base.y - h * v1);
    ctx.moveTo(base.x + half(v0), base.y - h * v0);
    ctx.lineTo(base.x - half(v1), base.y - h * v1);
    ctx.stroke();
  }
  // Spire and beacon.
  ctx.strokeStyle = '#5d4230'; ctx.lineWidth = Math.max(2, w * 0.02);
  ctx.beginPath(); ctx.moveTo(base.x, base.y - h * 0.96); ctx.lineTo(base.x, base.y - h * 1.04); ctx.stroke();
  const blink = (Math.sin(time * 3.2) > 0.4) ? '#ffe9a8' : '#c98f4e';
  ctx.fillStyle = blink;
  ctx.beginPath(); ctx.arc(base.x, base.y - h * 1.05, Math.max(2.5, w * 0.028), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawSagrada(ctx, cam) {
  const { x, z } = CHECKPOINTS[1].tower;
  const f = landmarkFrame(cam, x, z, 300, 260);
  if (!f) return;
  const { base, h, w } = f;
  ctx.save();
  const spires = [
    [-0.42, 0.72], [-0.3, 0.92], [-0.18, 0.8], [-0.05, 1.0],
    [0.08, 0.86], [0.2, 0.96], [0.32, 0.78], [0.44, 0.66],
  ];
  // Nave block first, then the forest of tapered spires.
  ctx.fillStyle = '#c9a06b';
  ctx.fillRect(base.x - w * 0.52, base.y - h * 0.34, w * 1.04, h * 0.34);
  ctx.fillStyle = 'rgba(120,84,48,0.55)';
  for (let i = 0; i < 6; i++) {
    const ax = base.x - w * 0.42 + i * w * 0.17;
    ctx.beginPath();
    ctx.arc(ax, base.y - h * 0.16, w * 0.045, Math.PI, 0);
    ctx.rect(ax - w * 0.045, base.y - h * 0.16, w * 0.09, h * 0.16);
    ctx.fill();
  }
  for (const [u, v] of spires) {
    const sx = base.x + u * w, topY = base.y - h * v, half = w * 0.055;
    const grad = ctx.createLinearGradient(sx - half, 0, sx + half, 0);
    grad.addColorStop(0, '#b98d58'); grad.addColorStop(0.55, '#dcb57e'); grad.addColorStop(1, '#a87c4c');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(sx - half * 1.5, base.y - h * 0.3);
    ctx.quadraticCurveTo(sx - half, base.y - h * v * 0.72, sx, topY);
    ctx.quadraticCurveTo(sx + half, base.y - h * v * 0.72, sx + half * 1.5, base.y - h * 0.3);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a6238';
    ctx.beginPath(); ctx.arc(sx, topY - h * 0.012, Math.max(2, w * 0.016), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(90,64,36,0.5)';
    for (let i = 1; i <= 3; i++) ctx.fillRect(sx - half * 0.4, base.y - h * v * i / 4, half * 0.8, Math.max(2, h * 0.02));
  }
  ctx.restore();
}

function drawWindmillAndHouses(ctx, cam, time, reducedMotion) {
  const { x, z } = CHECKPOINTS[2].tower;
  const f = landmarkFrame(cam, x, z, 215, 120);
  if (f) {
    const { base, h, w } = f;
    ctx.save();
    // Canal houses in a gabled row beside the mill.
    const houseColours = ['#9c5a40', '#7d6a55', '#b06a48', '#6e5546', '#a85f45'];
    for (let i = 0; i < 5; i++) {
      const hx = base.x + w * (0.9 + i * 0.52), hh = h * (0.42 + (i % 3) * 0.05), hw = w * 0.46;
      ctx.fillStyle = houseColours[i];
      ctx.fillRect(hx, base.y - hh, hw, hh);
      ctx.beginPath();
      ctx.moveTo(hx, base.y - hh); ctx.lineTo(hx + hw / 2, base.y - hh - h * 0.1); ctx.lineTo(hx + hw, base.y - hh);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,238,190,0.9)';
      for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) {
        ctx.fillRect(hx + hw * (0.18 + c * 0.42), base.y - hh + hh * (0.18 + r * 0.28), hw * 0.2, hh * 0.16);
      }
    }
    // Tapered mill tower, cap, and four lattice sails.
    const grad = ctx.createLinearGradient(base.x - w / 2, 0, base.x + w / 2, 0);
    grad.addColorStop(0, '#6e5138'); grad.addColorStop(0.5, '#97744e'); grad.addColorStop(1, '#5d4430');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(base.x - w * 0.42, base.y);
    ctx.lineTo(base.x - w * 0.2, base.y - h * 0.78);
    ctx.lineTo(base.x + w * 0.2, base.y - h * 0.78);
    ctx.lineTo(base.x + w * 0.42, base.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4c3a2a';
    ctx.beginPath();
    ctx.moveTo(base.x - w * 0.27, base.y - h * 0.76);
    ctx.quadraticCurveTo(base.x, base.y - h * 1.02, base.x + w * 0.27, base.y - h * 0.76);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(base.x - w * 0.07, base.y - h * 0.52, w * 0.14, h * 0.12);
    const hubY = base.y - h * 0.84;
    const angle = reducedMotion ? 0.6 : time * 0.55;
    ctx.strokeStyle = '#f3e6c8'; ctx.lineWidth = Math.max(2, w * 0.045); ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const a = angle + i * Math.PI / 2;
      const tipX = base.x + Math.cos(a) * h * 0.46, tipY = hubY + Math.sin(a) * h * 0.46;
      ctx.beginPath(); ctx.moveTo(base.x, hubY); ctx.lineTo(tipX, tipY); ctx.stroke();
      // Sail lattice on the trailing side of each arm.
      ctx.lineWidth = Math.max(1, w * 0.02);
      for (let s = 0.35; s < 1; s += 0.22) {
        const px = base.x + Math.cos(a) * h * 0.46 * s, py = hubY + Math.sin(a) * h * 0.46 * s;
        ctx.beginPath(); ctx.moveTo(px, py);
        ctx.lineTo(px - Math.sin(a) * h * 0.13, py + Math.cos(a) * h * 0.13); ctx.stroke();
      }
      ctx.lineWidth = Math.max(2, w * 0.045);
    }
    ctx.fillStyle = '#3c2d20';
    ctx.beginPath(); ctx.arc(base.x, hubY, Math.max(3, w * 0.07), 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawRunway(ctx, cam, state, time) {
  if (state.z < 3300) return;
  const hw = RUNWAY.width / 2;
  const nearZ = Math.max(RUNWAY.zNear, cam.z + 55);
  const corners = [
    project(cam, RUNWAY.x - hw, 1, nearZ), project(cam, RUNWAY.x + hw, 1, nearZ),
    project(cam, RUNWAY.x + hw, 1, RUNWAY.zFar), project(cam, RUNWAY.x - hw, 1, RUNWAY.zFar),
  ];
  if (!corners.every(Boolean)) return;
  polygon(ctx, corners, '#3d4750');
  // Apron and hangars to the east.
  const apron = [
    project(cam, RUNWAY.x + hw, 1, RUNWAY.zNear + 260), project(cam, RUNWAY.x + hw + 250, 1, RUNWAY.zNear + 260),
    project(cam, RUNWAY.x + hw + 250, 1, RUNWAY.zFar - 160), project(cam, RUNWAY.x + hw, 1, RUNWAY.zFar - 160),
  ];
  if (apron.every(Boolean)) polygon(ctx, apron, '#9aa39f');
  // Threshold stripes, centreline dashes and edge lights.
  ctx.fillStyle = '#f4f1e4';
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    const sx = RUNWAY.x + i * 11;
    const a = project(cam, sx - 3.4, 2, RUNWAY.zNear + 26);
    const b = project(cam, sx + 3.4, 2, RUNWAY.zNear + 26);
    const c = project(cam, sx + 3.4, 2, RUNWAY.zNear + 118);
    const d = project(cam, sx - 3.4, 2, RUNWAY.zNear + 118);
    if ([a, b, c, d].every(Boolean)) polygon(ctx, [a, b, c, d], '#f4f1e4');
  }
  for (let z = RUNWAY.zNear + 190; z < RUNWAY.zFar - 60; z += 150) {
    const a = project(cam, RUNWAY.x - 2.6, 2, z);
    const b = project(cam, RUNWAY.x + 2.6, 2, z);
    const c = project(cam, RUNWAY.x + 2.6, 2, z + 74);
    const d = project(cam, RUNWAY.x - 2.6, 2, z + 74);
    if ([a, b, c, d].every(Boolean)) polygon(ctx, [a, b, c, d], 'rgba(244,241,228,0.92)');
  }
  const glow = 0.75 + Math.sin(time * 4) * 0.25;
  for (let z = RUNWAY.zNear; z <= RUNWAY.zFar; z += 110) {
    for (const side of [-1, 1]) {
      const p = project(cam, RUNWAY.x + side * (hw + 7), 5, z);
      if (!p) continue;
      ctx.fillStyle = `rgba(255,214,120,${glow})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, 4.6 * p.scale), 0, Math.PI * 2); ctx.fill();
    }
  }
  // PAPI glidepath lights beside the threshold.
  for (let i = 0; i < 4; i++) {
    const p = project(cam, RUNWAY.x - hw - 34 - i * 17, 7, RUNWAY.zNear + 210);
    if (!p) continue;
    ctx.fillStyle = i < 2 ? '#ffffff' : '#ff5040';
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.min(7, Math.max(2, 6 * p.scale)), 0, Math.PI * 2); ctx.fill();
  }
  // Hangars: two arched sheds on the apron.
  for (const hz of [RUNWAY.zNear + 420, RUNWAY.zNear + 760]) {
    const f = landmarkFrame(cam, RUNWAY.x + hw + 210, hz, 74, 210);
    if (!f) continue;
    ctx.fillStyle = '#a8b2b5';
    ctx.beginPath();
    ctx.moveTo(f.base.x - f.w / 2, f.base.y);
    ctx.quadraticCurveTo(f.base.x, f.base.y - f.h * 1.5, f.base.x + f.w / 2, f.base.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#66757e';
    ctx.fillRect(f.base.x - f.w * 0.3, f.base.y - f.h * 0.62, f.w * 0.6, f.h * 0.62);
  }
}

function drawRing(ctx, cam, checkpoint, state, time, reducedMotion) {
  const c = CHECKPOINTS[checkpoint];
  if (!c) return;
  const { ring } = c;
  // Ring faces the incoming route direction.
  const prev = checkpoint === 0 ? { x: 0, z: -420 } : CHECKPOINTS[checkpoint - 1].ring;
  const dir = Math.atan2(ring.x - prev.x, ring.z - prev.z);
  const rx = Math.cos(dir), rz = -Math.sin(dir);
  const pulse = reducedMotion ? 1 : 1 + Math.sin(time * 3.4) * 0.035;
  const points = [];
  for (let i = 0; i <= 44; i++) {
    const a = i / 44 * Math.PI * 2;
    const px = ring.x + rx * Math.cos(a) * ring.radius * pulse;
    const pz = ring.z + rz * Math.cos(a) * ring.radius * pulse;
    const py = ring.alt + Math.sin(a) * ring.radius * pulse;
    points.push(project(cam, px, py, pz));
  }
  if (points.some((p) => !p)) return;
  const centre = project(cam, ring.x, ring.alt, ring.z);
  ctx.save();
  ctx.beginPath();
  points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,190,70,0.13)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,170,40,0.35)';
  ctx.lineWidth = Math.max(7, 15 * centre.scale); ctx.stroke();
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = Math.max(3.5, 7 * centre.scale); ctx.stroke();
  ctx.strokeStyle = '#fff3d6';
  ctx.lineWidth = Math.max(1.4, 2.4 * centre.scale); ctx.stroke();
  // Banner flags around the rim.
  for (let i = 0; i < 12; i++) {
    const p = points[Math.floor(i * 44 / 12)];
    ctx.fillStyle = i % 2 ? PALETTE.red : '#2e7f9e';
    const s = Math.max(3, 11 * centre.scale);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + s, p.y + s * 0.32); ctx.lineTo(p.x, p.y + s * 0.64);
    ctx.closePath(); ctx.fill();
  }
  void state;
  ctx.restore();
}

function drawClouds(ctx, cam, time, reducedMotion) {
  const sorted = CLOUDS
    .map((c) => ({ c, p: project(cam, c.x + (reducedMotion ? 0 : time * c.drift), c.alt, c.z) }))
    .filter(({ p }) => p && p.fwd < 5200)
    .sort((a, b) => b.p.fwd - a.p.fwd);
  for (const { c, p } of sorted) {
    const w = Math.min(360, c.size * p.scale);
    if (w < 14) continue;
    ctx.fillStyle = 'rgba(255,252,246,0.88)';
    for (const [u, v, r] of [[-0.42, 0.08, 0.34], [-0.14, -0.12, 0.46], [0.18, -0.06, 0.4], [0.44, 0.1, 0.3]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + u * w, p.y + v * w * 0.5, r * w, r * w * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(214,228,238,0.55)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + w * 0.14, w * 0.52, w * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawPlane(ctx, state, time, reducedMotion) {
  const cx = VIEW.width / 2;
  const cy = VIEW.height * 0.735 - state.pitch * 90;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(state.roll * 0.82);
  const bob = reducedMotion ? 0 : Math.sin(time * 2.1) * 2.2;
  ctx.translate(0, bob);
  // Exhaust puffs trailing from the cowling.
  if (!reducedMotion && state.throttle > 0.12 && !state.outcome) {
    for (let i = 0; i < 5; i++) {
      const t = ((time * 1.7 + i / 5) % 1);
      ctx.fillStyle = `rgba(240,244,246,${0.32 * (1 - t)})`;
      ctx.beginPath();
      ctx.ellipse(16 + t * 26, 34 + t * 86, 7 + t * 17, 5 + t * 11, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Main wing with red tips and registration letters.
  const wingGrad = ctx.createLinearGradient(-260, 0, 260, 0);
  wingGrad.addColorStop(0, '#e8e2d2'); wingGrad.addColorStop(0.5, '#fdf8ea'); wingGrad.addColorStop(1, '#ddd5c0');
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-268, 26); ctx.quadraticCurveTo(-150, -8, -34, -16);
  ctx.lineTo(34, -16); ctx.quadraticCurveTo(150, -8, 268, 26);
  ctx.quadraticCurveTo(150, 34, 34, 30); ctx.lineTo(-34, 30);
  ctx.quadraticCurveTo(-150, 34, -268, 26); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,80,60,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.fillStyle = PALETTE.red;
    ctx.beginPath();
    ctx.moveTo(side * 268, 26); ctx.quadraticCurveTo(side * 226, 12, side * 202, 4);
    ctx.lineTo(side * 202, 30); ctx.quadraticCurveTo(side * 238, 32, side * 268, 26);
    ctx.closePath(); ctx.fill();
    // Aileron hinge line.
    ctx.strokeStyle = 'rgba(90,80,60,0.4)';
    ctx.beginPath(); ctx.moveTo(side * 120, 12); ctx.lineTo(side * 238, 24); ctx.stroke();
  }
  ctx.fillStyle = '#8a4a3a';
  ctx.font = '700 17px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('M R - 2 7', -148, 24);
  // Fuselage tapering away to the nose, with a red cheatline.
  const body = ctx.createLinearGradient(-42, 0, 42, 0);
  body.addColorStop(0, '#d9d0ba'); body.addColorStop(0.42, '#fffaf0');
  body.addColorStop(0.62, '#f6efdc'); body.addColorStop(1, '#cfc4a8');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-30, 118);
  ctx.quadraticCurveTo(-44, 30, -30, -34);
  ctx.quadraticCurveTo(-20, -96, 0, -132);
  ctx.quadraticCurveTo(20, -96, 30, -34);
  ctx.quadraticCurveTo(44, 30, 30, 118);
  ctx.quadraticCurveTo(0, 132, -30, 118);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,80,60,0.35)'; ctx.stroke();
  ctx.strokeStyle = PALETTE.red; ctx.lineWidth = 5; ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 24, -52);
    ctx.quadraticCurveTo(side * 36, 20, side * 27, 104);
    ctx.stroke();
  }
  // Canopy glass with a sky reflection.
  const glass = ctx.createLinearGradient(-20, -96, 20, -30);
  glass.addColorStop(0, '#bfe6f4'); glass.addColorStop(0.55, '#4f87a0'); glass.addColorStop(1, '#2c5a72');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-19, -28);
  ctx.quadraticCurveTo(-22, -78, 0, -98);
  ctx.quadraticCurveTo(22, -78, 19, -28);
  ctx.quadraticCurveTo(0, -16, -19, -28);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-11, -86); ctx.quadraticCurveTo(-15, -56, -12, -34); ctx.stroke();
  // Propeller blur disc at the nose.
  if (!state.outcome || state.speed > 4) {
    ctx.fillStyle = 'rgba(70,64,54,0.20)';
    ctx.beginPath(); ctx.ellipse(0, -134, 58, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(70,64,54,0.4)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, -134, 58, 10, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = '#3c3830';
  ctx.beginPath(); ctx.ellipse(0, -131, 6, 9, 0, 0, Math.PI * 2); ctx.fill();
  // Tailplane and fin, closest to the camera.
  ctx.fillStyle = '#f3ecd9';
  ctx.beginPath();
  ctx.moveTo(-118, 112); ctx.quadraticCurveTo(-50, 92, -16, 96);
  ctx.lineTo(16, 96); ctx.quadraticCurveTo(50, 92, 118, 112);
  ctx.quadraticCurveTo(50, 124, 16, 122); ctx.lineTo(-16, 122);
  ctx.quadraticCurveTo(-50, 124, -118, 112); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,80,60,0.35)'; ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.fillStyle = PALETTE.red;
    ctx.beginPath();
    ctx.moveTo(side * 118, 112); ctx.quadraticCurveTo(side * 96, 102, side * 84, 100);
    ctx.lineTo(side * 84, 120); ctx.quadraticCurveTo(side * 102, 121, side * 118, 112);
    ctx.closePath(); ctx.fill();
  }
  const fin = ctx.createLinearGradient(-8, 40, 8, 128);
  fin.addColorStop(0, '#e0574a'); fin.addColorStop(1, '#b93a2e');
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(-10, 128); ctx.quadraticCurveTo(-11, 88, -3, 58);
  ctx.quadraticCurveTo(0, 50, 3, 58); ctx.quadraticCurveTo(11, 88, 10, 128);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,243,214,0.7)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#fff3d6';
  ctx.font = '700 13px Georgia, serif';
  ctx.fillText('27', 0, 112);
  // Navigation lights: red left, green right, white tail strobe.
  const strobe = reducedMotion ? 0.85 : (Math.sin(time * 6) > 0.82 ? 1 : 0.25);
  for (const [x, y, colour] of [[-266, 24, '#ff5040'], [266, 24, '#3fe08a']]) {
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.arc(x, y, 4.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = `rgba(255,255,255,${strobe})`;
  ctx.beginPath(); ctx.arc(0, 128, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawScene(ctx, state, time, reducedMotion) {
  const cam = makeCamera(state, time, reducedMotion);
  drawSky(ctx, cam, time);
  drawGround(ctx, cam, state);
  drawWater(ctx, cam, state);
  drawRunway(ctx, cam, state, time);
  drawTrees(ctx, cam, state);
  drawBuildings(ctx, cam, state);
  drawEiffel(ctx, cam, time);
  drawSagrada(ctx, cam);
  drawWindmillAndHouses(ctx, cam, time, reducedMotion);
  drawRing(ctx, cam, state.checkpoint, state, time, reducedMotion);
  drawClouds(ctx, cam, time, reducedMotion);
  // Soft vignette so the HUD panels sit on a calmer frame.
  const v = ctx.createRadialGradient(640, 400, 420, 640, 400, 900);
  v.addColorStop(0, 'rgba(10,30,40,0)'); v.addColorStop(1, 'rgba(10,30,40,0.20)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawPlane(ctx, state, time, reducedMotion);
  return cam;
}
