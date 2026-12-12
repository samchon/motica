import assert from "node:assert/strict";
import { AutoMovieEnginePhysics, AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMoviePhysicalShape, IAutoMovieVector3 } from "@automovie/interface";
import * as THREE from "three";
import { test } from "vitest";

import { colliderCaseExterior } from "./colliderCaseExterior";
import { colliderCaseNearest } from "./colliderCaseNearest";

test("omits a shared hull cap while keeping a genuine exterior mismatch measurable", () => {
  const rotation = AutoMovieEngineQuaternion.identity();
  const origin: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
  const box: IAutoMoviePhysicalShape = {
    id: "box",
    material: "solid",
    kind: "hull",
    transform: { position: origin, rotation },
    points: [-0.5, 0.5].flatMap((x) =>
      [-0.5, 0.5].flatMap((y) => [-0.5, 0.5].map((z) => ({ x, y, z })))),
  };
  const place = AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance(box);
  const distances = [
    place({ position: { x: -0.5, y: 0, z: 0 }, rotation }),
    place({ position: { x: 0.5, y: 0, z: 0 }, rotation }),
  ];
  const cap: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };
  const precision: number = 1e-5;
  assert.equal(colliderCaseExterior(distances, 0, origin, cap, precision), false);
  assert.equal(colliderCaseExterior(distances, 1, origin, { x: -1, y: 0, z: 0 }, precision), false);
  const separated = [
    distances[0],
    place({ position: { x: 0.5 + precision / 2, y: 0, z: 0 }, rotation }),
  ];
  assert.equal(colliderCaseExterior(separated, 0, origin, cap, precision), true);
  const exterior = new THREE.Vector3(1, 0, 0);
  assert.equal(colliderCaseExterior(distances, 1, exterior, cap, precision), true);
  const drawn = [new THREE.Triangle(
    new THREE.Vector3(1.01, -0.2, -0.2),
    new THREE.Vector3(1.01, 0.2, -0.2),
    new THREE.Vector3(1.01, 0, 0.2),
  )];
  assert.ok(colliderCaseNearest(exterior, drawn) > 0.003);
});
