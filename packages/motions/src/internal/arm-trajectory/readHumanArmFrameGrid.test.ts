import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { HUMAN_ARM_TRAJECTORY_STEP } from "./HUMAN_ARM_TRAJECTORY_STEP";
import { readHumanArmFrameGrid } from "./readHumanArmFrameGrid";

/**
 * The frame grid keeps every given instant and cuts each interval between two
 * of them into equal pieces no longer than a frame, so no piece shrinks toward
 * zero where an instant falls just past a frame.
 *
 * @evidence contracts/development/testing.md#behavioral-verification Reads the grid's instants through its owner.
 * @evidence contracts/development/testing.md#independent-expectations Each interval of length L holds ceil(L / step) equal pieces, by hand.
 */
describe("readHumanArmFrameGrid", () => {
  test("cuts a span just past whole frames into equal pieces, none shorter than half a frame", () => {
    for (const span of [0.2, 0.205, 0.2 + 1e-6, 0.24]) {
      const grid: number[] = readHumanArmFrameGrid(1, 1 + span);
      const pieces: number = Math.ceil(span / HUMAN_ARM_TRAJECTORY_STEP - 1e-9);
      assert.equal(grid.length, pieces + 1, `${span} s`);
      assert.equal(grid[0], 1);
      assert.equal(grid.at(-1), 1 + span);
      for (let k: number = 1; k < grid.length; ++k) {
        const piece: number = grid[k]! - grid[k - 1]!;
        assert.ok(Math.abs(piece - span / pieces) < 1e-12, `${span} s piece ${k}`);
        assert.ok(piece <= HUMAN_ARM_TRAJECTORY_STEP + 1e-12);
        assert.ok(piece >= HUMAN_ARM_TRAJECTORY_STEP / 2, `${span} s piece ${k} is ${piece} s`);
      }
    }
  });

  test("keeps every given instant and merges instants a nanosecond apart", () => {
    const instants: number[] = [0, 0.05, 0.05 + 1e-10, 0.3, 0.31];
    const grid: number[] = readHumanArmFrameGrid(...instants);
    for (const t of [0, 0.05, 0.3, 0.31]) assert.ok(grid.includes(t), `${t} s`);
    assert.ok(!grid.includes(0.05 + 1e-10));
    for (let k: number = 1; k < grid.length; ++k)
      assert.ok(grid[k]! > grid[k - 1]!);
    // 0.05 s is two pieces, 0.25 s eight, 0.01 s one.
    assert.equal(grid.length, 1 + 2 + 8 + 1);
  });
});
