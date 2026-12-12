import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { IQuadrupedRootRangeBound } from "./IQuadrupedRootRangeBound";
import type { IQuadrupedRootRangeConstraint } from "./IQuadrupedRootRangeConstraint";
import type { QuadrupedScapulaFore } from "./QuadrupedScapulaFore";
import { highQuadrupedPelvis as quadrupedPelvisHigh } from "./highQuadrupedPelvis";
import { limbBoundsQuadrupedRootRange } from "./limbBoundsQuadrupedRootRange";
import { loadedQuadrupedRootRange } from "./loadedQuadrupedRootRange";
import { slackQuadrupedRootRange } from "./slackQuadrupedRootRange";

/**
 * Intersect the limbs' fixed bounds with the body floor, naming the binding
 * limbs. A fore swing solved separately for longitude supplies no fixed
 * bound from its original position.
 */
export function boundsQuadrupedRootRange(
  constraints: Readonly<
    Record<AutoMovieArchetypeQuadrupedBody.Limb, IQuadrupedRootRangeConstraint>
  >,
  floorMinimum: number,
  freeFore?: ReadonlySet<QuadrupedScapulaFore>,
): IQuadrupedRootRangeBound {
  const bound: IQuadrupedRootRangeBound = {
    minimum: floorMinimum,
    maximum: Infinity,
  };
  for (const limb of AutoMovieArchetypeQuadrupedBody.LIMBS) {
    if ((limb === "leftFore" || limb === "rightFore") && freeFore?.has(limb) === true) continue;
    const [low, high] = limbBoundsQuadrupedRootRange(limb, constraints[limb]);
    // The planted hooves set the body's height and a swinging hoof adapts: the less a hoof bears, the less its reach caps the root.
    const capped: number = slackQuadrupedRootRange(high, constraints[limb]);
    if (low > bound.minimum) [bound.minimum, bound.lowest] = [low, limb];
    if (capped < bound.maximum) [bound.maximum, bound.highest] = [capped, limb];
  }
  // Both hips ride one pelvis: the hinds bound the root jointly, exactly while either bears, since one turn of the pelvis serves both.
  const left: IQuadrupedRootRangeConstraint = constraints.leftHind;
  const right: IQuadrupedRootRangeConstraint = constraints.rightHind;
  if (left.pelvis !== undefined && right.pelvis !== undefined) {
    const shared: number = slackQuadrupedRootRange(
      quadrupedPelvisHigh([
        { joint: left.pelvis, goal: left.goal, reach: left.reach },
        { joint: right.pelvis, goal: right.goal, reach: right.reach },
      ]),
      loadedQuadrupedRootRange(left) >= loadedQuadrupedRootRange(right)
        ? left
        : right,
    );
    if (shared < bound.maximum)
      [bound.maximum, bound.highest] = [
        shared,
        limbBoundsQuadrupedRootRange("leftHind", left)[1] <= limbBoundsQuadrupedRootRange("rightHind", right)[1]
          ? "leftHind"
          : "rightHind",
      ];
  }
  return bound;
}
