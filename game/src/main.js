// Morning Route — game loop and screens.
// Fly Paris → Barcelona → Amsterdam through the gold checkpoint rings,
// then land on RWY 36. ?shot=cover|title|landing|complete stages the
// exact scenes used for the entry screenshots (real renders, frozen time).
import { createFlight, stepFlight } from './flight.js';
import { drawScene } from './render.js';
import { drawHud, drawPaused, drawResults, drawTitle } from './hud.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const status = document.getElementById('sr-status');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const audio = createAudio();

let state = createFlight();
let mode = 'title'; // title | flying | paused | results
let clock = 0;

function announce(message) { status.textContent = message; }

function startFlight() {
  state = createFlight();
  mode = 'flying';
  audio.ensure();
  announce('Airborne. Thread the Paris ring beside the Eiffel Tower.');
}

function stageShot(name) {
  // Frozen, composed scenes for screenshots: same renderer, same HUD,
  // a hand-placed aeroplane. Returns true when a shot was staged.
  if (name === 'cover') {
    Object.assign(state, {
      x: -150, z: 395, alt: 292, heading: 0.16, pitch: 0.05, roll: -0.22,
      speed: 131, throttle: 0.68, fuel: 91, time: 38, score: 0, checkpoint: 0,
      verticalSpeed: 38, wind: 4,
    });
    mode = 'flying'; clock = 12.4;
  } else if (name === 'title') {
    Object.assign(state, {
      x: -380, z: 300, alt: 330, heading: 0.28, pitch: 0.03, roll: -0.14,
      speed: 124, throttle: 0.6, fuel: 100, time: 0, score: 0, checkpoint: 0,
      verticalSpeed: 12, wind: 3,
    });
    mode = 'title'; clock = 8.2;
  } else if (name === 'landing') {
    Object.assign(state, {
      x: -652, z: 4900, alt: 96, heading: 0.045, pitch: -0.07, roll: 0.08,
      speed: 96, throttle: 0.34, fuel: 41, time: 214, score: 2980, checkpoint: 3,
      verticalSpeed: -86, wind: -5,
      rings: [
        { city: 'PARIS', points: 1040, centred: 0.73 },
        { city: 'BARCELONA', points: 920, centred: 0.53 },
        { city: 'AMSTERDAM', points: 1020, centred: 0.7 },
      ],
    });
    mode = 'flying'; clock = 30.6;
  } else if (name === 'complete') {
    Object.assign(state, {
      x: -614, z: 5660, alt: 7, heading: 0.01, pitch: 0, roll: 0,
      speed: 0, throttle: 0, fuel: 36, time: 247, score: 4310, checkpoint: 3,
      verticalSpeed: 0, wind: -4, outcome: 'landed',
      rings: [
        { city: 'PARIS', points: 1040, centred: 0.73 },
        { city: 'BARCELONA', points: 920, centred: 0.53 },
        { city: 'AMSTERDAM', points: 1020, centred: 0.7 },
      ],
      landing: {
        grade: 'Feather landing',
        detail: 'Touchdown 86 kt, 6 m off centre. Landing bonus +1330.',
        quality: 0.92, bonus: 1330,
      },
    });
    mode = 'results'; clock = 44.1;
  } else return false;
  return true;
}

const shot = new URLSearchParams(window.location.search).get('shot');
if (shot) {
  // Screenshot staging fills the window edge to edge.
  document.body.style.padding = '0';
  document.getElementById('stage').style.width = '1280px';
}
const staged = shot ? stageShot(shot) : false;

const input = createInput(canvas, {
  onConfirm() { if (mode === 'title' || mode === 'results') startFlight(); },
  onRestart() { if (mode !== 'title') startFlight(); },
  onPause() {
    if (mode === 'flying') mode = 'paused';
    else if (mode === 'paused') mode = 'flying';
  },
  onMute() { announce(audio.toggleMute() ? 'Sound off.' : 'Sound on.'); },
  onClick(x, y) {
    audio.ensure();
    if (mode === 'title' && x > 94 && x < 394 && y > 572 && y < 634) startFlight();
    else if (mode === 'results' && x > 490 && x < 790 && y > 596 && y < 652) startFlight();
  },
});

function handleEvents(events) {
  for (const event of events) {
    if (event.type === 'ring') {
      audio.ring(event.centred);
      announce(`${event.city} ring, plus ${event.points} points.`);
    } else if (event.type === 'landed') {
      audio.landed(); mode = 'results';
      announce(`Landed. ${state.landing.grade}. Final score ${state.score}.`);
    } else if (event.type === 'crash') {
      audio.crash(); mode = 'results';
      announce(`Flight over. ${state.landing.grade}.`);
    }
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!staged) {
    clock += dt;
    if (mode === 'flying') {
      handleEvents(stepFlight(state, input.poll(), dt));
    } else if (mode === 'title') {
      // A slow scenic drift behind the title panel.
      state.heading += Math.sin(clock * 0.14) * 0.0006;
      state.roll = Math.sin(clock * 0.3) * 0.1;
    }
    audio.setEngine(state.throttle, state.speed, mode === 'flying');
  }
  const cam = drawScene(ctx, state, clock, reducedMotion);
  drawHud(ctx, cam, state, mode);
  if (mode === 'title') drawTitle(ctx, state);
  else if (mode === 'results') drawResults(ctx, state);
  else if (mode === 'paused') drawPaused(ctx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A tiny handle for play-testing in the console; harmless in the game.
window.morningRoute = { get state() { return state; }, get mode() { return mode; }, startFlight };
