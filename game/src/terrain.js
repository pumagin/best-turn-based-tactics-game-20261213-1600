// Terrain and the three hand-drawn mission maps of Ember Banner.
// A map is rows of glyphs; every glyph names a terrain kind with a move
// cost, cover against ranged shots, a height bonus, and whether it blocks
// sight or feet. Positioning is the game: forest hides you, hills steady
// your aim, brambles bite, and the ember shrine mends whoever holds it.

export const TERRAIN = {
  plain: {
    glyph: '.', name: 'Meadow', cost: 1, cover: 0, height: 0,
    blocksSight: false, passable: true,
    blurb: 'Open ground. No cover, no bonus.',
  },
  forest: {
    glyph: 'F', name: 'Pinewood', cost: 2, cover: 25, height: 0,
    blocksSight: false, passable: true,
    blurb: 'Cover: ranged shots at you lose 25% hit. Costs 2 to enter.',
  },
  hill: {
    glyph: 'H', name: 'High ground', cost: 2, cover: 0, height: 1,
    blocksSight: false, passable: true,
    blurb: 'High ground: +12% hit and +1 damage. Costs 2 to climb.',
  },
  ruin: {
    glyph: '#', name: 'Broken wall', cost: Infinity, cover: 0, height: 0,
    blocksSight: true, passable: false,
    blurb: 'A broken wall. Nobody walks or shoots through it.',
  },
  water: {
    glyph: '~', name: 'Cold creek', cost: 3, cover: 0, height: 0,
    blocksSight: false, passable: true,
    blurb: 'Wading costs 3 and leaves you exposed: -10% dodge here.',
  },
  bramble: {
    glyph: 'B', name: 'Brambles', cost: 2, cover: 10, height: 0,
    blocksSight: false, passable: true, thorns: 2,
    blurb: 'Thorns deal 2 damage when you enter. Light cover (+10%).',
  },
  shrine: {
    glyph: 'S', name: 'Ember shrine', cost: 1, cover: 0, height: 0,
    blocksSight: false, passable: true, mends: 4,
    blurb: 'The ember mends its keeper: +4 HP at the start of your turn.',
  },
  road: {
    glyph: '=', name: 'Old road', cost: 1, cover: 0, height: 0,
    blocksSight: false, passable: true,
    blurb: 'Packed earth. Plain and honest.',
  },
};

const GLYPH_TO_TERRAIN = {};
for (const [id, t] of Object.entries(TERRAIN)) GLYPH_TO_TERRAIN[t.glyph] = id;

export const BOARD_W = 12;
export const BOARD_H = 9;

// Player spawn tiles are read left-to-right, top-to-bottom from each map's
// `squad` list; enemies carry their own coordinates so a mission designer
// can stage an ambush precisely.
export const MISSIONS = [
  {
    id: 'ford',
    title: 'Mission 1 — The Cold Ford',
    objective: 'Rout the Hollow pack',
    intro: [
      'The Hollow came down with the mist and took the ford.',
      'Five banners against their hunger. Cross, and hold the shrine.',
    ],
    rows: [
      '....FF..H...',
      '.FF.....##..',
      '....~~......',
      '..F.~~..B.F.',
      '....~~.S....',
      '.H..~~......',
      '....~~..FF..',
      '..B.....##..',
      '....FF..H...',
    ],
    squad: [[1, 2], [0, 4], [1, 6], [0, 3], [0, 5]],
    enemies: [
      ['husk', 7, 1], ['husk', 8, 3], ['husk', 7, 7], ['husk', 10, 4],
      ['spitter', 10, 2], ['spitter', 10, 6],
      ['brute', 9, 4], ['wraith', 7, 4], ['acolyte', 11, 4],
    ],
    turnLimit: 14,
  },
  {
    id: 'shrine',
    title: 'Mission 2 — Keep the Ember Lit',
    objective: 'Survive 6 turns — or rout them all',
    intro: [
      'They are not after you. They are after the ember.',
      'Hold the shrine ground for six turns and the dawn does the rest.',
    ],
    rows: [
      '.FF...##..F.',
      '....F....H..',
      '..H....FF...',
      '.B...SS...B.',
      '....FSS..F..',
      '.B....~~..B.',
      '..H..F~~.H..',
      '....F...##..',
      '.FF......FF.',
    ],
    squad: [[4, 2], [3, 4], [4, 6], [5, 1], [6, 7]],
    enemies: [
      ['husk', 1, 0], ['husk', 10, 0], ['husk', 0, 8], ['husk', 11, 8],
      ['spitter', 11, 3], ['spitter', 0, 5],
      ['wraith', 10, 5], ['wraith', 1, 2], ['acolyte', 11, 1], ['brute', 1, 4], ['brute', 10, 7],
    ],
    surviveTurns: 6,
    turnLimit: 12,
  },
  {
    id: 'king',
    title: 'Mission 3 — The Hollow King',
    objective: 'Slay the Hollow King',
    intro: [
      'He wears the crown of everyone the mist ever took.',
      'End him, and the valley remembers spring.',
    ],
    rows: [
      'FF...##...FF',
      '....H....H..',
      '.B....BB....',
      '...##....##.',
      '.F....S...F.',
      '...##....##.',
      '.B....BB....',
      '....H....H..',
      'FF...##...FF',
    ],
    squad: [[1, 3], [0, 4], [1, 5], [0, 2], [0, 6]],
    enemies: [
      ['king', 9, 4],
      ['brute', 8, 2], ['husk', 8, 6],
      ['acolyte', 11, 3], ['acolyte', 11, 5],
      ['wraith', 7, 4], ['spitter', 11, 1], ['spitter', 11, 7],
      ['husk', 7, 0], ['husk', 7, 8],
    ],
    turnLimit: 16,
  },
];

export function parseMap(mission) {
  const tiles = [];
  for (let y = 0; y < BOARD_H; y += 1) {
    const row = mission.rows[y];
    for (let x = 0; x < BOARD_W; x += 1) {
      tiles.push(GLYPH_TO_TERRAIN[row[x]] || 'plain');
    }
  }
  return tiles;
}

export function tileAt(state, x, y) {
  if (x < 0 || y < 0 || x >= BOARD_W || y >= BOARD_H) return null;
  return TERRAIN[state.tiles[y * BOARD_W + x]];
}

export function terrainIdAt(state, x, y) {
  if (x < 0 || y < 0 || x >= BOARD_W || y >= BOARD_H) return null;
  return state.tiles[y * BOARD_W + x];
}
