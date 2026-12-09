// All project settings in one place. Edit these values only.

export const CONFIG = {
  // 3D files
  modelUrl: './model.glb',   // 3D viewer, all in-browser AR, Android Scene Viewer
  usdzUrl: './model.usdz',   // iOS Quick Look (only used if in-browser AR fails)

  // Product title shown in Android Scene Viewer (fallback only)
  title: 'Bouquet of flowers',

  // Free 8th Wall engine (world tracking for iPhone/iPad and Android without WebXR).
  // Pinned version; served free from the jsDelivr CDN.
  eighthWallEngineUrl: 'https://cdn.jsdelivr.net/npm/@8thwall/engine-binary@1.0.0/dist/xr.js',

  // 8th Wall AR: how high the phone is assumed to be above the floor (metres).
  // This sets the size of the model in 8th Wall AR. Android WebXR measures it for real.
  arCameraHeight: 1.4,

  // Scale limits while pinching in AR (1 = real size)
  defaultScale: 1,
  minScale: 0.25,
  maxScale: 4,

  // Scaling button state when the page opens
  scalingEnabledByDefault: true,
};
