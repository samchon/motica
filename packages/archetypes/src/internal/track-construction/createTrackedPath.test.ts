import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { createTrackedPath } from "./createTrackedPath";

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(
    Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= 256 * Number.EPSILON,
    `${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`,
  );
}

test("banks a graded straight about its three-dimensional tangent", (): void => {
  // A 3-4-5 climb: tangent (0, 0.6, 0.8), the banks 0 and 60 degrees meeting 30 at the middle.
  const path = requireArchetypeFixture(createTrackedPath({
    points: [
      { x: 1, y: 2, z: 5 },
      { x: 1, y: 5, z: 9 },
    ],
    banks: [0, 60],
  }));
  assert.equal(path.length, 5);
  const middle = path.frame(2.5);
  near(middle.translation, { x: 1, y: 3.5, z: 7 });
  near(AutoMovieEngineQuaternion.rotateVector(middle.rotation, { x: 0, y: 0, z: 1 }), { x: 0, y: 0.6, z: 0.8 });
  // The level right (1, 0, 0) turned 30 degrees toward the track's up (0, 0.8, -0.6).
  near(AutoMovieEngineQuaternion.rotateVector(middle.rotation, { x: 1, y: 0, z: 0 }), {
    x: Math.sqrt(3) / 2,
    y: 0.4,
    z: -0.3,
  });
});

test("refuses a station past the open path's end", (): void => {
  const path = requireArchetypeFixture(createTrackedPath({
    points: [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 5 },
    ],
  }));
  assert.doesNotThrow(() => path.frame(5));
  assert.throws(() => path.frame(6));
});

test("retains the transport finding for an authored reversal", (): void => {
  const result = createTrackedPath({
    points: [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 5 },
      { x: 0, y: 0, z: 3 },
    ],
  });
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.equal(result.errors[0]?.domain, "geometry");
});
