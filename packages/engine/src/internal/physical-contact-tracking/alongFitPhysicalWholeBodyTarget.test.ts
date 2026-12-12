import type { IAutoMovieVector3 } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { rotateVector } from "../rotation/quaternion/rotateVector";
import { alongFitPhysicalWholeBodyTarget } from "./alongFitPhysicalWholeBodyTarget";

describe("alongFitPhysicalWholeBodyTarget", () => {
  const turnsXOnto = (direction: IAutoMovieVector3): void => {
    const q = alongFitPhysicalWholeBodyTarget(direction);
    const length = Math.hypot(direction.x, direction.y, direction.z);
    const turned = rotateVector(q, { x: 1, y: 0, z: 0 });
    assert.ok(
      Math.abs(turned.x - direction.x / length) < 1e-9 &&
        Math.abs(turned.y - direction.y / length) < 1e-9 &&
        Math.abs(turned.z - direction.z / length) < 1e-9,
      JSON.stringify([direction, turned]),
    );
    assert.ok(Math.abs(Math.hypot(q.x, q.y, q.z, q.w) - 1) < 1e-12);
  };

  test("turns x onto any direction by the shortest arc", () => {
    turnsXOnto({ x: 1, y: 0, z: 0 });
    turnsXOnto({ x: 0, y: 2, z: 0 });
    turnsXOnto({ x: 0.3, y: -0.4, z: 1.2 });
    turnsXOnto({ x: -1, y: 0.01, z: 0 });
  });

  test("keeps x with no turn and reverses it by a half turn about z", () => {
    assert.deepEqual(alongFitPhysicalWholeBodyTarget({ x: 3, y: 0, z: 0 }), { x: 0, y: -0, z: 0, w: 1 });
    assert.deepEqual(alongFitPhysicalWholeBodyTarget({ x: -2, y: 0, z: 0 }), { x: 0, y: 0, z: 1, w: 0 });
  });
});
