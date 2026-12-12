import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieTransform } from "@automovie/interface";

import { measureStep } from "./measureStep";

const half: number = Math.SQRT1_2;
const rest: IAutoMovieTransform = {
  translation: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  scale: { x: 1, y: 1, z: 1 },
};

describe("measureStep", (): void => {
  test("excludes cuts and declared breaks and leaves missing endpoints unsupported", (): void => {
    for (const boundary of ["cut", "discontinuity"] as const)
      assert.deepEqual(measureStep({ kind: "step", path: "$", boundary }), { success: true, value: { type: "excluded" } });
    const unavailable = measureStep({ kind: "step", path: "$", boundary: "unavailable", before: { seconds: 0, transform: rest }, after: { seconds: 1, transform: rest } });
    const missing = measureStep({ kind: "step", path: "$", boundary: "continuous", before: { seconds: 0, transform: rest } });
    for (const result of [unavailable, missing]) {
      assert.ok(!result.success);
      assert.deepEqual(result.value, { type: "unsupported" });
      assert.deepEqual(result.errors.map(({ kind, path }) => [kind, path]), [["coverage", "$"]]);
    }
  });

  test("measures a 3-4-5 slide and a quarter turn against the limits", (): void => {
    const result = measureStep({
      kind: "step",
      path: "$s",
      boundary: "continuous",
      before: { seconds: 1, transform: rest },
      after: { seconds: 1, transform: { ...rest, translation: { x: 3, y: 4, z: 0 }, rotation: { x: 0, y: half, z: 0, w: half } } },
      maxDistance: 1,
      maxAngle: 2,
    });
    assert.ok(result.success && result.value.type === "checked" && result.value.motion !== undefined);
    assert.equal(result.value.motion.distance, 5);
    assert.ok(Math.abs(result.value.motion.angle - Math.PI / 2) < 1e-12);
    assert.deepEqual(result.value.violations.map(({ path }) => path), ["$s.distance"]);
  });

  test("reports reversed clocks without measuring motion", (): void => {
    const result = measureStep({
      kind: "step",
      path: "$s",
      boundary: "continuous",
      before: { seconds: 2, transform: rest },
      after: { seconds: 1, transform: rest },
    });
    assert.ok(result.success && result.value.type === "checked" && result.value.motion === undefined);
    assert.deepEqual(result.value.violations.map(({ kind, path }) => [kind, path]), [["temporal", "$s.after.seconds"]]);
  });
});
