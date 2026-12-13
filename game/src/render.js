// Rendering Ember Banner: the board with its move/attack overlays, the
// right-hand command panel (turn order, unit card, damage preview, log),
// and every screen around the battle. One canvas, 1280x720, drawn fresh
// each frame from game state — screenshots are just frames of this.

import { CLASSES } from './classes.js';
import { BOARD_W, BOARD_H, TERRAIN } from './terrain.js';
import { statsOf, livingUnits, unitAt } from './state.js';
import { drawTile, drawUnit, PALETTE } from './art.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const BOARD_X = 24;
export const BOARD_Y = 84;
export const TILE = 64;
export const PANEL_X = BOARD_X + BOARD_W * TILE + 16; // 808
export const PANEL_W = VIEW_W - PANEL_X - 16;

export function tileCenter(x, y) {
  return { x: BOARD_X + x * TILE + TILE / 2, y: BOARD_Y + y * TILE + TILE / 2 };
}

export function pixelToTile(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  if (x < 0 || y < 0 || x >= BOARD_W || y >= BOARD_H) return null;
  return { x, y };
}

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(34,26,20,0.94)';
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
  if (title) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '700 13px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(title.toUpperCase(), x + 12, y + 15);
    ctx.strokeStyle = 'rgba(232,179,75,0.35)';
    ctx.beginPath();
    ctx.moveTo(x + 12, y + 26);
    ctx.lineTo(x + w - 12, y + 26);
    ctx.stroke();
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 4) {
  const words = text.split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines += 1;
      if (lines >= maxLines) return lines;
      line = word;
    } else {
      line = trial;
    }
  }
  if (line && lines < maxLines) {
    ctx.fillText(line, x, y + lines * lineHeight);
    lines += 1;
  }
  return lines;
}

export function drawBackdrop(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#1c1712');
  grad.addColorStop(0.55, '#241c14');
  grad.addColorStop(1, '#171208');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Drifting mist bands and rising embers behind everything.
  for (let i = 0; i < 5; i += 1) {
    const y = 90 + i * 140 + Math.sin(time * 0.14 + i * 2.1) * 16;
    const mist = ctx.createLinearGradient(0, y - 40, 0, y + 40);
    mist.addColorStop(0, 'rgba(180,195,205,0)');
    mist.addColorStop(0.5, 'rgba(180,195,205,0.055)');
    mist.addColorStop(1, 'rgba(180,195,205,0)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, y - 40, VIEW_W, 80);
  }
  for (let i = 0; i < 42; i += 1) {
    const seed = i * 137.5;
    const x = (seed * 7.3) % VIEW_W;
    const speed = 12 + (i % 5) * 5;
    const y = VIEW_H - ((time * speed + seed * 3.1) % (VIEW_H + 40));
    const sway = Math.sin(time * 1.3 + i) * 9;
    ctx.fillStyle = `rgba(255,${140 + (i % 4) * 22},70,${0.24 + (i % 3) * 0.14})`;
    ctx.beginPath();
    ctx.arc(x + sway, y, 1.4 + (i % 3) * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTopBar(ctx, game) {
  const { state } = game;
  ctx.fillStyle = 'rgba(24,18,13,0.96)';
  ctx.fillRect(0, 0, VIEW_W, 68);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.beginPath();
  ctx.moveTo(0, 68.5);
  ctx.lineTo(VIEW_W, 68.5);
  ctx.stroke();
  // Banner mark: a small ember pennant.
  ctx.fillStyle = '#8a5a1d';
  ctx.fillRect(22, 14, 3, 42);
  ctx.fillStyle = PALETTE.emberDeep;
  ctx.beginPath();
  ctx.moveTo(25, 15);
  ctx.lineTo(52, 22);
  ctx.lineTo(25, 32);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd97a';
  ctx.beginPath();
  ctx.arc(33, 23, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = '700 25px Georgia, serif';
  ctx.fillText('EMBER BANNER', 62, 27);
  ctx.fillStyle = '#c9b48a';
  ctx.font = '13px Georgia, serif';
  ctx.fillText(state ? state.mission.title : 'A turn-based tactics tale', 63, 51);
  if (!state) return;
  // Objective, centred.
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '700 16px Georgia, serif';
  const objective = state.mission.surviveTurns
    ? `Hold the shrine — turn ${Math.min(state.turn, state.mission.surviveTurns)} of ${state.mission.surviveTurns}`
    : state.mission.objective;
  ctx.fillText(objective, 620, 26);
  const foes = livingUnits(state, 'enemy').length;
  const squad = livingUnits(state, 'player').length;
  ctx.fillStyle = '#c9b48a';
  ctx.font = '13px Georgia, serif';
  ctx.fillText(`Banner ${squad} standing   ·   Hollow ${foes} remaining   ·   seed ${game.campaign.seed}`, 620, 50);
  // Turn + phase pill, right.
  const phaseText = state.phase === 'player' ? 'YOUR TURN'
    : state.phase === 'enemy' ? 'HOLLOW TURN'
      : state.phase === 'won' ? 'VICTORY' : 'DEFEAT';
  const pillW = 196;
  const pillX = VIEW_W - pillW - 18;
  ctx.fillStyle = state.phase === 'player' ? '#3d5a2c' : state.phase === 'enemy' ? '#6e2f28' : '#4a3826';
  roundRect(ctx, pillX, 13, pillW, 42, 9);
  ctx.fill();
  ctx.strokeStyle = state.phase === 'player' ? '#7fc46a' : '#e05a4e';
  ctx.stroke();
  ctx.fillStyle = '#fff6e0';
  ctx.font = '700 17px Georgia, serif';
  ctx.fillText(`Turn ${state.turn} · ${phaseText}`, pillX + pillW / 2, 35);
}

function drawBoard(ctx, game) {
  const { state, time } = game;
  // Board frame.
  ctx.fillStyle = '#120d09';
  roundRect(ctx, BOARD_X - 7, BOARD_Y - 7, BOARD_W * TILE + 14, BOARD_H * TILE + 14, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  for (let y = 0; y < BOARD_H; y += 1) {
    for (let x = 0; x < BOARD_W; x += 1) {
      drawTile(ctx, state.tiles[y * BOARD_W + x], x, y,
        BOARD_X + x * TILE, BOARD_Y + y * TILE, TILE, time);
    }
  }
  drawOverlays(ctx, game);
  // Units sorted by row so southern figures overlap northern ones.
  const units = state.units.filter((u) => u.alive).sort((a, b) => a.py - b.py);
  for (const unit of units) drawUnitOnBoard(ctx, game, unit);
  drawProjectiles(ctx, game);
  drawFloaters(ctx, game);
}

function drawOverlays(ctx, game) {
  const { state, time } = game;
  const sel = game.selected;
  // Attack-range tint first (under move tiles): every tile the selected
  // unit could strike from where it stands, faint red; enemies in reach
  // get a bold bracket.
  if (sel && sel.alive && sel.ap >= 1 && state.phase === 'player' && !game.abilityMode) {
    for (const t of game.attackTiles) {
      ctx.fillStyle = 'rgba(224,90,78,0.20)';
      ctx.fillRect(BOARD_X + t.x * TILE + 1, BOARD_Y + t.y * TILE + 1, TILE - 2, TILE - 2);
    }
    for (const foe of game.attackable) {
      const px = BOARD_X + foe.x * TILE;
      const py = BOARD_Y + foe.y * TILE;
      ctx.strokeStyle = 'rgba(255,110,90,0.95)';
      ctx.lineWidth = 2.4;
      const c = 13;
      for (const [cx, cy, dx, dy] of [[px, py, 1, 1], [px + TILE, py, -1, 1], [px, py + TILE, 1, -1], [px + TILE, py + TILE, -1, -1]]) {
        ctx.beginPath();
        ctx.moveTo(cx + dx * 3, cy + dy * c);
        ctx.lineTo(cx + dx * 3, cy + dy * 3);
        ctx.lineTo(cx + dx * c, cy + dy * 3);
        ctx.stroke();
      }
    }
  }
  // Move range: soft blue wash with a dotted path to the hovered tile.
  if (sel && sel.alive && sel.ap >= 1 && game.reach && state.phase === 'player' && !game.abilityMode) {
    for (const k of game.reach.destinations.keys()) {
      const x = k % BOARD_W;
      const y = Math.floor(k / BOARD_W);
      if (x === sel.x && y === sel.y) continue;
      ctx.fillStyle = 'rgba(110,170,255,0.24)';
      ctx.fillRect(BOARD_X + x * TILE + 2, BOARD_Y + y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(160,205,255,0.55)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(BOARD_X + x * TILE + 2.5, BOARD_Y + y * TILE + 2.5, TILE - 5, TILE - 5);
    }
    if (game.hoverPath && game.hoverPath.length > 1) {
      ctx.fillStyle = '#ffe9a8';
      for (const step of game.hoverPath.slice(1)) {
        const c = tileCenter(step.x, step.y);
        ctx.beginPath();
        ctx.arc(c.x, c.y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Ability targeting: violet tiles, plus the nova blast cross.
  if (game.abilityMode && game.abilityTiles) {
    for (const t of game.abilityTiles) {
      ctx.fillStyle = 'rgba(190,130,255,0.34)';
      ctx.fillRect(BOARD_X + t.x * TILE + 2, BOARD_Y + t.y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(215,175,255,0.8)';
      ctx.strokeRect(BOARD_X + t.x * TILE + 2.5, BOARD_Y + t.y * TILE + 2.5, TILE - 5, TILE - 5);
    }
    if (game.abilityMode === 'nova' && game.hover) {
      const { x, y } = game.hover;
      ctx.fillStyle = 'rgba(255,138,61,0.45)';
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const tx = x + dx;
        const ty = y + dy;
        if (tx < 0 || ty < 0 || tx >= BOARD_W || ty >= BOARD_H) continue;
        ctx.fillRect(BOARD_X + tx * TILE + 1, BOARD_Y + ty * TILE + 1, TILE - 2, TILE - 2);
      }
    }
  }
  // Hover / keyboard cursor.
  const cursor = game.hover || game.cursor;
  if (cursor && state.phase === 'player') {
    ctx.strokeStyle = 'rgba(255,246,224,0.9)';
    ctx.lineWidth = 2;
    ctx.strokeRect(BOARD_X + cursor.x * TILE + 1.5, BOARD_Y + cursor.y * TILE + 1.5, TILE - 3, TILE - 3);
  }
  // Selected ring, breathing.
  if (sel && sel.alive) {
    const c = tileCenter(sel.px, sel.py);
    const r = TILE * (0.42 + Math.sin(time * 4) * 0.03);
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(c.x, BOARD_Y + sel.py * TILE + TILE * 0.88, r, r * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawUnitOnBoard(ctx, game, unit) {
  const { state, time } = game;
  const cx = BOARD_X + unit.px * TILE + TILE / 2;
  const baseY = BOARD_Y + unit.py * TILE + TILE * 0.94;
  const spent = unit.side === 'player' && state.phase === 'player' && unit.ap === 0;
  // Team ring under the figure.
  ctx.strokeStyle = unit.side === 'player' ? 'rgba(255,217,122,0.85)' : 'rgba(224,90,78,0.8)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 2, TILE * 0.34, TILE * 0.115, 0, 0, Math.PI * 2);
  ctx.stroke();
  const anim = game.unitAnim.get(unit.id) || {};
  drawUnit(ctx, unit, cx, baseY, TILE * 0.98, time, {
    lunge: anim.lunge || 0,
    hop: anim.hop || 0,
    alpha: spent ? 0.55 : 1,
    flash: unit.flash,
  });
  // HP bar.
  const barW = TILE * 0.72;
  const barX = cx - barW / 2;
  const barY = BOARD_Y + unit.py * TILE + 3;
  ctx.fillStyle = 'rgba(10,8,6,0.75)';
  ctx.fillRect(barX - 1, barY - 1, barW + 2, 8);
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = unit.side === 'player'
    ? (frac > 0.35 ? '#7fc46a' : '#e8b34b')
    : (frac > 0.35 ? '#e05a4e' : '#ff8a3d');
  ctx.fillRect(barX, barY, barW * frac, 6);
  ctx.fillStyle = '#fff6e0';
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${unit.hp}`, cx, barY + 3.5);
  // AP pips for the squad; status marks for everyone.
  if (unit.side === 'player') {
    for (let i = 0; i < 2; i += 1) {
      ctx.fillStyle = i < unit.ap ? '#ffe9a8' : 'rgba(255,233,168,0.25)';
      ctx.beginPath();
      ctx.arc(cx - 8 + i * 16, baseY + 11, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,246,224,0.92)';
    ctx.font = '700 11px Georgia, serif';
    ctx.fillText(unit.name, cx, baseY + 22);
  }
  if (unit.pinned) {
    ctx.fillStyle = '#bfe3ea';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText('⚓', cx + TILE * 0.34, barY + 4);
  }
  if (unit.bulwark) {
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText('🛡', cx - TILE * 0.36, barY + 4);
  }
  if (unit.cooldown === 0 && CLASSES[unit.cls].ability && unit.side === 'player' && unit.ap >= 1) {
    ctx.fillStyle = '#d7afff';
    ctx.beginPath();
    ctx.arc(cx + TILE * 0.36, baseY - TILE * 0.72, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawProjectiles(ctx, game) {
  for (const p of game.projectiles) {
    const t = Math.min(1, p.t / p.dur);
    const x = p.x0 + (p.x1 - p.x0) * t;
    const y = p.y0 + (p.y1 - p.y0) * t - Math.sin(t * Math.PI) * p.arc;
    if (p.kind === 'arrow') {
      const angle = Math.atan2(p.y1 - p.y0 - Math.cos(t * Math.PI) * p.arc * 2, p.x1 - p.x0);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.strokeStyle = '#e8dcc0';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-11, 0);
      ctx.lineTo(9, 0);
      ctx.stroke();
      ctx.fillStyle = '#d9dee6';
      ctx.beginPath();
      ctx.moveTo(13, 0);
      ctx.lineTo(7, -3.4);
      ctx.lineTo(7, 3.4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (p.kind === 'ember') {
      const glow = ctx.createRadialGradient(x, y, 1, x, y, 16);
      glow.addColorStop(0, 'rgba(255,200,110,0.95)');
      glow.addColorStop(1, 'rgba(255,110,40,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, 16, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'bile') {
      ctx.fillStyle = '#a8c256';
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(168,194,86,0.5)';
      ctx.beginPath();
      ctx.arc(x - (p.x1 - p.x0) * 0.03, y + 4, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

const FLOATER_COLORS = {
  damage: '#ff9a7a', crit: '#ffd97a', miss: '#cfd6d2', heal: '#9fe8a8',
  death: '#e05a4e', level: '#ffe9a8', ability: '#d7afff', status: '#bfe3ea',
  nova: '#ff8a3d', counter: '#ffb35c', info: '#f0e2c4',
};

function drawFloaters(ctx, game) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of game.floaters) {
    const t = f.t / f.dur;
    const alpha = t < 0.15 ? t / 0.15 : 1 - Math.max(0, (t - 0.6) / 0.4);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.font = `700 ${f.big ? 25 : 18}px Georgia, serif`;
    ctx.fillStyle = FLOATER_COLORS[f.kind] || '#f0e2c4';
    ctx.strokeStyle = 'rgba(10,8,6,0.85)';
    ctx.lineWidth = 3.5;
    const y = f.y - t * 44;
    ctx.strokeText(f.text, f.x, y);
    ctx.fillText(f.text, f.x, y);
  }
  ctx.globalAlpha = 1;
}

// --- Command panel ---------------------------------------------------------

function drawTurnOrder(ctx, game, x, y, w) {
  const { state } = game;
  const players = livingUnits(state, 'player');
  const enemies = livingUnits(state, 'enemy');
  const rows = Math.max(players.length, 1) + Math.min(enemies.length, 6)
    + (enemies.length > 6 ? 1 : 0);
  const h = 34 + rows * 19 + 8;
  panel(ctx, x, y, w, h, `Turn order — ${state.phase === 'player' ? 'banner acts' : 'Hollow acts'}`);
  ctx.textBaseline = 'middle';
  let ry = y + 42;
  const drawRow = (unit, active) => {
    const cls = CLASSES[unit.cls];
    ctx.fillStyle = active ? 'rgba(255,233,168,0.13)' : 'transparent';
    if (active) ctx.fillRect(x + 6, ry - 9, w - 12, 18);
    ctx.fillStyle = cls.color;
    ctx.beginPath();
    ctx.arc(x + 18, ry, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = unit.side === 'player' ? '#fff6e0' : '#e8c9c0';
    ctx.font = '600 13px system-ui, sans-serif';
    const label = unit.side === 'player'
      ? `${unit.name} · ${cls.name} Lv${unit.level}`
      : cls.name;
    ctx.fillText(label, x + 30, ry);
    // Mini HP bar.
    const barW = 74;
    const barX = x + w - barW - 44;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(barX, ry - 4, barW, 8);
    ctx.fillStyle = unit.side === 'player' ? '#7fc46a' : '#e05a4e';
    ctx.fillRect(barX, ry - 4, barW * Math.max(0, unit.hp / unit.maxHp), 8);
    ctx.fillStyle = '#c9b48a';
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${unit.hp}/${unit.maxHp}`, x + w - 10, ry);
    if (unit.side === 'player') {
      for (let i = 0; i < 2; i += 1) {
        ctx.fillStyle = i < unit.ap ? '#ffe9a8' : 'rgba(255,233,168,0.22)';
        ctx.beginPath();
        ctx.arc(barX - 22 + i * 12, ry, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ry += 19;
  };
  for (const unit of players) drawRow(unit, state.phase === 'player' && unit.ap > 0);
  const shown = enemies.slice(0, 6);
  for (const unit of shown) drawRow(unit, state.phase === 'enemy');
  if (enemies.length > 6) {
    ctx.fillStyle = '#c9b48a';
    ctx.font = 'italic 12px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(`…and ${enemies.length - 6} more Hollow in the mist`, x + 30, ry);
    ry += 19;
  }
  return y + h;
}

function drawUnitCard(ctx, game, unit, x, y, w, heading) {
  const cls = CLASSES[unit.cls];
  const stats = statsOf(unit);
  const h = 148;
  panel(ctx, x, y, w, h, heading);
  // Portrait in a framed cell.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, x + 12, y + 36, 84, 100, 6);
  ctx.fill();
  ctx.strokeStyle = cls.color;
  ctx.stroke();
  const ghost = { ...unit, facing: 1, flash: 0 };
  drawUnit(ctx, ghost, x + 54, y + 128, 92, game.time, {});
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff6e0';
  ctx.font = '700 19px Georgia, serif';
  ctx.fillText(unit.side === 'player' ? `${unit.name} — ${cls.name}` : cls.name, x + 108, y + 48);
  ctx.fillStyle = '#c9b48a';
  ctx.font = '12.5px Georgia, serif';
  const sub = unit.side === 'player'
    ? `Level ${unit.level} · ${cls.weapon}${unit.injured ? ' · scarred (-6 HP)' : ''}`
    : cls.weapon;
  ctx.fillText(sub, x + 108, y + 68);
  // HP bar with numbers.
  const barX = x + 108;
  const barW = w - 108 - 14;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(barX, y + 80, barW, 13);
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = unit.side === 'player' ? '#7fc46a' : '#e05a4e';
  ctx.fillRect(barX, y + 80, barW * frac, 13);
  ctx.fillStyle = '#fff6e0';
  ctx.font = '700 11.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`HP ${unit.hp} / ${unit.maxHp}`, barX + barW / 2, y + 87);
  // Stat line.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f0e2c4';
  ctx.font = '600 14px system-ui, sans-serif';
  const reach = stats.rangeMin === stats.rangeMax ? `${stats.rangeMax}` : `${stats.rangeMin}-${stats.rangeMax}`;
  ctx.fillText(
    `ATK ${stats.atk}   DEF ${stats.def}   MOVE ${stats.move}   RANGE ${reach}   CRIT ${stats.crit}%`,
    x + 108, y + 110,
  );
  ctx.fillStyle = '#c9b48a';
  ctx.font = '12.5px Georgia, serif';
  const note = cls.ability
    ? `${cls.ability.name}${unit.cooldown > 0 ? ` (ready in ${unit.cooldown})` : ' — ready'}: ${cls.ability.blurb}`
    : cls.blurb;
  wrapText(ctx, note, x + 108, y + 126, w - 108 - 14, 14, 2);
  return y + h;
}

function drawPreviewCard(ctx, game, x, y, w) {
  const { preview, selected, previewTarget } = game;
  const h = 148;
  panel(ctx, x, y, w, h, 'Attack preview — click the foe to strike');
  const aCls = CLASSES[selected.cls];
  const dCls = CLASSES[previewTarget.cls];
  ctx.textBaseline = 'middle';
  // Two portraits facing off.
  drawUnit(ctx, { ...selected, facing: 1, flash: 0 }, x + 52, y + 118, 78, game.time, {});
  drawUnit(ctx, { ...previewTarget, facing: -1, flash: 0 }, x + w - 52, y + 118, 78, game.time, {});
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff6e0';
  ctx.font = '700 14px Georgia, serif';
  ctx.fillText(selected.name, x + 52, y + 44);
  ctx.fillText(previewTarget.side === 'enemy' ? dCls.name : previewTarget.name, x + w - 52, y + 44);
  ctx.fillStyle = PALETTE.ember;
  ctx.font = '700 20px Georgia, serif';
  ctx.fillText('⚔', x + w / 2, y + 62);
  // The numbers that decide.
  ctx.fillStyle = preview.hit >= 75 ? '#9fe8a8' : preview.hit >= 50 ? '#ffd97a' : '#ff9a7a';
  ctx.font = '700 30px Georgia, serif';
  ctx.fillText(`${preview.hit}%`, x + w / 2, y + 92);
  ctx.fillStyle = '#c9b48a';
  ctx.font = '11.5px Georgia, serif';
  ctx.fillText('to hit', x + w / 2, y + 112);
  ctx.fillStyle = '#f0e2c4';
  ctx.font = '600 14.5px system-ui, sans-serif';
  const dmgText = `Damage ${preview.dmgMin}-${preview.dmgMax}${preview.lethal ? '  ·  LETHAL' : ''}   Crit ${preview.crit}% (${preview.critDmg})`;
  ctx.fillText(dmgText, x + w / 2, y + 124);
  const notes = [];
  if (preview.flank) notes.push('flanking strike');
  notes.push(...preview.reasons);
  if (preview.counter) {
    notes.push(`counter: ${preview.counter.hit}% for ${preview.counter.dmg}${preview.counter.lethal ? ' — would kill you!' : ''}`);
  } else {
    notes.push('no counterattack');
  }
  ctx.fillStyle = preview.counter && preview.counter.lethal ? '#ff9a7a' : '#c9b48a';
  ctx.font = 'italic 12.5px Georgia, serif';
  ctx.fillText(notes.join('  ·  '), x + w / 2, y + h - 11);
  void aCls;
  return y + h;
}

function drawTerrainCard(ctx, game, x, y, w) {
  const h = 148;
  panel(ctx, x, y, w, h, 'The ground');
  const hover = game.hover || game.cursor;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  if (!hover) {
    ctx.fillStyle = '#c9b48a';
    ctx.font = 'italic 14px Georgia, serif';
    wrapText(ctx, 'Select a banner-bearer. Blue tiles are moves, red brackets are foes in reach. Hover a foe to preview the strike before you commit.',
      x + 14, y + 52, w - 28, 19, 4);
    return y + h;
  }
  const terrainId = game.state.tiles[hover.y * BOARD_W + hover.x];
  const terrain = TERRAIN[terrainId];
  // Mini tile swatch.
  drawTile(ctx, terrainId, hover.x, hover.y, x + 14, y + 40, 56, game.time);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.strokeRect(x + 14.5, y + 40.5, 56, 56);
  ctx.fillStyle = '#fff6e0';
  ctx.font = '700 17px Georgia, serif';
  ctx.fillText(terrain.name, x + 84, y + 54);
  ctx.fillStyle = '#f0e2c4';
  ctx.font = '13.5px Georgia, serif';
  wrapText(ctx, terrain.blurb, x + 84, y + 78, w - 98, 17, 3);
  const occupant = unitAt(game.state, hover.x, hover.y);
  if (occupant) {
    ctx.fillStyle = '#c9b48a';
    ctx.font = 'italic 13px Georgia, serif';
    ctx.fillText(
      occupant.side === 'player'
        ? `${occupant.name} stands here (${occupant.hp} HP, ${occupant.ap} AP).`
        : `A ${CLASSES[occupant.cls].name} lurks here (${occupant.hp} HP).`,
      x + 14, y + h - 18,
    );
  }
  return y + h;
}

function drawLog(ctx, game, x, y, w) {
  const lines = game.state.log.slice(-4);
  const h = 34 + lines.length * 18 + 6;
  panel(ctx, x, y, w, h, 'Battle log');
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '13px Georgia, serif';
  lines.forEach((entry, i) => {
    ctx.fillStyle = entry.kind === 'death' ? '#ff9a7a'
      : entry.kind === 'level' ? '#ffe9a8'
        : entry.kind === 'heal' ? '#9fe8a8'
          : entry.kind === 'miss' ? '#9fb3bd' : '#e6d9bd';
    const text = entry.text.length > 58 ? `${entry.text.slice(0, 57)}…` : entry.text;
    ctx.fillText(text, x + 14, y + 44 + i * 18);
  });
  return y + h;
}

export function drawButtons(ctx, game) {
  for (const btn of game.buttons) {
    const hovered = game.mouse && game.mouse.x >= btn.x && game.mouse.x <= btn.x + btn.w
      && game.mouse.y >= btn.y && game.mouse.y <= btn.y + btn.h;
    ctx.fillStyle = !btn.enabled ? 'rgba(60,48,36,0.7)'
      : btn.primary ? (hovered ? '#a85a24' : '#8a4a1d')
        : hovered ? '#4a3826' : '#33271b';
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 8);
    ctx.fill();
    ctx.strokeStyle = btn.enabled ? (btn.primary ? PALETTE.ember : PALETTE.panelEdge) : '#3a2d20';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = btn.enabled ? '#fff6e0' : '#8a7a5f';
    ctx.font = `700 ${btn.fontSize || 15}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1);
    if (btn.hint) {
      ctx.fillStyle = 'rgba(201,180,138,0.8)';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(btn.hint, btn.x + btn.w / 2, btn.y + btn.h - 9);
    }
  }
}

function drawHintBar(ctx, game) {
  const y = BOARD_Y + BOARD_H * TILE + 16;
  ctx.fillStyle = 'rgba(24,18,13,0.9)';
  roundRect(ctx, BOARD_X - 7, y, BOARD_W * TILE + 14, 34, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  ctx.fillStyle = '#c9b48a';
  ctx.font = '13.5px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(game.hint || '', BOARD_X + 8, y + 18);
}

function drawBanner(ctx, game) {
  if (!game.banner) return;
  const { text, sub, t, dur } = game.banner;
  const fade = Math.min(1, t / 0.25, Math.max(0, (dur - t) / 0.4));
  ctx.globalAlpha = fade;
  ctx.fillStyle = 'rgba(14,10,7,0.72)';
  ctx.fillRect(0, VIEW_H / 2 - 64, VIEW_W, 128);
  ctx.strokeStyle = PALETTE.ember;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H / 2 - 64);
  ctx.lineTo(VIEW_W, VIEW_H / 2 - 64);
  ctx.moveTo(0, VIEW_H / 2 + 64);
  ctx.lineTo(VIEW_W, VIEW_H / 2 + 64);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff6e0';
  ctx.font = '700 44px Georgia, serif';
  ctx.fillText(text, VIEW_W / 2, VIEW_H / 2 - (sub ? 16 : 0));
  if (sub) {
    ctx.fillStyle = '#c9b48a';
    ctx.font = 'italic 17px Georgia, serif';
    ctx.fillText(sub, VIEW_W / 2, VIEW_H / 2 + 28);
  }
  ctx.globalAlpha = 1;
}

// --- Screens ---------------------------------------------------------------

function drawTitle(ctx, game) {
  const { time } = game;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // The squad on a ridge, silhouetted against a big ember moon.
  const moon = ctx.createRadialGradient(640, 300, 40, 640, 300, 330);
  moon.addColorStop(0, 'rgba(255,190,110,0.5)');
  moon.addColorStop(0.45, 'rgba(255,138,61,0.22)');
  moon.addColorStop(1, 'rgba(255,110,40,0)');
  ctx.fillStyle = moon;
  ctx.fillRect(240, 0, 800, 640);
  ctx.fillStyle = '#f7c873';
  ctx.beginPath();
  ctx.arc(640, 292, 118, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(196,78,29,0.16)';
  for (const [cx, cy, r] of [[596, 258, 20], [688, 330, 13], [656, 232, 9], [612, 348, 8]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ridge.
  ctx.fillStyle = '#171208';
  ctx.beginPath();
  ctx.moveTo(0, 520);
  ctx.quadraticCurveTo(320, 452, 640, 478);
  ctx.quadraticCurveTo(960, 452, 1280, 520);
  ctx.lineTo(1280, 720);
  ctx.lineTo(0, 720);
  ctx.closePath();
  ctx.fill();
  // Five banner-bearers along the ridge.
  const squad = ['knight', 'archer', 'mage', 'cleric', 'rogue'];
  squad.forEach((cls, i) => {
    const x = 640 + (i - 2) * 118;
    const y = 492 - Math.abs(i - 2) * -6;
    drawUnit(ctx, { cls, facing: 1, flash: 0, id: i + 1 }, x, y, 118, time, {});
  });
  // Planted banner, between Sella and Ivo so nobody hides behind it.
  ctx.fillStyle = '#8a5a1d';
  ctx.fillRect(566, 356, 5, 128);
  ctx.fillStyle = PALETTE.emberDeep;
  const wave = Math.sin(time * 3) * 5;
  ctx.beginPath();
  ctx.moveTo(571, 358);
  ctx.quadraticCurveTo(606, 362 + wave, 634, 374 + wave);
  ctx.quadraticCurveTo(604, 388 + wave, 571, 394);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd97a';
  ctx.beginPath();
  ctx.arc(592, 376 + wave * 0.5, 6.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fff6e0';
  ctx.font = '700 84px Georgia, serif';
  ctx.fillText('EMBER BANNER', 640, 128);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillText('Five banners against the mist — a turn-based tactics tale in three missions', 640, 178);
  ctx.fillStyle = '#c9b48a';
  ctx.font = '15px Georgia, serif';
  ctx.fillText('Position is armour: pinewood cover, high ground, brambles and the mending shrine decide who walks home.', 640, 560);
  ctx.fillText('Mouse or touch to command · Tab cycles units · Space ends turn · H for help · M mutes', 640, 588);
  drawButtons(ctx, game);
}

function drawIntro(ctx, game) {
  const { state } = game;
  drawBoard(ctx, game);
  ctx.fillStyle = 'rgba(14,10,7,0.66)';
  ctx.fillRect(0, 68, VIEW_W, VIEW_H - 68);
  const w = 640;
  const x = (VIEW_W - w) / 2;
  const y = 168;
  panel(ctx, x, y, w, 330, state.mission.title);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff6e0';
  ctx.font = 'italic 19px Georgia, serif';
  state.mission.intro.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, y + 84 + i * 30));
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '700 19px Georgia, serif';
  ctx.fillText(`Objective: ${state.mission.objective}`, VIEW_W / 2, y + 176);
  ctx.fillStyle = '#c9b48a';
  ctx.font = '15px Georgia, serif';
  const foes = livingUnits(state, 'enemy').length;
  ctx.fillText(`Your five against ${foes} Hollow · ${state.mission.turnLimit} turns before the mist closes`, VIEW_W / 2, y + 208);
  ctx.fillText('Each banner-bearer has 2 action points: move and strike in any order.', VIEW_W / 2, y + 236);
  drawButtons(ctx, game);
}

function drawBoon(ctx, game) {
  const { campaign, time } = game;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff6e0';
  ctx.font = '700 42px Georgia, serif';
  ctx.fillText('The ember offers a boon', 640, 108);
  ctx.fillStyle = '#c9b48a';
  ctx.font = 'italic 17px Georgia, serif';
  ctx.fillText(`Mission ${campaign.missionIndex + 1} won. Choose one gift before the next march — it lasts the campaign.`, 640, 146);
  // Squad status row.
  const squad = ['knight', 'archer', 'mage', 'cleric', 'rogue'];
  const names = ['Bram', 'Sella', 'Ivo', 'Mira', 'Fen'];
  squad.forEach((cls, i) => {
    const carry = campaign.squadCarry[i];
    const x = 640 + (i - 2) * 150;
    drawUnit(ctx, { cls, facing: 1, flash: 0, id: i + 1 }, x, 268, 84, time, {});
    ctx.fillStyle = '#fff6e0';
    ctx.font = '700 15px Georgia, serif';
    ctx.fillText(`${names[i]} · Lv${carry.level}`, x, 292);
    ctx.fillStyle = carry.injured ? '#ff9a7a' : '#9fe8a8';
    ctx.font = '13px Georgia, serif';
    ctx.fillText(carry.injured ? 'scarred (-6 HP)' : 'hale', x, 312);
  });
  // Three boon cards (buttons carry the hit regions; cards drawn here).
  game.boonOffer.forEach((boon, i) => {
    const btn = game.buttons[i];
    if (!btn) return;
    const hovered = game.mouse && game.mouse.x >= btn.x && game.mouse.x <= btn.x + btn.w
      && game.mouse.y >= btn.y && game.mouse.y <= btn.y + btn.h;
    ctx.fillStyle = hovered ? '#3a2a1a' : '#2a2016';
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 12);
    ctx.fill();
    ctx.strokeStyle = hovered ? PALETTE.ember : PALETTE.panelEdge;
    ctx.lineWidth = hovered ? 2.4 : 1.5;
    ctx.stroke();
    ctx.fillStyle = PALETTE.ember;
    ctx.font = '30px Georgia, serif';
    ctx.fillText('✦', btn.x + btn.w / 2, btn.y + 42);
    ctx.fillStyle = '#fff6e0';
    ctx.font = '700 20px Georgia, serif';
    wrapText(ctx, boon.name, btn.x + btn.w / 2, btn.y + 82, btn.w - 36, 24, 2);
    ctx.fillStyle = '#e6d9bd';
    ctx.font = '15px Georgia, serif';
    ctx.textAlign = 'center';
    wrapText(ctx, boon.blurb, btn.x + btn.w / 2, btn.y + 132, btn.w - 40, 20, 4);
    ctx.fillStyle = '#c9b48a';
    ctx.font = 'italic 13px Georgia, serif';
    ctx.fillText(`press ${i + 1}`, btn.x + btn.w / 2, btn.y + btn.h - 22);
  });
  ctx.textAlign = 'left';
}

function drawEnd(ctx, game) {
  const { state, campaign } = game;
  drawBoard(ctx, game);
  ctx.fillStyle = 'rgba(14,10,7,0.7)';
  ctx.fillRect(0, 68, VIEW_W, VIEW_H - 68);
  const won = game.screen === 'victory';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = won ? '#ffe9a8' : '#ff9a7a';
  ctx.font = '700 58px Georgia, serif';
  ctx.fillText(won ? 'THE EMBER ENDURES' : 'THE MIST PREVAILS', 640, 240);
  ctx.fillStyle = '#f0e2c4';
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillText(state.result || '', 640, 292);
  ctx.fillStyle = '#c9b48a';
  ctx.font = '16px Georgia, serif';
  ctx.fillText(
    `Missions cleared ${won ? 3 : campaign.missionIndex} of 3 · Hollow felled ${campaign.kills} · turns taken ${campaign.turnsTaken} · times fallen ${campaign.fallen}`,
    640, 340,
  );
  const squad = ['knight', 'archer', 'mage', 'cleric', 'rogue'];
  squad.forEach((cls, i) => {
    drawUnit(ctx, { cls, facing: 1, flash: 0, id: i + 1 }, 640 + (i - 2) * 110, 452, 92, game.time, {
      alpha: won ? 1 : 0.45,
    });
  });
  drawButtons(ctx, game);
}

function drawHelp(ctx, game) {
  ctx.fillStyle = 'rgba(10,8,6,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 760;
  const x = (VIEW_W - w) / 2;
  const y = 86;
  panel(ctx, x, y, w, 548, 'How to command the banner');
  const lines = [
    ['Goal', 'Win all three missions. Rout the Hollow, hold the shrine, slay their King.'],
    ['Action points', 'Each banner-bearer has 2 AP per turn: move once, strike or use an ability once, in any order.'],
    ['Moving', 'Click a unit, then a blue tile. Pinewood and hills cost 2, the creek 3, brambles bite for 2.'],
    ['Striking', 'Red brackets mark foes in reach. Hover one to read hit %, damage, crit and the counter — then click.'],
    ['Terrain', 'Pinewood: -25% to be shot. High ground: +12% hit, +1 damage. Walls block sight. The shrine mends +4.'],
    ['Abilities', 'Bulwark taunts, Pinning Shot roots, Ember Nova burns a cross, Mend heals, Smoke Step teleports.'],
    ['Flanking', 'Strike a foe from behind its facing: +2 damage, +10% crit. Fen the rogue deals +5 instead.'],
    ['The Hollow', 'Acolytes mend their pack — kill them first. Wraiths hunt your soft units. The King sweeps crowds.'],
    ['Campaign', 'Kills earn XP and levels. The fallen return scarred. Between missions, choose a boon.'],
    ['Keys', 'Tab next unit · Space end turn · 1 ability · 2 wait · arrows + Enter command · Esc cancel · M mute · H help'],
  ];
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  lines.forEach(([head, body], i) => {
    const ly = y + 62 + i * 48;
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '700 15px Georgia, serif';
    ctx.fillText(head, x + 28, ly);
    ctx.fillStyle = '#f0e2c4';
    ctx.font = '14.5px Georgia, serif';
    wrapText(ctx, body, x + 28, ly + 20, w - 56, 18, 2);
  });
  drawButtons(ctx, game);
}

// The one entry point main.js calls each frame.
export function drawScene(ctx, game) {
  drawBackdrop(ctx, game.time);
  if (game.screen === 'title') {
    drawTitle(ctx, game);
    return;
  }
  if (game.screen === 'boon') {
    drawBoon(ctx, game);
    return;
  }
  drawTopBar(ctx, game);
  drawBoard(ctx, game);
  // Right column: turn order, then preview / unit / terrain, then log.
  let y = BOARD_Y - 7;
  y = drawTurnOrder(ctx, game, PANEL_X, y, PANEL_W) + 10;
  if (game.preview && game.selected && game.previewTarget) {
    y = drawPreviewCard(ctx, game, PANEL_X, y, PANEL_W) + 10;
  } else if (game.selected) {
    y = drawUnitCard(ctx, game, game.selected, PANEL_X, y, PANEL_W, 'Selected') + 10;
  } else if (game.hoverUnit) {
    y = drawUnitCard(ctx, game, game.hoverUnit, PANEL_X, y, PANEL_W, 'Scouted') + 10;
  } else {
    y = drawTerrainCard(ctx, game, PANEL_X, y, PANEL_W) + 10;
  }
  drawLog(ctx, game, PANEL_X, y, PANEL_W);
  drawHintBar(ctx, game);
  drawButtons(ctx, game);
  drawBanner(ctx, game);
  if (game.screen === 'intro') drawIntro(ctx, game);
  if (game.screen === 'victory' || game.screen === 'defeat') drawEnd(ctx, game);
  if (game.showHelp) drawHelp(ctx, game);
}
