import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanSegment,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import { findHumanPerson } from "../action-placement";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { prepareReadHumanFrame } from "../frame-composition/prepareReadHumanFrame";
import { prepareMissingHumanPerformanceRead } from "./prepareMissingHumanPerformanceRead";
import { preparePlacedHumanPerformanceBones } from "./preparePlacedHumanPerformanceBones";

/**
 * A person's world bones at a film second.
 * Parameter subject: The person.
 * Parameter requested: The bones asked for; every bone when absent.
 * Returns: The reader of resolved bones by rig bone.
 */
export function prepareHumanPerformanceBones(
  self: IHumanPerformanceState,
  subject: string,
  requested?: readonly AutoMovieHumanoidBone[],
): (t: number) => IAutoMovieResolvedBones {
  const person: IAutoMovieMotionHumanSegment.IPerson | undefined =
    findHumanPerson(self, subject);
  if (person === undefined) return prepareMissingHumanPerformanceRead(self, subject);
  return preparePlacedHumanPerformanceBones(
    person.performer.body,
    prepareReadHumanFrame(person),
    requested,
  );
}
