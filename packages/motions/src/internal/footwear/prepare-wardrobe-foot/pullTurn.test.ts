import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieQuaternion, IAutoMovieVector3 } from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { pullTurn } from "./pullTurn";

/**
 * Keep the signed primary twist when an equivalent quaternion changes hemisphere.
 *
 * @evidence contracts/development/testing.md#behavioral-verification Measures the footwear pull twist for both quaternion representatives of the same local rotations.
 * @evidence contracts/development/testing.md#independent-expectations Multiplying all four coordinates by -1 preserves the physical rotation, so both representatives must recover the authored signed turn.
 */
test("pullTurn is invariant to the grip quaternion's hemisphere", (): void => {
  const axis: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
  const turn: ReturnType<typeof AutoMovieEngineQuaternion.prepareAxisAngle> = AutoMovieEngineQuaternion.prepareAxisAngle(axis);
  const start: IAutoMovieQuaternion = turn(25);
  for (const expected of [10, -35]) {
    const finish: IAutoMovieQuaternion = turn(25 + expected);
    const opposite: IAutoMovieQuaternion = { x: -finish.x, y: -finish.y, z: -finish.z, w: -finish.w };
    assert.ok(Math.abs(pullTurn(start, finish, axis) - expected) < 1e-10);
    assert.ok(Math.abs(pullTurn(start, opposite, axis) - expected) < 1e-10);
  }
});
