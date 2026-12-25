// Keyboard, mouse (pointer lock with drag fallback) and optional touch input.
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();   // keys that went down this frame
    this.mouse = { dx: 0, dy: 0, wheel: 0, click: false };
    this.locked = false;
    this.dragging = false;
    this.enabled = false;       // true only during gameplay
    this.onUnlock = null;

    addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('mousedown', (e) => {
      if (!this.enabled || e.button !== 0) return;
      if (!this.locked) { this.lock(); this.dragging = true; this.dragDist = 0; } else this.mouse.click = true;
    });
    addEventListener('mouseup', () => {
      if (this.dragging && !this.locked && this.dragDist < 5) this.mouse.click = true;
      this.dragging = false;
    });
    addEventListener('mousemove', (e) => {
      if (this.locked || this.dragging) {
        this.mouse.dx += e.movementX; this.mouse.dy += e.movementY;
        this.dragDist += Math.abs(e.movementX) + Math.abs(e.movementY);
      }
    });
    canvas.addEventListener('wheel', (e) => { this.mouse.wheel += Math.sign(e.deltaY); }, { passive: true });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === canvas;
      if (was && !this.locked && !this.releasing) this.onUnlock?.();
      this.releasing = false;
      // a lock request that resolves after a menu opened is released immediately
      if (this.locked && !this.enabled) this.unlock();
    });
    if ('ontouchstart' in window) this.initTouch();
  }

  lock() {
    try { this.canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* drag-to-look still works */ }
  }
  unlock() {
    if (document.pointerLockElement === this.canvas) { this.releasing = true; document.exitPointerLock(); }
  }
  down(...codes) { return codes.some((c) => this.keys.has(c)); }
  hit(code) { return this.pressed.has(code); }
  endFrame() {
    this.pressed.clear();
    this.mouse.dx = this.mouse.dy = this.mouse.wheel = 0;
    this.mouse.click = false;
  }

  /** Minimal virtual joystick + buttons so touch devices can be supported later. */
  initTouch() {
    const wrap = document.createElement('div');
    wrap.id = 'touch';
    wrap.innerHTML = '<div id="stick"><i></i></div><div id="tbtns"></div>';
    document.body.appendChild(wrap);
    for (const [label, code] of [['Jump', 'Space'], ['Use', 'KeyE'], ['Ride', 'KeyF'], ['Menu', 'Escape']]) {
      const b = document.createElement('button');
      b.textContent = label;
      b.ontouchstart = (e) => { e.preventDefault(); this.pressed.add(code); this.keys.add(code); };
      b.ontouchend = () => this.keys.delete(code);
      wrap.querySelector('#tbtns').appendChild(b);
    }
    const stick = wrap.querySelector('#stick');
    const release = () => ['KeyW', 'KeyA', 'KeyS', 'KeyD'].forEach((k) => this.keys.delete(k));
    stick.addEventListener('touchmove', (e) => {
      e.preventDefault();
      const r = stick.getBoundingClientRect(), t = e.targetTouches[0];
      const x = t.clientX - r.left - r.width / 2, y = t.clientY - r.top - r.height / 2;
      release();
      if (y < -18) this.keys.add('KeyW'); if (y > 18) this.keys.add('KeyS');
      if (x < -18) this.keys.add('KeyA'); if (x > 18) this.keys.add('KeyD');
    }, { passive: false });
    stick.addEventListener('touchend', release);
    let last = null;
    this.canvas.addEventListener('touchmove', (e) => {
      const t = e.targetTouches[0];
      if (last) { this.mouse.dx += (t.clientX - last.x) * 1.5; this.mouse.dy += (t.clientY - last.y) * 1.5; }
      last = { x: t.clientX, y: t.clientY };
    }, { passive: true });
    this.canvas.addEventListener('touchend', () => { last = null; });
  }
}
