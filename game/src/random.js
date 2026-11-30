// HEARTHWOOD — random: the only source of chance in the game.
// A mulberry32 generator, seeded once per world. Gameplay never touches
// Math.random or the clock, so the same seed always plays the same world.
export function createRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A stable 0..1 hash for one tile coordinate: decorations that never move. */
export function hashTile(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 974634211) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Pick one entry from a weighted list using the given rng. */
export function pickWeighted(rng, entries) {
  let total = 0;
  for (const e of entries) total += e[1];
  let roll = rng() * total;
  for (const e of entries) {
    roll -= e[1];
    if (roll <= 0) return e[0];
  }
  return entries[entries.length - 1][0];
}
