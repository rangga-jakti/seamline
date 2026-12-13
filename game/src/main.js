// SEAMLINE entry point: screen state machine (campaign, battle, end),
// hero actions (move, strike, stitch, pull, special, wait), enemy timer,
// relic draft, skirmish seed and endless waves. Keyboard and mouse.
import { enemyAct, refreshIntents } from './ai.js';
import { sfx, ensureAudio } from './audio.js';
import { RELICS } from './data.js';
import { effectiveRange, hasLineOfSight, hitChance, manhattan, missReason, moveRange, unitAt } from './grid.js';
import { ACTION_KEYS, buttonAt, tileFromEvent } from './input.js';
import { draw } from './render.js';
import { stageShot } from './shots.js';
import { activeUnit, alive, checkEnd, endTurn, log, makeFoe, newBattle, objectiveIndexFor } from './state.js';
import { applyPull, applySeamDamage, canStitch, previewSeamDamage, pullPreview, seamOf, stitch } from './threads.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const ui = { buttons: [] };
let campaign = { unlocked: 0, relics: [], mapIdx: 0, clears: [0, 0, 0, 0, 0, 0] };
let state;
if (params.get('shot')) {
  state = stageShot(params.get('shot'), seed);
  if (state.campaign) campaign = state.campaign;
} else {
  state = newBattle(0, seed, []);
  state.screen = 'campaign';
  state.campaign = campaign;
}
let enemyTimer = 0;

function startMap(mapIdx, mode = 'campaign', wave = 1) {
  const objectiveIdx = objectiveIndexFor(mode, seed, wave, campaign.clears[mapIdx % 6] || 0, mapIdx);
  state = newBattle(mapIdx, seed + wave * 13, campaign.relics, mode, wave, objectiveIdx);
  state.campaign = campaign;
  campaign.mapIdx = mapIdx;
  refreshIntents(state);
  enemyTimer = 0;
}
function finishAction() {
  refreshIntents(state);
  if (checkEnd(state)) { onBattleEnd(); return; }
  endTurn(state);
  refreshIntents(state);
  if (checkEnd(state)) onBattleEnd();
}
function onBattleEnd() {
  if (state.over === 'victory') {
    sfx.win();
    campaign.unlocked = Math.max(campaign.unlocked, Math.min(5, state.mapIdx + 1));
    campaign.clears[state.mapIdx % 6] = (campaign.clears[state.mapIdx % 6] || 0) + 1;
    const pool = RELICS.filter((r) => !campaign.relics.includes(r.key));
    state.draft = [0, 1, 2].map((i) => pool[(seed + state.mapIdx * 7 + i * 5) % pool.length])
      .filter((r, i, arr) => arr.indexOf(r) === i);
  } else if (state.over === 'defeat') sfx.lose();
  else if (state.over === 'wave') {
    const wave = state.wave + 1;
    const heroesHp = alive(state, 'hero').map((h) => [h.id, h.hp]);
    const relics = campaign.relics;
    startMap((state.mapIdx + 1) % 6, 'endless', wave);
    for (const [id, hp] of heroesHp) {
      const hero = state.units.find((u) => u.id === id);
      if (hero) hero.hp = Math.min(hero.maxHp, hp + 6);
    }
    state.relics = relics;
    log(state, 'Endless wave ' + wave + ': enemy ranks rise. Heroes mend 6.');
  }
}
function heroStrike(hero, target, baseDmg = hero.dmg, label = null) {
  const chance = hitChance(state, hero, target);
  if (state.rng() * 100 > chance) {
    log(state, hero.name + ' misses ' + target.name + ': ' + missReason(state, hero, target) +
      ' (' + chance + '% to hit).');
    if (state.relics.includes('calm')) {
      for (const line of applySeamDamage(state, hero, target, 2, 'Calm Hands thread')) log(state, line);
    }
    return;
  }
  sfx.strike();
  const rows = previewSeamDamage(state, hero, target, baseDmg);
  if (rows.length > 1) sfx.seam();
  for (const line of applySeamDamage(state, hero, target, baseDmg,
    label || (hero.name + ' strikes ' + target.name))) log(state, line);
}
function doSpecial(hero, tile) {
  const target = tile ? unitAt(state, tile.x, tile.y) : null;
  if (hero.id === 'mira') {
    if (!seamOf(state, hero.id).length) { log(state, 'Yank needs a seam first: stitch a foe.'); return false; }
    sfx.pull();
    for (const line of applyPull(state, hero, 2)) log(state, line);
    return true;
  }
  if (hero.id === 'kael') {
    const foes = alive(state, 'foe').filter((f) => manhattan(hero, f) <= 1);
    if (!foes.length) { log(state, 'Cleave needs an adjacent foe.'); return false; }
    for (const foe of foes) if (foe.hp > 0) heroStrike(hero, foe, hero.dmg - 2, 'Kael cleaves ' + foe.name);
    return true;
  }
  if (!target) { log(state, hero.special + ': click a target.'); return false; }
  if (hero.id === 'wren') {
    if (target.team !== 'foe') return false;
    const why = stitch(state, hero, target);
    if (why) { log(state, 'Cannot stitch: ' + why + '.'); return false; }
    sfx.stitch();
    log(state, 'Wren twin-stitches ' + target.name + '. Stitch one more foe.');
    state.twinLeft = (state.twinLeft || 0) + 1;
    if (state.twinLeft >= 2) { state.twinLeft = 0; return true; }
    return 'stay';
  }
  if (hero.id === 'sora') {
    if (target.team !== 'foe' || manhattan(hero, target) > effectiveRange(state, hero)) return false;
    heroStrike(hero, target, hero.dmg, 'Sora pierces ' + target.name);
    const dx = Math.sign(target.x - hero.x); const dy = Math.sign(target.y - hero.y);
    const behind = unitAt(state, target.x + dx, target.y + dy);
    if (behind && behind.team === 'foe' && behind.hp > 0) {
      heroStrike(hero, behind, hero.dmg - 3, 'Pierce carries into ' + behind.name);
    }
    return true;
  }
  if (hero.id === 'ilya') {
    if (target.team !== 'hero') { log(state, 'Mend: click an ally.'); return false; }
    const heal = 9 + (state.relics.includes('heal') ? 3 : 0);
    target.hp = Math.min(target.maxHp, target.hp + heal);
    sfx.heal();
    log(state, 'Ilya mends ' + target.name + ' for ' + heal + '.');
    const near = alive(state, 'foe').find((f) => manhattan(target, f) <= 2 && !canStitch(state, hero, f));
    if (near) { stitch(state, hero, near); log(state, 'Mend knot stitches ' + near.name + ' too.'); }
    return true;
  }
  return false;
}
function heroAction(hero, tile) {
  const mode = state.mode2;
  if (mode === 'wait') { log(state, hero.name + ' waits, thread taut.'); finishAction(); return; }
  if (mode === 'pull') {
    if (!seamOf(state, hero.id).length) { log(state, 'Pull needs a seam: stitch a foe first (2).'); return; }
    sfx.pull();
    for (const line of applyPull(state, hero, 1)) log(state, line);
    finishAction(); return;
  }
  if (mode === 'special') {
    const done = doSpecial(hero, tile);
    if (done === true) finishAction();
    return;
  }
  if (!tile) return;
  const target = unitAt(state, tile.x, tile.y);
  if (mode === 'stitch') {
    if (!target || target.team !== 'foe') { log(state, 'Stitch: click a foe in gold range.'); return; }
    const why = stitch(state, hero, target);
    if (why) { log(state, 'Cannot stitch ' + target.name + ': ' + why + '.'); return; }
    sfx.stitch();
    log(state, hero.name + ' stitches ' + target.name + ' into the seam (' +
      seamOf(state, hero.id).length + '/3). Hit one, all bleed.');
    finishAction(); return;
  }
  // strike
  if (!target || target.team !== 'foe') { log(state, 'Strike: click a foe in red range.'); return; }
  if (manhattan(hero, target) > effectiveRange(state, hero)) {
    log(state, target.name + ' is out of range ' + effectiveRange(state, hero) + '.'); return;
  }
  if (!hasLineOfSight(state, hero, target)) { log(state, 'No line of sight: a wall blocks the shot.'); return; }
  heroStrike(hero, target);
  finishAction();
}
function updatePreview(tile) {
  state.preview = null; state.pullRows = null;
  const active = activeUnit(state);
  if (!active || active.team !== 'hero' || state.screen !== 'battle') return;
  if (state.mode2 === 'pull' || (state.mode2 === 'special' && active.id === 'mira')) {
    state.pullRows = pullPreview(state, active, state.mode2 === 'special' ? 2 : 1);
    return;
  }
  if (!tile) return;
  const target = unitAt(state, tile.x, tile.y);
  if (target && target.team === 'foe' && (state.mode2 === 'strike' || state.mode2 === 'special')) {
    state.preview = previewSeamDamage(state, active, target, active.dmg);
    state.previewHit = hitChance(state, active, target);
  }
}
canvas.addEventListener('mousemove', (event) => {
  if (params.get('shot')) return; // staged scene stays exactly as staged
  const { tile } = tileFromEvent(canvas, event);
  state.hover = tile;
  updatePreview(tile);
});
canvas.addEventListener('click', (event) => {
  if (params.get('shot')) return;
  ensureAudio();
  const { px, py, tile } = tileFromEvent(canvas, event);
  const button = buttonAt(ui, px, py);
  if (button) {
    if (button.action === 'mode') {
      state.mode2 = button.mode; state.phase = 'action'; updatePreview(state.hover);
      if (button.mode === 'wait') { const a = activeUnit(state); if (a) heroAction(a, null); }
      if (button.mode === 'pull') updatePreview(null);
    } else if (button.action === 'map') startMap(button.mapIdx);
    else if (button.action === 'next') startMap(Math.min(5, campaign.unlocked));
    else if (button.action === 'skirmish') startMap(seed % 6, 'skirmish');
    else if (button.action === 'again') { state.screen = 'campaign'; state.campaign = campaign; state.over = null; }
    else if (button.action === 'relic') pickRelic(button.index);
    return;
  }
  if (state.screen !== 'battle' || state.over) return;
  const active = activeUnit(state);
  if (!active || active.team !== 'hero' || !tile) return;
  if (state.phase === 'move') {
    const { dist } = moveRange(state, active);
    if (dist.has(tile.x + ',' + tile.y)) {
      active.x = tile.x; active.y = tile.y;
      state.phase = 'action';
      refreshIntents(state);
      log(state, active.name + ' moves. Now strike, stitch, pull, special or wait.');
      updatePreview(tile);
      return;
    }
    state.phase = 'action';
  }
  heroAction(active, tile);
});
function pickRelic(index) {
  const relic = state.draft && state.draft[index];
  if (!relic) return;
  campaign.relics.push(relic.key);
  log(state, 'Relic taken: ' + relic.name + ' (' + relic.text + ').');
  state.draft = null;
  state.screen = 'campaign'; state.campaign = campaign; state.over = null;
}
window.addEventListener('keydown', (event) => {
  ensureAudio();
  const k = event.key.toLowerCase();
  if (k === 'h') { state.help = !state.help; return; }
  if (state.screen === 'campaign') {
    if (k === 'enter') startMap(Math.min(5, campaign.unlocked));
    if (k === 's') startMap(seed % 6, 'skirmish');
    if (k === 'e') startMap(0, 'endless', 1);
    return;
  }
  if (state.screen === 'end') {
    if (state.draft && ['1', '2', '3'].includes(k)) pickRelic(Number(k) - 1);
    else if (k === 'enter') { state.screen = 'campaign'; state.campaign = campaign; state.over = null; }
    return;
  }
  if (k === 'm') { state.screen = 'campaign'; state.campaign = campaign; return; }
  const active = activeUnit(state);
  if (!active || active.team !== 'hero') return;
  if (ACTION_KEYS[k]) {
    state.mode2 = ACTION_KEYS[k]; state.phase = 'action';
    if (state.mode2 === 'wait') heroAction(active, null);
    else updatePreview(state.hover);
  }
  if (k === ' ') { event.preventDefault(); heroAction(active, null); }
  const arrows = { arrowup: [0, -1], arrowdown: [0, 1], arrowleft: [-1, 0], arrowright: [1, 0] };
  if (arrows[k] && state.phase === 'move') {
    const [dx, dy] = arrows[k];
    const nx = active.x + dx; const ny = active.y + dy;
    const { dist } = moveRange(state, active);
    if (dist.has(nx + ',' + ny)) { active.x = nx; active.y = ny; state.phase = 'action'; refreshIntents(state); }
  }
});
function frame(time) {
  for (const f of state.floaters) f.t += 0.016;
  state.floaters = state.floaters.filter((f) => f.t < 1.4);
  if (state.screen === 'battle' && !state.over && !params.get('shot')) {
    const active = activeUnit(state);
    if (active && active.team === 'foe') {
      enemyTimer += 16;
      if (enemyTimer > 700) {
        enemyTimer = 0;
        for (const line of enemyAct(state, active)) log(state, line);
        if (active.intent && active.intent.kind === 'sever') sfx.sever();
        finishAction();
      }
    } else enemyTimer = 0;
  }
  draw(ctx, state, ui, params.get('shot') ? 0 : time);
  const active = activeUnit(state);
  document.getElementById('status').textContent =
    'SEAMLINE ' + state.mapName + ' round ' + state.round +
    (active ? ', ' + active.name + ' to act' : '') +
    ', ' + alive(state, 'foe').length + ' foes left.';
  requestAnimationFrame(frame);
}
refreshIntents(state);
requestAnimationFrame(frame);
window.__seamline = { get state() { return state; }, startMap, heroAction, makeFoe };
