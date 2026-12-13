// Ember Banner — main orchestration. Owns the screen flow (title, intro,
// battle, boon, victory/defeat), the animation queue that turns instant
// rules into lunges, arrows and floating numbers, and the enemy phase
// that hands each Hollow to the AI in turn. Rules live in combat.js and
// ai.js; this file only conducts.

import { CLASSES, BOONS } from './classes.js';
import { BOARD_W, BOARD_H, tileAt } from './terrain.js';
import {
  newCampaign, startMission, statsOf, unitAt, unitById, livingUnits,
  beginPhase, checkEnd, settleMission, logLine, distance,
} from './state.js';
import { reachableTiles, pathTo, attackTilesFrom, attackableEnemies, key } from './pathfind.js';
import {
  previewAttack, resolveAttack, resolveMove, abilityReady,
  useBulwark, useNova, useMend, useSmokeStep, useKingSweep,
} from './combat.js';
import { decideEnemyAction } from './ai.js';
import { drawScene, tileCenter, PANEL_X, PANEL_W, VIEW_W } from './render.js';
import { attachInput } from './input.js';
import { initAudio, toggleMute, sfx } from './audio.js';
import { setupShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seedParam = params.get('seed');
const shotParam = params.get('shot');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const game = {
  screen: 'title',
  campaign: newCampaign(seedParam || String(Math.floor(Math.random() * 90000) + 10000)),
  state: null,
  time: 0,
  frozen: false,
  selected: null,
  reach: null,
  attackTiles: [],
  attackable: [],
  hover: null,
  hoverUnit: null,
  hoverPath: null,
  preview: null,
  previewTarget: null,
  abilityMode: null,
  abilityTiles: null,
  cursor: null,
  mouse: null,
  floaters: [],
  projectiles: [],
  unitAnim: new Map(),
  buttons: [],
  boonOffer: [],
  banner: null,
  hint: '',
  showHelp: false,
  queue: [],
  busy: false,
};

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function setBanner(text, sub = '', dur = 1.5) {
  game.banner = { text, sub, t: 0, dur };
}

function addFloaters(events) {
  for (const event of events) {
    let x;
    let y;
    if (event.unit) {
      const c = tileCenter(event.unit.px, event.unit.py);
      x = c.x;
      y = c.y - 34;
    } else if (event.x !== undefined) {
      const c = tileCenter(event.x, event.y);
      x = c.x;
      y = c.y - 20;
    } else continue;
    game.floaters.push({
      x: x + (game.floaters.length % 3 - 1) * 14,
      y, text: event.text, kind: event.kind,
      t: 0, dur: event.kind === 'death' || event.kind === 'level' ? 1.6 : 1.15,
      big: ['crit', 'death', 'level', 'nova'].includes(event.kind),
    });
    if (event.kind === 'crit') sfx.crit();
    else if (event.kind === 'death') sfx.death();
    else if (event.kind === 'heal') sfx.heal();
    else if (event.kind === 'level') sfx.level();
    else if (event.kind === 'miss') sfx.miss();
  }
}

// --- Animation queue -------------------------------------------------------
// Steps run one at a time; rules resolve at the moment of impact so the
// numbers land with the blow. Input locks while the queue is busy.

function enqueue(step) {
  game.queue.push(step);
  game.busy = true;
}

function enqueueFn(fn) {
  enqueue({ kind: 'fn', fn });
}

function enqueuePause(dur) {
  enqueue({ kind: 'pause', t: 0, dur });
}

function enqueueMove(unit, path) {
  if (!path || path.length < 2) return;
  enqueue({ kind: 'move', unit, path, seg: 0, t: 0 });
}

function enqueueAttackVisual(attacker, defender, resolve) {
  const stats = statsOf(attacker);
  if (stats.rangeMax > 1) {
    const from = tileCenter(attacker.px, attacker.py);
    const to = tileCenter(defender.px, defender.py);
    enqueue({
      kind: 'projectile', t: 0, dur: 0.42,
      proj: {
        x0: from.x, y0: from.y - 26, x1: to.x, y1: to.y - 26,
        arc: 46, t: 0, dur: 0.42,
        kind: attacker.cls === 'mage' ? 'ember' : attacker.cls === 'spitter' ? 'bile' : 'arrow',
      },
      onStart: () => { if (attacker.cls === 'archer') sfx.bow(); else sfx.swing(); },
    });
  } else {
    enqueue({
      kind: 'lunge', unit: attacker, t: 0, dur: 0.34,
      onStart: () => sfx.swing(),
    });
  }
  enqueueFn(() => {
    const events = resolve();
    addFloaters(events);
    if (events.some((e) => e.kind === 'damage' || e.kind === 'counter')) sfx.hit();
  });
  enqueuePause(0.34);
}

function stepQueue(dt) {
  const step = game.queue[0];
  if (!step) {
    game.busy = false;
    return;
  }
  if (!step.started) {
    step.started = true;
    if (step.onStart) step.onStart();
    if (step.kind === 'projectile') game.projectiles.push(step.proj);
    if (step.kind === 'fn') {
      step.fn();
      game.queue.shift();
      return;
    }
    if (step.kind === 'enemyAct') {
      planEnemyActivation(step.unit);
      game.queue.shift();
      return;
    }
  }
  if (step.kind === 'pause') {
    step.t += dt;
    if (step.t >= step.dur) game.queue.shift();
  } else if (step.kind === 'move') {
    const speed = 6.5; // tiles per second
    step.t += dt * speed;
    const path = step.path;
    while (step.t >= 1 && step.seg < path.length - 1) {
      step.t -= 1;
      step.seg += 1;
      sfx.step();
    }
    const from = path[step.seg];
    const to = path[Math.min(step.seg + 1, path.length - 1)];
    const f = Math.min(1, step.t);
    step.unit.px = from.x + (to.x - from.x) * f;
    step.unit.py = from.y + (to.y - from.y) * f;
    if (to.x !== from.x) step.unit.facing = Math.sign(to.x - from.x);
    if (step.seg >= path.length - 1) {
      step.unit.px = path[path.length - 1].x;
      step.unit.py = path[path.length - 1].y;
      game.queue.shift();
    }
  } else if (step.kind === 'lunge') {
    step.t += dt;
    const f = Math.min(1, step.t / step.dur);
    game.unitAnim.set(step.unit.id, { lunge: Math.sin(f * Math.PI), hop: Math.sin(f * Math.PI) * 0.4 });
    if (f >= 1) {
      game.unitAnim.delete(step.unit.id);
      game.queue.shift();
    }
  } else if (step.kind === 'projectile') {
    step.t += dt;
    step.proj.t = step.t;
    if (step.t >= step.dur) {
      game.projectiles = game.projectiles.filter((p) => p !== step.proj);
      game.queue.shift();
    }
  }
  game.busy = game.queue.length > 0;
}

// --- Selection and previews ------------------------------------------------

function select(unit) {
  game.selected = unit;
  game.abilityMode = null;
  game.abilityTiles = null;
  game.preview = null;
  game.previewTarget = null;
  refreshSelectionOverlays();
  if (unit) {
    game.cursor = { x: unit.x, y: unit.y };
    const cls = CLASSES[unit.cls];
    game.hint = unit.ap === 0
      ? `${unit.name} is spent this turn. Tab for the next banner-bearer, Space to end the turn.`
      : `${unit.name} the ${cls.name}: blue tiles move, red brackets strike${cls.ability ? `, or use ${cls.ability.name}` : ''}.`;
    announce(game.hint);
  }
}

function refreshSelectionOverlays() {
  const unit = game.selected;
  game.reach = null;
  game.attackTiles = [];
  game.attackable = [];
  game.hoverPath = null;
  if (!unit || !unit.alive || game.state.phase !== 'player') return;
  const stats = statsOf(unit);
  if (unit.ap >= 1) {
    game.reach = reachableTiles(game.state, unit, unit.pinned ? 0 : stats.move);
    game.attackTiles = attackTilesFrom(game.state, unit.x, unit.y, stats.rangeMin, stats.rangeMax);
    game.attackable = attackableEnemies(game.state, unit, stats);
  }
  updateHover(game.hover);
}

function updateHover(tile) {
  game.hover = tile;
  game.hoverUnit = tile ? unitAt(game.state, tile.x, tile.y) : null;
  game.preview = null;
  game.previewTarget = null;
  game.hoverPath = null;
  const unit = game.selected;
  if (!tile || !unit || game.state.phase !== 'player' || game.busy) return;
  if (game.abilityMode === 'pin' && game.hoverUnit && game.hoverUnit.side === 'enemy'
      && game.abilityTiles.some((t) => t.x === tile.x && t.y === tile.y)) {
    game.preview = previewAttack(game.state, unit, game.hoverUnit, { pin: true, noCounter: true });
    game.previewTarget = game.hoverUnit;
    return;
  }
  if (!game.abilityMode && game.hoverUnit && game.attackable.includes(game.hoverUnit)) {
    game.preview = previewAttack(game.state, unit, game.hoverUnit);
    game.previewTarget = game.hoverUnit;
    return;
  }
  if (!game.abilityMode && game.reach && game.reach.destinations.has(key(tile.x, tile.y))) {
    game.hoverPath = pathTo(game.reach, unit, tile.x, tile.y);
  }
}

// --- Player actions --------------------------------------------------------

function afterAction() {
  const end = checkEnd(game.state);
  refreshSelectionOverlays();
  if (end) {
    enqueuePause(0.7);
    enqueueFn(() => finishMission(end));
    return;
  }
  const unit = game.selected;
  if (unit && (!unit.alive || unit.ap === 0)) {
    const next = livingUnits(game.state, 'player').find((u) => u.ap > 0);
    if (next) select(next);
    else game.hint = 'Every banner-bearer has acted. Space or End Turn when ready.';
  }
}

function playerMove(unit, tile) {
  const path = pathTo(game.reach, unit, tile.x, tile.y);
  if (!path || path.length < 2) return;
  unit.ap -= 1;
  game.preview = null;
  enqueueMove(unit, path);
  enqueueFn(() => {
    const events = resolveMove(game.state, unit, path);
    addFloaters(events);
    afterAction();
  });
}

function playerAttack(unit, defender, opts = {}) {
  unit.ap -= 1;
  game.preview = null;
  game.previewTarget = null;
  enqueueAttackVisual(unit, defender, () => resolveAttack(game.state, unit, defender, opts));
  enqueueFn(afterAction);
}

function abilityTilesFor(unit) {
  const ability = CLASSES[unit.cls].ability;
  const stats = statsOf(unit);
  const tiles = [];
  if (ability.id === 'pin') {
    for (const foe of attackableEnemies(game.state, unit, stats)) tiles.push({ x: foe.x, y: foe.y });
  } else if (ability.id === 'nova') {
    for (let y = 0; y < BOARD_H; y += 1) {
      for (let x = 0; x < BOARD_W; x += 1) {
        if (Math.abs(x - unit.x) + Math.abs(y - unit.y) <= 3) tiles.push({ x, y });
      }
    }
  } else if (ability.id === 'mend') {
    for (const ally of livingUnits(game.state, 'player')) {
      if (distance(unit, ally) <= 3) tiles.push({ x: ally.x, y: ally.y });
    }
  } else if (ability.id === 'smoke') {
    for (let y = 0; y < BOARD_H; y += 1) {
      for (let x = 0; x < BOARD_W; x += 1) {
        const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
        if (d === 0 || d > 4) continue;
        if (!tileAt(game.state, x, y).passable) continue;
        if (unitAt(game.state, x, y)) continue;
        tiles.push({ x, y });
      }
    }
  }
  return tiles;
}

function startAbility(unit) {
  const ability = CLASSES[unit.cls].ability;
  if (!ability || !abilityReady(unit)) {
    sfx.deny();
    return;
  }
  if (ability.id === 'bulwark') {
    addFloaters(useBulwark(game.state, unit));
    sfx.shield();
    afterAction();
    return;
  }
  game.abilityMode = ability.id;
  game.abilityTiles = abilityTilesFor(unit);
  game.hint = `${ability.name}: choose a violet tile. Esc cancels.`;
  sfx.select();
}

function executeAbility(unit, tile) {
  const mode = game.abilityMode;
  game.abilityMode = null;
  game.abilityTiles = null;
  game.preview = null;
  game.previewTarget = null;
  if (mode === 'pin') {
    const foe = unitAt(game.state, tile.x, tile.y);
    if (foe) {
      unit.cooldown = CLASSES[unit.cls].ability.cooldown - (game.campaign.flags.kindled ? 1 : 0);
      playerAttack(unit, foe, { pin: true, noCounter: true });
      sfx.pin();
    }
    return;
  }
  if (mode === 'nova') {
    const from = tileCenter(unit.px, unit.py);
    const to = tileCenter(tile.x, tile.y);
    enqueue({
      kind: 'projectile', t: 0, dur: 0.45,
      proj: { x0: from.x, y0: from.y - 30, x1: to.x, y1: to.y - 10, arc: 70, t: 0, dur: 0.45, kind: 'ember' },
      onStart: () => sfx.swing(),
    });
    enqueueFn(() => {
      addFloaters(useNova(game.state, unit, tile.x, tile.y));
      sfx.nova();
      afterAction();
    });
    enqueuePause(0.4);
    return;
  }
  if (mode === 'mend') {
    const ally = unitAt(game.state, tile.x, tile.y);
    if (ally) {
      addFloaters(useMend(game.state, unit, ally));
      afterAction();
    }
    return;
  }
  if (mode === 'smoke') {
    sfx.smoke();
    addFloaters(useSmokeStep(game.state, unit, tile.x, tile.y));
    afterAction();
  }
}

function endPlayerTurn() {
  if (game.state.phase !== 'player' || game.busy) return;
  game.selected = null;
  game.reach = null;
  game.attackTiles = [];
  game.attackable = [];
  game.preview = null;
  game.state.phase = 'enemy';
  setBanner('HOLLOW TURN', 'The mist moves…', 1.2);
  sfx.enemyTurn();
  announce('Hollow turn.');
  beginPhase(game.state, 'enemy');
  enqueuePause(0.85);
  for (const foe of livingUnits(game.state, 'enemy')) {
    enqueue({ kind: 'enemyAct', unit: foe });
  }
  enqueueFn(beginPlayerTurn);
}

function planEnemyActivation(unit) {
  if (!unit.alive || game.state.phase !== 'enemy') return;
  if (checkEnd(game.state)) {
    enqueueFn(() => finishMission(game.state.phase));
    return;
  }
  const decision = decideEnemyAction(game.state, unit);
  const path = decision.path;
  const willMove = path && path.length > 1;
  if (willMove) {
    // Splice the move + resolution ahead of the remaining enemy queue.
    const rest = game.queue.splice(0);
    enqueueMove(unit, path);
    enqueueFn(() => addFloaters(resolveMove(game.state, unit, path)));
    enqueueEnemyAction(unit, decision);
    game.queue.push(...rest);
  } else {
    const rest = game.queue.splice(0);
    enqueueEnemyAction(unit, decision);
    game.queue.push(...rest);
  }
}

function enqueueEnemyAction(unit, decision) {
  if (decision.kind === 'attack') {
    const target = unitById(game.state, decision.targetId);
    if (target && target.alive) {
      enqueueAttackVisual(unit, target, () => resolveAttack(game.state, unit, target));
    }
  } else if (decision.kind === 'mend') {
    const ally = unitById(game.state, decision.targetId);
    if (ally && ally.alive) {
      enqueueFn(() => addFloaters(useMend(game.state, unit, ally, 9)));
      enqueuePause(0.4);
    }
  } else if (decision.kind === 'sweep') {
    enqueue({ kind: 'lunge', unit, t: 0, dur: 0.4, onStart: () => sfx.swing() });
    enqueueFn(() => {
      addFloaters(useKingSweep(game.state, unit));
      sfx.nova();
    });
    enqueuePause(0.4);
  } else {
    enqueuePause(0.18);
  }
  enqueueFn(() => {
    const end = checkEnd(game.state);
    if (end) {
      game.queue.length = 0;
      enqueuePause(0.6);
      enqueueFn(() => finishMission(end));
    }
  });
}

function beginPlayerTurn() {
  if (game.state.phase !== 'enemy') return;
  game.state.turn += 1;
  game.state.phase = 'player';
  const events = beginPhase(game.state, 'player');
  addFloaters(events);
  // The shrine mends its keeper.
  for (const unit of livingUnits(game.state, 'player')) {
    if (game.state.tiles[unit.y * BOARD_W + unit.x] === 'shrine' && unit.hp < unit.maxHp) {
      const amount = Math.min(game.campaign.flags.kindled ? 8 : 4, unit.maxHp - unit.hp);
      unit.hp += amount;
      logLine(game.state, `The ember mends ${unit.name} for ${amount} HP.`, 'heal');
      addFloaters([{ unit, text: `+${amount}`, kind: 'heal' }]);
    }
  }
  const end = checkEnd(game.state);
  if (end) {
    finishMission(end);
    return;
  }
  setBanner(`TURN ${game.state.turn}`, game.state.mission.objective, 1.15);
  sfx.turn();
  announce(`Turn ${game.state.turn}. ${game.state.mission.objective}.`);
  const first = livingUnits(game.state, 'player').find((u) => u.ap > 0);
  if (first) select(first);
}

// --- Mission / campaign flow ----------------------------------------------

function beginMission(index) {
  game.campaign.missionIndex = index;
  game.state = startMission(game.campaign, index);
  game.selected = null;
  game.reach = null;
  game.attackTiles = [];
  game.attackable = [];
  game.preview = null;
  game.abilityMode = null;
  game.floaters = [];
  game.projectiles = [];
  game.queue = [];
  game.busy = false;
  game.screen = 'intro';
  game.hint = game.state.mission.objective;
  announce(`${game.state.mission.title}. ${game.state.mission.objective}.`);
}

function startBattle() {
  game.screen = 'battle';
  setBanner(game.state.mission.title.replace(/^Mission \d+ — /, '').toUpperCase(),
    game.state.mission.objective, 1.6);
  sfx.turn();
  const first = livingUnits(game.state, 'player')[0];
  if (first) select(first);
}

function finishMission(end) {
  settleMission(game.state);
  game.selected = null;
  game.preview = null;
  if (end === 'lost') {
    game.screen = 'defeat';
    sfx.defeat();
    announce(`Defeat. ${game.state.result}`);
    return;
  }
  if (game.campaign.missionIndex >= 2) {
    game.screen = 'victory';
    sfx.victory();
    announce(`Victory. ${game.state.result}`);
    return;
  }
  // Offer three distinct boons, drawn from the campaign seed stream.
  const rngState = game.state.rng;
  game.boonOffer = rngState.shuffle(BOONS).slice(0, 3);
  game.screen = 'boon';
  sfx.victory();
  announce('Mission won. Choose a boon.');
}

function chooseBoon(boon) {
  boon.apply(game.campaign.squadCarry);
  if (boon.flag) game.campaign.flags[boon.flag] = true;
  game.campaign.boons.push(boon.id);
  logLine(game.state, `Boon chosen: ${boon.name}.`, 'level');
  beginMission(game.campaign.missionIndex + 1);
}

function newGame() {
  const seed = seedParam || String(Math.floor(Math.random() * 90000) + 10000);
  game.campaign = newCampaign(seed);
  beginMission(0);
}

// --- Buttons ---------------------------------------------------------------

function refreshButtons() {
  const buttons = [];
  if (game.showHelp) {
    buttons.push({
      id: 'close-help', label: 'Back to the battle', primary: true,
      x: VIEW_W / 2 - 130, y: 648, w: 260, h: 48,
    });
  } else if (game.screen === 'title') {
    buttons.push({
      id: 'begin', label: '⚑  Begin the campaign', primary: true, fontSize: 19,
      x: VIEW_W / 2 - 170, y: 616, w: 340, h: 54,
    });
    buttons.push({
      id: 'help', label: 'How to play', fontSize: 16,
      x: VIEW_W / 2 + 190, y: 616, w: 170, h: 54,
    });
  } else if (game.screen === 'intro') {
    buttons.push({
      id: 'to-battle', label: '⚔  To battle', primary: true, fontSize: 19,
      x: VIEW_W / 2 - 130, y: 428, w: 260, h: 52,
    });
  } else if (game.screen === 'boon') {
    game.boonOffer.forEach((boon, i) => {
      buttons.push({
        id: `boon-${i}`, label: boon.name, boon,
        x: 190 + i * 310, y: 356, w: 280, h: 250,
      });
    });
  } else if (game.screen === 'victory' || game.screen === 'defeat') {
    buttons.push({
      id: 'again', label: '↻  New campaign', primary: true, fontSize: 18,
      x: VIEW_W / 2 - 280, y: 540, w: 260, h: 52,
    });
    buttons.push({
      id: 'title', label: 'Title screen', fontSize: 16,
      x: VIEW_W / 2 + 20, y: 540, w: 260, h: 52,
    });
  } else if (game.screen === 'battle') {
    const unit = game.selected;
    const ability = unit ? CLASSES[unit.cls].ability : null;
    const abilityLabel = !unit ? 'Ability'
      : !ability ? 'No ability'
        : unit.cooldown > 0 ? `${ability.name} (${unit.cooldown})`
          : ability.name;
    const bw = (PANEL_W - 16) / 3;
    buttons.push({
      id: 'ability', label: `✦ ${abilityLabel}`, fontSize: 14,
      x: PANEL_X, y: 648, w: bw, h: 52,
      enabled: !!unit && abilityReady(unit) && game.state.phase === 'player' && !game.busy,
    });
    buttons.push({
      id: 'wait', label: 'Wait', fontSize: 15,
      x: PANEL_X + bw + 8, y: 648, w: bw, h: 52,
      enabled: !!unit && unit.ap > 0 && game.state.phase === 'player' && !game.busy,
    });
    buttons.push({
      id: 'end-turn', label: 'End turn ⏎', primary: true, fontSize: 16,
      x: PANEL_X + (bw + 8) * 2, y: 648, w: bw, h: 52,
      enabled: game.state.phase === 'player' && !game.busy,
    });
  }
  for (const btn of buttons) if (btn.enabled === undefined) btn.enabled = true;
  game.buttons = buttons;
}

function pressButton(btn) {
  initAudio();
  if (!btn.enabled) {
    sfx.deny();
    return;
  }
  if (btn.id === 'begin') { sfx.turn(); newGame(); }
  else if (btn.id === 'help') { game.showHelp = true; sfx.select(); }
  else if (btn.id === 'close-help') { game.showHelp = false; sfx.select(); }
  else if (btn.id === 'to-battle') startBattle();
  else if (btn.id.startsWith('boon-')) chooseBoon(btn.boon);
  else if (btn.id === 'again') { sfx.turn(); newGame(); }
  else if (btn.id === 'title') { game.screen = 'title'; game.state = null; }
  else if (btn.id === 'ability' && game.selected) startAbility(game.selected);
  else if (btn.id === 'wait' && game.selected) {
    game.selected.ap = 0;
    logLine(game.state, `${game.selected.name} holds position.`, 'info');
    afterAction();
  } else if (btn.id === 'end-turn') endPlayerTurn();
}

// --- Input handling --------------------------------------------------------

function onHover(point, tile) {
  game.mouse = point;
  if (game.screen !== 'battle' || !game.state) return;
  if (tile) game.cursor = tile;
  updateHover(tile);
}

function onPress(point, tile, button) {
  initAudio();
  game.mouse = point;
  refreshButtons();
  const btn = game.buttons.find((b) => point.x >= b.x && point.x <= b.x + b.w
    && point.y >= b.y && point.y <= b.y + b.h);
  if (btn) {
    pressButton(btn);
    return;
  }
  if (game.showHelp || game.screen !== 'battle' || !game.state) return;
  if (game.state.phase !== 'player' || game.busy || !tile) return;
  if (button === 2) { // right-click cancels
    game.abilityMode = null;
    game.abilityTiles = null;
    refreshSelectionOverlays();
    return;
  }
  pressTile(tile);
}

function pressTile(tile) {
  const unit = game.selected;
  const occupant = unitAt(game.state, tile.x, tile.y);
  if (game.abilityMode && unit) {
    if (game.abilityTiles.some((t) => t.x === tile.x && t.y === tile.y)) {
      executeAbility(unit, tile);
    } else {
      game.abilityMode = null;
      game.abilityTiles = null;
      refreshSelectionOverlays();
    }
    return;
  }
  if (occupant && occupant.side === 'player') {
    select(occupant);
    sfx.select();
    return;
  }
  if (unit && unit.ap >= 1 && occupant && game.attackable.includes(occupant)) {
    playerAttack(unit, occupant);
    return;
  }
  if (unit && unit.ap >= 1 && game.reach && game.reach.destinations.has(key(tile.x, tile.y))
      && !(tile.x === unit.x && tile.y === unit.y)) {
    playerMove(unit, tile);
    return;
  }
  if (occupant && occupant.side === 'enemy') {
    game.hoverUnit = occupant;
    game.hint = `${CLASSES[occupant.cls].name}: ${CLASSES[occupant.cls].blurb}`;
    return;
  }
  select(null);
  game.hint = 'Select a banner-bearer to command.';
}

function onKey(keyName) {
  initAudio();
  const k = keyName.toLowerCase();
  if (k === 'm') {
    const muted = toggleMute();
    game.hint = muted ? 'Sound off.' : 'Sound on.';
    return;
  }
  if (k === 'h') {
    game.showHelp = !game.showHelp;
    return;
  }
  if (game.showHelp) {
    if (k === 'escape' || k === 'enter' || k === ' ') game.showHelp = false;
    return;
  }
  if (game.screen === 'title') {
    if (k === 'enter' || k === ' ') { sfx.turn(); newGame(); }
    return;
  }
  if (game.screen === 'intro') {
    if (k === 'enter' || k === ' ') startBattle();
    return;
  }
  if (game.screen === 'boon') {
    const index = ['1', '2', '3'].indexOf(k);
    if (index >= 0 && game.boonOffer[index]) chooseBoon(game.boonOffer[index]);
    return;
  }
  if (game.screen === 'victory' || game.screen === 'defeat') {
    if (k === 'enter' || k === ' ') newGame();
    return;
  }
  if (game.screen !== 'battle' || !game.state) return;
  if (k === 'tab') {
    const ready = livingUnits(game.state, 'player').filter((u) => u.ap > 0);
    if (!ready.length) return;
    const current = game.selected ? ready.indexOf(game.selected) : -1;
    select(ready[(current + 1) % ready.length]);
    sfx.select();
    return;
  }
  if (game.state.phase !== 'player' || game.busy) return;
  if (k === ' ' || k === 'e') {
    endPlayerTurn();
  } else if (k === 'escape') {
    game.abilityMode = null;
    game.abilityTiles = null;
    refreshSelectionOverlays();
  } else if (k === '1' && game.selected) {
    startAbility(game.selected);
  } else if (k === '2' && game.selected && game.selected.ap > 0) {
    game.selected.ap = 0;
    afterAction();
  } else if (k.startsWith('arrow') || ['w', 'a', 's', 'd'].includes(k)) {
    const cursor = game.cursor || { x: 0, y: 0 };
    const dx = k === 'arrowleft' || k === 'a' ? -1 : k === 'arrowright' || k === 'd' ? 1 : 0;
    const dy = k === 'arrowup' || k === 'w' ? -1 : k === 'arrowdown' || k === 's' ? 1 : 0;
    game.cursor = {
      x: Math.max(0, Math.min(BOARD_W - 1, cursor.x + dx)),
      y: Math.max(0, Math.min(BOARD_H - 1, cursor.y + dy)),
    };
    updateHover(game.cursor);
  } else if (k === 'enter' && game.cursor) {
    pressTile(game.cursor);
  }
}

// --- Frame loop --------------------------------------------------------------

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (!game.frozen) {
    game.time += dt;
    stepQueue(dt);
    // Floaters rise and fade; hit flashes decay; display positions settle.
    for (const f of game.floaters) f.t += dt;
    game.floaters = game.floaters.filter((f) => f.t < f.dur);
    if (game.banner) {
      game.banner.t += dt;
      if (game.banner.t >= game.banner.dur) game.banner = null;
    }
    if (game.state) {
      for (const unit of game.state.units) {
        if (unit.flash > 0) unit.flash = Math.max(0, unit.flash - dt * 3.2);
        const moving = game.queue.some((s) => s.kind === 'move' && s.unit === unit);
        if (!moving) {
          unit.px += (unit.x - unit.px) * Math.min(1, dt * 14);
          unit.py += (unit.y - unit.py) * Math.min(1, dt * 14);
        }
      }
    }
  }
  refreshButtons();
  drawScene(ctx, game);
  requestAnimationFrame(frame);
}

attachInput(canvas, { onHover, onPress, onKey });

// Screenshot scenes (?shot=cover|battle|boon|boss) stage real game states
// for the dossier; normal play never touches this branch.
if (shotParam) {
  setupShot(game, shotParam, {
    newCampaign, startMission, select, updateHover, refreshButtons,
    livingUnits, logLine, setBanner,
  });
} else if (params.get('mission')) {
  // Deep-link for play-testing a later mission directly.
  const index = Math.max(0, Math.min(2, Number(params.get('mission')) - 1 || 0));
  beginMission(index);
}

requestAnimationFrame(frame);
