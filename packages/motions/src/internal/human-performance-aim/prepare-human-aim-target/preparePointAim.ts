import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanPerformanceAim,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionTarget,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { HumanAimReader } from "../HumanAimReader";
import { heading } from "./heading";
import { turned } from "./turned";

/**
 * The aim at a point of the world or of the performer's frame.
 */
export function preparePointAim(
  target: Extract<IAutoMovieMotionTarget, { kind: "point" }>,
  own: IAutoMovieMotionHumanPerformanceAim.IOwn,
): HumanAimReader {
  if (target.frame === "world") {
    const normal: IAutoMovieVector3 | undefined =
      target.normal === undefined
        ? undefined
        : AutoMovieEngineVector3.normalize(target.normal);
    return (
      _: number,
      posture: IAutoMovieMotionHumanPosture,
    ): ReturnType<HumanAimReader> => ({ success: true, value: {
      point: target.at,
      normal:
        normal === undefined
          ? AutoMovieEngineVector3.scale(heading(posture.yaw), -1)
          : { ...normal },
    } });
  }
  // A point stated in statures is the performer's own measure times its
  // stature, so it fits any body.
  const at: IAutoMovieVector3 =
    target.frame === "stature"
      ? AutoMovieEngineVector3.scale(target.at, own.body.measure.stature)
      : target.at;
  return (
    _: number,
    posture: IAutoMovieMotionHumanPosture,
  ): ReturnType<HumanAimReader> => {
    const forward: IAutoMovieVector3 = heading(posture.yaw);
    return { success: true, value: {
      point: AutoMovieEngineVector3.add(
        { x: posture.root.x, y: 0, z: posture.root.z },
        turned(forward, at),
      ),
      normal:
        target.normal === undefined
          ? AutoMovieEngineVector3.scale(forward, -1)
          : AutoMovieEngineVector3.normalize(turned(forward, target.normal)),
    } };
  };
}
