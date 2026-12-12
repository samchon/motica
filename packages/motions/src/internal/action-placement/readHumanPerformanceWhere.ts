import type {
  IAutoMovieIntent,
  IAutoMovieMotionHumanSegment,
} from "@automovie/interface";

import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { countPlacedHumanActionOccurrences } from "./countPlacedHumanActionOccurrences";
import { findHumanPerson } from "./findHumanPerson";
import type { IHumanMotionAbortPlace } from "../human-refusal-diagnostics/IHumanMotionAbortPlace";

/** Number the next occurrence across both primary and riding placements. */
export function readHumanPerformanceWhere(
  self: IHumanPerformanceState,
  intent: IAutoMovieIntent,
): IHumanMotionAbortPlace {
  const id: string = intent.anchor ?? intent.capability;
  const person: IAutoMovieMotionHumanSegment.IPerson | undefined =
    findHumanPerson(self, intent.subject);
  const instance: number =
    1 +
    (person === undefined
      ? 0
      : countPlacedHumanActionOccurrences(self, person, id));
  return {
    performer: intent.subject,
    act: intent.capability,
    instance,
  };
}
