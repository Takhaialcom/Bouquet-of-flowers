// Wires the modules together. Each module stays independent; only this file
// knows how they connect.

import { CONFIG } from './config.js';
import { Viewer } from './viewer.js';
import { WebXRSession } from './webxr-session.js';
import { EighthWallSession, loadEngine, requestMotionPermission } from './eighthwall-session.js';
import { ScaleToggle } from './scale-toggle.js';
import { ProgressBar } from './progress-bar.js';
import { isIOS, detectARMode } from './platform.js';
import { openQuickLook, openSceneViewer } from './native-ar.js';

const $ = (id) => document.getElementById(id);

const viewer = new Viewer($('viewer'));
const progress = new ProgressBar($('progress-bar'), $('progress-fill'));
const arButton = $('ar-button');
const exitButton = $('exit-ar');
const hint = $('ar-hint');

let arMode = 'none';
let session = null; // the AR session in use

// ---- hint text -------------------------------------------------------

const HINTS = {
  searching: 'Point your phone at the floor and move it slowly',
  ready: 'Tap the floor to place',
  placed: () => (scaleToggle.enabled
    ? 'Drag to rotate · Pinch to resize · Tap to move'
    : 'Drag to rotate · Tap to move'),
};

function showStatus(status) {
  if (hint.dataset.status === status) return;
  hint.dataset.status = status;
  const text = HINTS[status];
  hint.textContent = typeof text === 'function' ? text() : text || '';
}

// ---- AR lifecycle ----------------------------------------------------

function onARStart() {
  document.documentElement.classList.add('ar-active');
  document.body.classList.add('ar-active');
}

function onAREnd() {
  document.documentElement.classList.remove('ar-active');
  document.body.classList.remove('ar-active');
  hint.dataset.status = '';
  viewer.resume();
}

function openNativeAR() {
  if (isIOS()) openQuickLook(CONFIG.usdzUrl, scaleToggle.enabled);
  else openSceneViewer(CONFIG.modelUrl, scaleToggle.enabled, CONFIG.title);
}

const webxr = new WebXRSession({
  viewer,
  overlayRoot: $('overlay'),
  gestureLayer: $('gesture-layer'),
  config: CONFIG,
  onStart: onARStart,
  onEnd: onAREnd,
  onStatus: showStatus,
});

const eighthWall = new EighthWallSession({
  getModel: () => viewer.model,
  stage: $('ar-stage'),
  gestureLayer: $('gesture-layer'),
  config: CONFIG,
  onStart: () => {
    document.body.dataset.arEngine = '8thwall';
    viewer.pause();
    onARStart();
  },
  onEnd: () => {
    delete document.body.dataset.arEngine;
    onAREnd();
  },
  onStatus: showStatus,
  onError: () => openNativeAR(), // camera blocked or engine failed -> phone's AR app
});

// ---- Scaling button --------------------------------------------------

const params = new URLSearchParams(window.location.search);
const startEnabled = params.has('scaling')
  ? params.get('scaling') !== 'off'
  : CONFIG.scalingEnabledByDefault;

const scaleToggle = new ScaleToggle($('scale-toggle'), {
  enabled: startEnabled,
  onChange: (enabled) => {
    viewer.setZoomEnabled(enabled);
    if (!enabled) viewer.resetZoom();
    webxr.setScalingEnabled(enabled);
    eighthWall.setScalingEnabled(enabled);
    if (hint.dataset.status === 'placed') {
      hint.dataset.status = '';
      showStatus('placed');
    }
  },
});
viewer.setZoomEnabled(startEnabled);
webxr.setScalingEnabled(startEnabled);
eighthWall.setScalingEnabled(startEnabled);

// ---- buttons ---------------------------------------------------------

exitButton.addEventListener('click', (e) => {
  e.stopPropagation();
  if (session) session.end();
});

arButton.addEventListener('click', async (e) => {
  e.stopPropagation();
  if (!viewer.model) return;

  if (arMode === 'webxr') {
    session = webxr;
    try {
      await webxr.start();
    } catch (err) {
      console.error('WebXR AR failed, trying 8th Wall', err);
      session = eighthWall;
      startEighthWall();
    }
  } else if (arMode === '8thwall') {
    session = eighthWall;
    startEighthWall();
  }
});

function startEighthWall() {
  // Must run synchronously inside the tap so iOS shows the motion-sensor prompt
  const motion = requestMotionPermission();
  motion
    .then(() => eighthWall.start())
    .catch((err) => {
      console.error('8th Wall AR failed', err);
      eighthWall.end();
      openNativeAR();
    });
}

// ---- start -----------------------------------------------------------

async function init() {
  progress.update(0);
  arMode = await detectARMode();
  document.body.dataset.arMode = arMode;

  // Download the AR engine in the background while the model loads
  if (arMode === '8thwall') loadEngine(CONFIG.eighthWallEngineUrl).catch(() => {});

  try {
    await viewer.loadModel(CONFIG.modelUrl, (f) => progress.update(f));
  } catch (err) {
    console.error('Model failed to load', err);
  }
  progress.hide();

  if (arMode !== 'none') arButton.hidden = false;
}

init();
