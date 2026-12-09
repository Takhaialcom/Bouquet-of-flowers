// The "Scaling: On / Off" button. Only handles its own state and label;
// main.js decides what each state does in the viewer and in AR.

export class ScaleToggle {
  constructor(button, { enabled = true, onChange = () => {} } = {}) {
    this.button = button;
    this.enabled = enabled;
    this.onChange = onChange;

    // Keep taps on the button from reaching the 3D view / AR gestures
    ['pointerdown', 'touchstart', 'touchend', 'mousedown'].forEach((type) =>
      button.addEventListener(type, (e) => e.stopPropagation(), { passive: true })
    );

    button.addEventListener('click', (e) => {
      e.stopPropagation();
      this.set(!this.enabled);
    });

    this.render();
  }

  set(enabled) {
    this.enabled = enabled;
    this.render();
    this.onChange(enabled);
  }

  render() {
    this.button.setAttribute('aria-pressed', String(this.enabled));
    this.button.classList.toggle('off', !this.enabled);
    this.button.textContent = this.enabled ? 'Scaling: On' : 'Scaling: Off';
  }
}
