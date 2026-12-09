// 3D viewer: renderer, camera, orbit controls and the product.
// WebXR AR (Android) reuses this renderer and scene; 8th Wall AR (iOS) uses its own.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { prepareModel, createProduct, addStudioEnvironment } from './product.js';

export class Viewer {
  constructor(container) {
    this.container = container;
    this.frameHook = null;
    this.zoomResetActive = false;
    this.paused = false;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);
    this.renderer = renderer;

    this.scene = new THREE.Scene();
    addStudioEnvironment(renderer, this.scene);

    this.camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100);

    const controls = new OrbitControls(this.camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.addEventListener('start', () => { this.zoomResetActive = false; });
    this.controls = controls;

    // Placeholder until the model loads
    this.product = new THREE.Group();
    this.scene.add(this.product);
    this.setShadowScale = () => {};

    this._resize = this._resize.bind(this);
    new ResizeObserver(this._resize).observe(container);
    this._resize();

    renderer.setAnimationLoop((time, frame) => this._loop(time, frame));
  }

  loadModel(url, onProgress) {
    return new Promise((resolve, reject) => {
      new GLTFLoader().load(
        url,
        (gltf) => {
          this.model = prepareModel(gltf.scene);    // kept clean so AR can clone it
          const product = createProduct(this.model.clone());
          this.scene.remove(this.product);
          this.product = product.group;
          this.setShadowScale = product.setShadowScale;
          this.scene.add(this.product);
          this._frame(product.size);
          resolve(this.model);
        },
        (event) => {
          if (event.lengthComputable && onProgress) onProgress(event.loaded / event.total);
        },
        reject
      );
    });
  }

  _frame(size) {
    this.modelRadius = size.length() / 2;
    this._updateDefaultDistance();
    this.controls.target.set(0, size.y / 2, 0);
    this.camera.near = this.defaultDistance / 100;
    this.camera.far = this.defaultDistance * 100;
    this.camera.updateProjectionMatrix();

    const dir = new THREE.Vector3(0, 0.35, 1).normalize();
    this.camera.position.copy(this.controls.target).addScaledVector(dir, this.defaultDistance);
    this.controls.update();
  }

  // Distance that fits the whole model on screen (portrait and landscape)
  _updateDefaultDistance() {
    if (!this.modelRadius) return;
    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * this.camera.aspect);
    this.defaultDistance = (this.modelRadius / Math.sin(Math.min(vFov, hFov) / 2)) * 1.05;
    this.controls.minDistance = this.defaultDistance * 0.3;
    this.controls.maxDistance = this.defaultDistance * 3;
  }

  setZoomEnabled(enabled) {
    this.controls.enableZoom = enabled;
  }

  // Smoothly returns to the default distance, keeping the current angle
  resetZoom() {
    if (this.defaultDistance) this.zoomResetActive = true;
  }

  setFrameHook(fn) {
    this.frameHook = fn;
  }

  // Stop drawing while another renderer (8th Wall AR) owns the screen
  pause() {
    this.paused = true;
  }

  resume() {
    this.paused = false;
    this._resize();
  }

  _resize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h || this.renderer.xr.isPresenting) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this._updateDefaultDistance();
  }

  _loop(time, frame) {
    if (this.paused) return;
    if (this.frameHook) this.frameHook(time, frame);

    if (!this.renderer.xr.isPresenting) {
      if (this.zoomResetActive) {
        const offset = this.camera.position.clone().sub(this.controls.target);
        const next = THREE.MathUtils.lerp(offset.length(), this.defaultDistance, 0.15);
        this.camera.position.copy(this.controls.target).addScaledVector(offset.normalize(), next);
        if (Math.abs(next - this.defaultDistance) < this.defaultDistance * 0.002) {
          this.zoomResetActive = false;
        }
      }
      this.controls.update();
    }

    this.renderer.render(this.scene, this.camera);
  }
}
