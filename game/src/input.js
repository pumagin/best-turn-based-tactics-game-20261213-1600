// Input for Ember Banner: mouse, touch and keyboard, translated into
// board tiles and commands. The canvas is fixed at 1280x720 internally
// and scaled by CSS, so every event is mapped back through the rect.

import { VIEW_W, VIEW_H, pixelToTile } from './render.js';

export function attachInput(canvas, handlers) {
  const toView = (event) => {
    const rect = canvas.getBoundingClientRect();
    const clientX = event.touches ? event.touches[0].clientX : event.clientX;
    const clientY = event.touches ? event.touches[0].clientY : event.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * VIEW_W,
      y: ((clientY - rect.top) / rect.height) * VIEW_H,
    };
  };

  canvas.addEventListener('pointermove', (event) => {
    const p = toView(event);
    handlers.onHover(p, pixelToTile(p.x, p.y));
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toView(event);
    handlers.onPress(p, pixelToTile(p.x, p.y), event.button);
  });
  canvas.addEventListener('pointerleave', () => handlers.onHover(null, null));
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    const key = event.key;
    if ([' ', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(key)) {
      event.preventDefault();
    }
    handlers.onKey(key, event);
  });
}
