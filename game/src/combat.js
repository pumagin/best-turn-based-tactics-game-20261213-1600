// Combat maths and resolution: the preview the player reads before
// committing (hit %, damage, crit, counter), and the dice that settle it.
// Every modifier names itself, so a miss can say why: "Missed — pinewood
// cover!" is feedback; a silent whiff is not.

import { CLASSES } from './classes.js';
import { tileAt, BOARD_W } from './terrain.js';
import { statsOf, logLine, gainXp, distance } from './state.js';
import { hasLineOfSight } from './pathfind.js';

export function isRanged(stats) {
  return stats.rangeMax > 1;
}

// Is `attacker` striking `defender` from behind? Facing follows the last
// move/attack direction; a rogue on the far side of that facing gets the
// backstab bonus. Only melee cares.
export function isFlanking(attacker, defender) {
  const dx = Math.sign(defender.x - attacker.x);
  return dx !== 0 && dx === defender.facing;
}

export function previewAttack(state, attacker, defender, opts = {}) {
  const a = statsOf(attacker);
  const d = statsOf(defender);
  const atkTile = tileAt(state, attacker.x, attacker.y);
  const defTile = tileAt(state, defender.x, defender.y);
  const ranged = isRanged(a);
  const reasons = [];
  let hit = 85 + a.acc - d.dodge;
  if (atkTile.height > defTile.height) { hit += 12; reasons.push('+12 high ground'); }
  if (defTile.height > atkTile.height) { hit -= 12; reasons.push('-12 shooting uphill'); }
  if (ranged && defTile.cover > 0) { hit -= defTile.cover; reasons.push(`-${defTile.cover} ${defTile.name.toLowerCase()} cover`); }
  if (state.tiles[defender.y * BOARD_W + defender.x] === 'water') { hit += 10; reasons.push('+10 target wading'); }
  if (opts.pin) hit += 10;
  hit = Math.max(5, Math.min(100, hit));

  let dmg = a.atk - d.def - auraDef(state, defender);
  if (auraDef(state, defender) > 0) reasons.push('-2 Bulwark aura');
  if (atkTile.height > defTile.height) dmg += 1;
  const flank = !ranged && isFlanking(attacker, defender);
  if (flank && attacker.cls === 'rogue') dmg += 5;
  else if (flank) dmg += 2;
  dmg = Math.max(1, dmg);

  const crit = Math.min(60, a.crit + (flank ? 10 : 0));
  const critDmg = Math.max(dmg + 1, Math.round(dmg * 1.6));

  // Counterattack: defender alive, attacker inside defender's reach,
  // and (for ranged defenders) with line of sight. No counter to a pin.
  let counter = null;
  const dist = distance(attacker, defender);
  if (!opts.noCounter && dist >= d.rangeMin && dist <= d.rangeMax
      && (d.rangeMax === 1 || hasLineOfSight(state, defender.x, defender.y, attacker.x, attacker.y))) {
    const c = previewAttackShallow(state, defender, attacker);
    counter = { hit: c.hit, dmg: c.dmg, lethal: c.dmg >= attacker.hp };
  }

  return {
    hit, dmg, dmgMin: Math.max(1, dmg - 1), dmgMax: dmg + 1,
    crit, critDmg, flank, ranged, reasons, counter,
    lethal: dmg >= defender.hp,
    expected: (hit / 100) * dmg * (1 + (crit / 100) * 0.6),
  };
}

// Counter preview without recursing into its own counter.
function previewAttackShallow(state, attacker, defender) {
  const a = statsOf(attacker);
  const d = statsOf(defender);
  const defTile = tileAt(state, defender.x, defender.y);
  let hit = 85 + a.acc - d.dodge;
  if (isRanged(a) && defTile.cover > 0) hit -= defTile.cover;
  return {
    hit: Math.max(5, Math.min(100, hit)),
    dmg: Math.max(1, a.atk - d.def),
  };
}

function applyDamage(state, target, amount, source) {
  target.hp -= amount;
  target.flash = 1;
  const events = [{ unit: target, text: `-${amount}`, kind: 'damage' }];
  if (target.hp <= 0 && target.alive) {
    target.hp = 0;
    target.alive = false;
    events.push({ unit: target, text: 'FALLEN', kind: 'death' });
    logLine(state, `${target.name} falls${source ? ` to ${source.name}` : ''}.`, 'death');
    if (target.side === 'enemy') state.campaign.kills += 1;
  }
  return events;
}

// Resolve one attack (and its counter). Returns floating-text events and
// a narration for the log; the caller animates lunges/projectiles.
export function resolveAttack(state, attacker, defender, opts = {}) {
  const events = [];
  const preview = previewAttack(state, attacker, defender, opts);
  attacker.facing = Math.sign(defender.x - attacker.x) || attacker.facing;
  const roll = state.rng.int(1, 100);
  if (roll > preview.hit) {
    const why = preview.reasons.length ? ` (${preview.reasons.join(', ')})` : '';
    events.push({ unit: defender, text: 'MISS', kind: 'miss' });
    logLine(state, `${attacker.name} misses ${defender.name} — ${preview.hit}% to hit${why}.`, 'miss');
  } else {
    const crit = state.rng.chance(preview.crit / 100);
    const dmg = crit ? preview.critDmg : Math.max(1, preview.dmg + state.rng.int(-1, 1));
    if (crit) events.push({ unit: defender, text: 'CRIT!', kind: 'crit' });
    if (preview.flank) logLine(state, `${attacker.name} strikes ${defender.name} from behind!`, 'flank');
    logLine(state, `${attacker.name} hits ${defender.name} for ${dmg}${crit ? ' (critical)' : ''}.`, 'hit');
    events.push(...applyDamage(state, defender, dmg, attacker));
    const lvl = gainXp(state, attacker, defender.alive ? 1 : 2);
    if (lvl) events.push(lvl);
    if (opts.pin && defender.alive) {
      defender.pinned = true;
      events.push({ unit: defender, text: 'PINNED', kind: 'status' });
      logLine(state, `${defender.name} is pinned and cannot move next turn.`, 'status');
    }
  }
  // Counterattack if the defender still stands and can reach.
  if (defender.alive && preview.counter && attacker.alive) {
    const c = preview.counter;
    const cRoll = state.rng.int(1, 100);
    if (cRoll <= c.hit) {
      const dmg = Math.max(1, c.dmg + state.rng.int(-1, 1));
      logLine(state, `${defender.name} counters ${attacker.name} for ${dmg}.`, 'counter');
      events.push({ unit: attacker, text: `-${dmg}`, kind: 'counter' });
      events.push(...applyDamage(state, attacker, dmg, defender).slice(1));
    } else {
      events.push({ unit: attacker, text: 'counter missed', kind: 'miss' });
      logLine(state, `${defender.name}'s counter misses ${attacker.name}.`, 'miss');
    }
  }
  return events;
}

// Move a unit along a path (already validated). Brambles bite on entry
// unless the squad carries Mistwalker Boots. Returns events.
export function resolveMove(state, unit, path) {
  const events = [];
  const thornproof = unit.side === 'player' && state.campaign.flags.thornproof;
  for (const step of path.slice(1)) {
    unit.x = step.x;
    unit.y = step.y;
    const tile = tileAt(state, step.x, step.y);
    if (tile.thorns && !thornproof) {
      logLine(state, `${unit.name} tears through brambles (-${tile.thorns} HP).`, 'thorns');
      events.push(...applyDamage(state, unit, tile.thorns, null));
      if (!unit.alive) break;
    }
  }
  if (path.length > 1) {
    const last = path[path.length - 1];
    const prev = path[path.length - 2];
    if (last.x !== prev.x) unit.facing = Math.sign(last.x - prev.x);
  }
  return events;
}

// --- Abilities -------------------------------------------------------------
// Each returns { ok, events } and spends the action point + cooldown.
// Target validation lives in main.js / ai.js; these assume a legal target.

export function abilityReady(unit) {
  const ability = CLASSES[unit.cls].ability;
  return !!ability && unit.cooldown === 0 && unit.ap >= 1;
}

function spendAbility(state, unit) {
  const ability = CLASSES[unit.cls].ability;
  unit.ap -= 1;
  const cut = unit.side === 'player' && state.campaign.flags.kindled ? 1 : 0;
  unit.cooldown = Math.max(1, ability.cooldown - cut);
}

export function useBulwark(state, knight) {
  spendAbility(state, knight);
  knight.bulwark = true;
  knight.taunting = true;
  logLine(state, `${knight.name} raises the Bulwark — the Hollow must come through him.`, 'ability');
  return [{ unit: knight, text: 'BULWARK', kind: 'ability' }];
}

// Adjacent-ally defence aura while Bulwark is up (read by statsOf callers
// through previewAttack's defender def — folded in here for the AI too).
export function auraDef(state, unit) {
  if (unit.side !== 'player') return 0;
  const knight = state.units.find((u) => u.alive && u.cls === 'knight' && u.bulwark && u !== unit);
  if (knight && distance(knight, unit) === 1) return 2;
  return 0;
}

export function useNova(state, mage, tx, ty) {
  spendAbility(state, mage);
  const events = [{ x: tx, y: ty, text: 'EMBER NOVA', kind: 'nova' }];
  logLine(state, `${mage.name} detonates an Ember Nova!`, 'ability');
  for (const unit of state.units) {
    if (!unit.alive || unit.side === mage.side) continue;
    if (Math.abs(unit.x - tx) + Math.abs(unit.y - ty) <= 1) {
      events.push(...applyDamage(state, unit, 7, mage));
      const lvl = gainXp(state, mage, unit.alive ? 1 : 2);
      if (lvl) events.push(lvl);
    }
  }
  return events;
}

export function useMend(state, cleric, ally, amount = 12) {
  spendAbility(state, cleric);
  const healed = Math.min(amount, ally.maxHp - ally.hp);
  ally.hp += healed;
  ally.pinned = false;
  logLine(state, `${cleric.name} mends ${ally.name} for ${healed} HP.`, 'heal');
  const events = [{ unit: ally, text: `+${healed}`, kind: 'heal' }];
  const lvl = gainXp(state, cleric, 1);
  if (lvl) events.push(lvl);
  return events;
}

export function useSmokeStep(state, rogue, tx, ty) {
  spendAbility(state, rogue);
  rogue.x = tx;
  rogue.y = ty;
  rogue.px = tx;
  rogue.py = ty;
  logLine(state, `${rogue.name} vanishes in smoke and reappears.`, 'ability');
  return [{ unit: rogue, text: 'SMOKE STEP', kind: 'ability' }];
}

export function useKingSweep(state, king) {
  spendAbility(state, king);
  const events = [{ unit: king, text: 'CROWNFALL SWEEP', kind: 'nova' }];
  logLine(state, 'The Hollow King swings Crownfall in a ring!', 'ability');
  for (const unit of state.units) {
    if (!unit.alive || unit.side === king.side) continue;
    if (distance(king, unit) === 1) events.push(...applyDamage(state, unit, 8, king));
  }
  return events;
}
