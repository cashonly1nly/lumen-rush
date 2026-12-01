// Lumen Rush — tuning constants. One place for every number the game balances on,
// so a wave or a weapon can be retuned without touching the rules in world.js.
export const VIEW_W = 1280;
export const VIEW_H = 720;

export const SHIP = {
  radius: 16,
  accel: 2600,
  maxSpeed: 460,
  drag: 4.2,
  fireInterval: 0.16,
  rapidFireInterval: 0.08,
  bulletSpeed: 780,
  bulletDamage: 1,
  dashSpeed: 1150,
  dashTime: 0.22,
  dashCooldown: 2.0,
  invulnerableAfterHit: 2.0,
  invulnerableAfterDash: 0.22,
};

export const ENEMY = {
  drifter: { hp: 1, radius: 22, speed: 90, score: 100, shards: 1, color: '#ff5d8f', sides: 5 },
  weaver: { hp: 2, radius: 20, speed: 150, score: 200, shards: 2, color: '#ffb020', sides: 4 },
  splitter: { hp: 3, radius: 30, speed: 70, score: 300, shards: 2, color: '#b06bff', sides: 6 },
  mini: { hp: 1, radius: 12, speed: 210, score: 50, shards: 1, color: '#c98bff', sides: 3 },
};

export const BULLET = { radius: 5, life: 1.1 };
export const SHARD = { radius: 9, magnetRadius: 170, collectRadius: 26, life: 9 };
export const POWERUP = { radius: 16, fallSpeed: 55, life: 12 };

export const COMBO = {
  perShard: 0.25,
  max: 8,
  decaySeconds: 4,
  stepScore: 25,
};

export const WAVES = {
  baseCount: 6,
  perWave: 4,
  spawnIntervalStart: 1.15,
  spawnIntervalMin: 0.35,
  waveBonus: 250,
  powerupChance: 0.12,
};

export const COLORS = {
  bgTop: '#070a1e',
  bgBottom: '#12082e',
  nebulaA: 'rgba(88, 40, 180, 0.20)',
  nebulaB: 'rgba(16, 120, 160, 0.14)',
  grid: 'rgba(90, 140, 255, 0.05)',
  hud: '#eaf6ff',
  hudDim: '#8fb3d9',
  accent: '#39e6ff',
  accentWarm: '#ffd166',
  danger: '#ff4d6d',
  ship: '#7df9ff',
  shipCore: '#ffffff',
  bullet: '#aefcff',
  shard: '#ffe45e',
};

export const MUSIC = {
  // Slow pad chords (Hz) the generative music cycles through.
  chords: [
    [110.0, 164.81, 220.0, 277.18],
    [87.31, 130.81, 174.61, 261.63],
    [98.0, 146.83, 196.0, 246.94],
    [82.41, 123.47, 164.81, 220.0],
  ],
  chordSeconds: 8,
  padGain: 0.045,
};
