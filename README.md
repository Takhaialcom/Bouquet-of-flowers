# Bouquet of flowers – 3D viewer + AR (100% free)

Plain HTML/JS (no build step, no accounts, no keys). Host it as-is on GitHub Pages
or any **HTTPS** server (camera and AR need HTTPS).

## What runs where

| Device | AR engine | Floor detection | Scaling button inside AR |
|---|---|---|---|
| Android – Chrome with ARCore | WebXR (built into Chrome) | ✅ real, measured | ✅ |
| iPhone / iPad – Safari, Chrome | 8th Wall engine (free) | ✅ SLAM tracking | ✅ |
| Android without WebXR | 8th Wall engine (free) | ✅ SLAM tracking | ✅ |
| Desktop | 3D viewer only | – | – |

If in-browser AR can't start (camera blocked, very old phone), the page falls back to
Apple Quick Look / Google Scene Viewer automatically.

## Using AR

1. Tap **View in your space**. iPhone asks for camera and motion access – allow both.
2. Point the phone at the floor and move it slowly until the white ring appears.
3. **Tap** the floor to place the bouquet (tap again to move it).
4. **Drag** with one finger to rotate, **pinch** to resize (when Scaling is On).
5. **Scaling: Off** locks the size and returns the bouquet to real size.
6. **✕** closes AR.

## Size in iPhone AR

The 8th Wall engine doesn't measure real distances, so it assumes the phone is held
`arCameraHeight` metres above the floor (default **1.4**, in `js/config.js`).
If the bouquet looks too big or small on iPhone, adjust that number
(bigger value = bouquet looks smaller). Android WebXR measures size for real.

## License (8th Wall engine)

The engine is free, including commercial use, under Niantic Spatial's XR Engine License
(`licenses/8thwall-engine-LICENSE.txt`). Main conditions:
- Don't sell a product whose value comes mainly from the AR engine itself
  (a shop page using AR as a feature is fine).
- Keep the credit line shown during iPhone AR and the notice comment in `index.html`.
- Don't modify the engine file.

## Files

| File | Job |
|---|---|
| `index.html` | Page layout and buttons |
| `styles.css` | All styling |
| `js/config.js` | Settings: model files, scale limits, iPhone camera height |
| `js/main.js` | Connects the modules |
| `js/viewer.js` | 3D viewer (camera, zoom, zoom reset) |
| `js/product.js` | Builds model + shadow + light (shared by viewer and AR) |
| `js/webxr-session.js` | Android WebXR AR with floor hit-test |
| `js/eighthwall-session.js` | iPhone AR with the 8th Wall engine |
| `js/ar-gestures.js` | Tap / drag / pinch (shared by both AR modes) |
| `js/scale-toggle.js` | Scaling On/Off button |
| `js/platform.js` | Picks the AR mode for the device |
| `js/native-ar.js` | Quick Look / Scene Viewer fallback |
| `js/progress-bar.js` | Loading bar |

To use another model, replace `model.glb` and `model.usdz` (or change the paths in `js/config.js`).
