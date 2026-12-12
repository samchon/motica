import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieTransform } from "@automovie/interface";

import { measurePlacedContinuity } from "./measurePlacedContinuity";

const rest: IAutoMovieTransform = {
  translation: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  scale: { x: 1, y: 1, z: 1 },
};

describe("measurePlacedContinuity", (): void => {
  test("routes a step to the endpoint comparison", (): void => {
    assert.deepEqual(measurePlacedContinuity({ kind: "step", path: "$", boundary: "cut" }), { success: true, value: { type: "excluded" } });
  });

  test("admits a present transform, reports a missing one and leaves no observation unsupported", (): void => {
    const unsupported = measurePlacedContinuity({ kind: "transform", path: "$t" });
    assert.ok(!unsupported.success);
    assert.deepEqual(unsupported.value, { type: "unsupported" });
    assert.deepEqual(unsupported.errors.map(({ kind, path }) => [kind, path]), [["coverage", "$t"]]);
    assert.deepEqual(
      measurePlacedContinuity({ kind: "transform", path: "$t", observation: { kind: "present", transform: rest } }),
      { success: true, value: { type: "checked", violations: [] } },
    );
    const missing = measurePlacedContinuity({ kind: "transform", path: "$t", observation: { kind: "missing" } });
    assert.ok(missing.success && missing.value.type === "checked");
    assert.deepEqual(missing.value.violations.map(({ kind, path }) => [kind, path]), [["coverage", "$t"]]);
  });

  test("checks the holder against the custody rule", (): void => {
    const unsupported = measurePlacedContinuity({ kind: "custody", path: "$c", allowed: ["hand"] });
    assert.ok(!unsupported.success);
    assert.deepEqual(unsupported.value, { type: "unsupported" });
    assert.deepEqual(unsupported.errors.map(({ kind, path }) => [kind, path]), [["coverage", "$c.holder"]]);
    assert.deepEqual(measurePlacedContinuity({ kind: "custody", path: "$c", allowed: ["hand", null], holder: null }), { success: true, value: { type: "checked", violations: [] } });
    const empty = measurePlacedContinuity({ kind: "custody", path: "$c", allowed: [], holder: "hand" });
    assert.ok(empty.success && empty.value.type === "checked");
    assert.deepEqual(empty.value.violations.map(({ kind, path }) => [kind, path]), [["type", "$c.allowed"]]);
    const foreign = measurePlacedContinuity({ kind: "custody", path: "$c", allowed: [null], holder: "hand" });
    assert.ok(foreign.success && foreign.value.type === "checked");
    assert.deepEqual(foreign.value.violations.map(({ kind, path }) => [kind, path]), [["temporal", "$c.holder"]]);
  });
});
