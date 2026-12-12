import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePose,
} from "@automovie/interface";

import type { HumanArmSwingAngles } from "./HumanArmSwingAngles";
import type {
  HumanArmSwingBaseline as Baseline,
} from "./HumanArmSwingBaseline";
import type { HumanArmSwingEntered } from "./HumanArmSwingEntered";

export interface IPreparedHumanArmSwingClearance {
  baseline(entered?: HumanArmSwingEntered): readonly Baseline[];
  /** Without an authored cap, quiet clearance always keeps a usable posture. */
  write(
    posture: IAutoMovieMotionHumanPosture,
    resolved?: IAutoMoviePose,
    maxima?: Readonly<Record<AutoMovieHumanSide, number>>,
    hinted?: HumanArmSwingAngles,
    held?: readonly Baseline[],
    entered?: HumanArmSwingEntered,
  ): IAutoMovieResult.ISuccess<IAutoMovieMotionHumanPosture, IAutoMovieMotionError>;
  write(
    posture: IAutoMovieMotionHumanPosture,
    resolved?: IAutoMoviePose,
    maxima?: Readonly<Record<AutoMovieHumanSide, number>>,
    hinted?: HumanArmSwingAngles,
    held?: readonly Baseline[],
    entered?: HumanArmSwingEntered,
    at?: number,
  ): IAutoMovieResult<IAutoMovieMotionHumanPosture, IAutoMovieMotionError, null>;
}
