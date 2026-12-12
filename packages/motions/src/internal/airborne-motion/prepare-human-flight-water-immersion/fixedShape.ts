import type { IAutoMovieMotionHumanPosture } from "@automovie/interface";

import { humanPostureHeadingAngles } from "../../body-kinematics/humanPostureHeadingAngles";
import { turnHumanPosture } from "../../body-kinematics/turnHumanPosture";

/** Fold a fixed turn into the direct shape before a world translation. */
export function fixedShape(key: IAutoMovieMotionHumanPosture): IAutoMovieMotionHumanPosture {
  // Only the top-level angles, root and turn change, so a shallow copy keeps
  // the key intact; a deep copy cannot carry a goal family's readers.
  const posture: IAutoMovieMotionHumanPosture = { ...key };
  if (posture.rotation !== undefined) {
    const placed: ReturnType<typeof turnHumanPosture> = turnHumanPosture(
      posture,
    );
    Object.assign(posture, humanPostureHeadingAngles(placed.rotation));
    posture.root = placed.position;
    delete posture.rotation;
  }
  return posture;
}
