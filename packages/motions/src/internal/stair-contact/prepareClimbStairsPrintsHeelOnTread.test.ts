
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IClimbStairsPrintsRun } from "./IClimbStairsPrintsRun";
import { prepareClimbStairsPrintsHeelOnTread } from "./prepareClimbStairsPrintsHeelOnTread";

// Dyadic lengths keep every heel exact: treads start at 0.5, 0.75 and 1 m.
const FLIGHT: IClimbStairsPrintsRun = { first: 0.5, count: 3, tread: 0.25 };
const MARGIN: number = 0.0625;
const UP: number = 1;
const DOWN: number = -1;

describe("prepareClimbStairsPrintsHeelOnTread", () => {
  test("centres a sole that fits between both margins, whichever way it walks", () => {
    for (const sign of [UP, DOWN]) {
      // A sole of exactly the tread less both margins still fits.
      const exact = prepareClimbStairsPrintsHeelOnTread(FLIGHT, 0.125, MARGIN, sign);
      assert.deepEqual([1, 2].map(exact), [0.5625, 0.8125]);
      const short = prepareClimbStairsPrintsHeelOnTread(FLIGHT, 0.0625, MARGIN, sign);
      assert.deepEqual([1, 2].map(short), [0.59375, 0.84375]);
    }
  });

  test("keeps a long sole's toe a margin short of the riser ahead going up", () => {
    // Treads 1 and 2 end at the risers at 0.75 and 1 m.
    const heel = prepareClimbStairsPrintsHeelOnTread(FLIGHT, 0.5, MARGIN, UP);
    assert.deepEqual([1, 2].map((level: number): number => heel(level) + 0.5), [0.6875, 0.9375]);
    // One rounding unit past the fit moves the heel by that unit alone.
    const over = prepareClimbStairsPrintsHeelOnTread(FLIGHT, 0.125 + 2 ** -20, MARGIN, UP);
    assert.equal(over(2), 0.8125 - 2 ** -20);
  });

  test("keeps a long sole's heel a margin onto the tread from the riser behind going down", () => {
    const heel = prepareClimbStairsPrintsHeelOnTread(FLIGHT, 0.5, MARGIN, DOWN);
    assert.deepEqual([1, 2].map(heel), [0.5625, 0.8125]);
    // One rounding unit past the fit leaves the heel where the fit had it.
    const over = prepareClimbStairsPrintsHeelOnTread(FLIGHT, 0.125 + 2 ** -20, MARGIN, DOWN);
    assert.equal(over(2), 0.8125);
  });

  test("stands an overhanging sole a margin onto the last landing either way", () => {
    for (const sign of [UP, DOWN])
      assert.equal(prepareClimbStairsPrintsHeelOnTread(FLIGHT, 0.5, MARGIN, sign)(3), 1.0625);
  });

  test("keeps both sole endpoints away from the nosings while planted on a short tread", () => {
    const length: number = 0.21875;
    const up = prepareClimbStairsPrintsHeelOnTread(FLIGHT, length, MARGIN, UP);
    const down = prepareClimbStairsPrintsHeelOnTread(FLIGHT, length, MARGIN, DOWN);
    // On the first tread the open edges are 0.5 m uphill and 0.75 m downhill.
    assert.equal(up(1), 0.4375);
    assert.equal(up(1) + length, 0.65625);
    assert.equal(down(1), 0.59375);
    assert.equal(down(1) + length, 0.8125);
  });
});
