
import assert from "node:assert/strict";
import { test } from "vitest";
import { timeHumanPath } from "./timeHumanPath";

test("integrates the acceleration ramp and coast between authored gridpoints", (): void => {
  assert.deepEqual(
    timeHumanPath([0, 1, 2], [0, 1, 1]),
    { times: [0, 2, 3], velocities: [0, 1, 1], accelerations: [0.5, 0] },
  );
});

test("refuses a nonzero interval with zero path speed at both ends", (): void => {
  assert.equal(timeHumanPath([0, 1, 2], [0, 0, 1]), undefined);
  assert.deepEqual(timeHumanPath([0, 1, 2], [0, 1, 0])?.times, [0, 2, 4]);
});

test("times the fine-grid bang-coast-bang profile by distance", (): void => {
  const grid: number[] = Array.from({ length: 33 }, (_, i) => i / 16);
  const squared: number[] = grid.map((s) => Math.min(1, 2 * s, 2 * (2 - s)));
  const timed = timeHumanPath(grid, squared);
  assert.ok(timed);
  for (const [i, station] of grid.entries()) {
    const expected: number =
      station <= 0.5 ? Math.sqrt(2 * station)
      : station <= 1.5 ? station + 0.5
      : 3 - Math.sqrt(2 * (2 - station));
    assert.ok(Math.abs(timed.times[i]! - expected) <= 1e-9);
    assert.ok(Math.abs(timed.velocities[i]! - Math.sqrt(squared[i]!)) <= 1e-9);
  }
  const accelerations: number[] = [
    ...Array<number>(8).fill(1),
    ...Array<number>(16).fill(0),
    ...Array<number>(8).fill(-1),
  ];
  assert.equal(timed.accelerations.length, accelerations.length);
  for (const [i, expected] of accelerations.entries())
    assert.ok(Math.abs(timed.accelerations[i]! - expected) <= 1e-9);
});
