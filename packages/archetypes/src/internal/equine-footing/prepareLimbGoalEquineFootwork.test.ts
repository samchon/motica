import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieTransform } from "@automovie/interface";

import type { IQuadrupedRidePoseGoal } from "../quadruped-placement/IQuadrupedRidePoseGoal";
import type { IEquineFootworkPlan } from "./IEquineFootworkPlan";
import { prepareLimbGoalEquineFootwork } from "./prepareLimbGoalEquineFootwork";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("prepareLimbGoalEquineFootwork", (): void => {
  const identity: IAutoMovieTransform = {
    translation: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    scale: { x: 1, y: 1, z: 1 },
  };
  const emptyPlan: IEquineFootworkPlan = {
    backing: new Set(),
    instants: [],
    lateral: [],
    bank: [],
    scramble: [],
    edges: [],
    distance: (t: number): number => t,
  };
  const baseGoal: IQuadrupedRidePoseGoal = { z: 0.4, lift: 0.05, fold: 10 };

  test("passes a fore and hind goal through unchanged when no technique window is active", (): void => {
    const fore = prepareLimbGoalEquineFootwork(emptyPlan, true, { x: 0.2, y: 0, z: 0.5 }, { x: 0.2, y: 1.0, z: 0.5 }, undefined);
    const hind = prepareLimbGoalEquineFootwork(emptyPlan, false, { x: 0.2, y: 0, z: -0.5 }, { x: 0.2, y: 1.1, z: -0.5 }, undefined);
    assert.deepEqual(requireArchetypeFixture(fore(1, baseGoal, identity)), baseGoal);
    assert.deepEqual(requireArchetypeFixture(hind(1, baseGoal, identity)), baseGoal);
  });

  test("applies an arena slide only to hind limbs during the slide interval", (): void => {
    const slidingPlan: IEquineFootworkPlan = {
      ...emptyPlan,
      slide: { from: 2, contact: 4, advance: 0.35 },
    };
    const fore = prepareLimbGoalEquineFootwork(slidingPlan, true, { x: 0.2, y: 0, z: 0.5 }, { x: 0.2, y: 1.0, z: 0.5 }, undefined);
    const hind = prepareLimbGoalEquineFootwork(slidingPlan, false, { x: 0.2, y: 0, z: -0.5 }, { x: 0.2, y: 1.1, z: -0.5 }, undefined);
    assert.deepEqual(requireArchetypeFixture(fore(4, baseGoal, identity)), baseGoal);
    const slid = requireArchetypeFixture(hind(4, baseGoal, identity));
    // At contact the hind plants on the floor (lift = 0, fold = 0) at neutral.z + slide.advance.
    assert.equal(slid.lift, 0);
    assert.equal(slid.fold, 0);
    assert.ok(Math.abs(slid.z - (-0.5 + 0.35)) <= 1e-12);
  });
});
