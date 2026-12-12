// Emberfall Deck — seeded RNG and shuffle helpers.
// One clear job: deterministic randomness so every run differs but stays fair.
export function makeRng(seed) {
  let s = seed >>> 0;
  if (s === 0) s = 0x9e3779b9;
  return function next() {
    // xorshift32: small, fast, good enough for shuffling and map rolls.
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

export function randomSeed() {
  return (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0;
}

export function shuffleInPlace(rng, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function pickRandom(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

export function rollRange(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}
