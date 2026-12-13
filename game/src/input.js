// Pointer and keyboard mapping: canvas pixels to board tiles and buttons.
import { BOARD_X, BOARD_Y, TILE, inBoard } from './config.js';

export function tileFromEvent(canvas, event) {
  const box = canvas.getBoundingClientRect();
  const px = (event.clientX - box.left) * (canvas.width / box.width);
  const py = (event.clientY - box.top) * (canvas.height / box.height);
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  return { px, py, tile: inBoard(x, y) ? { x, y } : null };
}
export function buttonAt(ui, px, py) {
  return ui.buttons.find((b) => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) || null;
}
export const ACTION_KEYS = { 1: 'strike', 2: 'stitch', 3: 'pull', 4: 'special', 5: 'wait' };
