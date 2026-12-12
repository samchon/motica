import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type { AutoMovieMotionHumanWardrobe } from "../../dressing/AutoMovieMotionHumanWardrobe";
import type { OverheadCue } from "./prepare-wardrobe-overhead-phases/OverheadCue";

/** Lay out the shared lift, descent, hold and recovery cues. */
export function prepareWardrobeOverheadPhases(
  context: IAutoMovieMotionHumanActionContext,
  { lift, lower, seat, recover }: Pick<
    AutoMovieMotionHumanWardrobe.IHelmet,
    "lift" | "lower" | "seat" | "recover"
  >,
): IAutoMovieResult<IAutoMovieMotionHumanPhases<OverheadCue>, IAutoMovieMotionError, null> {
  return AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "lift", length: lift, fixed: true, event: false },
      { name: "lifted", length: lower, fixed: true, event: false },
      { name: "placed", length: seat, fixed: true, event: false },
      { name: "release", length: recover, fixed: true, event: false },
    ],
    names: { end: "relax" },
  });
}
