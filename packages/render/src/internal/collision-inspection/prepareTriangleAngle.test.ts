import assert from "node:assert/strict";
import { test } from "vitest";
import * as THREE from "three";

import { prepareTriangleAngle } from "./prepareTriangleAngle";

const x: THREE.Vector3 = new THREE.Vector3(1, 0, 0);
const y: THREE.Vector3 = new THREE.Vector3(0, 1, 0);
const z: THREE.Vector3 = new THREE.Vector3(0, 0, 1);

test("the octant triangle subtends an eighth of the sphere, signed by its winding", () => {
  const angle: ReturnType<typeof prepareTriangleAngle> = prepareTriangleAngle(new THREE.Vector3());
  // The axis triangle covers one octant: 4 pi / 8 steradians.
  assert.ok(Math.abs(angle(x, y, z) - Math.PI / 2) < 1e-15);
  assert.ok(Math.abs(angle(x, z, y) + Math.PI / 2) < 1e-15);
});

test("measures from the prepared point and repeats exactly across calls", () => {
  const offset: THREE.Vector3 = new THREE.Vector3(3, -2, 5);
  const angle: ReturnType<typeof prepareTriangleAngle> = prepareTriangleAngle(offset);
  const moved: (v: THREE.Vector3) => THREE.Vector3 = (v: THREE.Vector3): THREE.Vector3 => v.clone().add(offset);
  const first: number = angle(moved(x), moved(y), moved(z));
  assert.ok(Math.abs(first - Math.PI / 2) < 1e-14);
  assert.equal(angle(moved(x), moved(y), moved(z)), first);
  // A triangle in a plane through the point subtends nothing.
  assert.equal(angle(moved(x), moved(y), moved(new THREE.Vector3(1, 1, 0))), 0);
});
