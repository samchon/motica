import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanEnsemble,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { ICrowdPlacement } from "./ICrowdPlacement";
import { half as humanCrowdHalf } from "./half";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Prepare the fixed world offsets of an authored group on level ground.
 *
 * gdx-ai 6726e34, `fma/Formation.java`, `updateSlots`: place local slots on a
 * moving anchor. The crowd station translates its offsets in a fixed world
 * orientation, so the authored opening marks and separation persist.
 */
export function prepareCrowdPlacement(
  members: readonly IAutoMovieMotionHumanEnsemble.IMember[],
  filmTime: number,
): IAutoMovieResult<ICrowdPlacement, IAutoMovieMotionError, null> {
  const at: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    members.reduce(
      (sum: IAutoMovieVector3, member: IAutoMovieMotionHumanEnsemble.IMember): IAutoMovieVector3 =>
        AutoMovieEngineVector3.add(sum, member.place.at),
      AutoMovieEngineVector3.create(),
    ),
    1 / members.length,
  );
  const radii: readonly number[] = members.map(humanCrowdHalf);
  let radius: number = 0;
  for (const [i, member] of members.entries()) {
    const { x, z }: IAutoMovieVector3 = member.place.at;
    radius = Math.max(radius, Math.hypot(x - at.x, z - at.z) + radii[i]!);
    for (let j: number = 0; j < i; ++j) {
      const other: IAutoMovieMotionHumanEnsemble.IMember = members[j]!;
      const depth: number = radii[i]! + radii[j]! - Math.hypot(
        x - other.place.at.x, z - other.place.at.z,
      );
      if (depth > AutoMovieEngineFilmTolerance.REFINEMENT)
        return refuseHumanMotion({
          kind: "participant",
          performer: member.subject,
          axis: "crowd",
          value: other.subject,
          reason: `${member.subject} and ${other.subject} overlap by ${(depth * 1000).toFixed(0)} mm in their group marks`,
          fix: "increase the spacing between the members' opening marks",
        }, filmTime, member.place.at);
    }
  }
  return { success: true, value: { at, radius } };
}
