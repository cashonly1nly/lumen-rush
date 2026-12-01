// Lumen Rush — drawing. Every sprite is drawn in code: neon polygons with glow,
// a parallax starfield, a HUD with score on top, lives in a corner and the wave
// number, plus the title, pause and game-over screens.
import { COLORS, COMBO, SHIP, VIEW_H, VIEW_W } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'playing';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'gameover';

function polygon(ctx, x, y, radius, sides, angle) {
  ctx.beginPath();
  for (let i = 0; i < sides; i += 1) {
    const a = angle + (i / sides) * Math.PI * 2;
    const px = x + Math.cos(a) * radius;
    const py = y + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function star(ctx, x, y, radius, angle, color) {
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = angle + (i / 8) * Math.PI * 2;
    const r = i % 2 === 0 ? radius : radius * 0.38;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.stars = [];
    for (let i = 0; i < 130; i += 1) {
      this.stars.push({
        x: ((i * 373) % VIEW_W) / 1,
        y: ((i * 911) % VIEW_H) / 1,
        z: 0.3 + ((i * 37) % 70) / 100,
        tw: (i * 13) % 100 / 100,
      });
    }
    // Deterministic starfield: fixed pseudo-random positions from the index.
    for (let i = 0; i < this.stars.length; i += 1) {
      const s = this.stars[i];
      s.x = ((i * 397.7 + 61) % VIEW_W);
      s.y = ((i * 613.3 + 97) % VIEW_H);
    }
  }

  draw(state) {
    const ctx = this.ctx;
    const world = state.world;
    ctx.save();
    if (world.shake > 0.5) {
      ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
    }
    this._drawBackground(ctx, state.time);
    this._drawShards(ctx, world);
    this._drawPowerUps(ctx, world);
    this._drawEnemies(ctx, world);
    this._drawBullets(ctx, world);
    this._drawShip(ctx, world);
    this._drawParticles(ctx, world);
    ctx.restore();
    this._drawHud(ctx, world, state);
    if (world.flash > 0) {
      ctx.fillStyle = `rgba(255, 240, 240, ${world.flash * 0.5})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    if (state.screen === SCREEN_TITLE) this._drawTitle(ctx, state);
    if (state.screen === SCREEN_PAUSED) this._drawPaused(ctx);
    if (state.screen === SCREEN_OVER) this._drawGameOver(ctx, state);
    if (world.announceTimer > 0 && state.screen === SCREEN_PLAY) {
      const alpha = Math.min(1, world.announceTimer);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = COLORS.accent;
      ctx.font = '700 54px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.shadowColor = COLORS.accent;
      ctx.shadowBlur = 24;
      ctx.fillText(world.announce, VIEW_W / 2, 200);
      ctx.restore();
    }
  }

  _drawBackground(ctx, time) {
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    grad.addColorStop(0, COLORS.bgTop);
    grad.addColorStop(1, COLORS.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Two slow nebula blobs.
    ctx.save();
    ctx.globalAlpha = 0.5;
    const nx = VIEW_W * 0.72 + Math.sin(time * 0.05) * 30;
    const ny = VIEW_H * 0.22 + Math.cos(time * 0.04) * 20;
    const neb = ctx.createRadialGradient(nx, ny, 10, nx, ny, 320);
    neb.addColorStop(0, COLORS.nebulaA);
    neb.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const neb2 = ctx.createRadialGradient(240, 560, 10, 240, 560, 280);
    neb2.addColorStop(0, COLORS.nebulaB);
    neb2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = neb2;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.restore();
    // Parallax starfield.
    for (const s of this.stars) {
      const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(time * 1.4 + s.tw * 6));
      ctx.globalAlpha = twinkle * s.z;
      ctx.fillStyle = '#cfe8ff';
      ctx.fillRect(s.x, s.y, s.z * 2.2, s.z * 2.2);
    }
    ctx.globalAlpha = 1;
  }

  _drawShip(ctx, world) {
    const ship = world.ship;
    if (!ship.alive) return;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    if (ship.invulnerable > 0 && Math.floor(world.time * 14) % 2 === 0) ctx.globalAlpha = 0.35;
    // Engine flame.
    if (ship.thrust > 0 || ship.dashTime > 0) {
      const flame = 16 + Math.sin(world.time * 40) * 5 + (ship.dashTime > 0 ? 14 : 0);
      ctx.rotate(ship.angle);
      ctx.beginPath();
      ctx.moveTo(-ship.radius * 0.7, 6);
      ctx.lineTo(-ship.radius * 0.7 - flame, 0);
      ctx.lineTo(-ship.radius * 0.7, -6);
      ctx.closePath();
      ctx.fillStyle = '#ffb020';
      ctx.shadowColor = '#ff8c00';
      ctx.shadowBlur = 18;
      ctx.fill();
      ctx.rotate(-ship.angle);
    }
    ctx.rotate(ship.angle);
    ctx.shadowColor = COLORS.ship;
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.moveTo(ship.radius + 6, 0);
    ctx.lineTo(-ship.radius * 0.8, ship.radius * 0.75);
    ctx.lineTo(-ship.radius * 0.35, 0);
    ctx.lineTo(-ship.radius * 0.8, -ship.radius * 0.75);
    ctx.closePath();
    ctx.fillStyle = '#0e3a4d';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = COLORS.ship;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(2, 0, 5, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.shipCore;
    ctx.fill();
    ctx.restore();
    // Shield ring.
    if (ship.shield) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(ship.x, ship.y, ship.radius + 12 + Math.sin(world.time * 5) * 2, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(57, 230, 255, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = COLORS.accent;
      ctx.shadowBlur = 14;
      ctx.stroke();
      ctx.restore();
    }
    // Dash cooldown arc under the ship.
    if (ship.dashCooldown > 0) {
      const frac = 1 - ship.dashCooldown / SHIP.dashCooldown;
      ctx.save();
      ctx.beginPath();
      ctx.arc(ship.x, ship.y, ship.radius + 8, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
      ctx.strokeStyle = 'rgba(125, 249, 255, 0.7)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawEnemies(ctx, world) {
    for (const e of world.enemies) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.shadowColor = e.color;
      ctx.shadowBlur = 16;
      polygon(ctx, 0, 0, e.radius, e.sides, e.angle);
      ctx.fillStyle = 'rgba(10, 8, 26, 0.9)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = e.color;
      ctx.stroke();
      // Inner core shows remaining health.
      const coreR = Math.max(3, (e.radius * 0.42 * e.hp) / e.maxHp);
      ctx.beginPath();
      ctx.arc(0, 0, coreR, 0, Math.PI * 2);
      ctx.fillStyle = e.color;
      ctx.fill();
      ctx.restore();
    }
  }

  _drawBullets(ctx, world) {
    ctx.save();
    ctx.shadowColor = COLORS.bullet;
    ctx.shadowBlur = 10;
    ctx.fillStyle = COLORS.bullet;
    for (const b of world.bullets) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawShards(ctx, world) {
    for (const s of world.shards) {
      const pulse = 0.75 + 0.25 * Math.sin(s.t * 6);
      ctx.save();
      ctx.globalAlpha = Math.min(1, s.life < 2 ? s.life / 2 : 1) * pulse;
      ctx.shadowColor = COLORS.shard;
      ctx.shadowBlur = 12;
      star(ctx, s.x, s.y, s.radius, s.t, COLORS.shard);
      ctx.restore();
    }
  }

  _drawPowerUps(ctx, world) {
    const labels = { shield: 'S', rapid: 'R', spread: 'W' };
    const colors = { shield: '#39e6ff', rapid: '#ff9f1c', spread: '#7CFC98' };
    for (const p of world.powerups) {
      ctx.save();
      ctx.translate(p.x, p.y + Math.sin(p.t * 3) * 3);
      ctx.shadowColor = colors[p.kind];
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(8, 12, 30, 0.92)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = colors[p.kind];
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = colors[p.kind];
      ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labels[p.kind], 0, 1);
      ctx.restore();
    }
  }

  _drawParticles(ctx, world) {
    for (const p of world.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawHud(ctx, world, state) {
    ctx.save();
    ctx.textBaseline = 'alphabetic';
    // Score, top centre.
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.hud;
    ctx.font = '700 34px "Segoe UI", system-ui, sans-serif';
    ctx.shadowColor = COLORS.accent;
    ctx.shadowBlur = 12;
    ctx.fillText(`SCORE ${world.score.toLocaleString('en-US')}`, VIEW_W / 2, 44);
    ctx.shadowBlur = 0;
    // Combo under the score.
    if (world.combo > 1) {
      ctx.fillStyle = COLORS.shard;
      ctx.font = '700 20px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`COMBO x${world.combo.toFixed(2)}`, VIEW_W / 2, 72);
      const w = 120;
      const frac = world.comboTimer / COMBO.decaySeconds;
      ctx.fillStyle = 'rgba(255, 228, 94, 0.25)';
      ctx.fillRect(VIEW_W / 2 - w / 2, 80, w, 5);
      ctx.fillStyle = COLORS.shard;
      ctx.fillRect(VIEW_W / 2 - w / 2, 80, w * frac, 5);
    }
    // Lives, top left, as little ships.
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '700 16px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('LIVES', 24, 30);
    for (let i = 0; i < Math.max(0, world.lives); i += 1) {
      const x = 34 + i * 30;
      const y = 52;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-7, 7);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-7, -7);
      ctx.closePath();
      ctx.fillStyle = COLORS.ship;
      ctx.shadowColor = COLORS.ship;
      ctx.shadowBlur = 8;
      ctx.fill();
      ctx.restore();
    }
    // Wave, top right.
    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.hud;
    ctx.font = '700 26px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`WAVE ${world.wave}`, VIEW_W - 24, 40);
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '400 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`KILLS ${world.kills}  •  SHARDS ${world.shardsCollected}`, VIEW_W - 24, 64);
    // Active power-ups, bottom left.
    ctx.textAlign = 'left';
    let py = VIEW_H - 24;
    ctx.font = '700 16px "Segoe UI", system-ui, sans-serif';
    if (world.ship.shield) {
      ctx.fillStyle = '#39e6ff';
      ctx.fillText('SHIELD READY', 24, py);
      py -= 22;
    }
    if (world.ship.rapidTimer > 0) {
      ctx.fillStyle = '#ff9f1c';
      ctx.fillText(`RAPID FIRE ${Math.ceil(world.ship.rapidTimer)}s`, 24, py);
      py -= 22;
    }
    if (world.ship.spreadTimer > 0) {
      ctx.fillStyle = '#7CFC98';
      ctx.fillText(`SPREAD SHOT ${Math.ceil(world.ship.spreadTimer)}s`, 24, py);
      py -= 22;
    }
    if (state.audioMuted) {
      ctx.textAlign = 'right';
      ctx.fillStyle = COLORS.hudDim;
      ctx.font = '400 15px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('MUTED (M)', VIEW_W - 24, VIEW_H - 24);
    }
    ctx.restore();
  }

  _overlay(ctx, alpha) {
    ctx.fillStyle = `rgba(4, 6, 18, ${alpha})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  _drawTitle(ctx, state) {
    this._overlay(ctx, 0.62);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.shadowColor = COLORS.accent;
    ctx.shadowBlur = 30;
    ctx.fillStyle = '#eafcff';
    ctx.font = '800 92px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('LUMEN RUSH', VIEW_W / 2, 190);
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.accentWarm;
    ctx.font = '400 24px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Pilot a light-ship through a neon asteroid storm.', VIEW_W / 2, 240);
    ctx.fillStyle = COLORS.hud;
    ctx.font = '400 20px "Segoe UI", system-ui, sans-serif';
    const lines = [
      'WASD / ARROWS — fly      MOUSE — aim      CLICK / SPACE — fire (hold for auto-fire)',
      'SHIFT — dash (brief invulnerability)      P — pause      M — mute',
      'Blast geometric raiders, grab star shards to raise your combo,',
      'catch S / R / W power-ups: shield, rapid fire, spread shot. Survive the waves.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 320 + i * 32));
    ctx.fillStyle = COLORS.accent;
    ctx.font = '700 26px "Segoe UI", system-ui, sans-serif';
    const blink = Math.floor(state.time * 2) % 2 === 0;
    if (blink) ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', VIEW_W / 2, 500);
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '400 16px "Segoe UI", system-ui, sans-serif';
    if (state.best > 0) ctx.fillText(`BEST SCORE  ${state.best.toLocaleString('en-US')}`, VIEW_W / 2, 552);
    ctx.fillText('An original arcade game — art, sound and music made in code.', VIEW_W / 2, 588);
    ctx.restore();
  }

  _drawPaused(ctx) {
    this._overlay(ctx, 0.55);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.hud;
    ctx.font = '800 64px "Segoe UI", system-ui, sans-serif';
    ctx.shadowColor = COLORS.accent;
    ctx.shadowBlur = 20;
    ctx.fillText('PAUSED', VIEW_W / 2, 330);
    ctx.shadowBlur = 0;
    ctx.font = '400 22px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Press P to resume', VIEW_W / 2, 380);
    ctx.restore();
  }

  _drawGameOver(ctx, state) {
    this._overlay(ctx, 0.66);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.danger;
    ctx.font = '800 72px "Segoe UI", system-ui, sans-serif';
    ctx.shadowColor = COLORS.danger;
    ctx.shadowBlur = 26;
    ctx.fillText('GAME OVER', VIEW_W / 2, 210);
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.hud;
    ctx.font = '700 40px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`FINAL SCORE  ${state.world.score.toLocaleString('en-US')}`, VIEW_W / 2, 300);
    ctx.font = '400 24px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = COLORS.hudDim;
    ctx.fillText(`WAVE REACHED  ${state.world.wave}      KILLS  ${state.world.kills}      SHARDS  ${state.world.shardsCollected}`, VIEW_W / 2, 350);
    if (state.world.score >= state.best && state.world.score > 0) {
      ctx.fillStyle = COLORS.shard;
      ctx.font = '700 28px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('★ NEW BEST SCORE ★', VIEW_W / 2, 404);
    } else {
      ctx.fillStyle = COLORS.hudDim;
      ctx.font = '400 22px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`BEST SCORE  ${state.best.toLocaleString('en-US')}`, VIEW_W / 2, 404);
    }
    ctx.fillStyle = COLORS.accent;
    ctx.font = '700 26px "Segoe UI", system-ui, sans-serif';
    const blink = Math.floor(state.time * 2) % 2 === 0;
    if (blink) ctx.fillText('PRESS R OR ENTER TO FLY AGAIN', VIEW_W / 2, 480);
    ctx.restore();
  }
}
