import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieMotionProp } from "../../../entity/AutoMovieMotionProp";
import { vegetation } from "./vegetation";

describe("vegetation", () => {
  test("bends the branch with the shot's seeded wind on the film clock and replays it", () => {
    const plan = vegetation(PROPS);
    const replay = vegetation(PROPS);
    if (!plan.success || !replay.success) throw new Error("the bend should prepare");
    assert.ok(plan.value !== null && replay.value !== null);
    const later = plan.value(5);
    const earlier = plan.value(2);
    const repeated = replay.value(5);
    assert.ok(!near(later.tip, earlier.tip), "the gusts move with the clock");
    assert.ok(near(later.tip, repeated.tip), "tip replays");
    assert.ok(near(later.axis, repeated.axis), "axis replays");
    assert.ok(Math.abs(later.angle(0.5) - repeated.angle(0.5)) < 1e-9, "angle replays");
  });

  test("passes a wind refusal and a branch refusal through", () => {
    const gusty = vegetation({ ...PROPS, wind: { ...PROPS.wind, gusts: { intensity: 0.12, length: 0, seed: "garden" } } });
    assert.equal(gusty.success, false);
    if (!gusty.success) {
      assert.equal(gusty.errors[0]!.cause, "gusts");
      assert.equal(gusty.errors[0]!.axis, "gusts.length");
    }
    const pointed = vegetation({ ...PROPS, branch: { ...PROPS.branch, tip: 0 } });
    assert.equal(pointed.success, false);
    if (!pointed.success) {
      assert.equal(pointed.errors[0]!.cause, "branch");
      assert.equal(pointed.errors[0]!.axis, "branch.tip");
    }
  });
});

/** A 2 m upright branch in an 8 m/s gusty wind along +X. */
const PROPS: AutoMovieMotionProp.IVegetation = {
  branch: {
    base: { x: 3, y: 1, z: 2 },
    direction: { x: 0, y: 1, z: 0 },
    length: 2,
    radius: 0.1,
    tip: 0.08,
    stiffness: 1e7,
    density: 600,
    leaves: 0.4,
    damping: 0.2,
  },
  wind: {
    mean: { x: 8, y: 0, z: 0 },
    gusts: { intensity: 0.12, length: 4, seed: "garden" },
  },
};

/** Whether two vectors agree within 1e-9 on every axis. */
function near(a: IAutoMovieVector3, b: IAutoMovieVector3): boolean {
  return Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.y - b.y) < 1e-9 && Math.abs(a.z - b.z) < 1e-9;
}
