// The built world: deterministic city blocks, field colours and waterways.
// Everything is generated from fixed seeds, so every flight crosses the
// same three cities and the screenshots match what a player sees.
import { CITIES, RUNWAY } from './config.js';

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function hash2(a, b) {
  let h = (a * 374761393 + b * 668265263) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

const FIELD_COLOURS = [
  '#8fbf6a', '#7ab35c', '#a8c86e', '#c9cf7d', '#6da856',
  '#93bd72', '#b5c978', '#86b364', '#d8d18b', '#79ac68',
];

export function fieldColour(cellX, cellZ) {
  const n = hash2(cellX, cellZ);
  return FIELD_COLOURS[Math.floor(n * FIELD_COLOURS.length)];
}

function buildCity(city, seed) {
  const rnd = seededRandom(seed);
  const blocks = [];
  for (let i = 0; i < city.count; i++) {
    const angle = rnd() * Math.PI * 2;
    const dist = Math.sqrt(rnd()) * city.spread;
    const x = city.x + Math.cos(angle) * dist * 1.25;
    const z = city.z + Math.sin(angle) * dist;
    // Keep the runway and its approach clear of houses.
    if (Math.abs(x - RUNWAY.x) < 190 && z > RUNWAY.zNear - 700) continue;
    const w = 42 + rnd() * 46;
    const d = 42 + rnd() * 46;
    const centreBoost = 1 - dist / (city.spread * 1.6);
    const h = 26 + rnd() * city.maxH * Math.max(0.35, centreBoost);
    blocks.push({
      x, z, w, d, h, city: city.id,
      wall: city.walls[Math.floor(rnd() * city.walls.length)],
      roof: city.roofs[Math.floor(rnd() * city.roofs.length)],
      lit: rnd(),
    });
  }
  return blocks;
}

export const BUILDINGS = [
  ...buildCity(CITIES[0], 20261219),
  ...buildCity(CITIES[1], 20261220),
  ...buildCity(CITIES[2], 20261221),
];

// Trees: dark-green cones scattered on the field grid, denser near canals.
export const TREES = (() => {
  const rnd = seededRandom(424242);
  const trees = [];
  for (let i = 0; i < 420; i++) {
    const x = -2400 + rnd() * 5200;
    const z = -700 + rnd() * 7200;
    if (Math.abs(x - RUNWAY.x) < 150 && z > RUNWAY.zNear - 500) continue;
    trees.push({ x, z, h: 26 + rnd() * 30, tone: rnd() });
  }
  return trees;
})();

// The Seine bends past Paris; canals comb Amsterdam; the sea lies east
// of Barcelona. Each waterway is a polyline the renderer ribbons.
export const SEINE = [
  [-1500, 620], [-900, 780], [-520, 900], [-180, 1010],
  [180, 1080], [620, 1240], [1100, 1420],
];
export const CANALS = [
  [[-1900, 4180], [-1200, 4340], [-520, 4460], [240, 4560]],
  [[-1900, 4520], [-1150, 4640], [-430, 4740], [300, 4820]],
  [[-1750, 4860], [-1050, 4940], [-360, 5020], [320, 5080]],
];
export const SEA = { x: 2350, z0: 1700, z1: 3900 };

export const CLOUDS = (() => {
  const rnd = seededRandom(777);
  return Array.from({ length: 46 }, () => ({
    x: -3200 + rnd() * 7000, z: -900 + rnd() * 8200,
    alt: 620 + rnd() * 420, size: 130 + rnd() * 240, drift: 2 + rnd() * 4,
  }));
})();

export function buildingAt(x, z, alt) {
  for (const b of BUILDINGS) {
    if (alt < b.h && Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2) return b;
  }
  return null;
}
