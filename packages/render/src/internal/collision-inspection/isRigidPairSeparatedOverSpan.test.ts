import assert from "node:assert/strict";
import { describe, test } from "vitest";
import * as THREE from "three";

import type { ICollisionPartSurface } from "./ICollisionPartSurface";
import { isRigidPairSeparatedOverSpan } from "./isRigidPairSeparatedOverSpan";
import { prepareRigidCollisionSurface } from "./prepareRigidCollisionSurface";
import { readCollisionTopology } from "./readCollisionTopology";

function rigidSnapshot(
  geometry: THREE.BufferGeometry,
  world: THREE.Matrix4,
): ICollisionPartSurface {
  return prepareRigidCollisionSurface(
    { posedVertices: Number.MAX_SAFE_INTEGER },
    readCollisionTopology(geometry)!,
    world.clone(),
  );
}

describe("isRigidPairSeparatedOverSpan", (): void => {
  test("prunes rigidly co-moving parts even under large shared translation and rotation", (): void => {
    const head = new THREE.SphereGeometry(0.12, 16, 12);
    const pupil = new THREE.SphereGeometry(0.005, 8, 6);
    try {
      const mA0 = new THREE.Matrix4().makeTranslation(0, 1.7, 0);
      const mB0 = new THREE.Matrix4().makeTranslation(0, 1.7, 0.13);
      const step = new THREE.Matrix4()
        .makeTranslation(1.2, 0.1, -0.8)
        .multiply(new THREE.Matrix4().makeRotationY(Math.PI / 3));
      const mA1 = step.clone().multiply(mA0);
      const mB1 = step.clone().multiply(mB0);
      assert.equal(
        isRigidPairSeparatedOverSpan(
          rigidSnapshot(head, mA0),
          rigidSnapshot(head, mA1),
          rigidSnapshot(pupil, mB0),
          rigidSnapshot(pupil, mB1),
          false,
        ),
        true,
      );
    } finally {
      head.dispose();
      pupil.dispose();
    }
  });

  test("never prunes a fast thin mover tunneling through a stationary obstacle", (): void => {
    const wall = new THREE.BoxGeometry(0.1, 1, 1);
    const bullet = new THREE.BoxGeometry(0.05, 0.05, 0.05);
    try {
      const w0 = new THREE.Matrix4();
      const b0 = new THREE.Matrix4().makeTranslation(-1, 0, 0);
      const b1 = new THREE.Matrix4().makeTranslation(1, 0, 0);
      assert.equal(
        isRigidPairSeparatedOverSpan(
          rigidSnapshot(wall, w0),
          rigidSnapshot(wall, w0),
          rigidSnapshot(bullet, b0),
          rigidSnapshot(bullet, b1),
          true,
        ),
        false,
      );
    } finally {
      wall.dispose();
      bullet.dispose();
    }
  });

  test("never prunes a rotating rod whose tip sweeps into an adjacent obstacle", (): void => {
    const rod = new THREE.BoxGeometry(2.0, 0.05, 0.05);
    const post = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    try {
      // Rod rotates 90 deg in XZ around origin: tip sweeps through (0, 0, -1).
      const r0 = new THREE.Matrix4();
      const r1 = new THREE.Matrix4().makeRotationY(Math.PI / 2);
      const p0 = new THREE.Matrix4().makeTranslation(0.65, 0, -0.65);
      assert.equal(
        isRigidPairSeparatedOverSpan(
          rigidSnapshot(rod, r0),
          rigidSnapshot(rod, r1),
          rigidSnapshot(post, p0),
          rigidSnapshot(post, p0),
          true,
        ),
        false,
      );
    } finally {
      rod.dispose();
      post.dispose();
    }
  });

  test("prunes curved non-colliding spheres via Tier-2 dual-BVH conservative advancement", (): void => {
    // Two unit spheres at (0,0,0) and (1.55, 1.55, 0): their world AABBs
    // overlap, and OBB SAT alone cannot separate them, yet their Euclidean
    // surface distance is sqrt(1.55^2 + 1.55^2) - 2 = 0.192 m > 0.02 m travel.
    const sphere = new THREE.SphereGeometry(1, 24, 16);
    try {
      const a0 = new THREE.Matrix4();
      const b0 = new THREE.Matrix4().makeTranslation(1.55, 1.55, 0);
      const b1 = new THREE.Matrix4().makeTranslation(1.57, 1.55, 0);
      assert.equal(
        isRigidPairSeparatedOverSpan(
          rigidSnapshot(sphere, a0),
          rigidSnapshot(sphere, a0),
          rigidSnapshot(sphere, b0),
          rigidSnapshot(sphere, b1),
          false,
        ),
        false,
      );
      assert.equal(
        isRigidPairSeparatedOverSpan(
          rigidSnapshot(sphere, a0),
          rigidSnapshot(sphere, a0),
          rigidSnapshot(sphere, b0),
          rigidSnapshot(sphere, b1),
          true,
        ),
        true,
      );
    } finally {
      sphere.dispose();
    }
  });

  test("refuses to prune when scale changes across the span", (): void => {
    const box = new THREE.BoxGeometry(0.2, 0.2, 0.2);
    try {
      const a0 = new THREE.Matrix4();
      const b0 = new THREE.Matrix4().makeTranslation(1, 0, 0);
      const b1 = new THREE.Matrix4()
        .makeTranslation(1, 0, 0)
        .scale(new THREE.Vector3(2, 2, 2));
      assert.equal(
        isRigidPairSeparatedOverSpan(
          rigidSnapshot(box, a0),
          rigidSnapshot(box, a0),
          rigidSnapshot(box, b0),
          rigidSnapshot(box, b1),
          true,
        ),
        false,
      );
    } finally {
      box.dispose();
    }
  });

  test("prunes reflected rigid bodies gliding tangentially near a stationary obstacle via directional conservative advancement", (): void => {
    const floor = new THREE.BoxGeometry(2, 0.1, 2);
    const foot = new THREE.BoxGeometry(0.1, 0.04, 0.2);
    try {
      const f0 = new THREE.Matrix4().makeTranslation(0, -0.05, 0);
      // Reflected foot (`scale.y = -1`, det = -1) gliding horizontally 0.02 m
      // above floor while moving 0.25 m along -Z (far larger than 0.02 m gap).
      const m0 = new THREE.Matrix4()
        .makeTranslation(0, 0.04, 0.2)
        .scale(new THREE.Vector3(1, -1, 1));
      const m1 = new THREE.Matrix4()
        .makeTranslation(0, 0.05, -0.05)
        .scale(new THREE.Vector3(1, -1, 1));
      assert.equal(
        isRigidPairSeparatedOverSpan(
          rigidSnapshot(foot, m0),
          rigidSnapshot(foot, m1),
          rigidSnapshot(floor, f0),
          rigidSnapshot(floor, f0),
          false,
        ),
        true,
      );
    } finally {
      floor.dispose();
      foot.dispose();
    }
  });
});
