// Lumen Rush — the world: waves, scoring, the combo multiplier, collisions and
// the ship's life cycle. It owns no drawing and no input; main.js feeds it the
// frame's input and render.js reads its state.
import { COMBO, ENEMY, POWERUP, SHARD, SHIP, VIEW_H, VIEW_W, WAVES } from './config.js';
import { circlesHit, clampToView, createBullet, createEnemy, createParticle, createPowerUp, createShard, createShip, spawnPoint } from './entities.js';

export const EVENT_NONE = 0;
export const EVENT_WAVE_START = 1;
export const EVENT_WAVE_CLEAR = 2;
export const EVENT_GAME_OVER = 3;

export class World {
  constructor(rng) {
    this.rng = rng;
    this.reset();
  }

  reset() {
    this.ship = createShip();
    this.bullets = [];
    this.enemies = [];
    this.shards = [];
    this.powerups = [];
    this.particles = [];
    this.score = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.shardsCollected = 0;
    this.lives = 3;
    this.wave = 0;
    this.waveState = 'idle';
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.waveBreakTimer = 0;
    this.kills = 0;
    this.time = 0;
    this.events = [];
    this.flash = 0;
    this.shake = 0;
    this.announce = '';
    this.announceTimer = 0;
    this.startWave(1);
  }

  /** Wave composition: drifters from the start, weavers from wave 2, splitters from wave 3. */
  wavePlan(n) {
    const count = WAVES.baseCount + WAVES.perWave * n;
    const plan = [];
    for (let i = 0; i < count; i += 1) {
      let kind = 'drifter';
      const roll = this.rng.next();
      if (n >= 3 && roll < 0.22) kind = 'splitter';
      else if (n >= 2 && roll < 0.55) kind = 'weaver';
      plan.push(kind);
    }
    return plan;
  }

  startWave(n) {
    this.wave = n;
    this.waveState = 'spawning';
    this.spawnQueue = this.wavePlan(n);
    this.spawnTimer = 0.4;
    this.announce = `WAVE ${n}`;
    this.announceTimer = 2.0;
    this.events.push(EVENT_WAVE_START);
  }

  spawnOne() {
    const kind = this.spawnQueue.shift();
    const point = spawnPoint(this.rng);
    const enemy = createEnemy(kind, point.x, point.y, this.rng, this.wave);
    // Drifters and weavers head for the ship's neighbourhood; splitters drift in slowly.
    const tx = this.ship.x + this.rng.range(-160, 160);
    const ty = this.ship.y + this.rng.range(-160, 160);
    const dx = tx - point.x;
    const dy = ty - point.y;
    const len = Math.hypot(dx, dy) || 1;
    enemy.vx = (dx / len) * enemy.speed;
    enemy.vy = (dy / len) * enemy.speed;
    this.enemies.push(enemy);
  }

  addScore(base) {
    const gained = Math.round(base * this.combo);
    this.score += gained;
    return gained;
  }

  collectShard(shard) {
    this.shardsCollected += 1;
    this.combo = Math.min(COMBO.max, this.combo + COMBO.perShard);
    this.comboTimer = COMBO.decaySeconds;
    this.addScore(shard.value);
  }

  applyPowerUp(kind) {
    if (kind === 'shield') this.ship.shield = true;
    if (kind === 'rapid') this.ship.rapidTimer = 8;
    if (kind === 'spread') this.ship.spreadTimer = 8;
  }

  killEnemy(enemy, index) {
    this.enemies.splice(index, 1);
    this.kills += 1;
    this.addScore(enemy.score);
    this.particles.push(...createParticle(enemy.x, enemy.y, enemy.color, this.rng, enemy.kind === 'splitter' ? 26 : 16, 300));
    this.shake = Math.max(this.shake, enemy.kind === 'splitter' ? 7 : 4);
    for (let i = 0; i < enemy.shards; i += 1) {
      this.shards.push(createShard(enemy.x, enemy.y, this.rng));
    }
    if (this.rng.next() < WAVES.powerupChance) {
      this.powerups.push(createPowerUp(enemy.x, enemy.y, this.rng));
    }
    if (enemy.kind === 'splitter') {
      for (let i = 0; i < 2; i += 1) {
        const mini = createEnemy('mini', enemy.x + this.rng.range(-14, 14), enemy.y + this.rng.range(-14, 14), this.rng, this.wave);
        const a = this.rng.angle();
        mini.vx = Math.cos(a) * mini.speed;
        mini.vy = Math.sin(a) * mini.speed;
        mini.entered = true;
        this.enemies.push(mini);
      }
    }
  }

  damageShip() {
    const ship = this.ship;
    if (!ship.alive || ship.invulnerable > 0 || ship.dashTime > 0) return false;
    if (ship.shield) {
      ship.shield = false;
      ship.invulnerable = 1.2;
      this.particles.push(...createParticle(ship.x, ship.y, '#39e6ff', this.rng, 22, 320));
      this.flash = 0.25;
      return true;
    }
    this.lives -= 1;
    this.combo = 1;
    this.comboTimer = 0;
    this.particles.push(...createParticle(ship.x, ship.y, '#ff4d6d', this.rng, 30, 380));
    this.shake = 12;
    this.flash = 0.4;
    if (this.lives <= 0) {
      ship.alive = false;
      this.events.push(EVENT_GAME_OVER);
      return true;
    }
    ship.invulnerable = SHIP.invulnerableAfterHit;
    ship.x = VIEW_W / 2;
    ship.y = VIEW_H * 0.62;
    ship.vx = 0;
    ship.vy = 0;
    return true;
  }

  fireBullet(angle) {
    const ship = this.ship;
    const spread = ship.spreadTimer > 0 ? [-0.16, 0, 0.16] : [0];
    for (const offset of spread) {
      const nose = ship.radius + 6;
      this.bullets.push(createBullet(
        ship.x + Math.cos(angle + offset) * nose,
        ship.y + Math.sin(angle + offset) * nose,
        angle + offset,
      ));
    }
  }

  update(dt, input, audio) {
    this.time += dt;
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 22);
    if (this.announceTimer > 0) this.announceTimer = Math.max(0, this.announceTimer - dt);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 1;
    }

    if (this.waveState === 'spawning') {
      this.spawnTimer -= dt;
      if (this.spawnQueue.length > 0 && this.spawnTimer <= 0) {
        this.spawnOne();
        const interval = Math.max(
          WAVES.spawnIntervalMin,
          WAVES.spawnIntervalStart - this.wave * 0.07,
        );
        this.spawnTimer = interval;
      }
      if (this.spawnQueue.length === 0 && this.enemies.length === 0) {
        this.waveState = 'break';
        this.waveBreakTimer = 2.2;
      }
    } else if (this.waveState === 'break') {
      this.waveBreakTimer -= dt;
      if (this.waveBreakTimer <= 0) {
        this.score += WAVES.waveBonus * this.wave;
        this.events.push(EVENT_WAVE_CLEAR);
        this.startWave(this.wave + 1);
      }
    }
    if (this.waveState === 'spawning' && this.spawnQueue.length === 0 && this.enemies.length === 0) {
      this.waveState = 'break';
      this.waveBreakTimer = 2.2;
    }

    this._updateShip(dt, input, audio);
    this._updateEnemies(dt);
    this._updateBullets(dt, audio);
    this._updateShards(dt, audio);
    this._updatePowerUps(dt, audio);
    this._updateParticles(dt);
  }

  _updateShip(dt, input, audio) {
    const ship = this.ship;
    if (!ship.alive) return;
    if (ship.invulnerable > 0) ship.invulnerable -= dt;
    if (ship.dashCooldown > 0) ship.dashCooldown -= dt;
    if (ship.rapidTimer > 0) ship.rapidTimer -= dt;
    if (ship.spreadTimer > 0) ship.spreadTimer -= dt;

    const move = input.moveVector();
    ship.thrust = Math.hypot(move.x, move.y) > 0 ? 1 : 0;

    if (input.dashing && ship.dashCooldown <= 0 && ship.dashTime <= 0) {
      const dx = move.x !== 0 || move.y !== 0 ? move.x : Math.cos(ship.angle);
      const dy = move.x !== 0 || move.y !== 0 ? move.y : Math.sin(ship.angle);
      const len = Math.hypot(dx, dy) || 1;
      ship.dashDirX = dx / len;
      ship.dashDirY = dy / len;
      ship.dashTime = SHIP.dashTime;
      ship.dashCooldown = SHIP.dashCooldown;
      ship.invulnerable = Math.max(ship.invulnerable, SHIP.invulnerableAfterDash);
      if (audio) audio.dash();
      this.particles.push(...createParticle(ship.x, ship.y, '#7df9ff', this.rng, 10, 200));
    }

    if (ship.dashTime > 0) {
      ship.dashTime -= dt;
      ship.vx = ship.dashDirX * SHIP.dashSpeed;
      ship.vy = ship.dashDirY * SHIP.dashSpeed;
    } else {
      ship.vx += move.x * SHIP.accel * dt;
      ship.vy += move.y * SHIP.accel * dt;
      const drag = Math.exp(-SHIP.drag * dt);
      ship.vx *= drag;
      ship.vy *= drag;
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > SHIP.maxSpeed) {
        ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
        ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
      }
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    clampToView(ship, ship.radius + 4);

    // Aim at the mouse; without a mouse yet, aim at the nearest enemy, else up.
    let aimX = input.mouseX;
    let aimY = input.mouseY;
    if (!input.mouseSeen) {
      const nearest = this._nearestEnemy();
      if (nearest) {
        aimX = nearest.x;
        aimY = nearest.y;
      } else {
        aimX = ship.x;
        aimY = ship.y - 100;
      }
    }
    ship.angle = Math.atan2(aimY - ship.y, aimX - ship.x);

    ship.fireTimer -= dt;
    if (input.firing && ship.fireTimer <= 0) {
      ship.fireTimer = ship.rapidTimer > 0 ? SHIP.rapidFireInterval : SHIP.fireInterval;
      this.fireBullet(ship.angle);
      if (audio) audio.shoot();
    }
  }

  _nearestEnemy() {
    let best = null;
    let bestDist = Infinity;
    for (const enemy of this.enemies) {
      const d = (enemy.x - this.ship.x) ** 2 + (enemy.y - this.ship.y) ** 2;
      if (d < bestDist) {
        bestDist = d;
        best = enemy;
      }
    }
    return best;
  }

  _updateEnemies(dt) {
    const ship = this.ship;
    for (let i = this.enemies.length - 1; i >= 0; i -= 1) {
      const e = this.enemies[i];
      e.t += dt;
      e.angle += e.spin * dt;
      if (e.kind === 'weaver') {
        // Sine weave across the line of travel.
        const tx = ship.x - e.x;
        const ty = ship.y - e.y;
        const len = Math.hypot(tx, ty) || 1;
        const px = -ty / len;
        const py = tx / len;
        const weave = Math.sin(e.t * 3.2 + e.phase) * 190;
        e.x += ((tx / len) * e.speed + px * weave) * dt;
        e.y += ((ty / len) * e.speed + py * weave) * dt;
      } else {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (!e.entered && e.x > 0 && e.x < VIEW_W && e.y > 0 && e.y < VIEW_H) e.entered = true;
      }
      // Drifters that miss the playfield turn back toward the ship instead of
      // leaving forever; minis bounce off the walls.
      if (e.kind === 'mini') {
        if (e.x < e.radius || e.x > VIEW_W - e.radius) e.vx *= -1;
        if (e.y < e.radius || e.y > VIEW_H - e.radius) e.vy *= -1;
        clampToView(e, e.radius);
      } else if (e.entered && (e.x < -80 || e.x > VIEW_W + 80 || e.y < -80 || e.y > VIEW_H + 80)) {
        const tx = ship.x - e.x;
        const ty = ship.y - e.y;
        const len = Math.hypot(tx, ty) || 1;
        e.vx = (tx / len) * e.speed;
        e.vy = (ty / len) * e.speed;
      }
      if (ship.alive && circlesHit(e, ship)) {
        this.damageShip();
        // The enemy that rammed the ship breaks apart too.
        this.killEnemy(e, i);
      }
    }
  }

  _updateBullets(dt, audio) {
    for (let i = this.bullets.length - 1; i >= 0; i -= 1) {
      const b = this.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < -20 || b.x > VIEW_W + 20 || b.y < -20 || b.y > VIEW_H + 20) {
        this.bullets.splice(i, 1);
        continue;
      }
      for (let j = this.enemies.length - 1; j >= 0; j -= 1) {
        const e = this.enemies[j];
        if (circlesHit(b, e)) {
          this.bullets.splice(i, 1);
          e.hp -= b.damage;
          this.particles.push(...createParticle(b.x, b.y, '#aefcff', this.rng, 4, 160));
          if (e.hp <= 0) {
            this.killEnemy(e, j);
            if (audio) audio.explosion(e.kind === 'splitter');
          }
          break;
        }
      }
    }
  }

  _updateShards(dt, audio) {
    const ship = this.ship;
    for (let i = this.shards.length - 1; i >= 0; i -= 1) {
      const s = this.shards[i];
      s.t += dt;
      s.life -= dt;
      if (s.life <= 0) {
        this.shards.splice(i, 1);
        continue;
      }
      const dx = ship.x - s.x;
      const dy = ship.y - s.y;
      const dist = Math.hypot(dx, dy);
      if (ship.alive && dist < SHARD.magnetRadius) {
        const pull = 900 * (1 - dist / SHARD.magnetRadius) + 120;
        s.vx += (dx / (dist || 1)) * pull * dt;
        s.vy += (dy / (dist || 1)) * pull * dt;
      } else {
        const drag = Math.exp(-1.6 * dt);
        s.vx *= drag;
        s.vy *= drag;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (ship.alive && dist < SHARD.collectRadius + s.radius) {
        this.shards.splice(i, 1);
        this.collectShard(s);
        if (audio) audio.pickup();
      }
    }
  }

  _updatePowerUps(dt, audio) {
    const ship = this.ship;
    for (let i = this.powerups.length - 1; i >= 0; i -= 1) {
      const p = this.powerups[i];
      p.t += dt;
      p.life -= dt;
      p.y += p.vy * dt;
      if (p.life <= 0 || p.y > VIEW_H + 30) {
        this.powerups.splice(i, 1);
        continue;
      }
      if (ship.alive && circlesHit(p, ship)) {
        this.powerups.splice(i, 1);
        this.applyPowerUp(p.kind);
        if (audio) audio.powerup();
      }
    }
  }

  _updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-2 * dt);
      p.vy *= Math.exp(-2 * dt);
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }

  /** Drain the event queue (wave starts, clears, game over) for the frame's sounds. */
  takeEvents() {
    const out = this.events;
    this.events = [];
    return out;
  }
}
