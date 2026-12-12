import { AutoMovieEngineKinematics } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanResolveHumanPosture,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanPoseBones } from "../body-kinematics/IHumanPoseBones";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { prepareReadHumanFoot } from "../foot-support/prepareReadHumanFoot";
import type { IHumanBalanceReadingPlaced } from "./IHumanBalanceReadingPlaced";
import { plantedBearingPoints } from "./plantedBearingPoints";

/**
 * Solve once and prepare only the common mass-centre and support geometry.
 * Parameter body: The body.
 * Parameter frames: The prepared bone frames; every bone when absent.
 * Parameter mass: The prepared mass model; the body's own when absent.
 * Parameter sides: The feet whose outlines bear; both when absent.
 * Parameter support: Test fixed world contacts for admission or read the displayed soles.
 * Returns: The reader of a posture's feet, mass centre and bearing base, world
 * metres.
 */
export function prepareHumanBalanceReadingPlacement(
  body: IAutoMovieMotionHumanBody,
  frames?: IHumanPoseBones,
  mass?: AutoMovieEngineKinematics.IPreparedMassModel,
  sides?: readonly AutoMovieHumanSide[],
  support: "displayed" | "planted" = "displayed",
): (posture: IAutoMovieMotionHumanPosture) => IHumanBalanceReadingPlaced {
  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(body);
  const read: IHumanPoseBones = frames ?? preparePoseBones(body);
  const readFoot: ReturnType<typeof prepareReadHumanFoot> =
    prepareReadHumanFoot(body);
  const place: (bones: IAutoMovieResolvedBones) => IAutoMovieVector3 =
    mass === undefined
      ? AutoMovieEngineKinematics.prepareResolveAutoMovieCenterOfMassPlace(
          body.massModel,
        )
      : mass.place;
  return (posture: IAutoMovieMotionHumanPosture): IHumanBalanceReadingPlaced => {
    const solved: IAutoMovieMotionHumanResolveHumanPosture.ISeeded = resolve(posture);
    const bones: IAutoMovieResolvedBones = read(solved.pose);
    const feet: ReturnType<ReturnType<typeof prepareReadHumanFoot>> =
      readFoot(bones);
    return {
      ...(solved.admission === undefined ? {} : { admission: solved.admission }),
      feet,
      centre: place(bones),
      base: support === "planted"
        ? plantedBearingPoints(posture, bones, feet, sides)
        : feet.base(sides),
    };
  };
}
