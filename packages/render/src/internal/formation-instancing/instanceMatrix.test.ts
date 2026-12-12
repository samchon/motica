import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieInstanceSlot } from "@automovie/interface";
import * as THREE from "three";

import { instanceMatrix } from "./instanceMatrix";

// The engine's full slot: the heading as a rotation about +Y, the scalar scale
// on every axis, shown, with the default prototype.
const slot: IAutoMovieInstanceSlot = {
  slot: 0,
  node: "crowd/0",
  model: "person",
  prototype: "default",
  position: { x: 5, y: 1, z: -2 },
  facingDeg: 90,
  scale: 2,
  rotation: { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
  scale3: { x: 2, y: 2, z: 2 },
  visible: true,
  palette: "a",
  traits: {},
};

function parts(matrix: THREE.Matrix4): [THREE.Vector3, THREE.Quaternion, THREE.Vector3] {
  const position: THREE.Vector3 = new THREE.Vector3();
  const rotation: THREE.Quaternion = new THREE.Quaternion();
  const scale: THREE.Vector3 = new THREE.Vector3();
  matrix.decompose(position, rotation, scale);
  return [position, rotation, scale];
}

test("places a slot relative to the anchor, turned by its heading and uniformly scaled", () => {
  const [position, rotation, scale]: [THREE.Vector3, THREE.Quaternion, THREE.Vector3] = parts(instanceMatrix(slot, { x: 1, y: 0, z: 1 }));
  assert.deepEqual(position.toArray(), [4, 1, -3]);
  assert.ok(rotation.angleTo(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2)) < 1e-12);
  scale.toArray().forEach((value: number): void => assert.ok(Math.abs(value - 2) < 1e-12));
});

test("turns and scales a slot by its own rotation and per-axis scale", () => {
  const turned: IAutoMovieInstanceSlot = { ...slot, rotation: { x: 1, y: 0, z: 0, w: 0 }, scale3: { x: 1, y: 2, z: 3 } };
  const [, rotation, scale]: [THREE.Vector3, THREE.Quaternion, THREE.Vector3] = parts(instanceMatrix(turned, { x: 0, y: 0, z: 0 }));
  assert.ok(rotation.angleTo(new THREE.Quaternion(1, 0, 0, 0)) < 1e-12);
  scale.toArray().forEach((value: number, axis: number): void => assert.ok(Math.abs(value - [1, 2, 3][axis]!) < 1e-12));
});
