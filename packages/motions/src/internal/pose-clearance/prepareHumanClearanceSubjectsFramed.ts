import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanClearance,
  IAutoMovieMotionHumanClearanceOwn,
} from "@automovie/interface";

import type {
  IHumanClearanceFramedReader,
} from "./IHumanClearanceFramedReader";
import {
  type IHumanClearanceSubjectReader,
} from "./IHumanClearanceSubjectReader";
import type { IHumanClearanceSubjectsLaid } from "./IHumanClearanceSubjectsLaid";
import {
  prepareHumanClearanceSubjectsLay,
} from "./prepareHumanClearanceSubjectsLay";

/*
 * The colliders of a clearance subject other than the performer's own body,
 * placed in the world at a film second: another performer's body as the
 * performance places it, a prop's shapes at its frame there, and the scene's
 * obstacles as prisms of their footprints between their bottom and top,
 * placed where a moving one is. `AutoMovieMotionHumanClearance.prepareQuery`
 * measures against them; `AutoMovieMotionHumanReach.arm`'s `keep` lays them on
 * an arm's goals.
 */

/**
 * A subject's colliders at a film second, for a distance reading.
 * Parameter context: The occurrence's context.
 * Parameter subject: The subject, not the performer's own body.
 * Returns: The reader of the framed colliders at a film second.
 * A read refuses with `participant` (axis `subjects`) for an entity with no
 * colliders the performance places.
 */
export function prepareHumanClearanceSubjectsFramed(
  context: IAutoMovieMotionHumanActionContext,
  subject: Exclude<
    IAutoMovieMotionHumanClearance.ISubject,
    IAutoMovieMotionHumanClearanceOwn
  >,
): IHumanClearanceFramedReader {
  const lay: IHumanClearanceSubjectReader =
    prepareHumanClearanceSubjectsLay(context, subject);
  return {
    profile: (): IHumanClearanceSubjectReader["profile"] => lay.profile,
    read: (t: number): ReturnType<IHumanClearanceFramedReader["read"]> => {
      const result: ReturnType<typeof lay.read> = lay.read(t);
      if (!result.success) return result;
      const laid: IHumanClearanceSubjectsLaid = result.value;
      return {
        ...result,
        value: laid.external.length === 0
          ? laid.clear
          : [...laid.clear, ...laid.external],
      };
    },
  };
}
