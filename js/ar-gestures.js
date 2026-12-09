// Touch gestures for AR, shared by both AR modes.
//   tap            -> onTap(x, y)          (screen pixels)
//   1-finger drag  -> onRotate(deltaX)     (pixels)
//   2-finger pinch -> onPinchStart(), onPinch(ratio)

const TAP_MAX_MOVE = 10;  // px
const TAP_MAX_TIME = 350; // ms

export class ARGestures {
  constructor(layer, handlers) {
    this.layer = layer;
    this.h = handlers;
    this.touch = null;
    this._start = this._start.bind(this);
    this._move = this._move.bind(this);
    this._end = this._end.bind(this);
  }

  attach() {
    this.layer.addEventListener('touchstart', this._start, { passive: false });
    this.layer.addEventListener('touchmove', this._move, { passive: false });
    this.layer.addEventListener('touchend', this._end);
    this.layer.addEventListener('touchcancel', this._end);
  }

  detach() {
    this.layer.removeEventListener('touchstart', this._start);
    this.layer.removeEventListener('touchmove', this._move);
    this.layer.removeEventListener('touchend', this._end);
    this.layer.removeEventListener('touchcancel', this._end);
    this.touch = null;
  }

  _dist(a, b) {
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  }

  _beginPinch(t) {
    this.touch = { mode: 'pinch', startDist: this._dist(t[0], t[1]) };
    this.h.onPinchStart && this.h.onPinchStart();
  }

  _start(e) {
    if (e.cancelable) e.preventDefault();
    const t = e.touches;
    if (t.length === 1) {
      this.touch = {
        mode: 'tap',
        startX: t[0].clientX, startY: t[0].clientY,
        lastX: t[0].clientX,
        startTime: performance.now(),
      };
    } else if (t.length === 2) {
      this._beginPinch(t);
    }
  }

  _move(e) {
    if (e.cancelable) e.preventDefault();
    const t = e.touches;
    if (!this.touch) return;

    if (t.length === 2) {
      if (this.touch.mode !== 'pinch') this._beginPinch(t);
      if (this.touch.startDist > 0 && this.h.onPinch) {
        this.h.onPinch(this._dist(t[0], t[1]) / this.touch.startDist);
      }
      return;
    }

    if (t.length === 1 && this.touch.mode !== 'pinch') {
      const x = t[0].clientX;
      const moved = Math.hypot(x - this.touch.startX, t[0].clientY - this.touch.startY);
      if (moved > TAP_MAX_MOVE) this.touch.mode = 'rotate';
      if (this.touch.mode === 'rotate' && this.h.onRotate) this.h.onRotate(x - this.touch.lastX);
      this.touch.lastX = x;
    }
  }

  _end(e) {
    if (!this.touch) return;
    if (
      this.touch.mode === 'tap' &&
      e.touches.length === 0 &&
      performance.now() - this.touch.startTime < TAP_MAX_TIME &&
      this.h.onTap
    ) {
      this.h.onTap(this.touch.startX, this.touch.startY);
    }
    if (e.touches.length === 0) this.touch = null;
  }
}
