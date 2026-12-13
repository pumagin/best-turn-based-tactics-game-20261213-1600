// Hand-drawn canvas art for Ember Banner: terrain tiles with seeded
// decoration, and unit figures whose silhouettes name their class at a
// glance — plume and shield, hood and bow, pointed hat, halo, cloak,
// and the Hollow's hunched, wrong shapes. No image files anywhere.

import { CLASSES } from './classes.js';
import { decorRng } from './rng.js';

export const PALETTE = {
  ink: '#14100d',
  parchment: '#f0e2c4',
  ember: '#ff8a3d',
  emberDeep: '#c44e1d',
  gold: '#e8b34b',
  playerRing: '#ffd97a',
  enemyRing: '#e05a4e',
  panel: '#221a14',
  panelEdge: '#4a3826',
};

const TILE_BASE = {
  plain: ['#5d7048', '#55663f'],
  road: ['#8a7355', '#7d684c'],
  forest: ['#42563a', '#3a4f33'],
  hill: ['#7a7a52', '#6e6e49'],
  ruin: ['#6b6259', '#5d554d'],
  water: ['#3d6b7a', '#35606e'],
  bramble: ['#55603c', '#4c5736'],
  shrine: ['#7a5c3d', '#6e5336'],
};

export function drawTile(ctx, terrainId, x, y, px, py, size, time) {
  const rng = decorRng(x, y, 7);
  const [base, alt] = TILE_BASE[terrainId] || TILE_BASE.plain;
  ctx.fillStyle = (x + y) % 2 === 0 ? base : alt;
  ctx.fillRect(px, py, size, size);
  // Speckle so flat colour reads as ground, not paper.
  ctx.fillStyle = 'rgba(0,0,0,0.10)';
  for (let i = 0; i < 7; i += 1) {
    ctx.fillRect(px + rng.next() * size, py + rng.next() * size, 2.5, 2.5);
  }
  ctx.fillStyle = 'rgba(255,255,240,0.06)';
  for (let i = 0; i < 4; i += 1) {
    ctx.fillRect(px + rng.next() * size, py + rng.next() * size, 3, 1.6);
  }

  if (terrainId === 'forest') {
    drawPine(ctx, px + size * 0.30, py + size * 0.78, size * 0.62, rng);
    drawPine(ctx, px + size * 0.68, py + size * 0.86, size * 0.78, rng);
    drawPine(ctx, px + size * 0.52, py + size * 0.62, size * 0.5, rng);
  } else if (terrainId === 'hill') {
    ctx.strokeStyle = 'rgba(46,42,26,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(px + size / 2, py + size * (0.95 - i * 0.05), size * (0.42 - i * 0.11), Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(240,226,196,0.8)';
    ctx.beginPath();
    ctx.moveTo(px + size * 0.5, py + size * 0.16);
    ctx.lineTo(px + size * 0.58, py + size * 0.3);
    ctx.lineTo(px + size * 0.42, py + size * 0.3);
    ctx.closePath();
    ctx.fill();
  } else if (terrainId === 'ruin') {
    drawRuin(ctx, px, py, size, rng);
  } else if (terrainId === 'water') {
    ctx.strokeStyle = 'rgba(190,230,240,0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      const wy = py + size * (0.28 + i * 0.24);
      const wob = Math.sin(time * 1.6 + x * 1.3 + y + i * 2) * 3;
      ctx.beginPath();
      ctx.moveTo(px + 6 + wob, wy);
      ctx.quadraticCurveTo(px + size * 0.35, wy - 4, px + size * 0.55 + wob, wy);
      ctx.quadraticCurveTo(px + size * 0.78, wy + 4, px + size - 6, wy);
      ctx.stroke();
    }
  } else if (terrainId === 'bramble') {
    ctx.strokeStyle = '#39402a';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 5; i += 1) {
      const bx = px + size * (0.18 + rng.next() * 0.64);
      const by = py + size * 0.9;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + (rng.next() - 0.5) * 22, by - size * 0.4, bx + (rng.next() - 0.5) * 30, by - size * (0.5 + rng.next() * 0.3));
      ctx.stroke();
    }
    ctx.fillStyle = '#a63d50';
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.arc(px + size * (0.2 + rng.next() * 0.6), py + size * (0.3 + rng.next() * 0.45), 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (terrainId === 'shrine') {
    drawShrine(ctx, px, py, size, time);
  } else if (terrainId === 'road') {
    ctx.fillStyle = 'rgba(60,45,30,0.25)';
    ctx.fillRect(px, py + size * 0.42, size, 3);
    ctx.fillRect(px, py + size * 0.6, size, 3);
  }
  // Grid line, faint enough to read terrain through.
  ctx.strokeStyle = 'rgba(20,16,13,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, size - 1, size - 1);
}

function drawPine(ctx, cx, baseY, h, rng) {
  ctx.fillStyle = '#4a3421';
  ctx.fillRect(cx - 2, baseY - h * 0.16, 4, h * 0.16);
  const greens = ['#2e4d2c', '#365a33', '#40663a'];
  for (let i = 0; i < 3; i += 1) {
    const w = h * (0.52 - i * 0.13);
    const topY = baseY - h * (0.34 + i * 0.26);
    ctx.fillStyle = greens[i];
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, topY + h * 0.3);
    ctx.lineTo(cx + (rng.next() - 0.5) * 3, topY - h * 0.22);
    ctx.lineTo(cx + w / 2, topY + h * 0.3);
    ctx.closePath();
    ctx.fill();
  }
}

function drawRuin(ctx, px, py, size, rng) {
  ctx.fillStyle = '#7d7468';
  ctx.fillRect(px + size * 0.08, py + size * 0.3, size * 0.84, size * 0.62);
  ctx.fillStyle = '#8d8478';
  ctx.fillRect(px + size * 0.08, py + size * 0.3, size * 0.84, size * 0.14);
  ctx.fillRect(px + size * 0.14, py + size * 0.14, size * 0.3, size * 0.2);
  ctx.fillRect(px + size * 0.6, py + size * 0.2, size * 0.26, size * 0.14);
  ctx.strokeStyle = 'rgba(40,34,28,0.6)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 3; i += 1) {
    const ly = py + size * (0.5 + i * 0.16);
    ctx.beginPath();
    ctx.moveTo(px + size * 0.1, ly);
    ctx.lineTo(px + size * 0.9, ly + (rng.next() - 0.5) * 4);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(70,90,55,0.7)';
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.arc(px + size * (0.15 + rng.next() * 0.7), py + size * (0.32 + rng.next() * 0.5), 4 + rng.next() * 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawShrine(ctx, px, py, size, time) {
  const cx = px + size / 2;
  const baseY = py + size * 0.92;
  // Stone plinth and two leaning pillars.
  ctx.fillStyle = '#8d8478';
  ctx.fillRect(px + size * 0.16, baseY - size * 0.14, size * 0.68, size * 0.14);
  ctx.fillRect(px + size * 0.2, baseY - size * 0.62, size * 0.13, size * 0.52);
  ctx.fillRect(px + size * 0.67, baseY - size * 0.62, size * 0.13, size * 0.52);
  ctx.fillStyle = '#7d7468';
  ctx.fillRect(px + size * 0.16, baseY - size * 0.7, size * 0.68, size * 0.1);
  // The ember itself: a breathing flame with a halo.
  const flicker = Math.sin(time * 7) * 0.12 + Math.sin(time * 13.7) * 0.06;
  const glow = ctx.createRadialGradient(cx, baseY - size * 0.34, 2, cx, baseY - size * 0.34, size * 0.55);
  glow.addColorStop(0, 'rgba(255,170,80,0.55)');
  glow.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px, py, size, size);
  const fh = size * (0.34 + flicker * 0.2);
  ctx.fillStyle = '#ff8a3d';
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.11, baseY - size * 0.16);
  ctx.quadraticCurveTo(cx - size * 0.13, baseY - size * 0.16 - fh * 0.6, cx, baseY - size * 0.16 - fh);
  ctx.quadraticCurveTo(cx + size * 0.13, baseY - size * 0.16 - fh * 0.6, cx + size * 0.11, baseY - size * 0.16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd97a';
  ctx.beginPath();
  ctx.ellipse(cx, baseY - size * 0.24, size * 0.055, fh * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
}

// --- Units -----------------------------------------------------------------
// Drawn around (cx, baseY) with height h. `pose` shifts the figure for
// lunges; `time` drives idle bob and the wraith's drift.

export function drawUnit(ctx, unit, cx, baseY, h, time, opts = {}) {
  const cls = CLASSES[unit.cls];
  const f = unit.facing || 1;
  const bob = unit.cls === 'wraith'
    ? Math.sin(time * 2.4 + unit.id) * h * 0.05
    : Math.sin(time * 2 + unit.id * 1.7) * h * 0.015;
  const lunge = opts.lunge || 0;
  const x = cx + f * lunge * h * 0.22;
  const y = baseY + bob - (opts.hop || 0) * h * 0.18;
  ctx.save();
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + h * 0.03, h * 0.3, h * 0.075, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(x, y);
  ctx.scale(f, 1);
  const s = h / 56; // design height 56 units
  ctx.scale(s, s);
  const body = opts.flash > 0.4 ? '#ffffff' : cls.color;
  const dark = opts.flash > 0.4 ? '#ffd9d9' : cls.dark;
  const painter = PAINTERS[unit.cls] || PAINTERS.husk;
  painter(ctx, body, dark, time, unit);
  ctx.restore();
}

function legs(ctx, dark, spread = 7) {
  ctx.fillStyle = dark;
  ctx.fillRect(-spread - 3, -16, 6, 16);
  ctx.fillRect(spread - 3, -16, 6, 16);
  ctx.fillStyle = '#2c2119';
  ctx.fillRect(-spread - 4, -3, 8, 3);
  ctx.fillRect(spread - 4, -3, 8, 3);
}

function head(ctx, skin = '#e8c39a', r = 7.5) {
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, -44, r, 0, Math.PI * 2);
  ctx.fill();
}

const PAINTERS = {
  knight(ctx, body, dark) {
    legs(ctx, '#5a4a3a');
    // Kite shield on the front arm.
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(8, -40);
    ctx.lineTo(20, -38);
    ctx.lineTo(19, -18);
    ctx.lineTo(12, -8);
    ctx.lineTo(7, -18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f0e2c4';
    ctx.beginPath();
    ctx.arc(13.5, -27, 3.4, 0, Math.PI * 2);
    ctx.fill();
    // Cuirass and pauldrons.
    ctx.fillStyle = body;
    ctx.fillRect(-9, -40, 17, 24);
    ctx.beginPath();
    ctx.arc(-9, -38, 6, 0, Math.PI * 2);
    ctx.arc(7, -38, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(-9, -24, 17, 3);
    // Sword raised behind.
    ctx.strokeStyle = '#d9dee6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-11, -30);
    ctx.lineTo(-19, -50);
    ctx.stroke();
    ctx.strokeStyle = '#8a5a1d';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(-9, -27);
    ctx.lineTo(-12, -33);
    ctx.stroke();
    // Helm with ember plume.
    head(ctx, '#c9ccd4');
    ctx.fillStyle = '#9aa0ab';
    ctx.fillRect(-7.5, -52, 15, 7);
    ctx.fillStyle = '#2c2119';
    ctx.fillRect(1, -46, 6, 2.4);
    ctx.fillStyle = '#ff8a3d';
    ctx.beginPath();
    ctx.moveTo(-2, -52);
    ctx.quadraticCurveTo(-14, -58, -18, -46);
    ctx.quadraticCurveTo(-8, -48, -3, -47);
    ctx.closePath();
    ctx.fill();
  },
  archer(ctx, body, dark) {
    legs(ctx, '#4c4234');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-8, -16);
    ctx.lineTo(-6, -40);
    ctx.lineTo(7, -40);
    ctx.lineTo(9, -16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.fillRect(-7, -26, 15, 3.4); // belt
    // Quiver on the back.
    ctx.fillStyle = '#6e4f2c';
    ctx.fillRect(-13, -42, 5, 16);
    ctx.strokeStyle = '#d9dee6';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-12 + i * 2, -42);
      ctx.lineTo(-13 + i * 2.4, -50);
      ctx.stroke();
    }
    // Bow held forward, string taut.
    ctx.strokeStyle = '#7a5228';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(13, -30, 17, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(240,226,196,0.85)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(13 + 17 * Math.cos(-Math.PI * 0.42), -30 + 17 * Math.sin(-Math.PI * 0.42));
    ctx.lineTo(13 + 17 * Math.cos(Math.PI * 0.42), -30 + 17 * Math.sin(Math.PI * 0.42));
    ctx.stroke();
    head(ctx);
    // Hood, pushed back so her face shows.
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(-1.5, -46, 8.6, Math.PI * 0.82, Math.PI * 1.98);
    ctx.lineTo(6, -39);
    ctx.lineTo(-9, -38);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2c2119';
    ctx.fillRect(2.5, -46, 3.4, 1.8);
  },
  mage(ctx, body, dark, time) {
    // Robe to the ground.
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-11, 0);
    ctx.lineTo(-6, -40);
    ctx.lineTo(7, -40);
    ctx.lineTo(11, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(-11, 0);
    ctx.lineTo(-6, -40);
    ctx.lineTo(-1, -40);
    ctx.lineTo(-3, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd97a';
    ctx.fillRect(-7, -25, 15, 3);
    // Staff with a live ember.
    ctx.strokeStyle = '#5d4023';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(15, -52);
    ctx.stroke();
    const pulse = 0.75 + Math.sin(time * 6) * 0.25;
    const glow = ctx.createRadialGradient(15, -55, 1, 15, -55, 13);
    glow.addColorStop(0, `rgba(255,180,90,${0.75 * pulse})`);
    glow.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(15, -55, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb35c';
    ctx.beginPath();
    ctx.arc(15, -55, 4.2, 0, Math.PI * 2);
    ctx.fill();
    head(ctx);
    ctx.fillStyle = '#e8e3d5'; // beard
    ctx.beginPath();
    ctx.moveTo(-5, -40);
    ctx.lineTo(5, -40);
    ctx.lineTo(0, -28);
    ctx.closePath();
    ctx.fill();
    // Pointed hat, bent tip.
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(-11, -49);
    ctx.lineTo(11, -49);
    ctx.lineTo(2, -52);
    ctx.quadraticCurveTo(4, -68, 13, -70);
    ctx.quadraticCurveTo(4, -60, -3, -52);
    ctx.closePath();
    ctx.fill();
  },
  cleric(ctx, body, dark, time) {
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(-6, -40);
    ctx.lineTo(7, -40);
    ctx.lineTo(10, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c44e1d';
    ctx.fillRect(-2, -40, 4.5, 26); // stole
    ctx.fillStyle = dark;
    ctx.fillRect(-7, -24, 15, 3);
    // Mace.
    ctx.strokeStyle = '#6e4f2c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(10, -26);
    ctx.lineTo(17, -42);
    ctx.stroke();
    ctx.fillStyle = '#c9ccd4';
    ctx.beginPath();
    ctx.arc(18, -45, 5.5, 0, Math.PI * 2);
    ctx.fill();
    head(ctx, '#f0cda8');
    ctx.fillStyle = '#7a4a2c'; // hair
    ctx.beginPath();
    ctx.arc(-1, -47, 8, Math.PI * 0.9, Math.PI * 1.9);
    ctx.fill();
    ctx.fillRect(-9, -47, 4, 14);
    // Halo.
    ctx.strokeStyle = `rgba(255,217,122,${0.75 + Math.sin(time * 3) * 0.2})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, -56, 8, 2.8, 0, 0, Math.PI * 2);
    ctx.stroke();
  },
  rogue(ctx, body, dark) {
    legs(ctx, '#3a3348', 8);
    // Cloak sweeping back.
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(-4, -42);
    ctx.quadraticCurveTo(-20, -30, -18, -2);
    ctx.lineTo(-6, -8);
    ctx.lineTo(-2, -30);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-7, -16);
    ctx.lineTo(-5, -40);
    ctx.lineTo(7, -40);
    ctx.lineTo(8, -16);
    ctx.closePath();
    ctx.fill();
    // Twin daggers, one forward one back.
    ctx.strokeStyle = '#d9dee6';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(9, -28);
    ctx.lineTo(19, -22);
    ctx.moveTo(-8, -28);
    ctx.lineTo(-17, -36);
    ctx.stroke();
    head(ctx, '#d9b48c');
    ctx.fillStyle = dark; // hood + mask
    ctx.beginPath();
    ctx.arc(0, -45, 9, Math.PI * 0.9, Math.PI * 2.1);
    ctx.lineTo(7, -40);
    ctx.lineTo(-7, -40);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-6, -43, 13, 4.5);
    ctx.fillStyle = '#14100d';
    ctx.fillRect(2, -46.5, 4, 1.8);
  },
  husk(ctx, body, dark) {
    legs(ctx, dark, 6);
    // Hunched torso.
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-8, -16);
    ctx.quadraticCurveTo(-12, -38, 2, -42);
    ctx.quadraticCurveTo(13, -40, 11, -24);
    ctx.lineTo(7, -16);
    ctx.closePath();
    ctx.fill();
    // Long arms, claws.
    ctx.strokeStyle = body;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(8, -34);
    ctx.quadraticCurveTo(16, -24, 15, -12);
    ctx.moveTo(-6, -34);
    ctx.quadraticCurveTo(-14, -26, -13, -14);
    ctx.stroke();
    ctx.strokeStyle = '#e8e3d5';
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(13 + i * 2.4, -12);
      ctx.lineTo(14 + i * 2.4, -6);
      ctx.stroke();
    }
    // Skull-ish head, ember eyes.
    ctx.fillStyle = '#cfd6d2';
    ctx.beginPath();
    ctx.arc(5, -45, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(6, -41, 6, 4);
    ctx.fillStyle = '#ff8a3d';
    ctx.beginPath();
    ctx.arc(8.5, -46, 1.7, 0, Math.PI * 2);
    ctx.fill();
  },
  spitter(ctx, body, dark, time) {
    legs(ctx, dark, 7);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, -28, 11, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    // Swollen bile sac under the chin.
    const swell = 1 + Math.sin(time * 3.2) * 0.08;
    ctx.fillStyle = '#cfe08a';
    ctx.beginPath();
    ctx.ellipse(7, -36, 7 * swell, 9 * swell, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(120,150,50,0.7)';
    ctx.beginPath();
    ctx.arc(9, -32, 2.4, 0, Math.PI * 2);
    ctx.arc(5, -40, 1.8, 0, Math.PI * 2);
    ctx.fill();
    // Head with a too-wide mouth.
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(2, -47, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c2119';
    ctx.beginPath();
    ctx.ellipse(7, -44, 4.5, 2.6, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff8a3d';
    ctx.beginPath();
    ctx.arc(4, -50, 1.6, 0, Math.PI * 2);
    ctx.fill();
  },
  brute(ctx, body, dark) {
    ctx.scale(1.22, 1.18);
    legs(ctx, dark, 9);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-14, -14);
    ctx.quadraticCurveTo(-17, -42, -4, -46);
    ctx.lineTo(10, -46);
    ctx.quadraticCurveTo(17, -40, 14, -14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(-14, -26, 28, 4);
    // Tree trunk over one shoulder.
    ctx.save();
    ctx.translate(-12, -44);
    ctx.rotate(-0.7);
    ctx.fillStyle = '#5d4023';
    ctx.fillRect(-3.5, -30, 7, 34);
    ctx.fillStyle = '#2e4d2c';
    ctx.beginPath();
    ctx.arc(0, -34, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Small head, big jaw, one horn.
    ctx.fillStyle = '#d9a184';
    ctx.beginPath();
    ctx.arc(3, -50, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8e3d5';
    ctx.beginPath();
    ctx.moveTo(-2, -56);
    ctx.quadraticCurveTo(-8, -64, -4, -66);
    ctx.quadraticCurveTo(-1, -60, 2, -57);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2c2119';
    ctx.fillRect(4, -47, 6, 2.6);
    ctx.fillStyle = '#ff8a3d';
    ctx.beginPath();
    ctx.arc(6, -52, 1.7, 0, Math.PI * 2);
    ctx.fill();
  },
  wraith(ctx, body, dark, time) {
    ctx.globalAlpha *= 0.88;
    // Tattered shroud, no legs.
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-10, -6);
    for (let i = 0; i <= 4; i += 1) {
      const wx = -10 + i * 5;
      const wy = -6 - Math.abs(Math.sin(time * 4 + i * 1.6)) * 6;
      ctx.lineTo(wx, wy);
    }
    ctx.lineTo(10, -34);
    ctx.quadraticCurveTo(8, -50, 0, -52);
    ctx.quadraticCurveTo(-8, -50, -10, -34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.ellipse(1, -34, 7, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    // Hood void with two cold eyes.
    ctx.fillStyle = '#16232a';
    ctx.beginPath();
    ctx.ellipse(2, -45, 6, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#bfefff';
    ctx.beginPath();
    ctx.arc(0.5, -46, 1.5, 0, Math.PI * 2);
    ctx.arc(5, -46, 1.5, 0, Math.PI * 2);
    ctx.fill();
    // Reaching claws.
    ctx.strokeStyle = body;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(7, -34);
    ctx.quadraticCurveTo(16, -30, 18, -22);
    ctx.stroke();
    ctx.strokeStyle = '#e8f6fa';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(16 + i * 2.2, -22);
      ctx.lineTo(18 + i * 2.2, -16);
      ctx.stroke();
    }
  },
  acolyte(ctx, body, dark, time) {
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(-6, -42);
    ctx.lineTo(7, -42);
    ctx.lineTo(10, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.fillRect(-2, -42, 4.5, 30);
    // Censer swinging, mist curling out.
    const swing = Math.sin(time * 2.2) * 4;
    ctx.strokeStyle = '#8d8478';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(10, -30);
    ctx.lineTo(15 + swing, -18);
    ctx.stroke();
    ctx.fillStyle = '#a89a7a';
    ctx.beginPath();
    ctx.arc(15 + swing, -15, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(200,215,225,0.5)';
    ctx.beginPath();
    ctx.arc(15 + swing, -24, 4, 0, Math.PI * 2);
    ctx.arc(17 + swing, -30, 3, 0, Math.PI * 2);
    ctx.fill();
    // Pale mask, tall mitre.
    ctx.fillStyle = '#e8e3d5';
    ctx.beginPath();
    ctx.ellipse(1, -46, 6, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14100d';
    ctx.beginPath();
    ctx.arc(3.5, -48, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(1, -42, 5, 1.6);
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(-6, -52);
    ctx.lineTo(8, -52);
    ctx.lineTo(3, -68);
    ctx.lineTo(-2, -68);
    ctx.closePath();
    ctx.fill();
  },
  king(ctx, body, dark, time) {
    ctx.scale(1.16, 1.14);
    // Tattered royal cloak.
    ctx.fillStyle = '#4a2430';
    ctx.beginPath();
    ctx.moveTo(-6, -48);
    ctx.quadraticCurveTo(-22, -34, -19, 0);
    ctx.lineTo(-11, -6);
    ctx.lineTo(-8, 0);
    ctx.lineTo(-4, -20);
    ctx.closePath();
    ctx.fill();
    legs(ctx, '#3a3630', 8);
    // Bone-white armour.
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-10, -16);
    ctx.lineTo(-9, -44);
    ctx.lineTo(9, -44);
    ctx.lineTo(10, -16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(0, -38 + i * 6, 7 - i, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
    ctx.fillStyle = '#c44e1d';
    ctx.beginPath();
    ctx.arc(0, -36, 3, 0, Math.PI * 2);
    ctx.fill();
    // Crownfall, the greatsword, point down like a sceptre.
    ctx.strokeStyle = '#d9dee6';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(15, -44);
    ctx.lineTo(17, -6);
    ctx.stroke();
    ctx.strokeStyle = '#8a5a1d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(10, -42);
    ctx.lineTo(20, -42);
    ctx.stroke();
    // Skull under a crown of antlers and gold.
    ctx.fillStyle = '#e8e3d5';
    ctx.beginPath();
    ctx.arc(0, -50, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-3, -46, 7, 4);
    ctx.fillStyle = '#ff8a3d';
    const pulse = 0.7 + Math.sin(time * 4) * 0.3;
    ctx.globalAlpha *= pulse;
    ctx.beginPath();
    ctx.arc(2.5, -51, 1.9, 0, Math.PI * 2);
    ctx.arc(-2.5, -51, 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha /= pulse;
    ctx.strokeStyle = '#e8b34b';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-7, -56);
    ctx.lineTo(-7, -63);
    ctx.lineTo(-3, -58);
    ctx.lineTo(0, -65);
    ctx.lineTo(3, -58);
    ctx.lineTo(7, -63);
    ctx.lineTo(7, -56);
    ctx.stroke();
  },
};
