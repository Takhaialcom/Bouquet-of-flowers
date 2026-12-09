// AR with WebXR (Android Chrome + ARCore). Real floor detection via hit-test,
// true real-world scale. Reuses the viewer's renderer and scene.

import * as THREE from 'three';
import { ARGestures } from './ar-gestures.js';

export class WebXRSession {
  constructor({ viewer, overlayRoot, gestureLayer, config, onStart, onEnd, onStatus }) {
    this.viewer = viewer;
    this.renderer = viewer.renderer;
    this.overlayRoot = overlayRoot;
    this.config = config;
    this.onStart = onStart || (() => {});
    this.onEnd = onEnd || (() => {});
    this.onStatus = onStatus || (() => {});

    this.session = null;
    this.hitTestSource = null;
    this.placed = false;
    this.scalingEnabled = true;
    this.goalScale = config.defaultScale;

    this.reticle = createReticle();
    this.reticle.visible = false;
    viewer.scene.add(this.reticle);

    this.gestures = new ARGestures(gestureLayer, {
      onTap: () => this._placeAtReticle(),
      onRotate: (dx) => { if (this.placed) this.product.rotation.y += dx * 0.01; },
      onPinchStart: () => { this.pinchStartScale = this.goalScale; },
      onPinch: (ratio) => {
        if (!this.scalingEnabled || !this.placed) return;
        this.goalScale = THREE.MathUtils.clamp(
          this.pinchStartScale * ratio, config.minScale, config.maxScale
        );
      },
    });

    this._onFrame = this._onFrame.bind(this);
    this._onSessionEnd = this._onSessionEnd.bind(this);
    this._onBeforeXRSelect = (e) => {
      if (e.target.closest && e.target.closest('button')) e.preventDefault();
    };
  }

  get product() {
    return this.viewer.product;
  }

  async start() {
    if (this.session) return;
    const session = await navigator.xr.requestSession('immersive-ar', {
      requiredFeatures: ['hit-test'],
      optionalFeatures: ['dom-overlay'],
      domOverlay: { root: this.overlayRoot },
    });
    this.session = session;

    this.saved = {
      position: this.product.position.clone(),
      quaternion: this.product.quaternion.clone(),
      scale: this.product.scale.clone(),
    };

    this.renderer.xr.setReferenceSpaceType('local');
    await this.renderer.xr.setSession(session);
    const viewerSpace = await session.requestReferenceSpace('viewer');
    this.hitTestSource = await session.requestHitTestSource({ space: viewerSpace });

    this.placed = false;
    this.product.visible = false;
    this.product.scale.setScalar(this.config.defaultScale);
    this.goalScale = this.config.defaultScale;
    this.viewer.setShadowScale(this.config.defaultScale);

    session.addEventListener('end', this._onSessionEnd);
    this.overlayRoot.addEventListener('beforexrselect', this._onBeforeXRSelect);
    this.gestures.attach();
    this.viewer.setFrameHook(this._onFrame);
    this.onStatus('searching');
    this.onStart();
  }

  end() {
    if (this.session) this.session.end().catch(() => this._onSessionEnd());
  }

  setScalingEnabled(enabled) {
    this.scalingEnabled = enabled;
    if (!enabled) this.goalScale = this.config.defaultScale;
  }

  _onFrame(time, frame) {
    if (!frame || !this.hitTestSource) return;
    const hits = frame.getHitTestResults(this.hitTestSource);
    const pose = hits.length ? hits[0].getPose(this.renderer.xr.getReferenceSpace()) : null;
    if (pose) {
      this.reticle.visible = true;
      this.reticle.matrix.fromArray(pose.transform.matrix);
      if (!this.placed) this.onStatus('ready');
    } else {
      this.reticle.visible = false;
      if (!this.placed) this.onStatus('searching');
    }

    const s = this.product.scale.x;
    if (Math.abs(s - this.goalScale) > 0.0005) {
      const next = THREE.MathUtils.lerp(s, this.goalScale, 0.25);
      this.product.scale.setScalar(next);
      this.viewer.setShadowScale(next);
    }
  }

  _placeAtReticle() {
    if (!this.reticle.visible) return;
    const pos = new THREE.Vector3().setFromMatrixPosition(this.reticle.matrix);
    this.product.position.copy(pos);
    if (!this.placed) {
      const cam = this.renderer.xr.getCamera();
      const camPos = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld);
      this.product.rotation.set(0, Math.atan2(camPos.x - pos.x, camPos.z - pos.z), 0);
    }
    this.product.visible = true;
    this.placed = true;
    this.onStatus('placed');
  }

  _onSessionEnd() {
    if (!this.session) return;
    this.session.removeEventListener('end', this._onSessionEnd);
    this.overlayRoot.removeEventListener('beforexrselect', this._onBeforeXRSelect);
    this.gestures.detach();
    if (this.hitTestSource) this.hitTestSource.cancel();
    this.hitTestSource = null;
    this.session = null;
    this.viewer.setFrameHook(null);
    this.reticle.visible = false;

    const t = this.saved;
    if (t) {
      this.product.position.copy(t.position);
      this.product.quaternion.copy(t.quaternion);
      this.product.scale.copy(t.scale);
    }
    this.product.visible = true;
    this.viewer.setShadowScale(1);
    this.onEnd();
  }
}

export function createReticle() {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.08, 0.1, 40).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })
  );
  ring.matrixAutoUpdate = false;
  return ring;
}
