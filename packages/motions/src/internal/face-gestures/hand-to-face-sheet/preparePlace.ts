import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanTarget,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanFramePoint } from "../../reference-frames/prepareHumanFramePoint";
import type { ISight } from "./ISight";
import type { OfContext } from "./OfContext";
import type { OfResult } from "./OfResult";
import { UPPER_ARM } from "./UPPER_ARM";
import { prepareLay } from "./prepareLay";
import { prepareSight } from "./prepareSight";

/**
 * Place a near display on the reading line or a camera at eye level at arm's length.
 *
 * @param context The body.
 * @param side The hand.
 * @param level Whether to use the performer's level heading for a camera.
 * @returns For the posture so far, whose trunk carries the eyes and the
 * shoulder, the place.
 */
export function preparePlace(
  context: Pick<IAutoMovieMotionHumanActionContext, OfContext>,
  side: AutoMovieHumanSide,
  level: boolean = false,
): (
  posture: IAutoMovieMotionHumanPosture,
) => Pick<IAutoMovieMotionHumanTarget.IPlace, OfResult> {
  const sight: ReturnType<typeof prepareSight> = prepareSight(context, side);
  if (level) {
    const { upperArm, forearm } = context.body.measure;
    const reach: number = upperArm + forearm;
    return (posture: IAutoMovieMotionHumanPosture): Pick<IAutoMovieMotionHumanTarget.IPlace, OfResult> => {
      const { bones, eyes }: ISight = sight(posture);
      const shoulder: IAutoMovieVector3 = bones[UPPER_ARM[side]]!.worldPosition;
      // Intersect the shoulder's reach sphere with the eyes' height
      // in the forward plane through the acting shoulder.
      const rise: number = Math.max(-reach, Math.min(reach, eyes.y - shoulder.y));
      const point: IAutoMovieVector3 = prepareHumanFramePoint({
        origin: shoulder,
        yaw: posture.yaw,
      })({ x: 0, y: rise, z: Math.sqrt(reach ** 2 - rise ** 2) });
      return {
        point,
        normal: AutoMovieEngineVector3.normalize(
          AutoMovieEngineVector3.subtract(point, eyes),
        ),
      };
    };
  }
  const lay: ReturnType<typeof prepareLay> = prepareLay(context, side);
  return (
    posture: IAutoMovieMotionHumanPosture,
  ): Pick<IAutoMovieMotionHumanTarget.IPlace, OfResult> =>
    lay(posture, sight(posture));
}
