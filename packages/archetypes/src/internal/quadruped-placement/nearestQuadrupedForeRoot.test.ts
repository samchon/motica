import assert from "node:assert/strict";
import type { IAutoMovieVector3 } from "@automovie/interface";
import { test } from "vitest";

import type { IQuadrupedForeAttachment } from "../quadruped-anatomy/IQuadrupedForeAttachment";
import type { IQuadrupedForeSolution } from "../quadruped-anatomy/IQuadrupedForeSolution";
import { cutsQuadrupedForeTravel } from "../quadruped-anatomy/cutsQuadrupedForeTravel";
import { cutsQuadrupedForeRoot } from "../quadruped-anatomy/cutsQuadrupedForeRoot";
import { solveQuadrupedForeAttachment } from "../quadruped-anatomy/solveQuadrupedForeAttachment";
import { nearestQuadrupedForeRoot } from "./nearestQuadrupedForeRoot";

/**
 * @evidence contracts/development/testing.md#behavioral-verification The common root search reads the same constrained shoulder fit as the displayed ride. The original radial root still reaches far enough but violates flexion.
 * @evidence contracts/development/testing.md#independent-expectations For two unit bars and an ankle directly below the shoulder, flexion from down is the arccosine of half their span. At the nearest admitted root, the blade supplies 11.65 of the required 45 degrees.
 */
test("lowers the common root only as far as loaded shoulder flexion requires", (): void => {
  const target: IAutoMovieVector3 = { x: 0, y: -1.8, z: 0 };
  const pivot: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
  const input: Omit<IQuadrupedForeAttachment, "height"> = {
    joint: { pivot, glenoid: pivot },
    target,
    reach: { minimum: 0, maximum: 2 },
    margin: 256 * Number.EPSILON,
    upper: { x: 0, y: -1, z: 0 },
    lowerLength: 1,
    flexion: { min: 45, max: 60 },
  };
  assert.equal(fit(0), undefined);
  const chosen = nearestQuadrupedForeRoot(
    0,
    { minimum: -0.3, maximum: 0 },
    cutsQuadrupedForeRoot(input),
    input.margin,
    fit,
  );
  assert.ok(chosen !== undefined);
  const height: number = 2 * Math.cos((45 - 11.65) * Math.PI / 180) - 1.8;
  assert.ok(Math.abs(chosen.height - height) < 1e-12);
  assert.deepEqual(chosen.fit.points[4], target);

  /** Intersect the unit circles on the rear elbow branch. */
  function fit(y: number): IQuadrupedForeSolution | undefined {
    return solveQuadrupedForeAttachment({ ...input, height: y }, (shoulder) => {
      const middle: IAutoMovieVector3 = {
        x: 0,
        y: (shoulder.y + target.y) / 2,
        z: -Math.sqrt(1 - ((shoulder.y - target.y) / 2) ** 2),
      };
      return [shoulder, middle, middle, target, target];
    });
  }
});

/**
 * The circles y² + z² = 25 and (y − 5)² + (z − 4)² = 4 intersect at (187/41, 84/41) and (3, 4). At z = 2 the second disc only reaches y = 5, outside the first disc.
 */
test("finds asymmetric double support beyond the midpoint on either lead", (): void => {
  for (const sign of [-1, 1]) {
    const cuts: number[] = cutsQuadrupedForeTravel([
      { y: 0, z: 0, radius: 5 },
      { y: 5, z: sign * 4, radius: 2 },
    ]);
    function joint(z: number): number | undefined {
      const high: number = Math.sqrt(25 - z * z);
      const low: number = 5 - Math.sqrt(4 - (z - sign * 4) ** 2);
      return low <= high ? low : undefined;
    }
    assert.equal(joint(sign * 2), undefined);
    const chosen: ReturnType<typeof nearestQuadrupedForeRoot<number>> = nearestQuadrupedForeRoot(
      0, { minimum: -5, maximum: 5 }, cuts, 256 * Number.EPSILON, joint,
    );
    assert.ok(chosen !== undefined);
    assert.ok(Math.abs(chosen.height - sign * 84 / 41) <= 1e-12);
    assert.ok(Math.abs(chosen.fit - 187 / 41) <= 1e-12);
  }
});
