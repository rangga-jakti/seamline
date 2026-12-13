// The seam graph: each hero owns one seam, a chain of up to 3 stitched foes.
// Strike one and the damage travels the thread at 100/50/25 percent by hop.
// Pull drags the whole chain toward the owner. A Shearer severs it. Preview
// and execution share one pure function, so the numbers never lie.
import { FALLOFF, MAX_SEAM, SEAM_LINK } from './config.js';
import { manhattan, terrainAt, unitAt } from './grid.js';

export const seamOf = (state, heroId) => state.seams[heroId] || [];
export function seamOwnerOf(state, enemyId) {
  for (const [heroId, ids] of Object.entries(state.seams)) {
    if (ids.includes(enemyId)) return heroId;
  }
  return null;
}
export const maxSeam = (state) => (state.relics.includes('wide') ? MAX_SEAM + 1 : MAX_SEAM);
export function stitchRangeOf(state, hero) {
  let r = hero.stitch + (state.relics.includes('stitch') ? 1 : 0);
  if (state.rows[hero.y][hero.x] === 'b') r += 1;
  return r;
}
export function canStitch(state, hero, foe) {
  if (foe.team !== 'foe' || foe.hp <= 0) return 'not a foe';
  if (seamOwnerOf(state, foe.id)) return 'already seamed';
  const seam = seamOf(state, hero.id);
  if (seam.length >= maxSeam(state)) return 'seam full: pull or strike';
  if (!seam.length && manhattan(hero, foe) > stitchRangeOf(state, hero)) {
    return 'out of stitch range';
  }
  if (seam.length) {
    const near = seam.some((id) => {
      const u = state.units.find((v) => v.id === id);
      return u && manhattan(u, foe) <= SEAM_LINK;
    });
    if (!near) return 'too far from the seam (max 4)';
  }
  return null;
}
export function stitch(state, hero, foe) {
  const why = canStitch(state, hero, foe);
  if (why) return why;
  (state.seams[hero.id] ||= []).push(foe.id);
  state.stats.stitches++;
  return null;
}
export function falloffFor(state, hop) {
  if (state.relics.includes('falloff')) return [1, 0.75, 0.5, 0.25][hop] ?? 0.25;
  return FALLOFF[hop] ?? 0.25;
}
export function armorOf(state, unit) {
  let armor = unit.armor || 0;
  armor += terrainAt(state, unit.x, unit.y).armor || 0;
  if (unit.team === 'hero' && state.relics.includes('armor')) armor += 1;
  return armor;
}
// Pure preview: [{unit, dmg, kills, hop}] for a strike of baseDmg on target.
export function previewSeamDamage(state, attacker, target, baseDmg) {
  const ownerId = seamOwnerOf(state, target.id);
  const pierce = attacker.team === 'hero' && state.relics.includes('pierce') ? 1 : 0;
  const hit = (unit, hop) => {
    const raw = Math.ceil(baseDmg * falloffFor(state, hop));
    const dmg = Math.max(0, raw - Math.max(0, armorOf(state, unit) - pierce));
    return { unit, dmg, kills: dmg >= unit.hp, hop };
  };
  if (!ownerId) return [hit(target, 0)];
  const chain = seamOf(state, ownerId)
    .map((id) => state.units.find((u) => u.id === id))
    .filter((u) => u && u.hp > 0);
  const at = chain.findIndex((u) => u.id === target.id);
  return chain
    .map((unit, i) => hit(unit, Math.abs(i - at)))
    .sort((a, b) => a.hop - b.hop);
}
export function removeFromSeams(state, unitId) {
  for (const heroId of Object.keys(state.seams)) {
    state.seams[heroId] = state.seams[heroId].filter((id) => id !== unitId);
  }
}
// Applies a preview exactly as shown. Returns log lines.
export function applySeamDamage(state, attacker, target, baseDmg, label) {
  const rows = previewSeamDamage(state, attacker, target, baseDmg);
  const lines = [];
  for (const row of rows) {
    row.unit.hp -= row.dmg;
    state.floaters.push({ x: row.unit.x, y: row.unit.y, text: '-' + row.dmg, color: row.kills ? '#ff5a5a' : '#f2ead8', t: 0 });
    if (row.hop > 0 && row.dmg > 0) state.stats.seamDamage += row.dmg;
    if (row.dmg > 0) state.stats.damage += row.dmg;
  }
  for (const row of rows) {
    if (row.unit.hp <= 0 && !row.unit.dead) {
      row.unit.dead = true;
      removeFromSeams(state, row.unit.id);
      state.stats.kills++;
      if (row.hop > 0) state.stats.seamKills++;
      lines.push(row.unit.name + ' dies' + (row.hop ? ' through the seam' : '') + '.');
      const ownerId = seamOwnerOf(state, target.id);
      if (state.relics.includes('golden') && ownerId) {
        const owner = state.units.find((u) => u.id === ownerId);
        if (owner && owner.hp > 0) owner.hp = Math.min(owner.maxHp, owner.hp + 2);
      }
    }
  }
  const shown = rows.map((r) => r.unit.name + ' -' + r.dmg).join(', ');
  lines.unshift(label + ': ' + shown + (rows.length > 1 ? ' (seam carried it)' : ''));
  return lines;
}
// Where a pull would drag each seamed foe, and what it would cost them.
// Deterministic: step toward the owner, x first, stop on crash.
export function pullPreview(state, hero, power = 1) {
  const rows = [];
  const taken = new Set(state.units.filter((u) => u.hp > 0).map((u) => u.x + ',' + u.y));
  for (const id of seamOf(state, hero.id)) {
    const foe = state.units.find((u) => u.id === id);
    if (!foe || foe.hp <= 0) continue;
    taken.delete(foe.x + ',' + foe.y);
    let { x, y } = foe; let dmg = state.relics.includes('taut') ? 2 : 0; let crashed = false;
    const steps = power + (state.rows[y][x] === 'i' ? 1 : 0);
    for (let s = 0; s < steps; s++) {
      const dx = Math.sign(hero.x - x); const dy = Math.sign(hero.y - y);
      const tries = Math.abs(hero.x - x) >= Math.abs(hero.y - y)
        ? [[x + dx, y], [x, y + dy]] : [[x, y + dy], [x + dx, y]];
      let moved = false;
      for (const [nx, ny] of tries) {
        if (nx === x && ny === y) continue;
        const t = terrainAt(state, nx, ny);
        if (t.block) {
          dmg += state.rows[ny]?.[nx] === 'c' ? 8 : 3 + (state.relics.includes('crash') ? 2 : 0);
          crashed = true; moved = true; break;
        }
        if (taken.has(nx + ',' + ny)) {
          dmg += 3 + (state.relics.includes('crash') ? 2 : 0);
          crashed = true; moved = true; break;
        }
        x = nx; y = ny; moved = true;
        dmg += t.hurt || 0;
        break;
      }
      if (!moved || crashed) break;
    }
    taken.add(x + ',' + y);
    rows.push({ foe, fromX: foe.x, fromY: foe.y, toX: x, toY: y, dmg, kills: dmg >= foe.hp, crashed });
  }
  return rows;
}
export function applyPull(state, hero, power = 1) {
  const rows = pullPreview(state, hero, power);
  const lines = [];
  for (const row of rows) {
    row.foe.x = row.toX; row.foe.y = row.toY;
    if (row.dmg > 0) {
      row.foe.hp -= row.dmg;
      state.floaters.push({ x: row.toX, y: row.toY, text: '-' + row.dmg, color: '#ff9a3d', t: 0 });
      state.stats.pullDamage += row.dmg;
    }
  }
  for (const row of rows) {
    if (row.foe.hp <= 0 && !row.foe.dead) {
      row.foe.dead = true;
      removeFromSeams(state, row.foe.id);
      state.stats.kills++; state.stats.pullKills++;
      lines.push(row.foe.name + ' dies on the pull.');
    }
  }
  if (rows.length) {
    lines.unshift(hero.name + ' pulls the seam: ' +
      rows.map((r) => r.foe.name + ' -' + r.dmg).join(', ') + '.');
  }
  return lines;
}
export function severSeam(state, heroId) {
  const ids = seamOf(state, heroId);
  state.seams[heroId] = [];
  return ids.length;
}
export { unitAt };
