import assert from "node:assert/strict";
import { test } from "vitest";

import { closeHumanBilabialRim } from "./closeHumanBilabialRim";

/**
 * Adjacent columns have different mean shifts. A commissure can receive
 * either side from its incident triangles or neither at exact cancellation.
 *
 * @evidence contracts/development/testing.md#independent-expectations Projecting two upward shifts onto equality preserves their sum. The shared corner has no partner and keeps its shift.
 */
test("a bilabial stop closes corresponding columns with or without classified corners", (): void => {
  const positions: number[] = [
    0, 0, -0.02,
    0, 0.00002, -0.01, 0, -0.00002, -0.010001,
    0, -0.00002, 0, 0, 0.00002, 0,
    0, 0.00002, 0.01, 0, -0.00002, 0.010001,
    0, 0, 0.02,
  ];
  const right: number[] = [0, 1, -1];
  for (const a of right)
    for (const b of right) {
      const sides: Int8Array = Int8Array.of(a, 1, -1, -1, 1, 1, -1, b);
      const shifts: Float64Array = new Float64Array(positions.length);
      for (let i: number = 0; i < sides.length; ++i) shifts[3 * i + 1] = i;
      const vertices: number[] = [];
      closeHumanBilabialRim(positions, sides, shifts, new Uint8Array(8), vertices);
      assert.deepEqual(
        Array.from(sides, (_: number, i: number): number => shifts[3 * i + 1]!),
        [0, 1.5, 1.5, 3.5, 3.5, 5.5, 5.5, 7],
      );
      assert.deepEqual(vertices.sort((x: number, y: number): number => x - y), [1, 2, 3, 4, 5, 6]);
    }
});
