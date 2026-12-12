import { AutoMovieEngineMath, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanBalance,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanTrunkBalance } from "../body-kinematics/prepareHumanTrunkBalance";
import type { Balance } from "../body-kinematics/prepare-human-trunk-balance/Balance";
import { humanFrameForward } from "../floor-support/crawl/humanFrameForward";
import type { SupportOffset as HumanPhysicsSupportOffset } from "../law/human-physics/SupportOffset";
import { prepareSupportOffset } from "../law/human-physics/prepareSupportOffset";
import { prepareWeightAt } from "../law/human-physics/prepareWeightAt";
import type { IHumanBalanceReadingPlaced } from "./IHumanBalanceReadingPlaced";
import { prepareHumanBalanceReadingPlacement } from "./prepareHumanBalanceReadingPlacement";

/**
 * Correct over the specified bearing soles, or in the sagittal plane over both
 * feet for a two-footed reach.
 */
export function prepareGroundedBalance(
  body: IAutoMovieMotionHumanBody,
  window: IAutoMovieMotionHumanBalance.Window,
  bearing?: (t: number) => readonly AutoMovieHumanSide[],
  weightAt: (t: number) => number = prepareWeightAt(window),
): IAutoMovieResult<IAutoMovieMotionHumanPrimitive["write"], IAutoMovieMotionError, null> {
  const prepared: ReturnType<typeof prepareHumanTrunkBalance> | undefined =
    window?.by === "trunk" ? prepareHumanTrunkBalance(body) : undefined;
  if (prepared?.success === false) return prepared;
  const trunk: Balance | undefined = prepared?.value;
  const hullOf: (points: readonly IAutoMovieVector3[]) => IAutoMovieVector3[] =
    AutoMovieEngineMath.prepareConvexHull2D();
  const supportOffset: ReturnType<typeof prepareSupportOffset> =
    prepareSupportOffset();
  // Placed once: the bearing sides vary by the second, and only pick which
  // soles of the placed feet make the base.
  const place: (
    posture: IAutoMovieMotionHumanPosture,
  ) => IHumanBalanceReadingPlaced = prepareHumanBalanceReadingPlacement(body);
  const value: IAutoMovieMotionHumanPrimitive["write"] = (posture, t, _before, projection): IAutoMovieMotionHumanPosture => {
    const weight: number = weightAt(t);
    if (weight === 0 || window === null) return posture;
    const sides: readonly AutoMovieHumanSide[] | undefined = bearing?.(t);
    if (trunk !== undefined) return trunk(posture, weight, projection, sides);

    const placed: IHumanBalanceReadingPlaced = place(posture);
    const support: IAutoMovieMotionHumanBalance.ISupport = {
      centre: placed.centre,
      points: sides === undefined ? placed.base : placed.feet.base(sides),
    };
    if (sides !== undefined) {
      const hull: IAutoMovieVector3[] = hullOf(support.points);
      if (
        hull.length < 3 ||
        AutoMovieEngineMath.preparePointInHull(hull)(support.centre)
      )
        return posture;
      const edge: ReturnType<
        ReturnType<typeof AutoMovieEngineMath.prepareNearestHullEdge>
      > = AutoMovieEngineMath.prepareNearestHullEdge(hull)(support.centre);
      const nearest: IAutoMovieVector3 =
        AutoMovieEngineMath.prepareClosestPointOnSegmentXZ(
          edge.start,
          edge.end,
        )(support.centre);
      return {
        ...posture,
        root: {
          x: posture.root.x + weight * (nearest.x - support.centre.x),
          y: posture.root.y,
          z: posture.root.z + weight * (nearest.z - support.centre.z),
        },
      };
    }

    // Intersect the sagittal line of travel with the hull of the bearing soles.
    const direction: IAutoMovieVector3 = humanFrameForward(posture.yaw);
    const shift: HumanPhysicsSupportOffset = supportOffset(support, direction);
    return shift === null || shift === 0
      ? posture
      : {
          ...posture,
          root: AutoMovieEngineVector3.addScaled(
            posture.root,
            direction,
            weight * shift,
          ),
        };
  };
  return { ...prepared, success: true, value };
}
