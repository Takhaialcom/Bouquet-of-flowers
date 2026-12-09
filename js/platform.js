// Detects the device and picks the AR mode.
//   'webxr'     - Android Chrome with ARCore: native WebXR floor detection
//   '8thwall'   - iPhone/iPad, or Android without WebXR: free 8th Wall engine in the browser
//   'none'      - desktop (no AR button)
// If in-browser AR fails at runtime, main.js falls back to Quick Look / Scene Viewer.

export const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export const isAndroid = () => /Android/i.test(navigator.userAgent);

export const isMobile = () => isIOS() || isAndroid();

export async function isWebXRARSupported() {
  try {
    return !!(navigator.xr && (await navigator.xr.isSessionSupported('immersive-ar')));
  } catch (e) {
    return false;
  }
}

export async function detectARMode() {
  if (await isWebXRARSupported()) return 'webxr';
  if (isMobile()) return '8thwall';
  return 'none';
}
