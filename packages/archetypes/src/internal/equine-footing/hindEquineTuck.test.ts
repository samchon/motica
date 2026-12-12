import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { prepareQuadrupedLimb } from "../quadruped-anatomy/prepareQuadrupedLimb";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import type { IQuadrupedRidePoseGoal } from "../quadruped-placement/IQuadrupedRidePoseGoal";
import { hindEquineTuck } from "./hindEquineTuck";

/** A hind hanging straight down from its hip at 1.25 m. */
const CHAIN: readonly IAutoMovieVector3[] = [1.25, 0.875, 0.5, 0.25, 0].map(
  (y: number): IAutoMovieVector3 => ({ x: 0.25, y, z: -0.625 }),
);

describe("hindEquineTuck", (): void => {
  test("folds the hock until the hind's reach is its length less the cohort's shortening", (): void => {
    // At the cohort's 1.553 m withers the hind shortens by 0.4 m, so the
    // straight 1.25 m hind tucks to a 0.85 m reach and its hoof rises 0.4 m.
    const tucked: IQuadrupedRidePoseGoal = hindEquineTuck(CHAIN, 1.553)(
      { z: -0.625, lift: 0, fold: 0 },
      1,
    );
    assert.ok(
      Math.abs(
        requireArchetypeFixture(prepareQuadrupedLimb(CHAIN, false, undefined, { archetype: "horse", path: "$input.limb" })).range(tucked.fold).maximum - 0.85,
      ) < 1e-9,
    );
    assert.ok(Math.abs(tucked.lift - 0.4) < 1e-9);
  });

  test("shortens a smaller horse in proportion to its height", (): void => {
    const tucked: IQuadrupedRidePoseGoal = hindEquineTuck(CHAIN, 1.553 / 2)(
      { z: -0.625, lift: 0, fold: 0 },
      1,
    );
    assert.ok(Math.abs(tucked.lift - 0.2) < 1e-9);
  });
});
