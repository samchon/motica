import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import type { IHumanBendArmPreset } from "./IHumanBendArmPreset";
import type { IHumanBendChain } from "./IHumanBendChain";
import type { IHumanBendFixed as IFixed } from "./IHumanBendFixed";
import type { IHumanBendMoment as IMoment } from "./IHumanBendMoment";
import type {
  IHumanBendSearchCandidate,
} from "./IHumanBendSearchCandidate";
import {
  prepareHumanBendLevelSolver,
} from "./prepareHumanBendLevelSolver";

/** Place the elbow as close as admitted to shoulder height. */
export function prepareHumanBendLevel(
  props: IFixed,
  preparePreset: IHumanBendArmPreset,
): (moment: IMoment) => IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
  return prepareHumanBendLevelSolver(
    props,
    preparePreset,
    "level",
    "upper arm",
    (chain: IHumanBendChain): number => chain.shoulder.y,
    () =>
      (candidate: IHumanBendSearchCandidate): number =>
        Math.min(candidate.strain, 10),
  );
}
