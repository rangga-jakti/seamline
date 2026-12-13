// Enemy intent and turns. Intents are shown above every foe before it acts:
// a sword with its damage, or a red SEVER telegraph from a Shearer standing
// beside a seamed foe. Kill it, pull the seam away, or lose the thread.
import { effectiveRange, hasLineOfSight, manhattan, moveRange } from './grid.js';
import { alive, log } from './state.js';
import { seamOwnerOf, severSeam } from './threads.js';

export function nearestHero(state, foe) {
  return alive(state, 'hero').sort((a, b) => manhattan(foe, a) - manhattan(foe, b))[0] || null;
}
export function shearTarget(state, foe) {
  if (foe.kind !== 'shear') return null;
  for (const [heroId, ids] of Object.entries(state.seams)) {
    if (!ids.length) continue;
    const beside = ids.some((id) => {
      const u = state.units.find((v) => v.id === id);
      return u && u.hp > 0 && manhattan(foe, u) <= 1;
    });
    if (beside) return heroId;
  }
  return null;
}
export function refreshIntents(state) {
  for (const foe of alive(state, 'foe')) {
    const heroId = shearTarget(state, foe);
    if (heroId) {
      const owner = state.units.find((u) => u.id === heroId);
      foe.intent = { kind: 'sever', heroId, text: 'SEVER ' + (owner ? owner.name : '') + ' seam' };
    } else {
      const hero = nearestHero(state, foe);
      foe.intent = hero ? { kind: 'hit', text: 'hits ' + hero.name + ' for ' + foe.dmg } : null;
    }
  }
}
function stepToward(state, foe, target) {
  const { dist } = moveRange(state, foe);
  let best = { x: foe.x, y: foe.y };
  let bestScore = manhattan(foe, target) * 10;
  for (const k of dist.keys()) {
    const [x, y] = k.split(',').map(Number);
    const inRange = manhattan({ x, y }, target) <= effectiveRange(state, { ...foe, x, y });
    const score = manhattan({ x, y }, target) * 10 - (inRange ? 100 : 0);
    if (score < bestScore) { bestScore = score; best = { x, y }; }
  }
  foe.x = best.x; foe.y = best.y;
}
// One enemy activation. Returns log lines; the caller animates the pause.
export function enemyAct(state, foe) {
  const lines = [];
  const heroId = shearTarget(state, foe);
  if (foe.telegraph && heroId === foe.telegraph) {
    if (state.relics.includes('guard') && !state.guardUsed) {
      state.guardUsed = true;
      lines.push(foe.name + ' cuts, but the Shear Guard holds the seam.');
    } else {
      const cut = severSeam(state, heroId);
      state.stats.severs++;
      const owner = state.units.find((u) => u.id === heroId);
      lines.push(foe.name + ' SEVERS ' + (owner ? owner.name : '') + "'s seam: " + cut + ' foes unstitched.');
    }
    foe.telegraph = null;
    refreshIntents(state);
    return lines;
  }
  foe.telegraph = null;
  if (heroId) {
    foe.telegraph = heroId;
    const owner = state.units.find((u) => u.id === heroId);
    lines.push(foe.name + ' raises its blades over ' + (owner ? owner.name : '') + "'s seam: SEVER next turn.");
    refreshIntents(state);
    return lines;
  }
  const hero = nearestHero(state, foe);
  if (!hero) return lines;
  if (manhattan(foe, hero) > effectiveRange(state, foe) || !hasLineOfSight(state, foe, hero)) {
    stepToward(state, foe, hero);
  }
  const afterShear = shearTarget(state, foe);
  if (afterShear) {
    foe.telegraph = afterShear;
    lines.push(foe.name + ' slides beside a seam, blades up: SEVER next turn.');
  } else if (manhattan(foe, hero) <= effectiveRange(state, foe) && hasLineOfSight(state, foe, hero)) {
    const armor = hero.team === 'hero' && state.relics.includes('armor') ? 1 : 0;
    const dmg = Math.max(0, foe.dmg - armor);
    hero.hp -= dmg;
    state.floaters.push({ x: hero.x, y: hero.y, text: '-' + dmg, color: '#ff5a5a', t: 0 });
    lines.push(foe.name + ' hits ' + hero.name + ' for ' + dmg + (hero.hp <= 0 ? ': ' + hero.name + ' falls.' : '.'));
    if (hero.hp <= 0) { hero.dead = true; severSeam(state, hero.id); }
  } else {
    lines.push(foe.name + ' closes in on ' + hero.name + '.');
  }
  refreshIntents(state);
  return lines;
}
export function seamedCount(state) {
  return Object.values(state.seams).reduce((n, ids) => n + ids.length, 0);
}
export { seamOwnerOf, log };
