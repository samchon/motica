import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import { AutoMovieMotionHumanGrip } from "../../authoring/index";

/** Take two distinct sites with no custody of the steering or tow prop. */
export function gripPair<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  phases: IAutoMovieMotionHumanPhases<Instant>,
  grips: IAutoMovieMotionHumanBase.IFeet,
  time: Instant,
  beneath: IAutoMovieMotionHumanPreparedPart,
): readonly IAutoMovieMotionHumanAuthoring.IPartOutcome[] {
  return [
    AutoMovieMotionHumanGrip.on(context, {
      phases,
      target: grips.left,
      side: "left",
      time,
      take: false,
      beneath,
    }),
    AutoMovieMotionHumanGrip.on(context, {
      phases,
      target: grips.right,
      side: "right",
      time,
      take: false,
      beneath,
    }),
  ];
}
