// Loading bar shown while the model downloads.

export class ProgressBar {
  constructor(barEl, fillEl) {
    this.bar = barEl;
    this.fill = fillEl;
  }

  update(fraction) {
    this.bar.classList.remove('hide');
    this.fill.style.width = `${Math.round(fraction * 100)}%`;
  }

  hide() {
    this.fill.style.width = '100%';
    this.bar.classList.add('hide');
  }
}
