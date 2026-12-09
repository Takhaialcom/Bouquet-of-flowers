// Scale toggle for <model-viewer>.
// OFF (default): zoom and AR scaling are locked, and the size goes back to the default.
// ON: pinch/scroll zoom in the 3D viewer, pinch-to-scale in AR.
//
// Where it applies:
// - 3D viewer (Android + iOS + desktop): disable-zoom and the camera distance reset.
// - WebXR AR (Android Chrome): the button stays on screen during the session;
//   turning it off stops pinch scaling and returns the model to 100%.
// - Scene Viewer (Android fallback) and Quick Look (iOS): these are native apps,
//   so no web button can appear inside them. The setting chosen before tapping
//   "View in your space" is passed to them (ar-scale="fixed" => model shown at
//   real size, pinch scaling off).

(() => {
  const viewer = document.querySelector('model-viewer');
  const button = document.getElementById('scale-toggle');
  if (!viewer || !button) return;

  let scalingEnabled = false; // page opens with scaling Off

  // Finds model-viewer's internal renderer, used only to reset scale inside a
  // live WebXR session. Returns null if a future version changes this.
  const getARRenderer = () => {
    let proto = viewer;
    while (proto) {
      for (const sym of Object.getOwnPropertySymbols(proto)) {
        if (sym.description === 'renderer') {
          try {
            return viewer[sym]?.arRenderer ?? null;
          } catch (e) {
            return null;
          }
        }
      }
      proto = Object.getPrototypeOf(proto);
    }
    return null;
  };

  const resetViewerZoom = () => {
    const orbit = viewer.getCameraOrbit?.();
    if (orbit) {
      // Keep the current rotation, restore only the default distance.
      viewer.cameraOrbit = `${orbit.theta}rad ${orbit.phi}rad auto`;
    }
    viewer.fieldOfView = 'auto';
  };

  const resetARScale = () => {
    const ar = getARRenderer();
    if (ar && ar.isPresenting) {
      ar.goalScale = 1; // model-viewer animates smoothly back to 100%
      ar.firstRatio = 0;
    }
  };

  const updateButton = () => {
    button.setAttribute('aria-pressed', String(scalingEnabled));
    button.classList.toggle('off', !scalingEnabled);
    button.textContent = scalingEnabled ? 'Scaling: On' : 'Scaling: Off';
  };

  const applyState = () => {
    viewer.setAttribute('ar-scale', scalingEnabled ? 'auto' : 'fixed');
    viewer.toggleAttribute('disable-zoom', !scalingEnabled);
    if (!scalingEnabled) {
      resetViewerZoom();
      resetARScale();
    }
    updateButton();
  };

  button.addEventListener('click', (event) => {
    event.stopPropagation();
    scalingEnabled = !scalingEnabled;
    customElements.whenDefined('model-viewer').then(applyState);
  });

  // Stop button taps from also rotating/moving the model.
  ['pointerdown', 'touchstart', 'mousedown'].forEach((type) =>
    button.addEventListener(type, (e) => e.stopPropagation(), { passive: true })
  );

  updateButton();
  // Apply the starting state (locks zoom and AR scaling from the start)
  customElements.whenDefined('model-viewer').then(applyState);
})();
