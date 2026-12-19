// Morning Route — route, checkpoints and tuning constants.
// World units are metres-ish. x runs east, z runs north, y is altitude.
// Heading 0 faces north (+z); compass degrees grow clockwise from north.

export const VIEW = { width: 1280, height: 800, focal: 820 };

export const START = { x: -40, z: -420, alt: 300, heading: 0.03, speed: 126 };

export const CHECKPOINTS = [
  {
    id: 'paris', city: 'PARIS', landmark: 'Eiffel Tower',
    ring: { x: 0, z: 900, alt: 275, radius: 105 },
    tower: { x: -330, z: 1180 }, leg: 'Paris ring',
    blurb: 'Thread the gold ring beside the tower',
  },
  {
    id: 'barcelona', city: 'BARCELONA', landmark: 'Sagrada Família',
    ring: { x: 1500, z: 2620, alt: 320, radius: 105 },
    tower: { x: 1180, z: 2920 }, leg: 'Barcelona ring',
    blurb: 'Turn south-east, mind the sea breeze',
  },
  {
    id: 'amsterdam', city: 'AMSTERDAM', landmark: 'Canal windmill',
    ring: { x: -620, z: 4420, alt: 250, radius: 105 },
    tower: { x: -980, z: 4680 }, leg: 'Amsterdam ring',
    blurb: 'Low over the canals, then line up to land',
  },
];

export const RUNWAY = {
  x: -620, zNear: 5220, zFar: 6120, width: 122, heading: 0, name: 'RWY 36',
};

export const CITIES = [
  { id: 'paris', x: -180, z: 1120, spread: 620, count: 110, maxH: 95,
    roofs: ['#5d6d7e', '#71808f', '#4d5d6e'], walls: ['#e8dcc4', '#dfd0ae', '#efe3c8'] },
  { id: 'barcelona', x: 1330, z: 2820, spread: 640, count: 120, maxH: 150,
    roofs: ['#b4654a', '#a5573f', '#c2765a'], walls: ['#f0d9b8', '#e6c9a0', '#f4e3c4'] },
  { id: 'amsterdam', x: -760, z: 4620, spread: 560, count: 100, maxH: 78,
    roofs: ['#6e4a3a', '#7d5540', '#5d4034'], walls: ['#a85f45', '#8f5a44', '#c07a52', '#7a6a58'] },
];

export const TUNING = {
  minSpeed: 48, stallSpeed: 64, maxSpeed: 192, cruiseThrottle: 0.62,
  maxPitch: 0.38, maxRoll: 0.95, turnRate: 0.62, pitchRate: 1.5, rollRate: 2.6,
  fuelBurn: 0.82, ringScore: 600, centreBonus: 600,
};

export const PALETTE = {
  ink: '#17303a', cream: '#fff3d6', amber: '#ffc95e', gold: '#f5a623',
  red: '#d84a3a', teal: '#14505c', panel: 'rgba(13,38,48,0.78)',
  panelEdge: 'rgba(255,201,94,0.55)', good: '#7fe0a8', warn: '#ffb14e', bad: '#ff7a66',
};
