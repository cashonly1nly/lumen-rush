// Lumen Rush — keyboard and mouse input. Tracks held keys, the mouse position in
// logical game coordinates, and one-shot presses (Enter, R, P, M) the state
// machine consumes once per frame.
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseDown = false;
    this.mouseSeen = false;
    this.onFirstGesture = null;
    this._gestureFired = false;

    window.addEventListener('keydown', (event) => {
      if (event.repeat) return;
      this.keys.add(event.code);
      this.pressed.add(event.code);
      this._gesture();
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseDown = false;
    });
    canvas.addEventListener('mousemove', (event) => {
      const pos = this._toLogical(event.clientX, event.clientY);
      this.mouseX = pos.x;
      this.mouseY = pos.y;
      this.mouseSeen = true;
    });
    canvas.addEventListener('mousedown', (event) => {
      if (event.button !== 0) return;
      const pos = this._toLogical(event.clientX, event.clientY);
      this.mouseX = pos.x;
      this.mouseY = pos.y;
      this.mouseSeen = true;
      this.mouseDown = true;
      this._gesture();
    });
    window.addEventListener('mouseup', (event) => {
      if (event.button === 0) this.mouseDown = false;
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  _gesture() {
    if (!this._gestureFired) {
      this._gestureFired = true;
      if (this.onFirstGesture) this.onFirstGesture();
    }
  }

  _toLogical(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    return { x: (clientX - rect.left) * scaleX, y: (clientY - rect.top) * scaleY };
  }

  /** Held this frame: WASD or arrows give a -1..1 move vector. */
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.SQRT2;
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  get firing() {
    return this.mouseDown || this.keys.has('Space');
  }

  get dashing() {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  /** True once for a key pressed since the last frame; call at the end of the frame. */
  wasPressed(code) {
    return this.pressed.has(code);
  }

  endFrame() {
    this.pressed.clear();
  }
}
