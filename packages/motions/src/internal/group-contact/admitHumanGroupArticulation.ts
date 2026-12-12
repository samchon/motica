import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMovieMotionHumanPreparedRoot,
  IAutoMovieMotionHumanSegment,
} from "@automovie/interface";

import type { IHumanGroupArticulation } from "./IHumanGroupArticulation";
import type { IHumanGroupEndpoint as IEndpoint } from "./IHumanGroupEndpoint";
import { isHumanGroupCurveConstant } from "./isHumanGroupCurveConstant";
import { isHumanGroupRotationConstant } from "./isHumanGroupRotationConstant";
import { prepareHumanGroupArticulation } from "./prepareHumanGroupArticulation";
import { refuseHumanGroupContact as refuse } from "./refuseHumanGroupContact";

/** Admit only angular paths whose displayed pose follows direct prepared curves. */
export function admitHumanGroupArticulation(
  axis: string,
  person: IAutoMovieMotionHumanSegment.IPerson,
  segment: IAutoMovieMotionHumanSegment,
  sites: readonly IEndpoint[],
  to: number,
): IAutoMovieResult<IHumanGroupArticulation | undefined, IAutoMovieMotionError, null> {
  const { motion } = segment.composed;
  const roots: IAutoMovieMotionHumanPreparedRoot[] = motion.tracks.filter(
    (track) => track.type === "root",
  );
  const turn: IAutoMovieMotionHumanPreparedRoot | undefined = roots.find(
    ({ rotation }) => !isHumanGroupRotationConstant(rotation),
  );
  const joints: IAutoMovieMotionHumanPreparedJoint[] = motion.tracks
    .filter((track) => track.type === "joint")
    .filter(({ angles }) => !isHumanGroupCurveConstant(angles));
  if (turn === undefined && joints.length === 0) return { success: true, value: undefined };
  if (
    roots.length > 1 ||
    to > segment.offset + segment.motion.end ||
    segment.motion.contacts.length !== 0 ||
    motion.contacts.length !== 0
  )
    return refuse(axis, person.performer.subject, "an articulated group member needs an unplanted root and direct joints");
  const articulation: ReturnType<typeof prepareHumanGroupArticulation> = prepareHumanGroupArticulation(
    person.performer.body,
    turn?.rotation,
    joints,
    sites.map(({ bone, local }) => ({ bone, point: local })),
  );
  if (!articulation.success)
    return refuse(axis, person.performer.subject, articulation.reason);
  return { success: true, value: articulation };
}
