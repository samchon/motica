import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHandover,
  IAutoMovieMotionHumanMeeting,
  IAutoMovieMotionHumanPhases,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanMeeting } from "../../authoring/AutoMovieMotionHumanMeeting";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type { OfferCue } from "./OfferCue";
import type { OfferInstant } from "./OfferInstant";

/**
 * Keep the giving and receiving roles on the same meeting clock: the approach
 * to the shared contact, the shared hold (none in a withdrawal) and the way
 * back. `release`, the hold's end, is an event only where `releases` says so,
 * a transfer's giver opening its hand there.
 */
export function prepareOfferPhases(
  context: IAutoMovieMotionHumanActionContext,
  meeting: IAutoMovieMotionHumanMeeting.IShared,
  outcome: IAutoMovieMotionHumanHandover.Outcome,
  names: Readonly<Partial<Record<"contact" | "release", OfferCue>>>,
  releases: boolean = false,
): IAutoMovieResult<IAutoMovieMotionHumanPhases<OfferInstant>, IAutoMovieMotionError, null> {
  return AutoMovieMotionHumanPhases.sequenceResult<"approach" | "contact" | "release", OfferCue>(
    context,
    {
      phases: [
        { name: "approach", length: meeting.time, fixed: true, event: false },
        {
          name: "contact",
          length: outcome === "withdraw"
            ? 0
            : AutoMovieMotionHumanMeeting.dwell(meeting),
          fixed: true,
          event: false,
        },
        { name: "release", length: meeting.time, fixed: true, event: releases },
      ],
      names,
    },
  );
}
