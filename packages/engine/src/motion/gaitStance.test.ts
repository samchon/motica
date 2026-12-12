import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieTransform } from "@automovie/interface";

import {
  AutoMovieEngineMotionCycle as Cycle,
  AutoMovieEngineMotionStride as Stride,
} from "../index";

const pairs: readonly Cycle.IMetachronalPair[] = [
  { left: "L1", right: "R1" },
  { left: "L2", right: "R2" },
  { left: "L3", right: "R3" },
  { left: "L4", right: "R4" },
  { left: "L5", right: "R5" },
];

describe("metachronal gait stance", () => {
  const gaits = [
    { name: "one pair", phases: [0, 0.5], lag: 0.5, duty: 0.5, planted: 1 },
    { name: "trot", phases: [0.5, 0, 0, 0.5], lag: 0.5, duty: 0.5, planted: 2 },
    { name: "tripod", phases: [0, 0.5, 0.5, 0, 0, 0.5], lag: 0.5, duty: 0.5, planted: 3 },
    { name: "tetrapod", phases: [0.5, 0, 0, 0.5, 0.5, 0, 0, 0.5], lag: 0.5, duty: 0.5, planted: 4 },
    {
      name: "wave",
      phases: [0.5, 0, 0.375, 0.875, 0.25, 0.75, 0.125, 0.625, 0, 0.5],
      lag: 0.125,
      duty: 0.75,
      planted: undefined,
    },
  ] as const;
  for (const { name, phases, lag, duty, planted } of gaits)
    test(`${name} owns planted supports at touchdown, lift and cycle wrap`, () => {
      const timing = Cycle.metachronal({ pairs: pairs.slice(0, phases.length / 2), lag, duty });
      assert.ok(timing.success);
      const cycle = Cycle.prepareFromTime({
        name,
        start: -1,
        frequency: 1,
        footfalls: timing.value,
      });
      assert.ok(cycle.success);
      const footfalls = cycle.value.footfalls(0);
      assert.equal(footfalls.length, phases.length);
      const plans = footfalls.map((footfall, index) => {
        const pair = pairs[Math.floor(index / 2)]!;
        assert.equal(footfall.effector, index % 2 === 0 ? pair.left : pair.right);
        const plan = Stride.preparePlan({
          carrier,
          cycle: cycle.value,
          footfall,
          mount: { x: 0, y: 0, z: 0 },
          lift: 0.1,
          start: 0,
          end: 1,
        });
        assert.ok(plan.success);
        const stance = plan.value.stances.find((entry) => entry.index === 1);
        const phase = phases[index]!;
        assert.ok(stance);
        assert.ok(nclose(stance.start, phase, 1e-12));
        assert.ok(nclose(stance.end, phase + duty, 1e-12));
        return plan.value;
      });
      for (let step = 0; step <= 32; ++step) {
        const time = step / 32;
        // This grid covers every transition and both neighboring intervals.
        const expected = phases.map((phase) => (time - phase + 1) % 1 < duty);
        const actual = plans.map((plan) => plan.sample(time).planted);
        assert.deepEqual(actual, expected, `film second ${time}`);
        if (planted !== undefined) assert.equal(actual.filter(Boolean).length, planted);
      }
    });

  test("refuses a repeated effector at its second slot within and across pairs", () => {
    const within = Cycle.metachronal({
      pairs: [{ left: "L1", right: "L1" }],
      duty: 0.5,
      lag: 0.5,
    });
    assert.ok(!within.success);
    assert.equal(within.errors[0]!.cause, "pairs");
    assert.equal(within.errors[0]!.axis, "pairs[0].right");
    const across = Cycle.metachronal({
      pairs: [pairs[0]!, pairs[1]!, { right: "L1" }],
      duty: 0.5,
      lag: 0.5,
    });
    assert.ok(!across.success);
    assert.equal(across.errors[0]!.cause, "pairs");
    assert.equal(across.errors[0]!.axis, "pairs[2].right");
    assert.equal(across.errors[0]!.value, 2);
    const feasible = across.errors[0]?.feasible;
    assert.ok(feasible?.kind === "range");
    assert.equal(feasible.maximum, 1);
    assert.equal(feasible.unit, "occurrences");
  });
});

function carrier(t: number): IAutoMovieTransform {
  return {
    translation: { x: 0, y: 0, z: t },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    scale: { x: 1, y: 1, z: 1 },
  };
}
