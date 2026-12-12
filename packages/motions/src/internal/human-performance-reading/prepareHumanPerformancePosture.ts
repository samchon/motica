import type {
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanSegment,
} from "@automovie/interface";

import { findHumanPerson } from "../action-placement";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import type { HumanPerformanceFrameReader } from "./HumanPerformanceFrameReader";
import { prepareReadHumanFrame } from "../frame-composition/prepareReadHumanFrame";
import { prepareMissingHumanPerformanceRead } from "./prepareMissingHumanPerformanceRead";

/**
 * A person's active posture at a film second, before layers: the posture the
 * active action writes, or the standing posture before the first.
 * Parameter subject: The person.
 * Returns: The reader of the posture on the channels given, all when absent.
 */
export function prepareHumanPerformancePosture(
  self: IHumanPerformanceState,
  subject: string,
): (
  t: number,
  channels?: readonly AutoMovieMotionHumanChannel[],
) => IAutoMovieMotionHumanPosture {
  const person: IAutoMovieMotionHumanSegment.IPerson | undefined =
    findHumanPerson(self, subject);
  if (person === undefined) return prepareMissingHumanPerformanceRead(self, subject);
  const frame: HumanPerformanceFrameReader = prepareReadHumanFrame(person);
  return (
    t: number,
    channels?: readonly AutoMovieMotionHumanChannel[],
  ): IAutoMovieMotionHumanPosture => frame(t, channels).posture;
}
