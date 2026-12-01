[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/cashonly1nly/lumen-rush/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/cashonly1nly/lumen-rush/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

# Lumen Rush

Pilot a light-ship through a neon asteroid storm. Blast geometric raiders,
collect star shards to build a combo multiplier, catch power-ups, and survive
escalating waves — one rule learned in ten seconds, a hundred rounds to master.

An original 2D arcade game for the [make.fun best arcade game bounty](https://make.fun/bounty/best-arcade-game-20261201-2000).
All art is drawn in code, all sound and music are synthesized with WebAudio,
and the game runs entirely offline from static files — no network requests,
no build step, no libraries.

**Prize split ($100 total):** 1st $20 · 2nd $11 · 3rd $7 · 4th $5 · 5th $3 ·
6th–14th $2 each · 15th–50th $1 each. Entries close **2026-12-02 20:00 UTC**.
No entry fee.

## How to play

| Control | Action |
| --- | --- |
| WASD / Arrow keys | Fly the ship |
| Mouse | Aim |
| Click / Space (hold) | Fire (auto-fire while held) |
| Shift | Dash — brief invulnerability, 2 s cooldown |
| P | Pause |
| M | Mute |
| R / Enter | Restart after game over |

Enemies: **drifters** cruise across the storm, **weavers** sine across your
line of fire from wave 2, **splitters** burst into two fast minis from wave 3.
Destroyed enemies drop star shards — each one raises your combo multiplier
(up to ×8) and every kill scores multiplied points, but the combo decays after
4 seconds without a pickup. Power-ups drop from wreckage: **S** shield (one
free hit), **R** rapid fire, **W** spread shot. You have 3 lives; a wave is
cleared when every raider is destroyed, and the next wave comes faster and
thicker.

## How to run

Serve `game/` with any static server and open `index.html` in a desktop browser:

```sh
node --run serve   # or: python3 -m http.server --directory game 8080
```

Then open http://localhost:8080. The game needs no network and stores only
your best score in `localStorage`.

Screenshot scenes are deterministic: open `index.html?shot=cover&seed=7`
(`cover`, `play`, `wave`, `end`) to stage a real render of the game's own
code at a fixed seed.

## File layout

```
main.ts                  hand-in program: copies game/ + screenshots/ to /output, writes dossier.json
vendor/makefun-game.ts   the kit's dossier library, unchanged
shots.json               the 4 screenshot scenes (name + ?shot= query)
LICENSE                  MIT
game/
  index.html             page shell: full-viewport canvas, no external resources
  src/
    main.js              game loop, state machine (title/playing/paused/game over), shot staging
    config.js            tuning constants (ship, enemies, waves, combo, colours, music)
    random.js            seeded LCG so a seed always replays the same storm
    input.js             keyboard + mouse input, one-shot presses, logical coordinates
    audio.js             synthesized WebAudio SFX + generative music pad
    world.js             waves, scoring, combo, collisions, ship life cycle
    entities.js          factories for ship, enemies, bullets, shards, power-ups, particles
    render.js            all drawing: neon sprites, starfield, HUD, title/pause/game-over screens
screenshots/            real renders of the game's own code (cover first)
```
