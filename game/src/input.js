// Keyboard and mouse input. Arrows / A,D bank; arrows pitch (flight-style:
// pull back to climb, push to descend, I inverts); W/S work the throttle;
// F holds flaps; dragging the mouse steers like a yoke.
export function createInput(canvas, hooks) {
  const keys = new Set();
  const input = { roll: 0, pitch: 0, throttle: 0, flaps: false };
  let inverted = false;
  let drag = null;

  const down = (code) => keys.has(code);

  window.addEventListener('keydown', (event) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Enter') hooks.onConfirm();
    if (event.code === 'KeyR') hooks.onRestart();
    if (event.code === 'KeyP' || event.code === 'Escape') hooks.onPause();
    if (event.code === 'KeyM') hooks.onMute();
    if (event.code === 'KeyI') inverted = !inverted;
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width * 1280;
    const y = (event.clientY - rect.top) / rect.height * 800;
    hooks.onClick(x, y);
    drag = { x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!drag) return;
    drag.dx = (event.clientX - drag.x) / 130;
    drag.dy = (event.clientY - drag.y) / 130;
  });
  const endDrag = () => { drag = null; };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  function poll() {
    let roll = 0, pitch = 0, throttle = 0;
    if (down('ArrowLeft') || down('KeyA')) roll -= 1;
    if (down('ArrowRight') || down('KeyD')) roll += 1;
    // Pull back (ArrowDown) climbs, push (ArrowUp) descends — like a stick.
    if (down('ArrowDown')) pitch += 1;
    if (down('ArrowUp')) pitch -= 1;
    if (inverted) pitch = -pitch;
    if (down('KeyW') || down('ShiftLeft') || down('ShiftRight')) throttle += 1;
    if (down('KeyS') || down('ControlLeft') || down('ControlRight')) throttle -= 1;
    if (drag && (drag.dx || drag.dy)) {
      roll += Math.max(-1, Math.min(1, drag.dx || 0));
      pitch += Math.max(-1, Math.min(1, (drag.dy || 0) * (inverted ? -1 : 1)));
    }
    input.roll = Math.max(-1, Math.min(1, roll));
    input.pitch = Math.max(-1, Math.min(1, pitch));
    input.throttle = throttle;
    input.flaps = down('KeyF') || down('Space');
    return input;
  }

  return { poll, isInverted: () => inverted };
}
