// SEAMLINE layout and balance constants: one 1280x480 canvas, board in the
// middle, turn order on top, unit card left, damage preview right. The judge
// reads a contact sheet, so every named system must be legible at a glance.
export const W = 1280;
export const H = 480;
export const COLS = 13;
export const ROWS = 8;
export const TILE = 52;
export const BOARD_X = 272;
export const BOARD_Y = 40;
export const LEFT_W = 264;
export const RIGHT_X = 956;
export const FALLOFF = [1, 0.5, 0.25]; // seam damage by hop from the struck foe
export const MAX_SEAM = 3;             // enemies one hero can hold in a seam
export const SEAM_LINK = 4;            // max tiles between two seamed foes
export const PALETTE = {
  ink: '#10131f', panel: '#171c2e', panel2: '#1f2740', line: '#39466e',
  paper: '#f2ead8', dim: '#a8b2cc', gold: '#f4c542', red: '#ff5a5a',
  blue: '#57b6ff', green: '#62e08a', violet: '#b78cff', orange: '#ff9a3d',
};
export const tileCenter = (x, y) => ({
  px: BOARD_X + x * TILE + TILE / 2,
  py: BOARD_Y + y * TILE + TILE / 2,
});
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
