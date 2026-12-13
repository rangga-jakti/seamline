// Canvas rendering: readable grid, distinct silhouettes, colored seams with
// knots, move and range overlays that never hide the board, turn order strip,
// intent icons, damage preview panel, campaign map and victory ledger.
import { BOARD_X, BOARD_Y, COLS, H, LEFT_W, PALETTE, RIGHT_X, ROWS, TILE, W, tileCenter } from './config.js';
import { COUNTS, ENEMIES, HEROES, MAPS, RELICS, TERRAIN } from './data.js';
import { effectiveRange, manhattan, moveRange, rangeTiles, terrainAt } from './grid.js';
import { activeUnit, alive, campaignLedger } from './state.js';
import { maxSeam, previewSeamDamage, seamOf, seamOwnerOf } from './threads.js';

const P = PALETTE;
function rect(ctx, x, y, w, h, fill, stroke) {
  ctx.fillStyle = fill; ctx.fillRect(x, y, w, h);
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); }
}
function text(ctx, str, x, y, size = 13, color = P.paper, align = 'left', bold = false) {
  ctx.fillStyle = color;
  ctx.font = (bold ? '700 ' : '') + size + 'px system-ui, sans-serif';
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function wrap(ctx, str, x, y, width, size = 12, color = P.dim, lh = 15) {
  const words = String(str).split(' ');
  let line = ''; let yy = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > width && line) {
      text(ctx, line, x, yy, size, color); yy += lh; line = '';
    }
    line += word + ' ';
  }
  if (line) text(ctx, line.trim(), x, yy, size, color);
  return yy + lh;
}
export function drawUnitShape(ctx, unit, px, py, scale = 1) {
  const s = 17 * scale;
  ctx.save(); ctx.translate(px, py);
  ctx.fillStyle = unit.team === 'hero' ? unit.color : '#d96a5a';
  ctx.strokeStyle = '#0b0e18'; ctx.lineWidth = 2;
  const poly = (pts) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * s, y * s) : ctx.moveTo(x * s, y * s)));
    ctx.closePath(); ctx.fill(); ctx.stroke();
  };
  switch (unit.shape) {
    case 'needle': poly([[0, -1.25], [0.42, 0.7], [0, 0.35], [-0.42, 0.7]]);
      ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, -1.25 * s); ctx.lineTo(0.55 * s, -1.7 * s); ctx.stroke(); break;
    case 'weaver': ctx.beginPath(); ctx.arc(0, 0, 0.78 * s, 0, 7); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#0b0e18'; ctx.beginPath(); ctx.arc(0, 0, 0.42 * s, 0, 7); ctx.stroke(); break;
    case 'blade': poly([[0, -1.15], [0.75, 0.1], [0, 1.0], [-0.75, 0.1]]); break;
    case 'bow': ctx.beginPath(); ctx.arc(0.25 * s, 0, 0.95 * s, -1.25, 1.25);
      ctx.lineWidth = 5 * scale; ctx.strokeStyle = unit.color; ctx.stroke();
      ctx.beginPath(); ctx.arc(-0.1 * s, 0, 0.4 * s, 0, 7); ctx.fill(); ctx.stroke(); break;
    case 'mender': poly([[-0.3, -1], [0.3, -1], [0.3, -0.3], [1, -0.3], [1, 0.3], [0.3, 0.3],
      [0.3, 1], [-0.3, 1], [-0.3, 0.3], [-1, 0.3], [-1, -0.3], [-0.3, -0.3]]); break;
    case 'brute': poly([[-0.95, -0.6], [-0.4, -1.05], [0.4, -1.05], [0.95, -0.6], [0.8, 0.85], [-0.8, 0.85]]); break;
    case 'spitter': poly([[0, -1.1], [0.8, 0.75], [-0.8, 0.75]]);
      ctx.fillStyle = '#8fe388'; ctx.beginPath(); ctx.arc(0, -0.25 * s, 0.3 * s, 0, 7); ctx.fill(); break;
    case 'shear':
      ctx.strokeStyle = '#e8ecf7'; ctx.lineWidth = 5 * scale;
      ctx.beginPath(); ctx.moveTo(-0.85 * s, -1.05 * s); ctx.lineTo(0.7 * s, 0.75 * s);
      ctx.moveTo(0.85 * s, -1.05 * s); ctx.lineTo(-0.7 * s, 0.75 * s); ctx.stroke();
      ctx.fillStyle = '#ffd23d'; ctx.beginPath(); ctx.arc(0, -0.15 * s, 0.3 * s, 0, 7); ctx.fill(); ctx.stroke(); break;
    case 'lancer': poly([[0, -0.7], [0.62, 0.85], [-0.62, 0.85]]);
      ctx.strokeStyle = '#e8ecf7'; ctx.lineWidth = 4 * scale;
      ctx.beginPath(); ctx.moveTo(0.35 * s, 0.8 * s); ctx.lineTo(0.95 * s, -1.35 * s); ctx.stroke(); break;
    case 'warden': poly([[-0.8, -0.95], [0.8, -0.95], [0.8, 0.25], [0, 1.1], [-0.8, 0.25]]); break;
    case 'skitter': poly([[0, -0.75], [0.95, 0.55], [0.25, 0.35], [-0.25, 0.35], [-0.95, 0.55]]); break;
    case 'matriarch': poly([[-0.9, 0.9], [-0.9, -0.35], [-0.45, 0.05], [0, -1.15], [0.45, 0.05], [0.9, -0.35], [0.9, 0.9]]);
      ctx.fillStyle = '#ffd23d'; ctx.beginPath(); ctx.arc(0, -0.5 * s, 0.24 * s, 0, 7); ctx.fill(); break;
    default: poly([[-0.7, -0.8], [0.7, -0.8], [0.7, 0.8], [-0.7, 0.8]]);
  }
  ctx.restore();
}
function drawBoard(ctx, state) {
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const t = terrainAt(state, x, y);
    const px = BOARD_X + x * TILE; const py = BOARD_Y + y * TILE;
    rect(ctx, px, py, TILE, TILE, t.color, 'rgba(10,12,22,0.55)');
    const ch = state.rows[y][x];
    ctx.save(); ctx.translate(px + TILE / 2, py + TILE / 2);
    if (ch === 'f') { ctx.fillStyle = '#2f7d4a'; for (const [dx, dy] of [[-11, 6], [0, -7], [11, 6]]) {
      ctx.beginPath(); ctx.moveTo(dx, dy - 13); ctx.lineTo(dx + 8, dy + 8); ctx.lineTo(dx - 8, dy + 8); ctx.fill(); } }
    if (ch === 'h') { ctx.strokeStyle = '#c9a85c'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-15, 9); ctx.lineTo(0, -11); ctx.lineTo(15, 9); ctx.stroke(); }
    if (ch === 't') { ctx.strokeStyle = '#e06a9a'; ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 13 - 6, 12);
        ctx.quadraticCurveTo(i * 13, -8, i * 13 + 7, 10); ctx.stroke(); } }
    if (ch === 'e') { ctx.fillStyle = '#ff9a3d';
      ctx.beginPath(); ctx.moveTo(0, -14); ctx.quadraticCurveTo(11, 2, 0, 13);
      ctx.quadraticCurveTo(-11, 2, 0, -14); ctx.fill(); }
    if (ch === 'w') { ctx.strokeStyle = '#57b6ff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-15, 0); ctx.quadraticCurveTo(-5, -7, 5, 0);
      ctx.quadraticCurveTo(12, 5, 16, 0); ctx.stroke(); }
    if (ch === 'c') { ctx.fillStyle = '#05070d'; ctx.fillRect(-TILE / 2 + 3, -TILE / 2 + 3, TILE - 6, TILE - 6);
      ctx.strokeStyle = '#39466e'; ctx.strokeRect(-TILE / 2 + 3, -TILE / 2 + 3, TILE - 6, TILE - 6); }
    if (ch === '#') { ctx.fillStyle = '#5a668c'; ctx.fillRect(-17, -17, 34, 34);
      ctx.strokeStyle = '#222a44'; ctx.strokeRect(-17, -17, 34, 34);
      ctx.beginPath(); ctx.moveTo(-17, 0); ctx.lineTo(17, 0); ctx.stroke(); }
    if (ch === 's') { ctx.strokeStyle = '#ffd23d'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 15, 0, 7); ctx.stroke();
      text(ctx, '+', 0, 1, 22, '#ffd23d', 'center', true); }
    if (ch === 'r') { ctx.fillStyle = '#6a658c'; ctx.fillRect(-13, -4, 10, 16); ctx.fillRect(4, -13, 9, 25); }
    if (ch === 'b') { ctx.fillStyle = '#ff8fd0';
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2;
        ctx.beginPath(); ctx.arc(Math.cos(a) * 9, Math.sin(a) * 9, 6, 0, 7); ctx.fill(); } }
    if (ch === 'i') { ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-15, 10); ctx.lineTo(8, -12); ctx.moveTo(-4, 14); ctx.lineTo(16, -6); ctx.stroke(); }
    ctx.restore();
  }
}
function drawOverlays(ctx, state) {
  const active = activeUnit(state);
  if (!active || active.team !== 'hero' || state.over) return;
  if (state.phase === 'move') {
    const { dist } = moveRange(state, active);
    for (const k of dist.keys()) {
      const [x, y] = k.split(',').map(Number);
      rect(ctx, BOARD_X + x * TILE + 3, BOARD_Y + y * TILE + 3, TILE - 6, TILE - 6,
        'rgba(87,182,255,0.30)', 'rgba(87,182,255,0.85)');
    }
  }
  const range = state.mode2 === 'stitch' ? active.stitch : effectiveRange(state, active);
  for (const t of rangeTiles(state, active, range)) {
    // Faint tint only: the range overlay must never hide the board.
    rect(ctx, BOARD_X + t.x * TILE + 2, BOARD_Y + t.y * TILE + 2, TILE - 4, TILE - 4,
      state.mode2 === 'stitch' ? 'rgba(244,197,66,0.10)' : 'rgba(255,90,90,0.09)');
    if (manhattan(active, t) === range) {
      ctx.strokeStyle = state.mode2 === 'stitch' ? 'rgba(244,197,66,0.55)' : 'rgba(255,90,90,0.5)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(BOARD_X + t.x * TILE + 4, BOARD_Y + t.y * TILE + 4, TILE - 8, TILE - 8);
    }
  }
  if (state.pullRows) {
    for (const row of state.pullRows) {
      const a = tileCenter(row.fromX, row.fromY); const b = tileCenter(row.toX, row.toY);
      ctx.strokeStyle = P.orange; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(a.px, a.py); ctx.lineTo(b.px, b.py); ctx.stroke();
      const ang = Math.atan2(b.py - a.py, b.px - a.px);
      ctx.fillStyle = P.orange; ctx.beginPath();
      ctx.moveTo(b.px, b.py);
      ctx.lineTo(b.px - Math.cos(ang - 0.45) * 15, b.py - Math.sin(ang - 0.45) * 15);
      ctx.lineTo(b.px - Math.cos(ang + 0.45) * 15, b.py - Math.sin(ang + 0.45) * 15);
      ctx.fill();
      text(ctx, '-' + row.dmg, b.px, b.py - 24, 17, P.orange, 'center', true);
      if (row.kills) text(ctx, 'KILL', b.px, b.py + 24, 13, P.red, 'center', true);
    }
  }
}
function drawSeams(ctx, state, time) {
  for (const hero of alive(state, 'hero')) {
    const ids = seamOf(state, hero.id);
    if (!ids.length) continue;
    const foes = ids.map((id) => state.units.find((u) => u.id === id)).filter((u) => u && u.hp > 0);
    const pts = [tileCenter(hero.x, hero.y), ...foes.map((f) => tileCenter(f.x, f.y))];
    ctx.strokeStyle = hero.color; ctx.lineWidth = 3.5;
    ctx.setLineDash([8, 5]); ctx.lineDashOffset = -time / 60;
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.px, p.py) : ctx.moveTo(p.px, p.py)));
    ctx.stroke(); ctx.setLineDash([]);
    for (const p of pts.slice(1)) {
      ctx.fillStyle = hero.color;
      ctx.beginPath(); ctx.arc(p.px, p.py - 20, 6, 0, 7); ctx.fill();
      ctx.strokeStyle = '#0b0e18'; ctx.lineWidth = 2; ctx.stroke();
    }
    const mid = pts[Math.floor(pts.length / 2)];
    text(ctx, 'SEAM ' + foes.length + '/' + maxSeam(state), mid.px, mid.py - 34, 11, hero.color, 'center', true);
  }
}
function drawUnits(ctx, state, time) {
  const active = activeUnit(state);
  for (const unit of alive(state)) {
    const { px, py } = tileCenter(unit.x, unit.y);
    ctx.fillStyle = unit.team === 'hero' ? 'rgba(98,224,138,0.35)' : 'rgba(255,90,90,0.35)';
    ctx.beginPath(); ctx.ellipse(px, py + 19, 20, 7, 0, 0, 7); ctx.fill();
    if (active && unit.uid === active.uid) {
      ctx.strokeStyle = P.gold; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(px, py, 25 + Math.sin(time / 220) * 2, 0, 7); ctx.stroke();
      text(ctx, '▼', px, py - 36, 15, P.gold, 'center', true);
    }
    drawUnitShape(ctx, unit, px, py + 2, unit.kind === 'matriarch' || unit.kind === 'brute' ? 1.12 : 0.95);
    const bw = 42;
    rect(ctx, px - bw / 2, py + 21, bw, 6, '#0b0e18');
    rect(ctx, px - bw / 2 + 1, py + 22, (bw - 2) * Math.max(0, unit.hp / unit.maxHp), 4,
      unit.hp / unit.maxHp > 0.35 ? P.green : P.red);
    text(ctx, unit.hp + '', px + 26, py + 24, 11, P.paper, 'left', true);
    if (unit.team === 'foe' && unit.intent) {
      const sever = unit.intent.kind === 'sever';
      const label = sever ? '✂ SEVER' : '⚔ ' + unit.dmg;
      const wdt = sever ? 64 : 40;
      rect(ctx, px - wdt / 2, py - 44, wdt, 16, sever ? '#7a1622' : 'rgba(11,14,24,0.85)',
        sever ? P.red : P.line);
      text(ctx, label, px, py - 35, 11, sever ? '#ffd7d7' : P.paper, 'center', true);
    }
    if (unit.team === 'hero') text(ctx, unit.name, px, py - 31, 11, unit.color, 'center', true);
  }
  for (const f of state.floaters) {
    const { px, py } = tileCenter(f.x, f.y);
    text(ctx, f.text, px + 14, py - 14 - f.t * 22, 19, f.color, 'center', true);
  }
  if (state.preview) {
    for (const row of state.preview) {
      const { px, py } = tileCenter(row.unit.x, row.unit.y);
      rect(ctx, px + 6, py - 66, 52, 19, row.kills ? '#7a1622' : 'rgba(11,14,24,0.92)',
        row.kills ? P.red : P.gold);
      text(ctx, '-' + row.dmg + (row.kills ? ' KILL' : ''), px + 32, py - 56, 13,
        row.kills ? '#ffd7d7' : P.gold, 'center', true);
    }
  }
}
function drawTopBar(ctx, state) {
  rect(ctx, 0, 0, W, 36, P.panel, P.line);
  text(ctx, 'SEAMLINE', 14, 18, 21, P.gold, 'left', true);
  text(ctx, state.mapName + ' · Round ' + state.round, 150, 18, 13, P.paper, 'left', true);
  let x = 332;
  text(ctx, 'ORDER', x, 18, 11, P.dim, 'left', true); x += 44;
  const active = activeUnit(state);
  for (const uid of state.order) {
    const u = state.units.find((v) => v.uid === uid);
    if (!u || u.hp <= 0) continue;
    const isActive = active && u.uid === active.uid;
    rect(ctx, x, 5, 54, 26, isActive ? '#5a4a12' : P.panel2, isActive ? P.gold : P.line);
    drawUnitShape(ctx, u, x + 12, 18, 0.4);
    text(ctx, u.name.slice(0, 4), x + 36, 18, 10, u.team === 'hero' ? P.green : '#ff9a8a', 'center', true);
    x += 58;
    if (x > W - 190) break;
  }
  text(ctx, alive(state, 'foe').length + ' foes left', W - 14, 18, 13, P.red, 'right', true);
}
const ACTIONS = [
  ['strike', '1 STRIKE', 'hit a foe, seam carries it'],
  ['stitch', '2 STITCH', 'add a foe to your seam'],
  ['pull', '3 PULL', 'drag your seam toward you'],
  ['special', '4 SPECIAL', 'class trick, see card'],
  ['wait', '5 WAIT', 'end this hero turn'],
];
function drawLeftPanel(ctx, state, ui) {
  rect(ctx, 0, 36, LEFT_W, H - 36, P.panel, P.line);
  const active = activeUnit(state);
  if (!active) return;
  text(ctx, active.team === 'hero' ? 'YOUR TURN' : 'ENEMY TURN', 14, 54, 12,
    active.team === 'hero' ? P.green : P.red, 'left', true);
  drawUnitShape(ctx, active, 42, 92, 1.25);
  text(ctx, active.name, 78, 80, 21, P.paper, 'left', true);
  text(ctx, active.cls + (active.rank !== undefined && active.team === 'foe' ? ' rank ' + 'I II III IV'.split(' ')[active.rank] : ''),
    78, 102, 13, P.dim);
  text(ctx, 'HP ' + active.hp + '/' + active.maxHp + '  Move ' + active.move +
    '  Range ' + effectiveRange(state, active) + '  Dmg ' + active.dmg, 14, 128, 13, P.paper, 'left', true);
  if (active.team === 'hero') {
    const seam = seamOf(state, active.id);
    text(ctx, 'Seam ' + seam.length + '/' + maxSeam(state) + ': ' +
      (seam.map((id) => (state.units.find((u) => u.id === id) || {}).name || '').join(' - ') || 'empty, stitch a foe'),
      14, 148, 12, active.color, 'left', true);
    text(ctx, active.special + ': ' + active.specialText, 14, 166, 11, P.dim);
    text(ctx, state.phase === 'move' ? 'Click a blue tile to move (or stay)' : 'Pick an action, click a target',
      14, 188, 12, P.gold, 'left', true);
    let y = 206;
    for (const [mode, label, hint] of ACTIONS) {
      const on = state.mode2 === mode;
      rect(ctx, 12, y, LEFT_W - 24, 34, on ? '#5a4a12' : P.panel2, on ? P.gold : P.line);
      text(ctx, label, 22, y + 12, 13, on ? P.gold : P.paper, 'left', true);
      text(ctx, hint, 22, y + 26, 10, P.dim);
      ui.buttons.push({ x: 12, y, w: LEFT_W - 24, h: 34, action: 'mode', mode });
      y += 39;
    }
    text(ctx, 'Seam damage 100% / 50% / 25% by hop', 14, y + 8, 11, P.dim);
  } else {
    wrap(ctx, active.note || '', 14, 150, LEFT_W - 28, 12, P.dim);
    if (active.intent) text(ctx, 'Intent: ' + active.intent.text, 14, 190, 13,
      active.intent.kind === 'sever' ? P.red : P.paper, 'left', true);
  }
}
function drawRightPanel(ctx, state) {
  rect(ctx, RIGHT_X, 36, W - RIGHT_X, H - 36, P.panel, P.line);
  const x = RIGHT_X + 14; const width = W - RIGHT_X - 28;
  text(ctx, 'OBJECTIVE', x, 54, 11, P.dim, 'left', true);
  let y = wrap(ctx, state.objective + (state.holdNeeded ? ' (' + state.holdRounds + '/' + state.holdNeeded + ')' : ''),
    x, 72, width, 13, P.paper, 16);
  text(ctx, 'DAMAGE PREVIEW', x, y + 8, 11, P.dim, 'left', true); y += 26;
  const active = activeUnit(state);
  if (state.preview && active) {
    for (const row of state.preview) {
      text(ctx, row.unit.name + '  -' + row.dmg + (row.kills ? '  KILL' : '') +
        (row.hop ? '  (hop ' + row.hop + ')' : ''), x, y, 14,
        row.kills ? P.red : P.gold, 'left', true);
      y += 19;
    }
    text(ctx, 'Hit chance ' + state.previewHit + '% · armor counted', x, y + 2, 11, P.dim); y += 22;
  } else if (state.pullRows && state.pullRows.length) {
    for (const row of state.pullRows) {
      text(ctx, 'Pull ' + row.foe.name + '  -' + row.dmg + (row.kills ? '  KILL' : ''), x, y, 14,
        row.kills ? P.red : P.orange, 'left', true);
      y += 19;
    }
    y += 4;
  } else {
    y = wrap(ctx, 'Hover a foe: seam preview shows every foe the thread will hurt. ' +
      'Blue = move, red ring = strike range, gold ring = stitch range.', x, y, width, 12, P.dim, 15) + 4;
  }
  text(ctx, 'SEAMS', x, y + 6, 11, P.dim, 'left', true); y += 24;
  for (const hero of alive(state, 'hero')) {
    const seam = seamOf(state, hero.id);
    text(ctx, hero.name + ' ' + seam.length + '/' + maxSeam(state), x, y, 12, hero.color, 'left', true);
    text(ctx, seam.map((id) => (state.units.find((u) => u.id === id) || {}).name || '').join(' - ') || 'no thread yet',
      x + 86, y, 11, P.dim);
    y += 17;
  }
  text(ctx, 'LOG', x, y + 8, 11, P.dim, 'left', true); y += 26;
  for (const line of state.log.slice(0, 5)) {
    y = wrap(ctx, line, x, y, width, 11, P.dim, 14) + 1;
    if (y > H - 52) break;
  }
  text(ctx, COUNTS.heroes + ' heroes · ' + COUNTS.enemyRanks + ' enemy ranks · ' +
    COUNTS.battles + ' battles · ' + COUNTS.relics + ' relics · ' + COUNTS.terrain + ' terrains',
    x, H - 16, 10, P.dim);
}
function drawBattle(ctx, state, ui, time) {
  rect(ctx, 0, 0, W, H, P.ink);
  drawBoard(ctx, state);
  drawOverlays(ctx, state);
  drawSeams(ctx, state, time);
  drawUnits(ctx, state, time);
  drawTopBar(ctx, state);
  drawLeftPanel(ctx, state, ui);
  drawRightPanel(ctx, state);
  text(ctx, 'Mouse: move + target · Keys 1-5 actions · Space wait · H help · M campaign',
    BOARD_X + 4, H - 12, 11, P.dim);
}
function drawCampaign(ctx, state, ui) {
  rect(ctx, 0, 0, W, H, P.ink);
  text(ctx, 'SEAMLINE', 40, 48, 44, P.gold, 'left', true);
  text(ctx, 'Stitch three foes into one seam. Every hit lands three times. Shearers cut the thread.',
    40, 84, 16, P.paper);
  text(ctx, COUNTS.heroes + ' heroes · ' + COUNTS.enemyRanks + ' enemy ranks (8 kinds x 4) · ' +
    COUNTS.battles + ' battles (6 maps x 3 objectives) · ' + COUNTS.relics + ' relics · ' +
    COUNTS.terrain + ' terrain kinds', 40, 108, 13, P.dim);
  let x = 40;
  for (const hero of HEROES) {
    rect(ctx, x, 128, 228, 118, P.panel, hero.color);
    drawUnitShape(ctx, { ...hero, team: 'hero' }, x + 34, 162, 1.15);
    text(ctx, hero.name + ' · ' + hero.cls, x + 66, 150, 15, P.paper, 'left', true);
    text(ctx, 'HP ' + hero.hp + ' Move ' + hero.move + ' Range ' + hero.range + ' Dmg ' + hero.dmg,
      x + 66, 170, 11, P.dim);
    wrap(ctx, hero.special + ': ' + hero.specialText, x + 14, 196, 200, 11, P.dim, 14);
    x += 240;
  }
  text(ctx, 'CAMPAIGN: pick a map (relic draft after each win)', 40, 272, 14, P.paper, 'left', true);
  x = 40;
  MAPS.forEach((map, i) => {
    const unlocked = i <= (state.campaign?.unlocked ?? 0);
    rect(ctx, x, 292, 188, 92, unlocked ? P.panel2 : '#12172a', unlocked ? P.gold : P.line);
    text(ctx, (i + 1) + '. ' + map.name, x + 12, 312, 14, unlocked ? P.paper : P.dim, 'left', true);
    wrap(ctx, map.objective, x + 12, 334, 164, 11, P.dim, 14);
    text(ctx, map.foes.length + ' foes', x + 12, 368, 11, P.red, 'left', true);
    if (unlocked) ui.buttons.push({ x, y: 292, w: 188, h: 92, action: 'map', mapIdx: i });
    x += 200;
  });
  const relics = state.campaign?.relics || [];
  text(ctx, 'Relics held: ' + (relics.length
    ? relics.map((k) => (RELICS.find((r) => r.key === k) || {}).name).join(', ') : 'none yet, win a map'),
    40, 408, 12, P.gold);
  rect(ctx, 40, 428, 250, 36, '#5a4a12', P.gold);
  text(ctx, 'ENTER: next map', 165, 446, 14, P.gold, 'center', true);
  ui.buttons.push({ x: 40, y: 428, w: 250, h: 36, action: 'next' });
  rect(ctx, 310, 428, 250, 36, P.panel2, P.line);
  text(ctx, 'S: skirmish (seed)   E: endless waves', 435, 446, 13, P.paper, 'center', true);
  ui.buttons.push({ x: 310, y: 428, w: 250, h: 36, action: 'skirmish' });
  text(ctx, 'Enemy kinds: ' + ENEMIES.map((e) => e.name).join(' · '), 590, 446, 12, P.dim);
}
function drawEnd(ctx, state, ui) {
  drawBattle(ctx, state, ui, 0);
  ctx.fillStyle = 'rgba(8,10,18,0.82)'; ctx.fillRect(0, 0, W, H);
  const win = state.over === 'victory';
  text(ctx, win ? 'VICTORY' : 'DEFEAT', W / 2, 74, 52, win ? P.gold : P.red, 'center', true);
  text(ctx, state.mapName + ' · ' + state.objective, W / 2, 112, 16, P.paper, 'center');
  let y = 142;
  for (const [label, value] of campaignLedger(state)) {
    text(ctx, label, W / 2 - 220, y, 15, P.dim);
    text(ctx, String(value), W / 2 + 220, y, 15, P.paper, 'right', true);
    y += 22;
  }
  if (win && state.draft && state.draft.length) {
    text(ctx, 'RELIC DRAFT: pick 1 of 3 (keys 1-3)', W / 2, y + 12, 15, P.gold, 'center', true);
    let x = W / 2 - 360;
    state.draft.forEach((relic, i) => {
      rect(ctx, x, y + 28, 228, 72, P.panel2, P.gold);
      text(ctx, (i + 1) + '. ' + relic.name, x + 114, y + 48, 15, P.paper, 'center', true);
      wrap(ctx, relic.text, x + 16, y + 72, 196, 12, P.dim, 15);
      ui.buttons.push({ x, y: y + 28, w: 228, h: 72, action: 'relic', index: i });
      x += 246;
    });
  } else {
    rect(ctx, W / 2 - 160, y + 30, 320, 42, '#5a4a12', P.gold);
    text(ctx, win ? 'ENTER: campaign map' : 'ENTER: try again', W / 2, y + 51, 15, P.gold, 'center', true);
    ui.buttons.push({ x: W / 2 - 160, y: y + 30, w: 320, h: 42, action: 'again' });
  }
}
export function draw(ctx, state, ui, time = 0) {
  ui.buttons = [];
  if (state.screen === 'campaign') drawCampaign(ctx, state, ui);
  else if (state.screen === 'end') drawEnd(ctx, state, ui);
  else drawBattle(ctx, state, ui, time);
  if (state.help) {
    ctx.fillStyle = 'rgba(8,10,18,0.9)'; ctx.fillRect(240, 60, 800, 360);
    ctx.strokeStyle = P.gold; ctx.strokeRect(240, 60, 800, 360);
    text(ctx, 'HOW SEAMLINE WORKS', 640, 92, 24, P.gold, 'center', true);
    const lines = [
      'Turn order is by speed, shown on top. On a hero turn: move (blue), then one action.',
      '2 STITCH: add a foe to your seam (max 3, each within 4 tiles of the seam).',
      '1 STRIKE: damage travels the seam at 100% / 50% / 25% by hop. Preview is exact.',
      '3 PULL: drag every seamed foe toward you. Thorns, ember, walls and chasm edges hurt.',
      'Shearers telegraph SEVER beside a seam, then cut it next turn. Kill or pull away.',
      'Terrain: forest cover, hill range, shrine heal, ruins armor, bloom stitch, ice slide.',
      'Win maps, draft 1 of 3 relics from 24, clear all 6 maps and the Matriarch.',
      'Keys: 1-5 actions, Space wait, H help, M campaign, S skirmish, E endless.',
    ];
    lines.forEach((line, i) => text(ctx, line, 280, 132 + i * 34, 15, P.paper));
  }
}
export { previewSeamDamage, seamOwnerOf, manhattan };
