// Lumen Rush — the game loop and state machine: title / playing / paused /
// game over. Also stages the deterministic screenshot scenes behind ?shot=
// (cover, play, wave, end) by playing the real rules forward with an autopilot.
import { VIEW_H, VIEW_W } from './config.js';
import { AudioEngine } from './audio.js';
import { Input } from './input.js';
import { createRandom, seedFromUrl } from './random.js';
import { Renderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { EVENT_GAME_OVER, EVENT_WAVE_CLEAR, EVENT_WAVE_START, World } from './world.js';

const BEST_KEY = 'lumen-rush-best';
const STEP = 1 / 60;

function loadBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) || '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(score) {
  try {
    window.localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // Storage unavailable (private mode, hosted sandbox): the score still shows.
  }
}

/** The autopilot that stages screenshot scenes: dodges, chases shards, fires. */
class ShotPilot {
  constructor(world, reckless) {
    this.world = world;
    this.reckless = reckless;
    this.mouseX = world.ship.x;
    this.mouseY = world.ship.y - 100;
    this.mouseSeen = true;
    this._move = { x: 0, y: 0 };
    this._firing = false;
    this._dashing = false;
  }

  moveVector() {
    return this._move;
  }

  get firing() {
    return this._firing;
  }

  get dashing() {
    return this._dashing;
  }

  /** Recompute the move/aim/fire decisions from the current world state. */
  think() {
    const world = this.world;
    const ship = world.ship;
    if (this.reckless) {
      this._move = { x: 0, y: 0 };
      this._firing = false;
      this._dashing = false;
      this.mouseX = ship.x;
      this.mouseY = ship.y - 100;
      return;
    }
    // Flee the nearest close threat, else chase the nearest shard, else hold centre.
    let mx = 0;
    let my = 0;
    let threat = null;
    let threatDist = 150;
    for (const e of world.enemies) {
      const d = Math.hypot(e.x - ship.x, e.y - ship.y);
      if (d < threatDist) {
        threatDist = d;
        threat = e;
      }
    }
    if (threat) {
      const dx = ship.x - threat.x;
      const dy = ship.y - threat.y;
      const len = Math.hypot(dx, dy) || 1;
      mx = dx / len;
      my = dy / len;
      this._dashing = threatDist < 70 && ship.dashCooldown <= 0;
    } else if (world.shards.length > 0) {
      let best = null;
      let bestD = Infinity;
      for (const s of world.shards) {
        const d = (s.x - ship.x) ** 2 + (s.y - ship.y) ** 2;
        if (d < bestD) {
          bestD = d;
          best = s;
        }
      }
      if (best) {
        const dx = best.x - ship.x;
        const dy = best.y - ship.y;
        const len = Math.hypot(dx, dy) || 1;
        mx = dx / len;
        my = dy / len;
      }
    } else {
      const dx = VIEW_W / 2 - ship.x;
      const dy = VIEW_H * 0.55 - ship.y;
      const len = Math.hypot(dx, dy);
      if (len > 60) {
        mx = dx / len;
        my = dy / len;
      }
    }
    this._move = { x: mx, y: my };
    // Aim at the nearest enemy and fire whenever one is on screen.
    let target = null;
    let targetD = Infinity;
    for (const e of world.enemies) {
      const d = (e.x - ship.x) ** 2 + (e.y - ship.y) ** 2;
      if (d < targetD) {
        targetD = d;
        target = e;
      }
    }
    if (target) {
      this.mouseX = target.x;
      this.mouseY = target.y;
      this._firing = true;
    } else {
      this.mouseX = ship.x;
      this.mouseY = ship.y - 100;
      this._firing = false;
    }
  }
}

/** Play the real rules forward `seconds` with the pilot, in fixed steps. */
function simulate(world, seconds, reckless) {
  const pilot = new ShotPilot(world, reckless);
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (!world.ship.alive) break;
    pilot.think();
    world.update(STEP, pilot, null);
    world.takeEvents();
  }
  return world;
}

/** Play forward until the frame is busy (enough enemies and shards on screen),
 * so a screenshot shows a real fight, not an empty field after the pilot has
 * already cleared it. Falls back to the full time if the storm never gets busy. */
function simulateUntilBusy(world, maxSeconds, minEnemies, minShards, reckless) {
  const pilot = new ShotPilot(world, reckless);
  const chunk = Math.round(0.1 / STEP);
  const chunks = Math.round(maxSeconds / 0.1);
  for (let c = 0; c < chunks; c += 1) {
    for (let i = 0; i < chunk; i += 1) {
      if (!world.ship.alive) return;
      pilot.think();
      world.update(STEP, pilot, null);
      world.takeEvents();
    }
    if (world.enemies.length >= minEnemies && world.shards.length >= minShards) return;
  }
}

function stageShot(world, shot, seed) {
  if (shot === 'cover') {
    simulateUntilBusy(world, 20, 3, 1, false);
    return SCREEN_PLAY;
  }
  if (shot === 'play') {
    simulateUntilBusy(world, 60, 4, 1, false);
    return SCREEN_PLAY;
  }
  if (shot === 'wave') {
    // Play well until wave 4 is under way with a busy frame.
    const pilot = new ShotPilot(world, false);
    for (let step = 0; step < 60 * 240; step += 1) {
      if (!world.ship.alive) break;
      if (world.wave >= 4 && world.enemies.length >= 5 && world.shards.length >= 1) break;
      pilot.think();
      world.update(STEP, pilot, null);
      world.takeEvents();
    }
    return SCREEN_PLAY;
  }
  // end: a reckless pilot that never moves or fires, so the storm catches the ship.
  simulate(world, 300, true);
  if (world.ship.alive) {
    world.lives = 0;
    world.ship.alive = false;
    world.events.push(EVENT_GAME_OVER);
  }
  return SCREEN_OVER;
}

function fitCanvas(canvas) {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  const width = Math.floor(VIEW_W * scale);
  const height = Math.floor(VIEW_H * scale);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
}

function main() {
  const canvas = document.getElementById('game');
  const status = document.getElementById('status');
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = seedFromUrl(window.location.search);
  const rng = createRandom(seed);

  const audio = new AudioEngine();
  const input = new Input(canvas);
  input.onFirstGesture = () => {
    audio.ensure();
    audio.startMusic();
  };
  const renderer = new Renderer(canvas);
  const world = new World(rng);

  const state = {
    screen: SCREEN_TITLE,
    world,
    time: 0,
    best: loadBest(),
    audioMuted: false,
    lastStatus: '',
  };
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  fitCanvas(canvas);
  window.addEventListener('resize', () => fitCanvas(canvas));

  // A small debug handle for play-testing (wave jumps, live state inspection).
  window.__lumen = {
    state,
    world,
    skipToWave(n) {
      world.enemies.length = 0;
      world.shards.length = 0;
      world.powerups.length = 0;
      world.startWave(n);
      state.screen = SCREEN_PLAY;
    },
  };

  if (shot) {
    state.screen = stageShot(world, shot, seed);
    if (state.screen === SCREEN_OVER && world.score > state.best) {
      state.best = world.score;
    }
    state.time = 12;
    renderer.draw(state);
    updateStatus(status, state);
    document.title = `Lumen Rush — ${shot}`;
    return;
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(1 / 30, Math.max(0, (now - last) / 1000));
    last = now;
    state.time += dt;

    if (input.wasPressed('KeyM')) {
      state.audioMuted = !state.audioMuted;
      audio.setMuted(state.audioMuted);
    }

    if (state.screen === SCREEN_TITLE) {
      if (input.wasPressed('Enter') || input.wasPressed('Space') || input.mouseDown) {
        audio.ensure();
        audio.startMusic();
        state.screen = SCREEN_PLAY;
      }
    } else if (state.screen === SCREEN_PLAY) {
      if (input.wasPressed('KeyP') || input.wasPressed('Escape')) {
        state.screen = SCREEN_PAUSED;
      } else {
        world.update(dt, input, audio);
        for (const event of world.takeEvents()) {
          if (event === EVENT_WAVE_START) audio.waveStart();
          if (event === EVENT_WAVE_CLEAR) audio.waveStart();
          if (event === EVENT_GAME_OVER) {
            audio.gameOver();
            state.screen = SCREEN_OVER;
            if (world.score > state.best) {
              state.best = world.score;
              saveBest(world.score);
            }
          }
        }
      }
    } else if (state.screen === SCREEN_PAUSED) {
      if (input.wasPressed('KeyP') || input.wasPressed('Escape') || input.wasPressed('Enter')) {
        state.screen = SCREEN_PLAY;
      }
    } else if (state.screen === SCREEN_OVER) {
      if (input.wasPressed('KeyR') || input.wasPressed('Enter') || input.wasPressed('Space')) {
        world.reset();
        state.screen = SCREEN_PLAY;
      }
    }

    renderer.draw(state);
    updateStatus(status, state);
    input.endFrame();
    window.requestAnimationFrame(frame);
  }
  window.requestAnimationFrame(frame);
}

function updateStatus(status, state) {
  const world = state.world;
  const text = `Score ${world.score}, lives ${Math.max(0, world.lives)}, wave ${world.wave}, ` +
    `combo times ${world.combo.toFixed(2)}. ${state.screen === SCREEN_OVER ? `Game over. Final score ${world.score}.` : ''}`;
  if (text !== state.lastStatus) {
    state.lastStatus = text;
    status.textContent = text;
  }
}

main();
