import assert from "node:assert/strict";
import { describe, test } from "vitest";
import * as THREE from "three";

import { measureCameraNearClip } from "./measureCameraNearClip";

describe("measureCameraNearClip", (): void => {
  test("finds the deepest intrusion in front of the near plane and its near-plane cut", (): void => {
    const { mesh, dispose } = box();
    try {
      // The box spans z in [-1.5, -0.5] before a near plane at z = -1, so its
      // front face intrudes by 0.5; 6 faces of 4 × 4 quads give 192 triangles.
      for (const camera of [perspective(), cropped(), orthographic()]) {
        const near = measureCameraNearClip({ camera, meshes: [mesh], triangleBudget: 192 });
        assert.ok(near.success && near.value?.type === "clipped");
        const { triangles, depth, cut, opaque, point } = near.value;
        assert.equal(triangles, 192);
        close(depth, 0.5);
        close(cut.z, -1);
        assert.equal(opaque, true);
        const original: THREE.Vector3 = new THREE.Vector3().copy(point).project(camera);
        const clipped: THREE.Vector3 = new THREE.Vector3().copy(cut).project(camera);
        close(clipped.x, original.x);
        close(clipped.y, original.y);
      }
    } finally {
      dispose();
    }
  });

  test("refuses a budget one triangle short without opening the vertex share", (): void => {
    const { mesh, dispose } = box();
    const share: IShare = createShare();
    try {
      const stopped = measureCameraNearClip({ camera: perspective(), meshes: [mesh], triangleBudget: 191 }, share.open);
      assert.ok(!stopped.success && stopped.value === null);
      assert.equal(stopped.errors[0]?.cause, "over-budget");
      assert.equal(stopped.errors[0]?.reason, "Near-clip check needs more than 191 triangles.");
      assert.equal(share.opens, 0);
      const invalid = measureCameraNearClip({ camera: perspective(), meshes: [mesh], triangleBudget: -1 });
      assert.ok(!invalid.success && invalid.value === null);
      assert.equal(invalid.errors[0]?.cause, "unmeasured");
      assert.equal(invalid.errors[0]?.reason, "Invalid near-clip triangle budget.");
    } finally {
      dispose();
    }
  });

  test("returns the same result through a shared vertex map and fills it once per vertex", (): void => {
    const { mesh, dispose } = box();
    const share: IShare = createShare();
    try {
      const props = { camera: perspective(), meshes: [mesh], triangleBudget: 192 };
      const plain = measureCameraNearClip(props);
      assert.deepEqual(measureCameraNearClip(props, share.open), plain);
      assert.equal(share.opens, 1);
      assert.equal(share.vertices.size, 6 * 5 * 5);
    } finally {
      dispose();
    }
  });

  test("clears a subject wholly beyond the near plane without reading vertices", (): void => {
    const { mesh, dispose } = box();
    const share: IShare = createShare();
    mesh.position.set(0, 0, -3);
    mesh.updateMatrixWorld(true);
    try {
      assert.deepEqual(
        measureCameraNearClip({ camera: perspective(), meshes: [mesh], triangleBudget: 192 }, share.open),
        { success: true, value: { type: "clear", triangles: 0 } },
      );
      assert.equal(share.opens, 0);
    } finally {
      dispose();
    }
  });

  test("settles a certified envelope beyond the near plane and refuses unreproducible drawables", (): void => {
    const camera: THREE.PerspectiveCamera = perspective();
    const bounds = { min: { x: -1, y: -1, z: -5 }, max: { x: 1, y: 1, z: -4 } };
    assert.deepEqual(measureCameraNearClip({ camera, meshes: undefined, bounds, triangleBudget: 0 }), {
      success: true,
      value: { type: "clear", triangles: 0 },
    });
    const unavailable = measureCameraNearClip({ camera, meshes: undefined, triangleBudget: 0 });
    assert.ok(!unavailable.success && unavailable.value === null);
    assert.equal(unavailable.errors[0]?.cause, "unmeasured");
    assert.equal(unavailable.errors[0]?.reason, "A drawable of the subject has vertices the CPU cannot reproduce.");
  });
});

interface IShare {
  vertices: Map<number, THREE.Vector3>;
  opens: number;
  open(): Map<number, THREE.Vector3>;
}

function createShare(): IShare {
  const share: IShare = {
    vertices: new Map(),
    opens: 0,
    open: (): Map<number, THREE.Vector3> => {
      ++share.opens;
      return share.vertices;
    },
  };
  return share;
}

function box(): { mesh: THREE.Mesh; dispose(): void } {
  const geometry: THREE.BoxGeometry = new THREE.BoxGeometry(2, 1, 1, 4, 4, 4);
  const material: THREE.MeshBasicMaterial = new THREE.MeshBasicMaterial();
  const mesh: THREE.Mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(0.75, 0, -1);
  mesh.updateMatrixWorld(true);
  return {
    mesh,
    dispose: (): void => {
      geometry.dispose();
      material.dispose();
    },
  };
}

function perspective(): THREE.PerspectiveCamera {
  const camera: THREE.PerspectiveCamera = new THREE.PerspectiveCamera(90, 1, 1, 100);
  camera.updateMatrixWorld(true);
  return camera;
}

function cropped(): THREE.PerspectiveCamera {
  const camera: THREE.PerspectiveCamera = perspective();
  camera.setViewOffset(800, 800, 200, 0, 600, 800);
  camera.updateMatrixWorld(true);
  return camera;
}

function orthographic(): THREE.OrthographicCamera {
  const camera: THREE.OrthographicCamera = new THREE.OrthographicCamera(-1, 1.5, 1, -1, 1, 100);
  camera.updateMatrixWorld(true);
  return camera;
}

function close(actual: number, expected: number): void {
  assert.ok(Math.abs(actual - expected) <= 1e-12, `Expected ${expected}, received ${actual}`);
}
