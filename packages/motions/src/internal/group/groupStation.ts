import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanFormation,
  IAutoMovieMotionHumanGroup,
  IAutoMovieResult,
} from "@automovie/interface";

import { station as humanEnsembleStation } from "../ensemble/human-ensemble/station";
import { count as humanFormationCount } from "../ensemble/human-formation/count";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Read a member's moving place in a formation, for `station` of
 * `AutoMovieMotionHumanBase.travel`.
 */
export function groupStation(
  props: IAutoMovieMotionHumanGroup.IStationProps,
): IAutoMovieResult<IAutoMovieMotionHumanFormation.IStation, IAutoMovieMotionError, null> {
  const { ensemble, member, end } = props;
  const formation: IAutoMovieMotionHumanFormation | undefined =
    props.formation ?? ensemble.input.formation;
  if (formation === undefined)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "formation",
      value: formation,
      reason: "the member has no formation to keep",
      fix: "give a formation or create a group with one",
    });
  if (
    ensemble.members[member.index]?.subject !== member.subject ||
    member.index >= humanFormationCount(formation)
  )
    return refuseHumanMotion({
      kind: "participant",
      axis: "member",
      value: member.subject,
      reason: "the member has no slot in this group's formation",
      fix: "give a group member and a formation with its slot",
    });
  return { success: true, value: humanEnsembleStation(ensemble, member, formation, end) };
}
