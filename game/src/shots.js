// Screenshot scenes for the dossier (?shot=cover|battle|boon|boss).
// Each one stages a real battle state — real units on a real map, real
// selection overlays, a real damage preview — then freezes the clock, so
// the frame is exactly what a player mid-battle would see. The cover
// shows the whole promise at a glance: grid, move range, attack range,
// turn order, preview, and the Hollow waiting.

import { BOONS } from './classes.js';
import { BOARD_W, BOARD_H } from './terrain.js';

function place(state, finder, x, y, hp) {
  const unit = state.units.find(finder);
  if (!unit) return null;
  unit.x = x;
  unit.y = y;
  unit.px = x;
  unit.py = y;
  if (hp !== undefined) unit.hp = hp;
  return unit;
}

const byName = (name) => (u) => u.name === name;
const byCls = (cls, nth = 0) => {
  let seen = 0;
  return (u) => u.cls === cls && seen++ === nth;
};

function seedLog(state, lines, logLine) {
  for (const [text, kind] of lines) logLine(state, text, kind);
}

export function setupShot(game, shot, helpers) {
  const { newCampaign, startMission, select, updateHover, livingUnits, logLine } = helpers;
  game.campaign = newCampaign('ember-7');
  game.frozen = true;
  game.time = 2.35;
  game.banner = null;

  if (shot === 'boon') {
    game.campaign.missionIndex = 0;
    game.campaign.squadCarry[0].level = 2;
    game.campaign.squadCarry[1].level = 2;
    game.campaign.squadCarry[2].level = 3;
    game.campaign.squadCarry[4].injured = true;
    game.state = startMission(game.campaign, 0);
    game.boonOffer = [BOONS[0], BOONS[3], BOONS[5]];
    game.screen = 'boon';
    return;
  }

  if (shot === 'battle') {
    game.state = startMission(game.campaign, 0);
    const s = game.state;
    s.turn = 4;
    place(s, byName('Bram'), 6, 5, 24);
    place(s, byName('Sella'), 3, 3, 20);
    const mage = place(s, byName('Ivo'), 6, 4, 15);
    place(s, byName('Mira'), 3, 6, 22);
    place(s, byName('Fen'), 6, 3, 17);
    place(s, byCls('brute'), 8, 4, 27);
    place(s, byCls('husk', 1), 8, 3, 11);
    place(s, byCls('wraith'), 7, 4, 15);
    seedLog(s, [
      ['Sella hits Husk for 7.', 'hit'],
      ['Fen strikes Spitter from behind!', 'flank'],
      ['Brute counters Bram for 5.', 'counter'],
      ['The ember mends Bram for 4 HP.', 'heal'],
    ], logLine);
    game.screen = 'battle';
    select(mage);
    // Ember Nova targeting: violet reach plus the orange blast cross.
    game.abilityMode = 'nova';
    game.abilityTiles = [];
    for (let y = 0; y < BOARD_H; y += 1) {
      for (let x = 0; x < BOARD_W; x += 1) {
        if (Math.abs(x - mage.x) + Math.abs(y - mage.y) <= 3) game.abilityTiles.push({ x, y });
      }
    }
    game.hover = { x: 8, y: 4 };
    game.cursor = { x: 8, y: 4 };
    game.hint = 'Ember Nova: every Hollow on or beside the orange cross takes 7 fire damage. Cover does not help.';
    return;
  }

  if (shot === 'boss') {
    game.campaign.squadCarry.forEach((carry) => { carry.level = 3; });
    game.state = startMission(game.campaign, 2);
    const s = game.state;
    s.turn = 5;
    const knight = place(s, byName('Bram'), 8, 4, 19);
    knight.bulwark = true;
    place(s, byName('Sella'), 4, 2, 14);
    place(s, byName('Ivo'), 6, 4, 18);
    place(s, byName('Mira'), 5, 5, 22);
    place(s, byName('Fen'), 8, 5, 12);
    const king = place(s, byCls('king'), 9, 4, 41);
    place(s, byCls('wraith'), 7, 3, 9);
    seedLog(s, [
      ['Bram raises the Bulwark — the Hollow must come through him.', 'ability'],
      ['Ivo detonates an Ember Nova!', 'ability'],
      ['Hollow King hits Bram for 7.', 'hit'],
      ['Mira mends Fen for 12 HP.', 'heal'],
    ], logLine);
    game.screen = 'battle';
    select(knight);
    updateHover({ x: king.x, y: king.y });
    game.cursor = { x: king.x, y: king.y };
    game.hint = 'The Hollow King counters hard. Bram\'s Bulwark aura guards Fen beside him.';
    return;
  }

  // Cover: the shrine defence, mid-battle, Sella drawing on a husk.
  game.campaign.squadCarry[1].level = 2;
  game.state = startMission(game.campaign, 1);
  const s = game.state;
  s.turn = 3;
  const knight = place(s, byName('Bram'), 5, 4, 23);
  knight.bulwark = true;
  const archer = place(s, byName('Sella'), 2, 2, 20);
  place(s, byName('Ivo'), 4, 2, 16);
  place(s, byName('Mira'), 4, 4, 22);
  place(s, byName('Fen'), 8, 4, 18);
  const husk = place(s, byCls('husk', 0), 6, 2, 9);
  place(s, byCls('brute'), 7, 4, 29);
  place(s, byCls('wraith'), 8, 3, 15);
  place(s, byCls('spitter', 0), 9, 2, 13);
  place(s, byCls('acolyte'), 10, 3, 16);
  place(s, byCls('husk', 2), 3, 7, 16);
  seedLog(s, [
    ['Wraith hits Ivo for 6.', 'hit'],
    ['Bram raises the Bulwark — the Hollow must come through him.', 'ability'],
    ['Sella hits Husk for 7.', 'hit'],
    ['Hold the shrine — turn 3 of 6.', 'info'],
  ], logLine);
  game.screen = 'battle';
  select(archer);
  updateHover({ x: husk.x, y: husk.y });
  game.cursor = { x: husk.x, y: husk.y };
  game.hint = 'Sella on high ground: +12% hit, +1 damage. Blue tiles move, red brackets strike.';
  void livingUnits;
}
