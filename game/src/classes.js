// Unit classes of Ember Banner: five banner-bearers against the Hollow.
// Each class has a silhouette, a weapon reach, and one signature ability
// with a cooldown, so a turn is a small puzzle of who stands where.

export const CLASSES = {
  knight: {
    name: 'Knight', side: 'player', hp: 30, atk: 9, def: 4, acc: 6, dodge: 0,
    move: 4, rangeMin: 1, rangeMax: 1, crit: 5,
    weapon: 'Oathblade', color: '#e8b34b', dark: '#8a5a1d',
    ability: {
      id: 'bulwark', name: 'Bulwark', cooldown: 3, target: 'self',
      blurb: 'Raise the shield: +5 DEF and taunt until your next turn. Adjacent allies share +2 DEF.',
    },
    blurb: 'A wall that walks. Holds the line so others can work.',
  },
  archer: {
    name: 'Archer', side: 'player', hp: 20, atk: 8, def: 1, acc: 14, dodge: 8,
    move: 5, rangeMin: 2, rangeMax: 4, crit: 15,
    weapon: 'Yew longbow', color: '#7fc46a', dark: '#3c6b31',
    ability: {
      id: 'pin', name: 'Pinning Shot', cooldown: 3, target: 'enemy',
      blurb: 'A shot that nails a boot to the earth: damage and the target cannot move next turn.',
    },
    blurb: 'Kills from the treeline. Deadly on high ground, frail up close.',
  },
  mage: {
    name: 'Ember Mage', side: 'player', hp: 18, atk: 10, def: 0, acc: 10, dodge: 4,
    move: 4, rangeMin: 1, rangeMax: 3, crit: 10,
    weapon: 'Cinder staff', color: '#ff7a45', dark: '#9c3d17',
    ability: {
      id: 'nova', name: 'Ember Nova', cooldown: 4, target: 'tile',
      blurb: 'Detonate a tile within 3: every Hollow on or beside it takes 7 fire damage. Cover does not help.',
    },
    blurb: 'Carries a coal of the shrine fire. Burns crowds, fears claws.',
  },
  cleric: {
    name: 'Cleric', side: 'player', hp: 22, atk: 6, def: 2, acc: 10, dodge: 4,
    move: 4, rangeMin: 1, rangeMax: 2, crit: 5,
    weapon: 'Dawn mace', color: '#f2e3b3', dark: '#a8894a',
    ability: {
      id: 'mend', name: 'Mend', cooldown: 2, target: 'ally',
      blurb: 'Restore 12 HP to an ally within 3 and cleanse pinning. The reason the banner still flies.',
    },
    blurb: 'Mends wounds and morale. Her mace still argues back.',
  },
  rogue: {
    name: 'Rogue', side: 'player', hp: 21, atk: 8, def: 1, acc: 12, dodge: 16,
    move: 6, rangeMin: 1, rangeMax: 1, crit: 25,
    weapon: 'Twin fangs', color: '#9a7fd4', dark: '#58408f',
    ability: {
      id: 'smoke', name: 'Smoke Step', cooldown: 3, target: 'tile',
      blurb: 'Vanish and reappear on any empty tile within 4. Striking from behind deals +5 damage.',
    },
    blurb: 'Fast, slippery, and rude about backs. Flanking is his love language.',
  },
  husk: {
    name: 'Husk', side: 'enemy', hp: 16, atk: 7, def: 1, acc: 2, dodge: 2,
    move: 4, rangeMin: 1, rangeMax: 1, crit: 5,
    weapon: 'Grave claws', color: '#8fa3b0', dark: '#46545e',
    blurb: 'What the mist leaves of a person. Hungry, not clever.',
  },
  spitter: {
    name: 'Spitter', side: 'enemy', hp: 13, atk: 7, def: 0, acc: 8, dodge: 6,
    move: 4, rangeMin: 2, rangeMax: 3, crit: 10,
    weapon: 'Bile sac', color: '#a8c256', dark: '#5d7027',
    blurb: 'Lobs burning bile from behind its bigger cousins.',
  },
  brute: {
    name: 'Brute', side: 'enemy', hp: 34, atk: 11, def: 3, acc: 0, dodge: -4,
    move: 3, rangeMin: 1, rangeMax: 1, crit: 10,
    weapon: 'Tree trunk', color: '#c46a5a', dark: '#74382c',
    blurb: 'Slow, enormous, and personally offended by knights.',
  },
  wraith: {
    name: 'Wraith', side: 'enemy', hp: 15, atk: 8, def: 0, acc: 10, dodge: 22,
    move: 6, rangeMin: 1, rangeMax: 1, crit: 20,
    weapon: 'Cold hands', color: '#bfe3ea', dark: '#5f8a96',
    blurb: 'Hard to hit, harder to outrun. It goes for the soft ones.',
  },
  acolyte: {
    name: 'Acolyte', side: 'enemy', hp: 16, atk: 5, def: 1, acc: 6, dodge: 6,
    move: 4, rangeMin: 1, rangeMax: 2, crit: 5,
    weapon: 'Mist censer', color: '#d4b8e8', dark: '#7a5a96',
    ability: {
      id: 'hollowmend', name: 'Hollow Mend', cooldown: 2, target: 'ally',
      blurb: 'Knits a Hollow ally back together for 9 HP.',
    },
    blurb: 'Keeps the pack standing. Kill it first, feel clever.',
  },
  king: {
    name: 'Hollow King', side: 'enemy', hp: 50, atk: 12, def: 4, acc: 8, dodge: 4,
    move: 4, rangeMin: 1, rangeMax: 2, crit: 15,
    weapon: 'Crownfall', color: '#e8e3d5', dark: '#6b6350',
    ability: {
      id: 'kingsweep', name: 'Crownfall Sweep', cooldown: 3, target: 'self',
      blurb: 'Swings Crownfall in a ring: every adjacent banner-bearer takes 8 damage.',
    },
    blurb: 'He wears the crown of everyone the mist ever took.',
  },
};

export const SQUAD = [
  { cls: 'knight', name: 'Bram' },
  { cls: 'archer', name: 'Sella' },
  { cls: 'mage', name: 'Ivo' },
  { cls: 'cleric', name: 'Mira' },
  { cls: 'rogue', name: 'Fen' },
];

// Boons offered between missions: pick one of three, it lasts the campaign.
export const BOONS = [
  {
    id: 'whetstone', name: 'Whetstone of Dawn',
    blurb: 'Every banner-bearer: +2 ATK.',
    apply(squad) { for (const u of squad) u.bonusAtk += 2; },
  },
  {
    id: 'mail', name: 'Embermail',
    blurb: 'Every banner-bearer: +1 DEF and +4 max HP.',
    apply(squad) { for (const u of squad) { u.bonusDef += 1; u.bonusHp += 4; } },
  },
  {
    id: 'boots', name: 'Mistwalker Boots',
    blurb: 'Every banner-bearer: +1 move. Brambles no longer bite you.',
    apply(squad) { for (const u of squad) u.bonusMove += 1; },
    flag: 'thornproof',
  },
  {
    id: 'eye', name: 'Hawkseye Charm',
    blurb: 'Every banner-bearer: +10% hit, +8% crit.',
    apply(squad) { for (const u of squad) { u.bonusAcc += 10; u.bonusCrit += 8; } },
  },
  {
    id: 'heart', name: 'Second Heart',
    blurb: 'Every banner-bearer: +8 max HP, and wounds mend fully.',
    apply(squad) { for (const u of squad) { u.bonusHp += 8; u.injured = false; } },
  },
  {
    id: 'ember', name: 'Kindled Ember',
    blurb: 'Abilities recharge 1 turn faster. The shrine mends +4 more.',
    apply() {},
    flag: 'kindled',
  },
];
