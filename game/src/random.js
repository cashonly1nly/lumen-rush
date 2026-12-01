// Lumen Rush — seeded randomness. A small linear congruential generator so a
// screenshot seed always replays the same storm, and so the game never needs
// Math.random in its world logic (only cosmetic sparkles may use it).
export function createRandom(seed) {
  let state = (seed >>> 0) || 1;
  function next() {
    // Numerical Recipes LCG: period 2^32, good enough for a game.
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  }
  function range(min, max) {
    return min + next() * (max - min);
  }
  function int(min, max) {
    return Math.floor(range(min, max + 1));
  }
  function pick(list) {
    return list[Math.floor(next() * list.length)];
  }
  function chance(p) {
    return next() < p;
  }
  function angle() {
    return next() * Math.PI * 2;
  }
  return { next, range, int, pick, chance, angle, get state() { return state; } };
}

/** A seed from the page URL (?seed=7) or from the shot query, defaulting to a fresh one. */
export function seedFromUrl(search) {
  const params = new URLSearchParams(search);
  const raw = params.get('seed');
  const parsed = raw === null ? NaN : Number.parseInt(raw, 10);
  if (Number.isFinite(parsed)) return parsed >>> 0;
  return (Date.now() % 2147483647) >>> 0;
}
