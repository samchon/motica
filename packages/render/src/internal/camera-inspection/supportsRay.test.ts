import assert from "node:assert/strict";
import { test } from "vitest";
import * as THREE from "three";

import { supportsRay } from "./supportsRay";

function box(material: THREE.Material | THREE.Material[] = new THREE.MeshStandardMaterial()): THREE.Mesh {
  return new THREE.Mesh(new THREE.BoxGeometry(), material);
}

test("supports a plain mesh of one stock opaque material", () => {
  for (const material of [new THREE.MeshBasicMaterial(), new THREE.MeshStandardMaterial(), new THREE.MeshLambertMaterial(), new THREE.MeshPhongMaterial()])
    assert.equal(supportsRay(box(material)), true);
  assert.equal(supportsRay(box(new THREE.MeshPhysicalMaterial())), true);
  assert.equal(supportsRay(box(new THREE.MeshPhysicalMaterial({ transmission: 0.5 }))), false);
});

test("refuses subclasses, hooks, morph positions and missing positions", () => {
  assert.equal(supportsRay(new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 1)), false);
  const cast: THREE.Mesh = box();
  cast.raycast = (): void => {};
  assert.equal(supportsRay(cast), false);
  const hooked: THREE.Mesh = box();
  hooked.onAfterRender = (): void => {};
  assert.equal(supportsRay(hooked), false);
  const morphed: THREE.Mesh = box();
  morphed.geometry.morphAttributes.position = [new THREE.Float32BufferAttribute(new Float32Array(72), 3)];
  assert.equal(supportsRay(morphed), false);
  assert.equal(supportsRay(new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial())), false);
});

test("refuses material arrays, foreign materials and any non-default drawing state", () => {
  assert.equal(supportsRay(box([new THREE.MeshBasicMaterial()])), false);
  assert.equal(supportsRay(box(new THREE.MeshToonMaterial())), false);
  const states: ((material: THREE.MeshStandardMaterial) => void)[] = [
    (material: THREE.MeshStandardMaterial): void => { material.transparent = true; },
    (material: THREE.MeshStandardMaterial): void => { material.opacity = 0.5; },
    (material: THREE.MeshStandardMaterial): void => { material.alphaTest = 0.5; },
    (material: THREE.MeshStandardMaterial): void => { material.wireframe = true; },
    (material: THREE.MeshStandardMaterial): void => { material.polygonOffset = true; },
    (material: THREE.MeshStandardMaterial): void => { material.depthWrite = false; },
    (material: THREE.MeshStandardMaterial): void => { material.depthFunc = THREE.LessDepth; },
    (material: THREE.MeshStandardMaterial): void => { material.blending = THREE.AdditiveBlending; },
    (material: THREE.MeshStandardMaterial): void => { material.precision = "lowp"; },
    (material: THREE.MeshStandardMaterial): void => { material.clippingPlanes = [new THREE.Plane()]; },
    (material: THREE.MeshStandardMaterial): void => { material.displacementMap = new THREE.Texture(); },
    (material: THREE.MeshStandardMaterial): void => { material.onBeforeCompile = (): void => {}; },
  ];
  for (const change of states) {
    const material: THREE.MeshStandardMaterial = new THREE.MeshStandardMaterial();
    change(material);
    assert.equal(supportsRay(box(material)), false);
  }
  const blended: THREE.MeshStandardMaterial = new THREE.MeshStandardMaterial({ blending: THREE.NoBlending });
  assert.equal(supportsRay(box(blended)), true);
});
