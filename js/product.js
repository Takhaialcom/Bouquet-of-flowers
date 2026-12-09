// Builds the "product" group: the model, a shadow-only floor and a key light.
// Used by the 3D viewer and by both AR modes, so they all look the same.

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function prepareModel(model) {
  model.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = false;
    }
  });

  // Base at y = 0, centred on x/z
  const box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  model.position.sub(new THREE.Vector3(center.x, box.min.y, center.z));

  const wrapper = new THREE.Group();
  wrapper.add(model);
  return wrapper;
}

export function getModelSize(object) {
  return new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3());
}

// model: a prepared model (from prepareModel). Pass a clone for a second scene.
export function createProduct(model) {
  const size = getModelSize(model);
  const footprint = Math.max(size.x, size.z);

  const group = new THREE.Group();
  group.add(model);

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(footprint * 3, footprint * 3),
    new THREE.ShadowMaterial({ opacity: 0.25 })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.0005;
  shadowPlane.receiveShadow = true;
  group.add(shadowPlane);

  const light = new THREE.DirectionalLight(0xffffff, 1.2);
  light.position.set(footprint * 0.5, size.y * 2, footprint * 0.5);
  light.target.position.set(0, 0, 0);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.bias = -0.0005;
  group.add(light, light.target);

  const shadowExtent = Math.max(footprint, size.y) * 1.2;

  // Keeps the shadow area large enough when the product is scaled
  const setShadowScale = (scale) => {
    const cam = light.shadow.camera;
    const e = shadowExtent * scale;
    cam.left = -e; cam.right = e; cam.top = e; cam.bottom = -e;
    cam.near = 0.001; cam.far = e * 10;
    cam.updateProjectionMatrix();
  };
  setShadowScale(1);

  return { group, size, setShadowScale };
}

// Soft studio lighting for a renderer/scene pair
export function addStudioEnvironment(renderer, scene) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
}
