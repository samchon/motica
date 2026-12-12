import type {
  AutoMovieMotionHumanScheduledInstant,
  IAutoMovieMotionHumanScheduledInstantSource,
} from "@automovie/interface";

import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import { normalizeHumanScheduledInstant } from "../normalizeHumanScheduledInstant";
import { readHumanPerformanceInstant } from "../readHumanPerformanceInstant";

/** Read a preplacement boundary from film seconds, declared cues, or its default. */
export function early(
  self: IHumanPerformanceState,
  at: AutoMovieMotionHumanScheduledInstant | undefined,
  absent: number | undefined,
): number | undefined {
  if (at === undefined) return absent;
  const source: IAutoMovieMotionHumanScheduledInstantSource =
    normalizeHumanScheduledInstant(at);
  if (source.type === "film") return source.time;
  return self.cues[source.of] === undefined
    ? undefined
    : (readHumanPerformanceInstant(self, source).value ?? undefined);
}
