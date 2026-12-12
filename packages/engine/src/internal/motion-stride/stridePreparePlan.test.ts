import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { stridePreparePlan } from "./stridePreparePlan";

const identity = { x: 0, y: 0, z: 0, w: 1 };
const cycle = { turns: (t: number): number => t, when: (turns: number): number => turns };
const base = {
  carrier: () => ({ translation: { x: 0, y: 0, z: 0 }, rotation: identity, scale: { x: 1, y: 1, z: 1 } }),
  mount: { x: 0, y: 0, z: 0 },
  lift: 0,
  start: 0.5,
  end: 2.5,
  cycle,
};

describe("stridePreparePlan", () => {
  test("refuses a duty or touchdown outside its interval, a negative lift and a reversed window", () => {
    const reasons = [
      stridePreparePlan({ ...base, footfall: { touchdown: 0, duty: 1 } } as never),
      stridePreparePlan({ ...base, footfall: { touchdown: 1, duty: 0.5 } } as never),
      stridePreparePlan({ ...base, lift: -0.1, footfall: { touchdown: 0, duty: 0.5 } } as never),
      stridePreparePlan({ ...base, end: 0, footfall: { touchdown: 0, duty: 0.5 } } as never),
    ].map((r) => (r.success ? "" : r.errors[0]!.reason));
    assert.deepEqual(reasons, [
      "the duty factor 1 is not inside (0, 1)",
      "the touchdown share 1 is not inside [0, 1)",
      "the lift -0.1 m is negative",
      "the window ends at 0 s before it starts at 0.5 s",
    ]);
  });
  test("includes the stances that bound a swing at either end of the window", () => {
    const plan = stridePreparePlan({ ...base, footfall: { touchdown: 0.25, duty: 0.5 } } as never);
    assert.ok(plan.success);
    if (!plan.success) return;
    assert.deepEqual(plan.value.stances.map((s) => [s.index, s.start, s.end]), [[0, 0.25, 0.75], [1, 1.25, 1.75], [2, 2.25, 2.75]]);
  });
  test("stops at the first touchdown a stopped cycle never reaches", () => {
    const stopped = { turns: (t: number): number => Math.min(t, 1), when: (turns: number): number => (turns > 1 ? Infinity : turns) };
    const plan = stridePreparePlan({ ...base, cycle: stopped, footfall: { touchdown: 0.5, duty: 0.25 } } as never);
    assert.deepEqual(plan.success && plan.value.stances.map((s) => [s.index, s.start, s.end]), [[0, 0.5, 0.75]]);
  });
});
