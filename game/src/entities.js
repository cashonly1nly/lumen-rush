// Lumen Rush — the things that fly: the ship, the geometric enemies, bullets,
// star shards and power-ups. Factories build them, updaters move them, and the
// world asks each one only what it needs (its circle, its damage, its score).
import { BULLET, COMBO, ENEMY, POWERUP, SHARD, SHIP, VIEW_H, VIEW_W } from './config.js';

export function createShip() {
  return {
    x: VIEW_W / 2,
    y: VIEW_H * 0.62,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    radius: SHIP.radius,
    alive: true,
    invulnerable: 0,
    dashTime: 0,
    dashCooldown: 0,
    dashDirX: 0,
    dashDirY: -1,
    fireTimer: 0,
    shield: false,
    rapidTimer: 0,
    spreadTimer: 0,
    thrust: 0,
  };
}

export function createEnemy(kind, x, y, rng, wave) {
  const spec = ENEMY[kind];
  const hpBoost = kind === 'mini' ? 0 : Math.floor((wave - 1) / 4);
  return {
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    hp: spec.hp + hpBoost,
    maxHp: spec.hp + hpBoost,
    radius: spec.radius,
    speed: spec.speed * (1 + Math.min(0.6, (wave - 1) * 0.05)),
    score: spec.score,
    shards: spec.shards,
    color: spec.color,
    sides: spec.sides,
    angle: rng.angle(),
    spin: rng.range(-1.2, 1.2),
    t: rng.range(0, Math.PI * 2),
    phase: rng.range(0, Math.PI * 2),
    baseY: y,
    entered: false,
  };
}

/** Pick a spawn point just off a random screen edge, aimed loosely at the ship. */
export function spawnPoint(rng) {
  const edge = rng.int(0, 3);
  const m = 50;
  if (edge === 0) return { x: rng.range(0, VIEW_W), y: -m };
  if (edge === 1) return { x: VIEW_W + m, y: rng.range(0, VIEW_H) };
  if (edge === 2) return { x: rng.range(0, VIEW_W), y: VIEW_H + m };
  return { x: -m, y: rng.range(0, VIEW_H) };
}

export function createBullet(x, y, angle) {
  return {
    x,
    y,
    vx: Math.cos(angle) * SHIP.bulletSpeed,
    vy: Math.sin(angle) * SHIP.bulletSpeed,
    radius: BULLET.radius,
    life: BULLET.life,
    damage: SHIP.bulletDamage,
  };
}

export function createShard(x, y, rng) {
  const a = rng.angle();
  const speed = rng.range(40, 140);
  return {
    x,
    y,
    vx: Math.cos(a) * speed,
    vy: Math.sin(a) * speed,
    radius: SHARD.radius,
    life: SHARD.life,
    t: rng.range(0, Math.PI * 2),
    value: COMBO.stepScore,
  };
}

export function createPowerUp(x, y, rng) {
  return {
    kind: rng.pick(['shield', 'rapid', 'spread']),
    x,
    y,
    vx: 0,
    vy: POWERUP.fallSpeed,
    radius: POWERUP.radius,
    life: POWERUP.life,
    t: rng.range(0, Math.PI * 2),
  };
}

export function createParticle(x, y, color, rng, count = 14, speed = 260) {
  const out = [];
  for (let i = 0; i < count; i += 1) {
    const a = rng.angle();
    const s = rng.range(speed * 0.3, speed);
    out.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      radius: rng.range(1.5, 4),
      color,
      life: rng.range(0.3, 0.8),
      maxLife: 0.8,
    });
  }
  return out;
}

/** Circle overlap, the game's only collision test. */
export function circlesHit(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const r = a.radius + b.radius;
  return dx * dx + dy * dy < r * r;
}

export function clampToView(entity, margin) {
  entity.x = Math.max(margin, Math.min(VIEW_W - margin, entity.x));
  entity.y = Math.max(margin, Math.min(VIEW_H - margin, entity.y));
}
