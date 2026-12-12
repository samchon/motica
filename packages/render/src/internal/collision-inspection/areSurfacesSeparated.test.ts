import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import * as THREE from "three";
import { describe, test } from "vitest";

import { areRigidBoxesSeparated } from "./areRigidBoxesSeparated";
import { areSurfacesSeparated } from "./areSurfacesSeparated";
import { closedDistance } from "./closedDistance";
import { extract } from "./extract";
import { poseSurface } from "./poseSurface";
import { POSED_TRIANGLES } from "./POSED_TRIANGLES";
import { readCollisionWorldBox } from "./readCollisionWorldBox";
import { readTopologyInput } from "./readTopologyInput";
import { triangleDistance } from "./triangleDistance";

describe("BVH surface separation, distance and OBB culling", (): void => {
  test("triangleDistance matches analytic plane, edge and crossing distances", (): void => {
    const a0: THREE.Vector3 = new THREE.Vector3(0, 0, 0);
    const a1: THREE.Vector3 = new THREE.Vector3(1, 0, 0);
    const a2: THREE.Vector3 = new THREE.Vector3(0, 1, 0);

    // Parallel plane separated by exactly 0.25 along +Z.
    const b0: THREE.Vector3 = new THREE.Vector3(0, 0, 0.25);
    const b1: THREE.Vector3 = new THREE.Vector3(1, 0, 0.25);
    const b2: THREE.Vector3 = new THREE.Vector3(0, 1, 0.25);
    assert.ok(nclose(triangleDistance(a0, a1, a2, b0, b1, b2), 0.25, 1e-12));
    // Margin lower bound short-circuits when strictly beyond margin.
    assert.equal(triangleDistance(a0, a1, a2, b0, b1, b2, undefined, 0.2), Infinity);

    // Intersecting perpendicular triangles have exact distance 0.
    const c0: THREE.Vector3 = new THREE.Vector3(0.25, 0.25, -0.5);
    const c1: THREE.Vector3 = new THREE.Vector3(0.25, 0.25, 0.5);
    const c2: THREE.Vector3 = new THREE.Vector3(0.75, 0.25, 0);
    assert.equal(triangleDistance(a0, a1, a2, c0, c1, c2), 0);
  });

  test("areSurfacesSeparated and closedDistance agree on separated, touching and nested shells", (): void => {
    const sphereGeo: THREE.IcosahedronGeometry = new THREE.IcosahedronGeometry(0.5, 2);
    const smallGeo: THREE.IcosahedronGeometry = new THREE.IcosahedronGeometry(0.1, 1);
    try {
      const outerTopo = extract(readTopologyInput(sphereGeo)!)!;
      const smallTopo = extract(readTopologyInput(smallGeo)!)!;
      const poseAt = (
        topo: typeof outerTopo,
        offsetX: number,
        error: number = 0,
      ) =>
        poseSurface(
          topo,
          (v: number, target: THREE.Vector3): THREE.Vector3 =>
            target.fromBufferAttribute(topo.positions, v).setX(target.x + offsetX),
          error,
          undefined,
          true,
        );

      const outer = poseAt(outerTopo, 0);
      const far = poseAt(smallTopo, 0.65);
      const touching = poseAt(smallTopo, 0.55);
      const nested = poseAt(smallTopo, 0);

      assert.equal(
        areSurfacesSeparated(far, far[POSED_TRIANGLES]!(), outer, outer[POSED_TRIANGLES]!(), 0.01),
        true,
      );
      assert.equal(
        areSurfacesSeparated(touching, touching[POSED_TRIANGLES]!(), outer, outer[POSED_TRIANGLES]!(), 0.01),
        false,
      );
      // Nested sphere does not cross outer boundary; closedDistance catches interior containment.
      assert.equal(
        areSurfacesSeparated(nested, nested[POSED_TRIANGLES]!(), outer, outer[POSED_TRIANGLES]!(), 0.01),
        true,
      );
      const insideDepth = closedDistance(outer, new THREE.Vector3(0, 0, 0), true);
      assert.ok(insideDepth.separation < -0.45);
      const outsideExact = closedDistance(outer, new THREE.Vector3(0.8, 0, 0), false);
      const outsideCut = closedDistance(outer, new THREE.Vector3(0.8, 0, 0), true);
      assert.ok(outsideExact.separation > 0.25 && outsideExact.separation < 0.35);
      assert.ok(outsideCut.separation > 0);
      const vertex: THREE.Vector3 = new THREE.Vector3().fromBufferAttribute(outerTopo.positions, 0);
      const near: THREE.Vector3 = vertex.clone().addScaledVector(vertex.clone().normalize(), 0.01);
      const boundedDepth: ReturnType<typeof closedDistance> = closedDistance(poseAt(outerTopo, 0, 0.02), near, true);
      assert.ok(nclose(boundedDepth.separation, 0.01, 1e-8));
    } finally {
      sphereGeo.dispose();
      smallGeo.dispose();
    }
  });

  test("readCollisionWorldBox and areRigidBoxesSeparated match rotated affine boxes", (): void => {
    const local: THREE.Box3 = new THREE.Box3(
      new THREE.Vector3(-2, -0.25, -0.25),
      new THREE.Vector3(2, 0.25, 0.25),
    );
    const mA: THREE.Matrix4 = new THREE.Matrix4()
      .makeRotationZ(Math.PI / 4)
      .setPosition(0, 1.5, 0);
    const mB: THREE.Matrix4 = new THREE.Matrix4().makeScale(0.25, 2, 1);

    const fast = readCollisionWorldBox(local, mA);
    const ref: THREE.Box3 = local.clone().applyMatrix4(mA);
    assert.ok(nclose(fast.min.x, ref.min.x, 1e-12));
    assert.ok(nclose(fast.min.y, ref.min.y, 1e-12));
    assert.ok(nclose(fast.max.x, ref.max.x, 1e-12));
    assert.ok(nclose(fast.max.y, ref.max.y, 1e-12));

    // World AABBs overlap near (0, 0.5), yet OBBs are separated in A's rotated frame.
    const boxB: THREE.Box3 = new THREE.Box3(
      new THREE.Vector3(-0.5, -0.5, -0.5),
      new THREE.Vector3(0.5, 0.5, 0.5),
    );
    assert.equal(areRigidBoxesSeparated(local, mA, boxB, mB, 1e-4), true);

    const overlapping: THREE.Matrix4 = new THREE.Matrix4().setPosition(0, 0.1, 0);
    assert.equal(areRigidBoxesSeparated(local, overlapping, boxB, mB, 1e-4), false);
  });
});
