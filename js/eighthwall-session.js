// AR with the free 8th Wall engine (SLAM world tracking in the browser).
// Used on iPhone/iPad (Safari has no WebXR) and on Android phones without WebXR.
// It is a normal web page drawing the camera, so all HTML buttons stay visible.
//
// The floor is the plane y = 0. The camera starts at `arCameraHeight` above it,
// which sets the scene scale (1 unit ≈ 1 metre when the phone is held at that height).

import * as THREE from 'three';
import { ARGestures } from './ar-gestures.js';
import { createProduct, addStudioEnvironment } from './product.js';
import { createReticle } from './webxr-session.js';

// The engine's three.js module looks for THREE on window
window.THREE = window.THREE || THREE;

let enginePromise = null;

export function loadEngine(url, timeoutMs = 30000) {
  if (window.XR8) return Promise.resolve(window.XR8);
  if (enginePromise) return enginePromise;

  enginePromise = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('8th Wall engine load timed out')), timeoutMs);
    window.addEventListener('xrloaded', () => {
      clearTimeout(timer);
      resolve(window.XR8);
    }, { once: true });

    const script = document.createElement('script');
    script.src = url;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.setAttribute('data-preload-chunks', 'slam');
    script.onerror = () => {
      clearTimeout(timer);
      reject(new Error('8th Wall engine failed to load'));
    };
    document.head.appendChild(script);
  });
  enginePromise.catch(() => { enginePromise = null; });
  return enginePromise;
}

// iOS asks for motion-sensor access; must be called directly inside a tap handler
export function requestMotionPermission() {
  const asks = [];
  if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) {
    asks.push(DeviceOrientationEvent.requestPermission().catch(() => 'denied'));
  }
  if (window.DeviceMotionEvent && DeviceMotionEvent.requestPermission) {
    asks.push(DeviceMotionEvent.requestPermission().catch(() => 'denied'));
  }
  return Promise.all(asks);
}

const GROUND = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

export class EighthWallSession {
  constructor({ getModel, stage, gestureLayer, config, onStart, onEnd, onStatus, onError }) {
    this.getModel = getModel;
    this.stage = stage;
    this.config = config;
    this.onStart = onStart || (() => {});
    this.onEnd = onEnd || (() => {});
    this.onStatus = onStatus || (() => {});
    this.onError = onError || (() => {});

    this.active = false;
    this.placed = false;
    this.scalingEnabled = true;
    this.goalScale = config.defaultScale;
    this.trackingOk = false;
    this.raycaster = new THREE.Raycaster();
    this.hit = new THREE.Vector3();

    this.gestures = new ARGestures(gestureLayer, {
      onTap: (x, y) => this._placeAtScreen(x, y),
      onRotate: (dx) => { if (this.placed) this.product.group.rotation.y += dx * 0.01; },
      onPinchStart: () => { this.pinchStartScale = this.goalScale; },
      onPinch: (ratio) => {
        if (!this.scalingEnabled || !this.placed) return;
        this.goalScale = THREE.MathUtils.clamp(
          this.pinchStartScale * ratio, config.minScale, config.maxScale
        );
      },
    });

    this._resizeCanvas = this._resizeCanvas.bind(this);
  }

  get isActive() {
    return this.active;
  }

  async start() {
    if (this.active) return;
    const XR8 = await loadEngine(this.config.eighthWallEngineUrl);

    // Fresh full-screen canvas for each session
    this.canvas = document.createElement('canvas');
    this.canvas.id = 'ar-canvas';
    this.stage.appendChild(this.canvas);
    this._resizeCanvas();
    window.addEventListener('resize', this._resizeCanvas);

    this.active = true;
    this.placed = false;
    this.trackingOk = false;
    this.goalScale = this.config.defaultScale;

    XR8.clearCameraPipelineModules();
    XR8.XrController.configure({ disableWorldTracking: false });
    XR8.addCameraPipelineModules([
      XR8.GlTextureRenderer.pipelineModule(), // camera feed
      XR8.Threejs.pipelineModule(),           // three.js scene driven by the phone's motion
      XR8.XrController.pipelineModule(),      // SLAM world tracking
      this._appModule(),
    ]);

    this.gestures.attach();
    this.onStatus('searching');
    this.onStart();

    XR8.run({
      canvas: this.canvas,
      webgl2: true,
      allowedDevices: XR8.XrConfig.device().MOBILE,
    });
  }

  end() {
    if (!this.active) return;
    this.active = false;
    clearTimeout(this.trackingTimer);
    try {
      window.XR8.stop();
      window.XR8.clearCameraPipelineModules();
    } catch (e) {
      console.warn(e);
    }
    this.gestures.detach();
    window.removeEventListener('resize', this._resizeCanvas);
    if (this.canvas) this.canvas.remove();
    this.canvas = null;
    this.product = null;
    this.onEnd();
  }

  setScalingEnabled(enabled) {
    this.scalingEnabled = enabled;
    if (!enabled) this.goalScale = this.config.defaultScale;
  }

  // ---- engine module ---------------------------------------------------

  _appModule() {
    return {
      name: 'bouquet-ar',

      onStart: () => {
        const { scene, camera, renderer } = window.XR8.Threejs.xrScene();
        this.scene = scene;
        this.camera = camera;

        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.NeutralToneMapping;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        addStudioEnvironment(renderer, scene);

        this.product = createProduct(this.getModel().clone());
        this.product.group.visible = false;
        this.product.group.scale.setScalar(this.config.defaultScale);
        this.product.setShadowScale(this.config.defaultScale);
        scene.add(this.product.group);

        this.reticle = createReticle();
        this.reticle.visible = false;
        scene.add(this.reticle);

        // If the engine never reports tracking status, allow placing after a short wait
        clearTimeout(this.trackingTimer);
        this.trackingTimer = setTimeout(() => { this.trackingOk = true; }, 3000);

        // Camera starts above the floor (y = 0); this also sets the scene scale
        camera.position.set(0, this.config.arCameraHeight, 0);
        window.XR8.XrController.updateCameraProjectionMatrix({
          origin: camera.position,
          facing: camera.quaternion,
        });
      },

      onUpdate: () => {
        if (!this.product) return;

        // Ring on the floor where the screen centre points
        const centre = this._groundHit(0, 0);
        if (centre && this.trackingOk) {
          this.reticle.visible = true;
          this.reticle.matrix.makeTranslation(centre.x, centre.y + 0.001, centre.z);
          if (!this.placed) this.onStatus('ready');
        } else {
          this.reticle.visible = false;
          if (!this.placed) this.onStatus('searching');
        }

        const g = this.product.group;
        const s = g.scale.x;
        if (Math.abs(s - this.goalScale) > 0.0005) {
          const next = THREE.MathUtils.lerp(s, this.goalScale, 0.25);
          g.scale.setScalar(next);
          this.product.setShadowScale(next);
        }
      },

      onCameraStatusChange: ({ status }) => {
        if (status === 'failed') this._fail(new Error('Camera access failed'));
      },

      onException: (error) => this._fail(error),

      listeners: [
        {
          event: 'reality.trackingstatus',
          process: ({ detail }) => {
            this.trackingOk = detail.status === 'NORMAL';
          },
        },
      ],
    };
  }

  _fail(error) {
    console.error('8th Wall AR error', error);
    this.end();
    this.onError(error);
  }

  // ---- placing ---------------------------------------------------------

  // ndcX/ndcY in -1..1 (0,0 = screen centre). Returns a point on the floor or null.
  _groundHit(ndcX, ndcY) {
    if (!this.camera) return null;
    this.raycaster.setFromCamera({ x: ndcX, y: ndcY }, this.camera);
    const p = this.raycaster.ray.intersectPlane(GROUND, this.hit);
    if (!p) return null;
    const camPos = this.camera.position;
    if (p.distanceTo(camPos) > this.config.arCameraHeight * 8) return null; // too far / horizon
    return p.clone();
  }

  _placeAtScreen(clientX, clientY) {
    if (!this.product || !this.trackingOk) return;
    const rect = this.canvas.getBoundingClientRect();
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    const p = this._groundHit(ndcX, ndcY);
    if (!p) return;

    const g = this.product.group;
    g.position.copy(p);
    if (!this.placed) {
      const c = this.camera.position;
      g.rotation.set(0, Math.atan2(c.x - p.x, c.z - p.z), 0);
    }
    g.visible = true;
    this.placed = true;
    this.onStatus('placed');
  }

  _resizeCanvas() {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(window.innerWidth * dpr);
    this.canvas.height = Math.round(window.innerHeight * dpr);
  }
}
