import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePose,
} from "@automovie/interface";

import type { HumanArmSwingAngles } from "./HumanArmSwingAngles";
import type { HumanArmSwingEntered } from "./HumanArmSwingEntered";
import type {
  IPreparedHumanArmSwingClearance as IPreparedSwingClearance,
} from "./IPreparedHumanArmSwingClearance";
import {
  prepareHumanArmSwingClearance as prepareCleared,
} from "./prepareHumanArmSwingClearance";

/** The body and its quiet clearance, with either a held or a borrowed entry. */
export function prepareHumanArmSwingEntry(
  body: IAutoMovieMotionHumanBody,
  sides: readonly AutoMovieHumanSide[],
): IPreparedSwingEntry {
  const cleared: IPreparedSwingClearance = prepareCleared(body)(sides)();
  return {
    bind(entered?: HumanArmSwingEntered): IPreparedSwing {
      const baseline: ReturnType<typeof cleared.baseline> = cleared.baseline(entered);
      return (
        posture: IAutoMovieMotionHumanPosture,
        resolved?: IAutoMoviePose,
        hinted?: HumanArmSwingAngles,
      ): IAutoMovieMotionHumanPosture =>
        cleared.write(posture, resolved, undefined, hinted, baseline).value;
    },
    read(posture: IAutoMovieMotionHumanPosture, entered: HumanArmSwingEntered): IAutoMovieMotionHumanPosture {
      return cleared.write(
        posture,
        undefined,
        undefined,
        undefined,
        undefined,
        entered,
      ).value;
    },
  };
}

type IPreparedSwing = (
  posture: IAutoMovieMotionHumanPosture,
  resolved?: IAutoMoviePose,
  hinted?: HumanArmSwingAngles,
) => IAutoMovieMotionHumanPosture;

interface IPreparedSwingEntry {
  bind(entered?: HumanArmSwingEntered): IPreparedSwing;
  read(posture: IAutoMovieMotionHumanPosture, entered: HumanArmSwingEntered): IAutoMovieMotionHumanPosture;
}
