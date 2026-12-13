// Seeded randomness for Ember Banner. Every roll in a battle (hit, crit,
// damage spread, AI tie-breaks) draws from one stream, so a seed plus the
// same orders always replays the same battle. ?seed= in the URL picks it.

export function hashSeed(text) {
  let h = 2166136261 >>> 0;
  const s = String(text);
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function makeRng(seed) {
  let state = (typeof seed === 'number' ? seed : hashSeed(seed)) >>> 0;
  if (state === 0) state = 0x9e3779b9;
  const next = () => {
    // mulberry32: small, fast, good enough for dice.
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    // Inclusive integer in [lo, hi].
    int(lo, hi) {
      return lo + Math.floor(next() * (hi - lo + 1));
    },
    // True with probability p (0..1).
    chance(p) {
      return next() < p;
    },
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
    shuffle(list) {
      const out = list.slice();
      for (let i = out.length - 1; i > 0; i -= 1) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
    get state() {
      return state;
    },
  };
}

// A separate, throwaway stream for decoration (tile speckles, tree shapes)
// so art never perturbs the battle dice.
export function decorRng(x, y, salt = 0) {
  return makeRng(hashSeed(`${x},${y},${salt}`));
}
