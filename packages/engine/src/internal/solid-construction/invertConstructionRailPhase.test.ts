
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { invertConstructionRailPhase } from "./invertConstructionRailPhase";

describe("invertConstructionRailPhase", () => {
  const turn: number = 2 * Math.PI;
  // A monotone rail phase with derivative 1 + cos(c) / 2 >= 1/2.
  const rising = (c: number): number => 0.3 + c + 0.5 * Math.sin(c);
  const falling = (c: number): number => 0.3 - c;

  test("inverts a rising rail phase", () => {
    assert.ok(Math.abs(invertConstructionRailPhase(rising, 1, turn, rising(1.2)) - 1.2) < 1e-12);
  });

  test("reduces the target by whole turns", () => {
    assert.ok(Math.abs(invertConstructionRailPhase(rising, 1, turn, rising(1.2) + 2 * turn) - 1.2) < 1e-12);
    assert.ok(Math.abs(invertConstructionRailPhase(rising, 1, turn, rising(1.2) - turn) - 1.2) < 1e-12);
  });

  test("inverts a falling rail phase under a negative sense", () => {
    assert.ok(Math.abs(invertConstructionRailPhase(falling, -1, turn, -0.7) - 1) < 1e-12);
  });

  test("reads the start's own phase as clock zero", () => {
    assert.equal(invertConstructionRailPhase(rising, 1, turn, 0.3), 0);
  });

  test("wraps an upper clock on the seam to zero", () => {
    // Just below the start phase reduces to a full turn ahead.
    assert.equal(invertConstructionRailPhase((c: number): number => c, 1, turn, -1e-20), 0);
  });
});
