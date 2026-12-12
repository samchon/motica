import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanClearance,
  IAutoMovieMotionHumanClearanceOwn,
} from "@automovie/interface";

import { prepareFirstHumanBinding } from "../reference-frames/prepareFirstHumanBinding";
import { prepareHumanClearanceSubjectsEntityMissing as missing } from "./prepareHumanClearanceSubjectsEntityMissing";
import {
  type IHumanClearanceObstacleReader,
} from "./IHumanClearanceObstacleReader";
import type {
  IHumanClearanceSubjectReader,
} from "./IHumanClearanceSubjectReader";
import { prepareHumanClearanceSubjectsEntity } from "./prepareHumanClearanceSubjectsEntity";
import {
  prepareHumanClearanceSubjectsObstacles,
} from "./prepareHumanClearanceSubjectsObstacles";

/**
 * A subject's colliders at a film second, split as the arm planner takes
 * them.
 * Parameter context: The occurrence's context.
 * Parameter subject: The subject, not the performer's own body.
 * Returns: The reader of the performer segments and the external shapes at a
 * film second. A read refuses as `framed`.
 */
export function prepareHumanClearanceSubjectsLay(
  context: IAutoMovieMotionHumanActionContext,
  subject: Exclude<
    IAutoMovieMotionHumanClearance.ISubject,
    IAutoMovieMotionHumanClearanceOwn
  >,
): IHumanClearanceSubjectReader {
  if (subject.type === "obstacles") {
    const obstacles: () => IHumanClearanceObstacleReader = prepareFirstHumanBinding(
      (): IHumanClearanceObstacleReader =>
        prepareHumanClearanceSubjectsObstacles(context.obstacles()),
    );
    return {
      get profile(): IHumanClearanceObstacleReader["profile"] {
        return obstacles().profile;
      },
      read: (t: number): ReturnType<IHumanClearanceSubjectReader["read"]> => ({
        success: true,
        value: { clear: [], external: obstacles().read(t) },
      }),
    };
  }
  const id: string = subject.type === "entity" ? subject.entity : subject.subject;
  let bound: IHumanClearanceSubjectReader | undefined;
  return {
    get profile(): IHumanClearanceSubjectReader["profile"] {
      return bound?.profile;
    },
    read(t: number): ReturnType<IHumanClearanceSubjectReader["read"]> {
      bound ??= prepareHumanClearanceSubjectsEntity(context, id);
      return bound === undefined ? missing(id, context.subject, t) : bound.read(t);
    },
  };
}
