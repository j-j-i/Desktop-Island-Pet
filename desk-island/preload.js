// Option/Alt + drag anywhere on the island moves the whole window.
// Runs before the world page's own handlers (capture phase), so the world doesn't turn while moving.
const { ipcRenderer } = require('electron');

window.addEventListener('DOMContentLoaded', () => {
  let moving = null;
  window.addEventListener('pointerdown', (e) => {
    if (!e.altKey || e.button !== 0) return;
    e.stopImmediatePropagation(); e.preventDefault();
    moving = { x: e.screenX, y: e.screenY, id: e.pointerId, el: e.target };
    try { e.target.setPointerCapture(e.pointerId); } catch {}
    document.documentElement.style.cursor = 'move';
  }, true);
  window.addEventListener('pointermove', (e) => {
    if (!moving) return;
    e.stopImmediatePropagation();
    const dx = e.screenX - moving.x, dy = e.screenY - moving.y;
    if (dx || dy) { ipcRenderer.send('desk:move-by', dx, dy); moving.x = e.screenX; moving.y = e.screenY; }
  }, true);
  const end = (e) => {
    if (!moving) return;
    e.stopImmediatePropagation();
    try { moving.el.releasePointerCapture(moving.id); } catch {}
    moving = null;
    document.documentElement.style.cursor = '';
    ipcRenderer.send('desk:move-end');
  };
  window.addEventListener('pointerup', end, true);
  window.addEventListener('pointercancel', end, true);
});
