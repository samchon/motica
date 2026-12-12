import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBallSport,
  IAutoMovieMotionHumanPhases,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type { BallCourtInstant } from "./BallCourtInstant";
import type { IBallCourtPhrase } from "./IBallCourtPhrase";

/** Prepare the court phrase from the preparation and attack lengths in seconds. */
export function ballCourtClock(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanBallSport.IParams>,
  phrase: IBallCourtPhrase,
): IAutoMovieResult<IAutoMovieMotionHumanPhases<BallCourtInstant>, IAutoMovieMotionError, null> {
  return AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "preparation", length: phrase.prepare, event: false },
      { name: "ready", length: 0, still: true },
      { name: "strokeStart", length: phrase.attack },
      { name: "stroke", length: 0.22 },
      { name: "strokeEnd", length: 0.85, still: true },
      { name: "relax", length: 0.34 },
    ],
    manner: context.params.manner,
  });
}
