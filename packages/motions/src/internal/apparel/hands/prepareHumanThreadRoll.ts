import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { SelectWardrobeSleeveRoll } from "../../wardrobe/SelectWardrobeSleeveRoll";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { prepareWardrobeArmGrip } from "./prepareWardrobeArmGrip";
import { prepareWardrobeGrip } from "./prepareWardrobeGrip";
import { wardrobeFinding } from "./wardrobeFinding";

/** Choose one roll that takes the passage keys within the site limit. */
export function prepareHumanThreadRoll(
  { body, entry }: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
): SelectWardrobeSleeveRoll {
  const put: ReturnType<typeof prepareWardrobeArmGrip> = prepareWardrobeArmGrip(body, side);
  const read: ReturnType<typeof prepareWardrobeGrip> = prepareWardrobeGrip(body, side);
  return (
    points: readonly IAutoMovieVector3[],
    rotations: readonly IAutoMovieQuaternion[],
  ): IAutoMovieResult<IAutoMovieQuaternion, IAutoMovieMotionError, null> => {
    let least: number = Infinity;
    for (const rotation of rotations) {
      let miss: number = 0;
      for (const position of points) {
        const actual: IAutoMovieVector3 = read(
          put(entry.posture, { position, rotation }),
        ).position;
        miss = Math.max(miss, AutoMovieEngineVector3.distance(actual, position));
        if (miss >= least) break;
      }
      if (miss <= AutoMovieEngineFilmTolerance.SITE) return { success: true, value: rotation };
      least = Math.min(least, miss);
    }
    return refuseHumanMotion(wardrobeFinding(
      "reach",
      least,
      "the posed grip cannot take the sleeve's entry, opening and exit in one roll",
    ), entry.time);
  };
}
