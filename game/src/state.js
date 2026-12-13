// Battle state for Ember Banner: who stands where, whose phase it is, and
// the campaign that carries the squad (levels, injuries, boons) from one
// mission to the next. Pure data and pure functions — no DOM in here, so
// the logic tests can play whole battles headlessly.

import { CLASSES, SQUAD } from './classes.js';
import { MISSIONS, parseMap } from './terrain.js';
import { makeRng } from './rng.js';

let nextUnitId = 1;

export function makeUnit(clsId, name, side, x, y, carry = {}) {
  const cls = CLASSES[clsId];
  const level = carry.level || 1;
  const bonusHp = carry.bonusHp || 0;
  const injured = !!carry.injured;
  const maxHp = cls.hp + bonusHp + (level - 1) * 3 - (injured ? 6 : 0);
  return {
    id: nextUnitId++,
    cls: clsId, name, side, x, y,
    px: x, py: y, // display position, eased toward x/y by the renderer
    level, xp: carry.xp || 0, injured,
    bonusAtk: carry.bonusAtk || 0, bonusDef: carry.bonusDef || 0,
    bonusHp, bonusMove: carry.bonusMove || 0,
    bonusAcc: carry.bonusAcc || 0, bonusCrit: carry.bonusCrit || 0,
    maxHp, hp: maxHp,
    ap: 2, cooldown: 0, alive: true,
    pinned: false, bulwark: false, taunting: false,
    facing: side === 'player' ? 1 : -1,
    flash: 0, // hit-flash timer for the renderer
  };
}

export function statsOf(unit) {
  const cls = CLASSES[unit.cls];
  const lvl = unit.level - 1;
  return {
    atk: cls.atk + unit.bonusAtk + lvl,
    def: cls.def + unit.bonusDef + (unit.bulwark ? 5 : 0),
    acc: cls.acc + unit.bonusAcc + lvl * 2,
    dodge: cls.dodge,
    move: cls.move + unit.bonusMove,
    crit: cls.crit + unit.bonusCrit,
    rangeMin: cls.rangeMin,
    rangeMax: cls.rangeMax,
  };
}

export function newCampaign(seed) {
  return {
    seed,
    missionIndex: 0,
    boons: [],
    flags: {},
    squadCarry: SQUAD.map(() => ({
      level: 1, xp: 0, injured: false,
      bonusAtk: 0, bonusDef: 0, bonusHp: 0, bonusMove: 0, bonusAcc: 0, bonusCrit: 0,
    })),
    kills: 0, turnsTaken: 0, fallen: 0,
  };
}

export function startMission(campaign, missionIndex = campaign.missionIndex) {
  const mission = MISSIONS[missionIndex];
  const state = {
    campaign,
    mission,
    missionIndex,
    tiles: parseMap(mission),
    units: [],
    turn: 1,
    phase: 'player', // player | enemy | won | lost
    selectedId: null,
    hover: null, // {x, y}
    log: [],
    rng: makeRng(`${campaign.seed}:mission${missionIndex}`),
    result: null,
  };
  SQUAD.forEach((member, i) => {
    const [x, y] = mission.squad[i];
    state.units.push(makeUnit(member.cls, member.name, 'player', x, y, campaign.squadCarry[i]));
  });
  for (const [clsId, x, y] of mission.enemies) {
    state.units.push(makeUnit(clsId, CLASSES[clsId].name, 'enemy', x, y));
  }
  logLine(state, mission.objective + '.');
  return state;
}

export function logLine(state, text, kind = 'info') {
  state.log.push({ text, kind, turn: state.turn });
  if (state.log.length > 60) state.log.splice(0, state.log.length - 60);
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function unitById(state, id) {
  return state.units.find((u) => u.id === id) || null;
}

export function livingUnits(state, side) {
  return state.units.filter((u) => u.alive && (!side || u.side === side));
}

export function distance(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

// Start-of-phase bookkeeping: action points, cooldowns, shrine mending,
// pins wearing off. Returns event strings for the log / floating text.
export function beginPhase(state, side) {
  const events = [];
  for (const unit of livingUnits(state, side)) {
    unit.ap = 2;
    if (unit.cooldown > 0) unit.cooldown -= 1;
    if (unit.pinned) {
      unit.pinned = false;
      events.push({ unit, text: 'pinned!', kind: 'status' });
    }
    if (side === 'player') unit.bulwark = false;
    if (side === 'enemy') unit.taunting = false;
  }
  return events;
}

// XP and levels: a kill is worth 2, a hit 1, surviving a mission 2.
// Level thresholds grow so the squad ends the campaign around level 3-4.
export function gainXp(state, unit, amount) {
  if (unit.side !== 'player' || !unit.alive) return null;
  unit.xp += amount;
  const need = unit.level * 6;
  if (unit.xp >= need) {
    unit.xp -= need;
    unit.level += 1;
    unit.maxHp += 3;
    unit.hp = Math.min(unit.maxHp, unit.hp + 6);
    logLine(state, `${unit.name} reaches level ${unit.level}!`, 'level');
    return { unit, text: `LEVEL ${unit.level}!`, kind: 'level' };
  }
  return null;
}

// After a mission: fold the squad back into the campaign carry. The fallen
// are not dead — the ember drags them home scarred (-6 max HP next time).
export function settleMission(state) {
  const campaign = state.campaign;
  const players = state.units.filter((u) => u.side === 'player');
  players.forEach((unit, i) => {
    const carry = campaign.squadCarry[i];
    carry.level = unit.level;
    carry.xp = unit.xp;
    carry.bonusAtk = unit.bonusAtk;
    carry.bonusDef = unit.bonusDef;
    carry.bonusHp = unit.bonusHp;
    carry.bonusMove = unit.bonusMove;
    carry.bonusAcc = unit.bonusAcc;
    carry.bonusCrit = unit.bonusCrit;
    if (!unit.alive) {
      carry.injured = true;
      campaign.fallen += 1;
    } else {
      carry.injured = false;
      gainXp(state, unit, 2);
      carry.level = unit.level;
      carry.xp = unit.xp;
    }
  });
  campaign.turnsTaken += state.turn;
}

// Win / lose check, called after every action that changes the board.
export function checkEnd(state) {
  if (state.phase === 'won' || state.phase === 'lost') return state.phase;
  const players = livingUnits(state, 'player');
  const enemies = livingUnits(state, 'enemy');
  if (players.length === 0) {
    state.phase = 'lost';
    state.result = 'The banner falls in the mist.';
    return 'lost';
  }
  const king = enemies.find((u) => u.cls === 'king');
  if (state.mission.id === 'king' && !king) {
    state.phase = 'won';
    state.result = 'The Hollow King shatters like ice on a pond.';
    return 'won';
  }
  if (enemies.length === 0) {
    state.phase = 'won';
    state.result = 'The mist thins. The ember still burns.';
    return 'won';
  }
  if (state.mission.surviveTurns && state.turn > state.mission.surviveTurns) {
    state.phase = 'won';
    state.result = 'Dawn. The Hollow scatter from the light.';
    return 'won';
  }
  if (state.turn > state.mission.turnLimit) {
    state.phase = 'lost';
    state.result = 'The mist closes over the ford. Too slow.';
    return 'lost';
  }
  return null;
}
