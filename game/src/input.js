// Emberfall Deck — mouse and keyboard input.
// One clear job: turn pointer/key events into game actions by reading the
// hotspots render.js builds each frame. It never draws anything itself.
import { SCREEN } from './config.js';

export function attachInput(canvas, game) {
  canvas.addEventListener('mousemove', (e) => {
    const pos = canvasPosition(canvas, e);
    game.hover = findHotspot(game, pos.x, pos.y);
    game.mouse = pos;
  });
  canvas.addEventListener('mouseleave', () => {
    game.hover = null;
  });
  canvas.addEventListener('click', (e) => {
    const pos = canvasPosition(canvas, e);
    const hit = findHotspot(game, pos.x, pos.y);
    if (hit) game.actions.handleClick(hit);
  });
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    game.actions.handleKey(e.key);
  });
}

function canvasPosition(canvas, e) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return {
    x: (e.clientX - rect.left) * scaleX,
    y: (e.clientY - rect.top) * scaleY,
  };
}

function findHotspot(game, x, y) {
  // Last hotspot wins: later draws sit on top of earlier ones.
  for (let i = game.hotspots.length - 1; i >= 0; i--) {
    const h = game.hotspots[i];
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h;
  }
  return null;
}

export function hotspotAt(game, x, y) {
  return findHotspot(game, x, y);
}
