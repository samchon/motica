import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { prepareQuadrupedLimb } from "../quadruped-anatomy/prepareQuadrupedLimb";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import type { IQuadrupedRidePoseGoal } from "../quadruped-placement/IQuadrupedRidePoseGoal";
import type { EquineTuckTuck } from "./EquineTuckTuck";
import { prepareEquineTuck } from "./prepareEquineTuck";

/** A fore hanging straight down from its shoulder at 1.25 m. */
const CHAIN: readonly IAutoMovieVector3[] = [1.25, 0.875, 0.5, 0.25, 0].map(
  (y: number): IAutoMovieVector3 => ({ x: 0.25, y, z: 0.625 }),
);

/** The fore's greatest reach at a fold, degrees: the hang's radius. */
function reach(fold: number): number {
  return requireArchetypeFixture(prepareQuadrupedLimb(CHAIN, true, undefined, { archetype: "horse", path: "$input.limb" })).range(fold).maximum;
}

describe("prepareEquineTuck", (): void => {
  const tuck: EquineTuckTuck = prepareEquineTuck(CHAIN, 90);
  const goal: IQuadrupedRidePoseGoal = { x: 0.25, z: 0.9, lift: 0, fold: 0 };

  test("leaves the goal alone without weight", (): void => {
    assert.equal(tuck(goal, 0), goal);
  });

  test("hangs the hoof from the shoulder at the folded limb's reach", (): void => {
    const full: IQuadrupedRidePoseGoal = tuck(goal, 1);
    assert.ok(Math.abs(full.z - 0.625) < 1e-15);
    assert.equal(full.fold, 90);
    assert.ok(Math.abs(full.lift - (1.25 - reach(90))) < 1e-12);
    // Half the weight folds half as far and draws the hoof half as far back.
    const half: IQuadrupedRidePoseGoal = tuck(goal, 0.5);
    assert.ok(Math.abs(half.z - 0.7625) < 1e-15);
    assert.equal(half.fold, 45);
    assert.ok(
      Math.abs(
        Math.hypot(half.z - 0.625, 1.25 - half.lift) - reach(45),
      ) < 1e-12,
    );
  });

  test("never unfolds or lowers a goal already folded or lifted further", (): void => {
    const held: IQuadrupedRidePoseGoal = tuck(
      { ...goal, fold: 120, lift: 1 },
      0.5,
    );
    assert.equal(held.fold, 120);
    assert.equal(held.lift, 1);
  });

  test("leaves a goal beyond the folded reach alone", (): void => {
    const far: IQuadrupedRidePoseGoal = { ...goal, x: 5 };
    assert.equal(tuck(far, 1), far);
  });

  test("hangs from the body's floor as the swing's plane yields to it by the weight", (): void => {
    const sloped: IQuadrupedRidePoseGoal = {
      ...goal,
      surface: {
        point: { x: 0.25, y: -0.2, z: 0.625 },
        normal: { x: 0, y: 1, z: 0 },
      },
    };
    const half: IQuadrupedRidePoseGoal = tuck(sloped, 0.5);
    assert.deepEqual(half.surface, {
      point: { x: 0.25, y: -0.1, z: 0.625 },
      normal: { x: 0, y: 1, z: 0 },
    });
    // The lift is measured from the plane, 0.1 m down, to the same hang.
    assert.ok(
      Math.abs(
        Math.hypot(half.z - 0.625, 1.25 - (half.lift - 0.1)) - reach(45),
      ) < 1e-12,
    );
  });
});
