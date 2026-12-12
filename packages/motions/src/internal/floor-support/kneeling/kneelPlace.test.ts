import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { IKneelPlacementInput } from "./IKneelPlacementInput";
import { kneelPlace } from "./kneelPlace";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

describe("kneelPlace", () => {
  const near = (actual: IAutoMovieVector3, expected: IAutoMovieVector3): void =>
    assert.ok(
      Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= 1e-12,
      `${actual.x} ${actual.y} ${actual.z}`,
    );
  // A 0.9 m leg, the reverse lunge kneeling 0.3 m behind the front ankle.
  const input: IKneelPlacementInput = {
    body: { measure: { thigh: 0.45, shank: 0.45 } },
    hip: { x: 0.1, y: 0.9, z: 0 },
    front: { x: 0, y: 0, z: 0.5 },
    forward: { x: 0, y: 0, z: 1 },
    behind: 0.3,
    height: 0.5,
    across: { x: 0.2, y: 0, z: 0 },
  };

  test("kneels the reverse lunge's distance behind the front ankle along the heading", () => {
    // The hip keeps its sideways place and comes down to the kneeling height.
    near(requireMotionValue(kneelPlace(input)), { x: 0.1, y: 0.5, z: 0.2 });
  });

  test("kneels over a named floor point at the kneeling height", () => {
    // Exactly the lunge's distance behind, the other ankle sqrt 0.35 m off.
    near(
      requireMotionValue(kneelPlace({ ...input, at: { x: 0, y: 0.07, z: 0 }, front: { x: 0.1, y: 0, z: 0.3 } })),
      { x: 0, y: 0.5, z: 0 },
    );
  });

  test("refuses a point that folds the front knee ahead of its foot", () => {
    const { kind, axis, value, feasible }: ReturnType<typeof readMotionFinding> = readMotionFinding(
      kneelPlace({ ...input, at: { x: 0, y: 0, z: 0 }, front: { x: 0.1, y: 0, z: 0.25 } }),
    );
    assert.deepEqual({ kind, axis, value, feasible }, {
        kind: "reach",
        axis: "at",
        value: 0.25,
        feasible: { kind: "range", minimum: 0.3, maximum: 0.9, unit: "m" },
    });
  });

  test("refuses a point beyond the front leg's reach", () => {
    // The other hip, a stride across, lies 1.2 m straight behind its ankle.
    const { kind, axis, value, feasible }: ReturnType<typeof readMotionFinding> = readMotionFinding(
      kneelPlace({ ...input, at: { x: 0, y: 0, z: 0 }, front: { x: 0.2, y: 0.5, z: 1.2 } }),
    );
    assert.deepEqual({ kind, axis, value, feasible }, {
        kind: "reach",
        axis: "at",
        value: 1.2,
        feasible: { kind: "range", minimum: 0, maximum: 0.9, unit: "m" },
    });
  });
});
