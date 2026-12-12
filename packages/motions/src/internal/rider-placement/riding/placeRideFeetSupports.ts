import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanRide,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { HUMAN_FOOT_BEARING } from "../../foot-support/HUMAN_FOOT_BEARING";
import type { IPlaceRideFeetRetained } from "./IPlaceRideFeetRetained";
import type { IPlaceRideFeetRideFoot } from "./IPlaceRideFeetRideFoot";
import type { IPlaceRideFeetRidePedal } from "./IPlaceRideFeetRidePedal";
import type { IPlaceRideFeetSupports } from "./IPlaceRideFeetSupports";
import { placeRideFeetRetain } from "./placeRideFeetRetain";
import { enteringBall } from "./placeRideFeetSupports-operations/enteringBall";
import { placeRideFeetPlacedRideFoot } from "./placeRideFeetSupports-operations/placeRideFeetPlacedRideFoot";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Distinguish acquired supports from an existing plant or pedal.
 */
export function placeRideFeetSupports(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanRide.IParams>,
  support: IAutoMovieMotionHumanPropReader,
): IAutoMovieResult<IPlaceRideFeetSupports, IAutoMovieMotionError, null> {
  const { feet, on, placeFeet }: IAutoMovieMotionHumanRide.IParams =
    context.params;
  const { limbs }: IAutoMovieMotionHumanPosture = context.entry.posture;
  const warnings: IAutoMovieMotionError[] = [];
  const pedals: IPlaceRideFeetRidePedal[] = [];
  const placed: IPlaceRideFeetRideFoot[] = [];
  const retained: IPlaceRideFeetRetained[] = [];
  for (const side of ["left", "right"] as const) {
    const id: string | undefined = side === "left" ? feet?.left : feet?.right;
    if (id === undefined) continue;
    const goal: IAutoMovieHumanLimbGoal | undefined =
      side === "left" ? limbs.leftLeg : limbs.rightLeg;
    const rest: IAutoMovieMotionHumanProp.IPointsEntry | undefined =
      support.prop.points[id];
    if (rest === undefined || goal === undefined)
      return withContactWarnings(refuseHumanMotion({
        kind: "affordance",
        axis: "feet",
        value: id,
        feasible: {
          kind: "alternatives",
          values: Object.keys(support.prop.points),
        },
        reason:
          rest === undefined
            ? `${on} has no point ${id} for the ${side} foot`
            : `the ${side} foot rests on nothing of ${on} when the ride begins`,
        fix: "name one of the support's points, and sit with that foot on its rest first",
      }, context.offset), { warnings });
    if (placeFeet === true) {
      const foot: ReturnType<typeof placeRideFeetPlacedRideFoot> =
        placeRideFeetPlacedRideFoot(context, support, side, id, rest);
      if (!foot.success) return withContactWarnings(foot, { warnings });
      warnings.push(...(foot.warnings ?? []));
      placed.push(foot.value);
      continue;
    }
    const held: ReturnType<typeof placeRideFeetRetain> = placeRideFeetRetain({
      entry: context.entry,
      foot: context.entry.feet[side],
      goal,
      support,
      side,
      id,
      start: context.offset,
    });
    if (!held.success) return withContactWarnings(held, { warnings });
    warnings.push(...(held.warnings ?? []));
    if (held.value !== undefined) {
      retained.push(held.value);
      continue;
    }
    const began: IAutoMovieVector3 | undefined = support.prop.point?.(id)?.(
      context.offset,
      support.state?.(context.offset) ?? {},
    )?.point;
    if (began === undefined) continue;
    // The ride keeps the foot where it entered on the part, so the ball
    // must already bear on it: within the bearing tolerance, as `admit`
    // holds a placed sole.
    const gap: number = AutoMovieEngineVector3.distance(
      enteringBall(context, side),
      began,
    );
    if (gap > HUMAN_FOOT_BEARING)
      return withContactWarnings(refuseHumanMotion({
        kind: "reach",
        axis: "feet",
        value: gap,
        feasible: {
          kind: "range",
          minimum: 0,
          maximum: HUMAN_FOOT_BEARING,
          unit: "m",
        },
        reason: `the ${side} foot's ball rests ${(1000 * gap).toFixed(1)} mm off ${id} of ${on} when the ride begins, and the ride would keep it there`,
        fix: "sit with the ball of that foot on its rest first, on a seat whose rests that leg reaches",
      }, context.offset, began), { warnings });
    pedals.push({ side, id, began });
  }
  return { success: true, value: { pedals, placed, retained }, warnings };
}
