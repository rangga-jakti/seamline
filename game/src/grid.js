// Board geometry: terrain lookup, Dijkstra move range with terrain costs,
// line of sight, and attack range rings. Pure functions, no DOM.
import { COLS, ROWS, inBoard } from './config.js';
import { TERRAIN } from './data.js';

export const key = (x, y) => x + ',' + y;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export function terrainAt(state, x, y) {
  if (!inBoard(x, y)) return TERRAIN['#'];
  return TERRAIN[state.rows[y][x]] || TERRAIN['.'];
}
export function unitAt(state, x, y) {
  return state.units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
}
export function moveRange(state, unit) {
  const dist = new Map([[key(unit.x, unit.y), 0]]);
  const prev = new Map();
  const queue = [{ x: unit.x, y: unit.y, d: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.d - b.d);
    const cur = queue.shift();
    if (cur.d > dist.get(key(cur.x, cur.y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx; const ny = cur.y + dy;
      if (!inBoard(nx, ny)) continue;
      const t = terrainAt(state, nx, ny);
      if (t.block) continue;
      const occ = unitAt(state, nx, ny);
      if (occ && occ.team !== unit.team) continue;
      let cost = t.cost;
      if (state.relics.includes('terrain') && unit.team === 'hero') cost = 1;
      const nd = cur.d + cost;
      if (nd > unit.move) continue;
      if (nd < (dist.get(key(nx, ny)) ?? 99)) {
        dist.set(key(nx, ny), nd);
        prev.set(key(nx, ny), key(cur.x, cur.y));
        queue.push({ x: nx, y: ny, d: nd });
      }
    }
  }
  for (const k of [...dist.keys()]) {
    const [x, y] = k.split(',').map(Number);
    const occ = unitAt(state, x, y);
    if (occ && occ !== unit) dist.delete(k);
  }
  return { dist, prev };
}
export function pathTo(range, unit, x, y) {
  const path = [];
  let k = key(x, y);
  while (k && k !== key(unit.x, unit.y)) {
    const [px, py] = k.split(',').map(Number);
    path.unshift({ x: px, y: py });
    k = range.prev.get(k);
  }
  return path;
}
export function hasLineOfSight(state, a, b) {
  let x = a.x; let y = a.y;
  const dx = Math.abs(b.x - a.x); const dy = Math.abs(b.y - a.y);
  const sx = a.x < b.x ? 1 : -1; const sy = a.y < b.y ? 1 : -1;
  let err = dx - dy; let guard = 0;
  while ((x !== b.x || y !== b.y) && guard++ < 40) {
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
    if ((x !== b.x || y !== b.y) && terrainAt(state, x, y).block) return false;
  }
  return true;
}
export function rangeTiles(state, unit, range) {
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (manhattan(unit, { x, y }) <= range && manhattan(unit, { x, y }) > 0) tiles.push({ x, y });
  }
  return tiles;
}
export function effectiveRange(state, unit) {
  return unit.range + (terrainAt(state, unit.x, unit.y).high ? 1 : 0);
}
export function hitChance(state, attacker, target) {
  let chance = 90;
  const t = terrainAt(state, target.x, target.y);
  if (t.cover) chance -= t.cover;
  if (terrainAt(state, attacker.x, attacker.y).high) chance += 10;
  if (attacker.team === 'hero' && state.relics.includes('hit')) chance += 10;
  return Math.max(35, Math.min(100, chance));
}
export function missReason(state, attacker, target) {
  if (terrainAt(state, target.x, target.y).cover) return 'forest cover';
  if (manhattan(attacker, target) >= 4) return 'long shot';
  return 'the foe slipped the thread';
}
