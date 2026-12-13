// The Hollow's brain. Each enemy activation scores every tile it can
// reach against every banner-bearer it could strike from there: expected
// damage, kill value, counter risk, cover, height, and the pull of the
// shrine. Acolytes mend, the King sweeps crowds, and a taunting knight
// drags claws onto his shield. Decisions are data; main.js animates them.

import { CLASSES } from './classes.js';
import { tileAt, BOARD_W } from './terrain.js';
import { statsOf, livingUnits, distance } from './state.js';
import { reachableTiles, pathTo, hasLineOfSight } from './pathfind.js';
import { previewAttack } from './combat.js';

function targetValue(target) {
  // Soft, dangerous, or nearly-dead targets are worth more.
  let value = 0;
  if (target.cls === 'cleric') value += 5;
  if (target.cls === 'mage') value += 4;
  if (target.cls === 'archer') value += 3;
  value += (1 - target.hp / target.maxHp) * 6;
  return value;
}

function shrineTiles(state) {
  const tiles = [];
  state.tiles.forEach((id, i) => {
    if (id === 'shrine') tiles.push({ x: i % BOARD_W, y: Math.floor(i / BOARD_W) });
  });
  return tiles;
}

// Decide one enemy's whole activation: an optional move path plus one
// action (attack / mend / sweep / wait). Pure: does not mutate state
// except for reading it, so tests can interrogate the brain directly.
export function decideEnemyAction(state, unit) {
  const stats = statsOf(unit);
  const budget = unit.pinned ? 0 : stats.move;
  const reach = reachableTiles(state, unit, budget);
  const players = livingUnits(state, 'player');
  const ability = CLASSES[unit.cls].ability;
  const abilityReady = ability && unit.cooldown === 0;

  // Acolyte: mend the most wounded ally it can reach, if worth it.
  if (unit.cls === 'acolyte' && abilityReady) {
    const hurt = livingUnits(state, 'enemy')
      .filter((u) => u !== unit && u.maxHp - u.hp >= 6)
      .sort((a, b) => (b.maxHp - b.hp) - (a.maxHp - a.hp));
    for (const ally of hurt) {
      for (const k of reach.destinations.keys()) {
        const x = k % BOARD_W;
        const y = Math.floor(k / BOARD_W);
        if (Math.abs(x - ally.x) + Math.abs(y - ally.y) <= 2) {
          return { path: pathTo(reach, unit, x, y), kind: 'mend', targetId: ally.id };
        }
      }
    }
  }

  const shrines = shrineTiles(state);
  const taunter = players.find((p) => p.taunting);
  let best = null;

  for (const k of reach.destinations.keys()) {
    const x = k % BOARD_W;
    const y = Math.floor(k / BOARD_W);
    const tile = tileAt(state, x, y);
    let tileScore = tile.cover * 0.06 + tile.height * 1.2;
    if (tile.thorns) tileScore -= 2.5;
    if (state.tiles[k] === 'water') tileScore -= 1;
    // Ranged Hollow prefer to keep their distance.
    const nearest = Math.min(...players.map((p) => Math.abs(p.x - x) + Math.abs(p.y - y)));
    if (stats.rangeMax > 1) tileScore += Math.min(nearest, 4) * 0.5;
    // In the shrine defence, the pack presses toward the ember.
    if (state.mission.surviveTurns && shrines.length) {
      const toShrine = Math.min(...shrines.map((s) => Math.abs(s.x - x) + Math.abs(s.y - y)));
      tileScore -= toShrine * 0.55;
    }

    // King sweep: crowds are an invitation.
    if (unit.cls === 'king' && abilityReady) {
      const adjacent = players.filter((p) => Math.abs(p.x - x) + Math.abs(p.y - y) === 1);
      if (adjacent.length >= 2) {
        const score = tileScore + adjacent.length * 9;
        if (!best || score > best.score) {
          best = { score, path: pathTo(reach, unit, x, y), kind: 'sweep', targetId: null };
        }
      }
    }

    for (const target of players) {
      const d = Math.abs(target.x - x) + Math.abs(target.y - y);
      if (d < stats.rangeMin || d > stats.rangeMax) continue;
      if (stats.rangeMax > 1 && !hasLineOfSight(state, x, y, target.x, target.y)) continue;
      // Preview from the hypothetical tile without mutating the unit.
      const ghost = { ...unit, x, y };
      const preview = previewAttack(state, ghost, target);
      let score = tileScore + preview.expected * 2.2 + targetValue(target);
      if (preview.lethal) score += 14;
      if (preview.counter) score -= (preview.counter.hit / 100) * preview.counter.dmg * 1.1;
      if (taunter && target === taunter) score += 40;
      if (taunter && target !== taunter) score -= 25;
      score += state.rng.next() * 0.6; // break ties like a living thing
      if (!best || score > best.score) {
        best = { score, path: pathTo(reach, unit, x, y), kind: 'attack', targetId: target.id };
      }
    }
  }

  if (best && best.kind) return best;

  // No attack on offer: advance toward the nearest banner-bearer (or the
  // shrine, when that is the hunt), preferring cover on the way.
  let goal = null;
  let goalDist = Infinity;
  const goals = state.mission.surviveTurns && shrines.length ? shrines : players;
  for (const g of goals) {
    const d = distance(unit, g);
    if (d < goalDist) { goalDist = d; goal = g; }
  }
  let bestTile = { x: unit.x, y: unit.y };
  let bestScore = -Infinity;
  for (const k of reach.destinations.keys()) {
    const x = k % BOARD_W;
    const y = Math.floor(k / BOARD_W);
    const tile = tileAt(state, x, y);
    const d = Math.abs(goal.x - x) + Math.abs(goal.y - y);
    // Ranged units stop at their preferred range instead of hugging.
    const ideal = stats.rangeMax > 1 ? stats.rangeMax : 1;
    const score = -Math.abs(d - ideal) * 2 + tile.cover * 0.05 + tile.height - (tile.thorns ? 2 : 0);
    if (score > bestScore) { bestScore = score; bestTile = { x, y }; }
  }
  return { path: pathTo(reach, unit, bestTile.x, bestTile.y), kind: 'wait', targetId: null };
}
