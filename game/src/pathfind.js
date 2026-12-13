// Movement and sight on the grid: Dijkstra over terrain costs for the
// blue move overlay, path reconstruction for the walk animation, and a
// Bresenham line for ranged shots that walls can block.

import { BOARD_W, BOARD_H, tileAt } from './terrain.js';
import { unitAt } from './state.js';

export const key = (x, y) => y * BOARD_W + x;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < BOARD_W && y < BOARD_H;

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Every tile `unit` can reach with `budget` movement points, with the
// cheapest cost and the parent tile for pathing. Allies may be passed
// through but not stopped on; enemies block entirely; walls and occupied
// tiles are never destinations.
export function reachableTiles(state, unit, budget) {
  const dist = new Map();
  const parent = new Map();
  const start = key(unit.x, unit.y);
  dist.set(start, 0);
  const queue = [[0, unit.x, unit.y]];
  while (queue.length) {
    // Small board: a linear-scan priority queue is plenty.
    let best = 0;
    for (let i = 1; i < queue.length; i += 1) if (queue[i][0] < queue[best][0]) best = i;
    const [cost, x, y] = queue.splice(best, 1)[0];
    if (cost > dist.get(key(x, y))) continue;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      if (!inBounds(nx, ny)) continue;
      const tile = tileAt(state, nx, ny);
      if (!tile.passable) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const next = cost + tile.cost;
      if (next > budget) continue;
      const k = key(nx, ny);
      if (dist.has(k) && dist.get(k) <= next) continue;
      dist.set(k, next);
      parent.set(k, key(x, y));
      queue.push([next, nx, ny]);
    }
  }
  // Destinations: reachable and empty (or the start tile itself).
  const destinations = new Map();
  for (const [k, cost] of dist) {
    const x = k % BOARD_W;
    const y = Math.floor(k / BOARD_W);
    const occupant = unitAt(state, x, y);
    if (!occupant || occupant === unit) destinations.set(k, cost);
  }
  return { dist, parent, destinations };
}

export function pathTo(reach, unit, x, y) {
  const path = [];
  let k = key(x, y);
  const start = key(unit.x, unit.y);
  if (!reach.dist.has(k)) return null;
  while (k !== start) {
    path.push({ x: k % BOARD_W, y: Math.floor(k / BOARD_W) });
    k = reach.parent.get(k);
    if (k === undefined) return null;
  }
  path.push({ x: unit.x, y: unit.y });
  return path.reverse();
}

// Line of sight between tile centres. Only broken walls block; the two
// endpoint tiles never do. Corner-cutting past a wall's edge is allowed,
// which keeps archers useful around ruins.
export function hasLineOfSight(state, ax, ay, bx, by) {
  let x = ax;
  let y = ay;
  const dx = Math.abs(bx - ax);
  const dy = Math.abs(by - ay);
  const sx = ax < bx ? 1 : -1;
  const sy = ay < by ? 1 : -1;
  let err = dx - dy;
  let guard = 0;
  while (!(x === bx && y === by) && guard < 64) {
    guard += 1;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
    if (x === bx && y === by) break;
    const tile = tileAt(state, x, y);
    if (tile && tile.blocksSight) return false;
  }
  return true;
}

// Tiles an attacker standing at (x, y) could strike: inside weapon range
// and, for ranged weapons, with line of sight. Used for the red overlay.
export function attackTilesFrom(state, x, y, rangeMin, rangeMax) {
  const tiles = [];
  for (let ty = 0; ty < BOARD_H; ty += 1) {
    for (let tx = 0; tx < BOARD_W; tx += 1) {
      const d = Math.abs(tx - x) + Math.abs(ty - y);
      if (d < rangeMin || d > rangeMax) continue;
      if (rangeMax > 1 && !hasLineOfSight(state, x, y, tx, ty)) continue;
      tiles.push({ x: tx, y: ty });
    }
  }
  return tiles;
}

// Enemies `unit` could attack right now from where it stands.
export function attackableEnemies(state, unit, stats) {
  return state.units.filter((other) => {
    if (!other.alive || other.side === unit.side) return false;
    const d = Math.abs(other.x - unit.x) + Math.abs(other.y - unit.y);
    if (d < stats.rangeMin || d > stats.rangeMax) return false;
    if (stats.rangeMax > 1 && !hasLineOfSight(state, unit.x, unit.y, other.x, other.y)) return false;
    return true;
  });
}
