import type {
  AutoMovieHumanoidRegion,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanTrunk,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IWearableSite } from "./prepare-wearable-site/IWearableSite";
import { prepareWearablePlacement } from "./prepareWearablePlacement";

/**
 * A wearable's site on a posture, read once and tried at many turns.
 * Parameter body: The body.
 * Parameter prop: The wearable.
 * Parameter region: The region it goes onto.
 * Returns: For the posture whose region receives the wearable, `frame`, the
 * wearable's world frame at a turn about the region's normal, degrees; `point`,
 * a copy of the region's world point, metres.
 * A missing socket is reported before any posture is read.
 */
export function prepareWearableSite(
  body: IAutoMovieMotionHumanBody,
  prop: IAutoMovieMotionHumanProp,
  region: AutoMovieHumanoidRegion,
  filmTime?: number,
): IAutoMovieResult<(posture: IAutoMovieMotionHumanPosture) => IWearableSite, IAutoMovieMotionError, null> {
  const placement: ReturnType<typeof prepareWearablePlacement> =
    prepareWearablePlacement(body, prop, region, filmTime);
  if (!placement.success) return placement;
  const { align, place, trunk, wear }: typeof placement.value = placement.value;
  function read(posture: IAutoMovieMotionHumanPosture): IWearableSite {
    const at: IAutoMovieMotionHumanTrunk.IRegionResult = trunk(posture);
    const aligned: IAutoMovieQuaternion = align(at, posture.yaw);
    function frame(turn: number): IAutoMovieRigidTransform {
      return place(at, aligned, turn);
    }
    return { socket: wear.frame.translation, frame, point: (): IAutoMovieVector3 => ({ ...at.point }) };
  }
  return { ...placement, value: read };
}
