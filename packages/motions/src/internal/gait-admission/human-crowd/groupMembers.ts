import type { IAutoMovieMotionError, IAutoMovieMotionHumanEnsemble, IAutoMovieResult } from "@automovie/interface";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";

type Groups = ReadonlyMap<number, readonly IAutoMovieMotionHumanEnsemble.IMember[]>;

/** Resolve each group once and reject ambiguous or unknown member references. */
export function groupMembers(
  members: readonly IAutoMovieMotionHumanEnsemble.IMember[],
  authored: readonly IAutoMovieMotionHumanEnsemble.IGroup[],
  time?: number,
): IAutoMovieResult<Groups, IAutoMovieMotionError, Groups | null> {
  const assigned: Map<number, readonly IAutoMovieMotionHumanEnsemble.IMember[]> = new Map();
  const seen = new Set<number>();
  const findings: IAutoMovieMotionError[] = [];
  for (const [group, { members: indices }] of authored.entries()) {
    const placed: IAutoMovieMotionHumanEnsemble.IMember[] = [];
    const prior = findings.length;
    for (const index of indices) {
      const member: IAutoMovieMotionHumanEnsemble.IMember | undefined = members[index];
      if (member === undefined || seen.has(index)) {
        findings.push(toHumanMotionError({
            kind: "parameter",
            axis: `groups[${group}].members`,
            value: index,
            reason: "each index must name one unique member of the ensemble",
            fix: "assign each member to at most one group",
        }, time, member?.place.at));
        continue;
      }
      placed.push(member);
      seen.add(index);
    }
    if (indices.length < 2)
      findings.push(toHumanMotionError({
          kind: "parameter",
          axis: `groups[${group}].members`,
          value: indices.length,
          feasible: { kind: "range", minimum: 2, maximum: members.length, unit: "members" },
          reason: "a walking group needs two or more members",
          fix: "give each walking group at least two distinct members",
      }, time, placed[0]?.place.at));
    if (findings.length === prior) for (const member of placed) assigned.set(member.index, placed);
  }
  return findings.length === 0
    ? { success: true, value: assigned }
    : { success: false, value: assigned.size === 0 ? null : assigned, errors: findings };
}
