import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IHumanFrameReader } from "./IHumanFrameReader";
import type { prepareHumanBeneathObservation } from "./prepareHumanBeneathObservation";
import { prepareHumanFrameDifference } from "./prepareHumanFrameDifference";
import { prepareLiveHumanFrame } from "./prepareLiveHumanFrame";

/** Observe the acting body at every instant used to measure a held frame. */
export function prepareObservedHumanFrameSample(
  context: IAutoMovieMotionHumanActionContext,
  target: IAutoMovieMotionFrameTarget,
): (before: ReturnType<typeof prepareHumanBeneathObservation>) => IHumanFrameReader["sample"] {
  const frame: ReturnType<typeof prepareLiveHumanFrame> = prepareLiveHumanFrame(context, target);
  return (before: ReturnType<typeof prepareHumanBeneathObservation>): IHumanFrameReader["sample"] =>
    prepareHumanFrameDifference(context.offset, (
      _film: number,
      time: number,
    ): ReturnType<IHumanFrameReader["at"]> => {
      const under: ReturnType<typeof before> = before(time);
      if (!under.success) return under;
      return withContactWarnings(frame.at((): IAutoMovieMotionHumanPosture => under.value, time), under);
    });
}
