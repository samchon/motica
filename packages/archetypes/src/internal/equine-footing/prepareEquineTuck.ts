import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";
import type { IQuadrupedLimbPrepared } from "../quadruped-anatomy/IQuadrupedLimbPrepared";
import { prepareQuadrupedLimb } from "../quadruped-anatomy/prepareQuadrupedLimb";
import { requireStockArchetype } from "../seeded-parameters/requireStockArchetype";
import type { IQuadrupedRidePoseGoal } from "../quadruped-placement/IQuadrupedRidePoseGoal";
import { EQUINE_TUCK_FOLD } from "./EQUINE_TUCK_FOLD";
import type { EquineTuckTuck } from "./EquineTuckTuck";

/**
 * Prepare one limb's tuck from its neutral chain.
 * @param chain The limb's neutral joint points, model metres, attachment
 * first and hoof endpoint last.
 * @param fold The tuck's greatest fold, degrees.
 * @param fore Whether the chain is a fore's.
 * @returns The tuck reader.
 * @throws {RangeError} Through `prepareQuadrupedLimb` for an unsupported chain.
 */
export function prepareEquineTuck(
  chain: readonly IAutoMovieVector3[],
  fold: number = EQUINE_TUCK_FOLD,
  fore: boolean = true,
): EquineTuckTuck {
  const limb: IQuadrupedLimbPrepared = requireStockArchetype(prepareQuadrupedLimb(chain, fore, undefined, {
    archetype: "horse", path: fore ? "$input.animal.fore" : "$input.animal.hind",
  }));
  const top: IAutoMovieVector3 = chain[0]!;
  return (
    goal: IQuadrupedRidePoseGoal,
    weight: number,
  ): IQuadrupedRidePoseGoal => {
    if (weight <= 0) return goal;
    const folded: number = Math.max(goal.fold, weight * fold);
    const reach: number = limb.range(folded).maximum;
    // The folded limb carries its hoof back under its elbow or stifle, the second joint.
    const z: number = goal.z + weight * (chain[1]!.z - goal.z);
    const across: number = Math.hypot((goal.x ?? top.x) - top.x, z - top.z);
    if (across >= reach) return goal;
    const hanging: number =
      top.y - Math.sqrt(reach * reach - across * across);
    // The hang is the body's own: the swing's ground plane yields, by the same weight, to the body's floor, so a pitched or terrain-borne swing hangs under the shoulder and lands back on its plane.
    const surface: AutoMovieArchetypeQuadrupedFooting.ISurface | undefined =
      goal.surface === undefined
        ? undefined
        : {
            point: AutoMovieEngineVector3.prepareLerp(goal.surface.point, {
              ...goal.surface.point,
              y: 0,
            })(weight),
            normal: AutoMovieEngineVector3.normalize(
              AutoMovieEngineVector3.prepareLerp(goal.surface.normal, {
                x: 0,
                y: 1,
                z: 0,
              })(weight),
            ),
          };
    // The lift is measured from that plane along its normal, so the hang is reached from the plane's height under the hoof.
    const x: number = goal.x ?? top.x;
    const base: number =
      surface === undefined
        ? 0
        : surface.point.y -
          (surface.normal.x * (x - surface.point.x) +
            surface.normal.z * (z - surface.point.z)) /
            surface.normal.y;
    return {
      ...goal,
      ...(surface === undefined ? {} : { surface }),
      z,
      fold: folded,
      lift: Math.max(goal.lift, (hanging - base) / (surface?.normal.y ?? 1)),
    };
  };
}
